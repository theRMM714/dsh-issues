import test from 'node:test'
import assert from 'node:assert/strict'
import { createIssuesService } from '../src/host/service.js'
import { registerWriteTools } from '../src/preset/tools.js'
import { registerSubagentTool } from '../src/preset/subagent.js'
import { registerPrompt, ISSUES_PROMPT } from '../src/preset/prompt.js'
import { apply as applyPreset } from '../preset.js'

function fakeDomain() {
  const makeTable = () => {
    const store = new Map()
    return {
      store,
      get: (key) => store.get(key),
      entries: () => store.entries(),
      async delete(key) { return store.delete(key) },
      async put(key, value) { store.set(key, JSON.parse(JSON.stringify(value))) },
    }
  }
  return {
    tables: { issues: makeTable(), counters: makeTable(), settings: makeTable(), executor_model: makeTable() },
    table(name) { return this.tables[name] },
  }
}

function fakePresetContext() {
  const tools = []
  const sections = []
  const registrations = []
  const activations = []
  const presets = [
    { id: 'standard', name: 'Standard', order: 1 },
    { id: 'issues', name: '议题模式', order: 2 },
    { id: 'writer', name: 'Writer' },
  ]
  const workspaceRegistry = {
    resolveBySession: (sessionId) => (sessionId === 's-1' ? { id: 'ws-1', title: 'Workspace One' } : undefined),
    resolveByPath: async () => undefined,
  }
  const agents = new Map([['s-1', { ctx: { preset: 'issues' }, session: { id: 's-1' } }]])
  const ctx = {
    tools: { register(definition) { tools.push(definition); return () => undefined } },
    systemPrompt: { section(section) { sections.push(section); return () => undefined } },
    subagents: {
      maxActiveSubagents: 8,
      resolveMaxDepth(configured) { return configured === undefined ? 1 : configured },
      async startActivation(request) { activations.push(request); return { name: request.name ?? 'agent-1' } },
    },
    agentPresets: {
      list: async () => presets,
      composedPreset: (agentCtx) => agentCtx.preset,
      presetForSession: () => null,
    },
    llm: {
      listProviders: async () => [{ id: 'deepseek', name: 'DeepSeek' }],
      listModels: async () => [{ provider: 'deepseek', id: 'deepseek-chat', name: 'DeepSeek Chat' }],
      resolveModelInfo: async (provider, model) => ({
        provider, id: model, name: model,
        reasoning: { efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }], defaultEffort: 'high' },
      }),
    },
    workspaceRegistry,
    get(name) {
      if (name === 'agents') return agents
      return undefined
    },
    effect(fn) { fn() },
    logger: { warn() {} },
  }
  const domain = fakeDomain()
  ctx.issues = createIssuesService(ctx, domain)
  ctx.effect = (fn) => fn()
  return { ctx, tools, sections, activations, presets, domain }
}

const ownerExec = { agent: { session: { id: 's-1' }, id: 'agent-1' }, signal: new AbortController().signal }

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

test('preset registers the write issue tools, subagent, and prompt with supported schemas', () => {
  const { ctx, tools, sections } = fakePresetContext()
  registerWriteTools(ctx)
  registerSubagentTool(ctx)
  registerPrompt(ctx)

  assert.deepEqual(tools.map(tool => tool.name), ['issues_create', 'issues_update', 'issues_worklog_add', 'issues_worklog_edit', 'issues_worklog_delete', 'subagent'])
  for (const tool of tools) {
    assert.equal(typeof tool.description, 'string')
    assert.ok(tool.description.length > 20)
    assertSupportedSchema(tool.parameters, `${tool.name}.parameters`)
    assert.equal(tool.output.schema.type, 'object')
    assert.equal(typeof tool.output.render, 'function')
    assert.equal(tool.output.schema.additionalProperties, false)
    const rendered = tool.output.render({}, tool.name === 'subagent' ? { kind: 'activation', name: 'agent-1' } : { content: 'x' })
    assert.equal(rendered[0].type, 'text')
  }
  const subagent = tools.find(tool => tool.name === 'subagent')
  assert.equal(subagent.host, 'independent')
  assert.equal(subagent.guidance.section, 'tool:subagent')
  assert.equal(typeof subagent.guidance.text, 'function')
  assert.match(subagent.guidance.text(['subagent']), /Start independent delegations/)
  assert.equal(subagent.output.presentationMeta({}, { kind: 'activation', name: 'agent-1' }).name, 'agent-1')

  const create = tools.find(tool => tool.name === 'issues_create')
  const update = tools.find(tool => tool.name === 'issues_update')
  assert.match(create.parameters.properties.worklog.description, /work-log entry/)
  assert.equal(update.parameters.properties.worklog, undefined)

  assert.equal(sections.length, 1)
  assert.equal(sections[0].name, 'issues:workflow')
  assert.equal(sections[0].text, ISSUES_PROMPT)
  assert.match(ISSUES_PROMPT, /@issue:<id>/)
  assert.match(ISSUES_PROMPT, /issues_create/)
  assert.match(ISSUES_PROMPT, /issues_get/)
  assert.match(ISSUES_PROMPT, /read-only/)
  assert.match(ISSUES_PROMPT, /subagent/)
  assert.match(ISSUES_PROMPT, /issues_worklog_add/)
  assert.match(ISSUES_PROMPT, /issues_worklog_delete/)
})

test('preset entry registers only the write tools, subagent, and prompt', () => {
  const { ctx, tools, sections } = fakePresetContext()
  applyPreset(ctx)
  assert.deepEqual(tools.map(tool => tool.name), ['issues_create', 'issues_update', 'issues_worklog_add', 'issues_worklog_edit', 'issues_worklog_delete', 'subagent'])
  assert.equal(sections.length, 1)
  assert.equal(sections[0].name, 'issues:workflow')
})

test('write issue tools create and update issues through the service', async () => {
  const { ctx, tools } = fakePresetContext()
  registerWriteTools(ctx)
  const byName = Object.fromEntries(tools.map(tool => [tool.name, tool]))

  const created = await byName.issues_create.execute({
    title: 'Dark mode', topic: 'Add a dark theme', worklog: '  Surveyed existing themes  ',
  }, ownerExec)
  const issue = JSON.parse(created.content)
  assert.equal(issue.id, 'ISS-1')
  assert.equal(issue.status, 'open')
  assert.equal(issue.revision, 1)
  assert.deepEqual(issue.worklog.map(entry => [entry.id, entry.text]), [['W-1', 'Surveyed existing themes']])

  const updated = await byName.issues_update.execute({
    id: 'ISS-1', plan: 'Use CSS variables', status: 'planned', revision: 1,
  }, ownerExec)
  const next = JSON.parse(updated.content)
  assert.equal(next.revision, 2)
  assert.equal(next.status, 'planned')
  assert.equal(next.plan, 'Use CSS variables')
  assert.deepEqual(next.worklog.map(entry => entry.text), ['Surveyed existing themes'])

  await assert.rejects(byName.issues_update.execute({ id: 'ISS-1', status: 'done', revision: 1 }, ownerExec), /revision 2, not 1/)
  await assert.rejects(byName.issues_update.execute({ id: 'ISS-1' }, ownerExec), /at least one of/)
  await assert.rejects(byName.issues_create.execute({ title: 'No topic' }, ownerExec), /"topic" must be a string/)
  await assert.rejects(byName.issues_create.execute({ title: 'T', topic: 'X' }, { agent: undefined }), /requires an agent session/)
  await assert.rejects(byName.issues_update.execute({ id: 'ISS-1', title: 'T' }, { agent: { session: { id: 's-unknown' } } }), /not attached to a workspace/)
})

test('subagent delegates with the configured executor preset and rejects recursion', async () => {
  const { ctx, tools, activations, domain } = fakePresetContext()
  registerSubagentTool(ctx)
  const subagent = tools.find(tool => tool.name === 'subagent')

  const first = await subagent.execute({ description: 'Implement dark mode', prompt: 'Do the work.' }, ownerExec)
  assert.deepEqual(first, { kind: 'activation', name: 'agent-1' })
  assert.equal(activations.length, 1)
  const request = activations[0]
  assert.equal(request.provider, 'spawn')
  assert.equal(request.agentPreset, 'standard')
  assert.equal(request.parent, ownerExec.agent)
  assert.equal(request.delivery, 'parent')
  assert.equal(request.label, 'Implement dark mode')
  assert.deepEqual(request.prompt, [{ type: 'text', text: 'Do the work.' }])
  assert.equal(request.maxDepth, 1)
  assert.equal(request.signal, ownerExec.signal)

  await ctx.issues.setExecutorPreset('writer')
  await subagent.execute({ description: 'Review', prompt: 'Review it.', name: 'reviewer' }, ownerExec)
  assert.equal(activations[1].agentPreset, 'writer')
  assert.equal(activations[1].name, 'reviewer')

  await ctx.issues.setExecutorPreset('standard')
  domain.tables.settings.store.set('executorPreset', { value: 'issues' })
  await assert.rejects(subagent.execute({ description: 'Loop', prompt: 'Loop.' }, ownerExec), /would recurse/)

  domain.tables.settings.store.set('executorPreset', { value: 'missing-preset' })
  await assert.rejects(subagent.execute({ description: 'Missing', prompt: 'Missing.' }, ownerExec), /is not available/)

  await assert.rejects(subagent.execute({ description: 'No agent', prompt: 'x' }, { agent: undefined }), /requires a calling agent/)
  await assert.rejects(subagent.execute({ description: ' ' , prompt: 'x' }, ownerExec), /must not be empty/)
  assert.equal(activations.length, 2)
})

test('subagent delegates on the configured executor model and effort, or inherits when none is set', async () => {
  const { ctx, tools, activations } = fakePresetContext()
  registerSubagentTool(ctx)
  const subagent = tools.find(tool => tool.name === 'subagent')

  await subagent.execute({ description: 'Inherit', prompt: 'Do the work.' }, ownerExec)
  assert.equal('agentOptions' in activations[0], false)
  assert.match(subagent.description, /executor preset and model the user configured/)

  await ctx.issues.setExecutorModel({ provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' })
  await subagent.execute({ description: 'Configured', prompt: 'Do the work.' }, ownerExec)
  assert.deepEqual(activations[1].agentOptions, { provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' })
  assert.equal(activations[1].agentPreset, 'standard')

  await ctx.issues.setExecutorModel({ provider: 'deepseek', model: 'deepseek-chat' })
  await subagent.execute({ description: 'Default effort', prompt: 'Do the work.' }, ownerExec)
  assert.deepEqual(activations[2].agentOptions, { provider: 'deepseek', model: 'deepseek-chat' })

  await ctx.issues.setExecutorModel(null)
  await subagent.execute({ description: 'Inherit again', prompt: 'Do the work.' }, ownerExec)
  assert.equal('agentOptions' in activations[3], false)
})

test('work-log tools add, edit, and delete one entry each', async () => {
  const { ctx, tools } = fakePresetContext()
  registerWriteTools(ctx)
  const byName = Object.fromEntries(tools.map(tool => [tool.name, tool]))
  const created = JSON.parse((await byName.issues_create.execute({ title: 'T', topic: 'X' }, ownerExec)).content)
  assert.deepEqual(created.worklog, [])

  const added = JSON.parse((await byName.issues_worklog_add.execute({
    id: created.id, text: '  Handed off to subagent  ', revision: created.revision,
  }, ownerExec)).content)
  assert.deepEqual(added.worklog.map(entry => [entry.id, entry.text]), [['W-1', 'Handed off to subagent']])
  assert.equal(added.revision, created.revision + 1)

  const edited = JSON.parse((await byName.issues_worklog_edit.execute({
    id: created.id, entryId: 'W-1', text: 'Handed off; waiting', revision: added.revision,
  }, ownerExec)).content)
  assert.deepEqual(edited.worklog.map(entry => entry.text), ['Handed off; waiting'])

  const removed = JSON.parse((await byName.issues_worklog_delete.execute({
    id: created.id, entryId: 'W-1', revision: edited.revision,
  }, ownerExec)).content)
  assert.deepEqual(removed.worklog, [])

  await assert.rejects(byName.issues_worklog_add.execute({ id: created.id }, ownerExec), /"text" is required/)
  await assert.rejects(byName.issues_worklog_edit.execute({ id: created.id, text: 'x' }, ownerExec), /"entryId" is required/)
  await assert.rejects(byName.issues_worklog_edit.execute({ id: created.id, entryId: 'W-9', text: 'x' }, ownerExec), /not found/)
  await assert.rejects(byName.issues_update.execute({ id: created.id, worklog: 'x' }, ownerExec), /provide at least one of title, topic, plan, or status/)
})