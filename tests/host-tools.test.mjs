import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, inject } from '../index.js'

function fakeDomain() {
  const makeTable = () => {
    const store = new Map()
    return {
      store,
      get: (key) => store.get(key),
      entries: () => store.entries(),
      async put(key, value) { store.set(key, JSON.parse(JSON.stringify(value))) },
      async delete(key) { return store.delete(key) },
    }
  }
  return {
    tables: { issues: makeTable(), counters: makeTable(), settings: makeTable(), executor_model: makeTable() },
    table(name) { return this.tables[name] },
    async close() {},
  }
}

function fakeHostContext() {
  const tools = []
  const workspaces = new Map([
    ['s-1', { id: 'ws-1', title: 'Workspace One' }],
    ['s-2', { id: 'ws-2', title: 'Workspace Two' }],
  ])
  const agents = new Map([
    ['s-1', { ctx: { preset: 'issues' }, session: { id: 's-1' } }],
    ['s-2', { ctx: { preset: 'standard' }, session: { id: 's-2' } }],
  ])
  const domain = fakeDomain()
  const ctx = {
    storageDomain: { open: async () => domain },
    workspaceRegistry: {
      resolveBySession: (sessionId) => workspaces.get(sessionId),
      resolveByPath: async () => undefined,
    },
    agentPresets: {
      list: async () => [
        { id: 'standard', name: 'Standard', order: 1 },
        { id: 'issues', name: '议题模式', order: 2 },
      ],
      composedPreset: (agentCtx) => agentCtx.preset,
      presetForSession: () => null,
    },
    tools: { register(definition) { tools.push(definition); return () => undefined } },
    effect(fn) { fn() },
    provide(name, value) { ctx[name] = value; return () => undefined },
    inject() {},
    get(name) { return name === 'agents' ? { get: (id) => agents.get(id) } : undefined },
    logger: { warn() {} },
  }
  return { ctx, tools, domain }
}

const ownerExec = { agent: { session: { id: 's-1' } }, signal: new AbortController().signal }
const standardExec = { agent: { session: { id: 's-2' } }, signal: new AbortController().signal }

const SCHEMA_KEYWORDS = new Set(['type', 'oneOf', 'properties', 'required', 'additionalProperties', 'items', 'enum', 'const', 'description', 'title', 'default', 'examples'])

function assertSupportedSchema(schema, label) {
  assert.ok(schema && typeof schema === 'object', `${label} schema is an object`)
  for (const key of Object.keys(schema)) assert.ok(SCHEMA_KEYWORDS.has(key), `${label} uses supported keyword ${key}`)
  if (schema.required !== undefined) {
    assert.ok(Array.isArray(schema.required), `${label}.required is an array`)
    for (const name of schema.required) assert.ok(schema.properties && name in schema.properties, `${label}.required names a property`)
  }
  if (schema.properties) {
    for (const child of Object.values(schema.properties)) assertSupportedSchema(child, label)
  }
  if (schema.items) assertSupportedSchema(schema.items, label)
}

test('Host plugin registers the two read-only issue tools globally with generic descriptions', async () => {
  assert.ok(inject.includes('tools'))
  const { ctx, tools } = fakeHostContext()
  await apply(ctx)

  assert.deepEqual(tools.map(tool => tool.name), ['issues_get', 'issues_list'])
  for (const tool of tools) {
    assert.equal(typeof tool.description, 'string')
    assertSupportedSchema(tool.parameters, `${tool.name}.parameters`)
    assert.equal(tool.output.schema.type, 'object')
    assert.equal(tool.output.schema.additionalProperties, false)
    assert.equal(tool.output.schema.required.includes('content'), true)
    const rendered = tool.output.render({}, { content: 'x' })
    assert.deepEqual(rendered, [{ type: 'text', text: 'x' }])
  }
  const get = tools.find(tool => tool.name === 'issues_get')
  const list = tools.find(tool => tool.name === 'issues_list')
  assert.match(get.description, /@issue:<id>/)
  assert.doesNotMatch(get.description, /issues_update|before updating/i)
  assert.match(list.description, /current workspace/)
})

test('Host read tools read and list issues for any session bound to a workspace', async () => {
  const { ctx, tools } = fakeHostContext()
  await apply(ctx)
  const byName = Object.fromEntries(tools.map(tool => [tool.name, tool]))

  await ctx.issues.createIssue('s-1', { title: 'Dark mode', topic: 'Add a dark theme', worklog: 'Surveyed themes' })
  await ctx.issues.createIssue('s-1', { title: 'Export', topic: 'CSV export' })
  await ctx.issues.createIssue('s-2', { title: 'Other workspace', topic: 'Standard session issue' })

  const listed = await byName.issues_list.execute({}, ownerExec)
  assert.match(listed.content, /ISS-1 \[open\] rev 1 — Dark mode/)
  assert.match(listed.content, /ISS-2 \[open\] rev 1 — Export/)
  assert.doesNotMatch(listed.content, /ISS-3/)

  const filtered = await byName.issues_list.execute({ status: 'done' }, ownerExec)
  assert.equal(filtered.content, 'No issues in workspace "Workspace One".')

  const got = await byName.issues_get.execute({ id: 'ISS-1' }, ownerExec)
  assert.equal(JSON.parse(got.content).topic, 'Add a dark theme')
  assert.deepEqual(JSON.parse(got.content).worklog.map(entry => [entry.id, entry.text]), [['W-1', 'Surveyed themes']])

  const standardListed = await byName.issues_list.execute({}, standardExec)
  assert.match(standardListed.content, /ISS-3 \[open\] rev 1 — Other workspace/)
  const standardGot = await byName.issues_get.execute({ id: 'ISS-3' }, standardExec)
  assert.equal(JSON.parse(standardGot.content).topic, 'Standard session issue')
})

test('Host read tools validate arguments and report missing sessions or workspaces', async () => {
  const { ctx, tools } = fakeHostContext()
  await apply(ctx)
  const byName = Object.fromEntries(tools.map(tool => [tool.name, tool]))

  await assert.rejects(byName.issues_get.execute({}, ownerExec), /"id" must be a string/)
  await assert.rejects(byName.issues_list.execute({ status: 'closed' }, ownerExec), /must be one of/)
  await assert.rejects(byName.issues_list.execute({}, { agent: undefined }), /requires an agent session/)
  await assert.rejects(byName.issues_get.execute({ id: 'ISS-1' }, { agent: { session: { id: 's-unknown' } } }), /not attached to a workspace/)
  await assert.rejects(byName.issues_get.execute({ id: 'ISS-99' }, ownerExec), /was not found in this workspace/)
  await assert.rejects(byName.issues_list.execute({}, { agent: { session: { id: 's-unknown' } } }), /not attached to a workspace/)
})
