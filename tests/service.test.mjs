import test from 'node:test'
import assert from 'node:assert/strict'
import { createIssuesService } from '../src/host/service.js'

function fakeDomain() {
  const makeTable = () => {
    const store = new Map()
    return {
      store,
      get: (key) => store.get(key),
      entries: () => store.entries(),
      async put(key, value) {
        store.set(key, JSON.parse(JSON.stringify(value)))
      },
      async update(key, fn) {
        const next = fn(store.get(key))
        store.set(key, JSON.parse(JSON.stringify(next)))
        return next
      },
      async delete(key) {
        return store.delete(key)
      },
    }
  }
  return {
    tables: { issues: makeTable(), counters: makeTable(), settings: makeTable() },
    table(name) {
      return this.tables[name]
    },
  }
}

function fakeCtx(presets = [
  { id: 'standard', name: 'Standard', order: 1 },
  { id: 'issues', name: '议题模式', order: 2 },
  { id: 'writer', name: 'Writer', description: 'Writes code' },
  { id: 'broken', broken: 'missing plugin' },
]) {
  const workspaces = new Map([
    ['s-1', { id: 'ws-1', title: 'Workspace One' }],
    ['s-2', { id: 'ws-2', title: 'Workspace Two' }],
  ])
  const agents = new Map([
    ['s-1', { ctx: { preset: 'issues' }, session: { id: 's-1' } }],
    ['s-2', { ctx: { preset: 'standard' }, session: { id: 's-2' } }],
  ])
  return {
    workspaceRegistry: {
      resolveBySession: (sessionId) => workspaces.get(sessionId),
      resolveByPath: async () => undefined,
    },
    agentPresets: {
      list: async () => presets,
      composedPreset: (agentCtx) => agentCtx.preset,
      presetForSession: () => null,
    },
    agents: { get: (id) => agents.get(id) },
    get(name) {
      if (name === 'agents') return this.agents
      return undefined
    },
  }
}

function setup() {
  const ctx = fakeCtx()
  const domain = fakeDomain()
  const service = createIssuesService(ctx, domain)
  return { ctx, domain, service }
}

async function expectCode(promise, code) {
  await assert.rejects(promise, (error) => {
    assert.equal(error.code, code)
    return true
  })
}

test('creates globally numbered issues, lists per workspace, and sorts by update time', async () => {
  const { service } = setup()
  const first = await service.createIssue('s-1', { title: 'First', topic: 'Topic one' })
  assert.equal(first.id, 'ISS-1')
  assert.equal(first.workspaceId, 'ws-1')
  assert.equal(first.status, 'open')
  assert.equal(first.revision, 1)
  assert.equal(first.worklog, '')

  const second = await service.createIssue('s-2', {
    title: 'Second', topic: 'Topic two', status: 'planned', worklog: '  Work started  ',
  })
  assert.equal(second.id, 'ISS-2')
  assert.equal(second.workspaceId, 'ws-2')
  assert.equal(second.worklog, 'Work started')

  const other = await service.createIssue('s-1', { title: 'Other', topic: 'Third topic' })
  assert.equal(other.id, 'ISS-3')

  const listed = await service.listIssues('s-1')
  assert.equal(listed.workspace.title, 'Workspace One')
  assert.deepEqual(listed.issues.map(issue => issue.id), ['ISS-3', 'ISS-1'])

  const filtered = await service.listIssues('s-1', 'planned')
  assert.deepEqual(filtered.issues, [])

  const one = await service.getIssue('s-1', 'ISS-1')
  assert.equal(one.title, 'First')

  await expectCode(service.getIssue('s-1', 'ISS-2'), 'issues/not-found')
})

test('updates bump revision, check expected revision, and reject unknown fields', async () => {
  const { service } = setup()
  const created = await service.createIssue('s-1', { title: 'Topic', topic: 'Initial' })
  const updated = await service.updateIssue('s-1', created.id, {
    plan: 'Do the thing', status: 'planned', worklog: '  Discussed with the user  ',
  }, 1)
  assert.equal(updated.revision, 2)
  assert.equal(updated.plan, 'Do the thing')
  assert.equal(updated.worklog, 'Discussed with the user')
  assert.equal(updated.status, 'planned')

  await expectCode(service.updateIssue('s-1', created.id, { status: 'in_progress' }, 1), 'issues/conflict')

  const third = await service.updateIssue('s-1', created.id, { status: 'in_progress' }, 2)
  assert.equal(third.revision, 3)

  await expectCode(service.updateIssue('s-1', created.id, { workspaceId: 'ws-2' }), 'issues/invalid')
  await expectCode(service.updateIssue('s-1', created.id, {}), 'issues/invalid')
  await expectCode(service.updateIssue('s-2', created.id, { title: 'Nope' }), 'issues/not-found')
})

test('deletes an issue after checking revision and workspace, without reusing its id', async () => {
  const { service } = setup()
  const created = await service.createIssue('s-1', { title: 'Delete me', topic: 'Temporary' })

  await expectCode(service.deleteIssue('s-1', created.id, 2), 'issues/conflict')
  assert.equal((await service.getIssue('s-1', created.id)).id, created.id)
  await expectCode(service.deleteIssue('s-2', created.id), 'issues/not-found')

  assert.deepEqual(await service.deleteIssue('s-1', created.id, 1), { id: created.id })
  await expectCode(service.getIssue('s-1', created.id), 'issues/not-found')
  await expectCode(service.deleteIssue('s-1', created.id), 'issues/not-found')
  assert.deepEqual(await service.listIssues('s-1'), { workspace: { id: 'ws-1', title: 'Workspace One' }, issues: [] })

  const next = await service.createIssue('s-1', { title: 'Next', topic: 'Fresh' })
  assert.equal(next.id, 'ISS-2')
})

test('sessions without a workspace get a clear error; snapshots report null workspace', async () => {
  const { service } = setup()
  await expectCode(service.createIssue('missing', { title: 'T', topic: 'X' }), 'issues/no-workspace')
  await expectCode(service.listIssues('missing'), 'issues/no-workspace')
  const snapshot = await service.snapshot('missing')
  assert.equal(snapshot.workspace, null)
  assert.deepEqual(snapshot.issues, [])
})

test('executor preset defaults to standard and rejects issues, unknown, and broken presets', async () => {
  const { service } = setup()
  assert.equal(service.readExecutorPreset(), 'standard')

  await expectCode(service.setExecutorPreset('issues'), 'issues/recursion')
  await expectCode(service.setExecutorPreset('missing'), 'issues/preset-not-found')
  await expectCode(service.setExecutorPreset('broken'), 'issues/preset-not-found')

  const saved = await service.setExecutorPreset('writer')
  assert.deepEqual(saved, { executorPreset: 'writer' })
  assert.equal(service.readExecutorPreset(), 'writer')

  const snapshot = await service.snapshot('s-1')
  assert.equal(snapshot.settings.executorPreset, 'writer')
  assert.deepEqual(snapshot.presets.map(preset => preset.id), ['standard', 'writer'])
  assert.equal(snapshot.presets.find(preset => preset.id === 'writer').description, 'Writes code')
})

test('@ candidates appear for any session with a workspace and filter by id or title', async () => {
  const { service } = setup()
  await service.createIssue('s-1', { title: 'Dark mode', topic: 'Theme' })
  await service.createIssue('s-1', { title: 'Export', topic: 'CSV' })
  await service.createIssue('s-2', { title: 'Other workspace', topic: 'X' })

  assert.equal('isIssuesSession' in service, false)

  const all = await service.candidates('s-1', '')
  assert.deepEqual(all.map(item => item.id).sort(), ['ISS-1', 'ISS-2'])

  const byId = await service.candidates('s-1', 'iss-2')
  assert.deepEqual(byId.map(item => item.id), ['ISS-2'])

  const byTitle = await service.candidates('s-1', 'dark')
  assert.deepEqual(byTitle.map(item => item.id), ['ISS-1'])

  const standard = await service.candidates('s-2', '')
  assert.deepEqual(standard.map(item => item.id), ['ISS-3'])
  const standardFiltered = await service.candidates('s-2', 'other')
  assert.deepEqual(standardFiltered.map(item => item.id), ['ISS-3'])

  assert.deepEqual(await service.candidates('missing', ''), [])
})
