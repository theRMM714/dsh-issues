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
    tables: { issues: makeTable(), counters: makeTable(), settings: makeTable(), executor_model: makeTable() },
    table(name) {
      return this.tables[name]
    },
  }
}

/** LLM seam stand-in: two providers, reasoning metadata for some models, one provider whose catalog fails. */
function fakeLlm() {
  const catalog = {
    deepseek: [
      { provider: 'deepseek', id: 'deepseek-chat', name: 'DeepSeek Chat' },
      { provider: 'deepseek', id: 'deepseek-reasoner', name: 'DeepSeek Reasoner' },
    ],
    other: [{ provider: 'other', id: 'o-1', name: 'One' }],
  }
  const efforts = {
    'deepseek/deepseek-chat': ['low', 'high'],
    'deepseek/deepseek-reasoner': ['high'],
  }
  return {
    listProviders: async () => [
      { id: 'deepseek', name: 'DeepSeek' },
      { id: 'other', name: 'Other' },
      { id: 'broken', name: 'Broken' },
    ],
    listModels: async (provider) => {
      if (catalog[provider] === undefined) throw new Error(`provider ${provider} unavailable`)
      return catalog[provider]
    },
    resolveModelInfo: async (provider, model) => {
      const list = efforts[`${provider}/${model}`]
      if (list === undefined) throw new Error(`unknown model ${provider}/${model}`)
      return {
        provider, id: model, name: model,
        reasoning: { efforts: list.map((id) => ({ id, name: id.toUpperCase() })), defaultEffort: list[list.length - 1] },
      }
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
    llm: fakeLlm(),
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
  assert.deepEqual(first.worklog, [])

  const second = await service.createIssue('s-2', {
    title: 'Second', topic: 'Topic two', status: 'planned', worklog: '  Work started  ',
  })
  assert.equal(second.id, 'ISS-2')
  assert.equal(second.workspaceId, 'ws-2')
  assert.deepEqual(second.worklog.map(entry => [entry.id, entry.text]), [['W-1', 'Work started']])
  assert.equal(second.worklog[0].createdAt, second.createdAt)
  assert.equal(second.worklog[0].updatedAt, second.updatedAt)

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
    plan: 'Do the thing', status: 'planned',
  }, 1)
  assert.equal(updated.revision, 2)
  assert.equal(updated.plan, 'Do the thing')
  assert.deepEqual(updated.worklog, [])
  assert.equal(updated.status, 'planned')

  await expectCode(service.updateIssue('s-1', created.id, { status: 'in_progress' }, 1), 'issues/conflict')
  await expectCode(service.updateIssue('s-1', created.id, { worklog: 'replaced' }, 2), 'issues/invalid')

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

test('executor model inherits until configured, is validated against the LLM catalog, and can be cleared', async () => {
  const { service } = setup()
  assert.equal(service.readExecutorModel(), null)

  await expectCode(service.setExecutorModel({ provider: 'deepseek', model: 'nope' }), 'issues/model-not-found')
  await expectCode(service.setExecutorModel({ provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'ultra' }), 'issues/model-effort-invalid')
  await expectCode(service.setExecutorModel({ provider: 'deepseek' }), 'issues/invalid')
  await expectCode(service.setExecutorModel({ provider: 'deepseek', model: 'deepseek-chat', extra: 1 }), 'issues/invalid')
  await expectCode(service.setExecutorModel('deepseek/deepseek-chat'), 'issues/invalid')
  assert.equal(service.readExecutorModel(), null)

  const withEffort = await service.setExecutorModel({ provider: 'deepseek', model: ' deepseek-chat ', reasoningEffort: 'high' })
  assert.deepEqual(withEffort, { executorModel: { provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' } })
  assert.deepEqual(service.readExecutorModel(), { provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' })

  const withoutEffort = await service.setExecutorModel({ provider: 'deepseek', model: 'deepseek-reasoner' })
  assert.deepEqual(withoutEffort, { executorModel: { provider: 'deepseek', model: 'deepseek-reasoner' } })
  assert.equal('reasoningEffort' in service.readExecutorModel(), false)

  const snapshot = await service.snapshot('s-1')
  assert.deepEqual(snapshot.settings.executorModel, { provider: 'deepseek', model: 'deepseek-reasoner' })
  assert.deepEqual(snapshot.models, [
    {
      provider: 'deepseek', providerName: 'DeepSeek', models: [
        { id: 'deepseek-chat', name: 'DeepSeek Chat', efforts: [{ id: 'low', name: 'LOW' }, { id: 'high', name: 'HIGH' }], defaultEffort: 'high' },
        { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner', efforts: [{ id: 'high', name: 'HIGH' }], defaultEffort: 'high' },
      ],
    },
    { provider: 'other', providerName: 'Other', models: [{ id: 'o-1', name: 'One' }] },
    { provider: 'broken', providerName: 'Broken', models: [], unavailable: true },
  ])

  assert.deepEqual(await service.setExecutorModel(null), { executorModel: null })
  assert.equal(service.readExecutorModel(), null)
  assert.equal((await service.snapshot('s-1')).settings.executorModel, null)
})

test('work-log entries are appended, edited, and deleted one at a time with revision checks', async () => {
  const { service } = setup()
  const created = await service.createIssue('s-1', { title: 'Entries', topic: 'Work log' })
  assert.deepEqual(created.worklog, [])

  const first = await service.addWorklogEntry('s-1', created.id, '  Surveyed themes  ', created.revision)
  assert.deepEqual(first.worklog.map(entry => [entry.id, entry.text]), [['W-1', 'Surveyed themes']])
  assert.equal(first.revision, 2)
  assert.equal(first.worklog[0].createdAt, first.updatedAt)

  const second = await service.addWorklogEntry('s-1', created.id, 'Implemented toggle')
  assert.deepEqual(second.worklog.map(entry => entry.id), ['W-1', 'W-2'])
  assert.equal(second.revision, 3)

  const edited = await service.updateWorklogEntry('s-1', created.id, 'W-1', 'Surveyed themes and tokens', second.revision)
  assert.deepEqual(
    edited.worklog.map(entry => [entry.id, entry.text]),
    [['W-1', 'Surveyed themes and tokens'], ['W-2', 'Implemented toggle']],
  )
  assert.equal(edited.worklog[0].createdAt, first.worklog[0].createdAt)
  assert.equal(edited.revision, 4)

  const deleted = await service.deleteWorklogEntry('s-1', created.id, 'W-2', edited.revision)
  assert.deepEqual(deleted.worklog.map(entry => entry.id), ['W-1'])
  assert.equal(deleted.revision, 5)

  // Entry ids are the lowest unused slot, so a freed id can be taken by a later entry.
  const third = await service.addWorklogEntry('s-1', created.id, 'Verified')
  assert.deepEqual(third.worklog.map(entry => entry.id), ['W-1', 'W-2'])

  await expectCode(service.addWorklogEntry('s-1', created.id, 'x', 1), 'issues/conflict')
  await expectCode(service.updateWorklogEntry('s-1', created.id, 'W-9', 'x'), 'issues/not-found')
  await expectCode(service.deleteWorklogEntry('s-1', created.id, 'W-9'), 'issues/not-found')
  await expectCode(service.addWorklogEntry('s-1', created.id, '  '), 'issues/invalid')
  await expectCode(service.addWorklogEntry('s-2', created.id, 'x'), 'issues/not-found')

  const snapshot = await service.snapshot('s-1')
  assert.deepEqual(snapshot.issues[0].worklog.map(entry => entry.id), ['W-1', 'W-2'])
})