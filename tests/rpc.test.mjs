import test from 'node:test'
import assert from 'node:assert/strict'
import { IssuesError } from '../src/host/errors.js'
import { CHANNEL, dispatch, registerRpc } from '../src/host/rpc.js'

function fakeService() {
  const calls = []
  return {
    calls,
    createIssue: async (sessionId, input) => { calls.push(['createIssue', sessionId, input]); return { id: 'ISS-1' } },
    snapshot: async (sessionId) => { calls.push(['snapshot', sessionId]); return { workspace: null, issues: [] } },
    updateIssue: async (sessionId, id, patch, revision) => { calls.push(['updateIssue', sessionId, id, patch, revision]); return { id } },
    deleteIssue: async (sessionId, id, revision) => { calls.push(['deleteIssue', sessionId, id, revision]); return { id } },
    setExecutorPreset: async (preset) => { calls.push(['setExecutorPreset', preset]); return { executorPreset: preset } },
    setExecutorModel: async (route) => { calls.push(['setExecutorModel', route]); return { executorModel: route } },
    addWorklogEntry: async (sessionId, id, text, revision) => { calls.push(['addWorklogEntry', sessionId, id, text, revision]); return { id, worklog: [] } },
    updateWorklogEntry: async (sessionId, id, entryId, text, revision) => { calls.push(['updateWorklogEntry', sessionId, id, entryId, text, revision]); return { id, worklog: [] } },
    deleteWorklogEntry: async (sessionId, id, entryId, revision) => { calls.push(['deleteWorklogEntry', sessionId, id, entryId, revision]); return { id, worklog: [] } },
    candidates: async (sessionId, query) => { calls.push(['candidates', sessionId, query]); return [] },
  }
}

test('dispatch validates payloads and forwards to the service', async () => {
  const service = fakeService()
  assert.deepEqual(await dispatch(service, 'snapshot', { sessionId: 's-1' }), { workspace: null, issues: [] })
  assert.deepEqual(await dispatch(service, 'createIssue', { sessionId: 's-1', title: 'New issue', topic: 'Topic' }), { id: 'ISS-1' })
  assert.deepEqual(await dispatch(service, 'createIssue', {
    sessionId: 's-1', title: 'Full issue', topic: 'Topic', plan: 'Plan', worklog: 'Work', status: 'planned',
  }), { id: 'ISS-1' })
  assert.deepEqual(
    await dispatch(service, 'updateIssue', {
      sessionId: 's-1', id: 'ISS-1', patch: { title: 'T', status: 'planned' }, revision: 2,
    }),
    { id: 'ISS-1' },
  )
  assert.deepEqual(await dispatch(service, 'addWorklogEntry', { sessionId: 's-1', id: 'ISS-1', text: 'Work', revision: 3 }), { id: 'ISS-1', worklog: [] })
  assert.deepEqual(
    await dispatch(service, 'updateWorklogEntry', { sessionId: 's-1', id: 'ISS-1', entryId: 'W-1', text: 'Work done' }),
    { id: 'ISS-1', worklog: [] },
  )
  assert.deepEqual(await dispatch(service, 'deleteWorklogEntry', { sessionId: 's-1', id: 'ISS-1', entryId: 'W-1', revision: 4 }), { id: 'ISS-1', worklog: [] })
  assert.deepEqual(await dispatch(service, 'deleteIssue', { sessionId: 's-1', id: 'ISS-1', revision: 3 }), { id: 'ISS-1' })
  assert.deepEqual(await dispatch(service, 'deleteIssue', { sessionId: 's-1', id: 'ISS-1' }), { id: 'ISS-1' })
  assert.deepEqual(await dispatch(service, 'setExecutorPreset', { preset: 'writer' }), { executorPreset: 'writer' })
  assert.deepEqual(
    await dispatch(service, 'setExecutorModel', { provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' }),
    { executorModel: { provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' } },
  )
  assert.deepEqual(await dispatch(service, 'setExecutorModel', {}), { executorModel: null })
  assert.deepEqual(await dispatch(service, 'candidates', { sessionId: 's-1' }), [])
  assert.deepEqual(service.calls, [
    ['snapshot', 's-1'],
    ['createIssue', 's-1', { title: 'New issue', topic: 'Topic' }],
    ['createIssue', 's-1', { title: 'Full issue', topic: 'Topic', plan: 'Plan', worklog: 'Work', status: 'planned' }],
    ['updateIssue', 's-1', 'ISS-1', { title: 'T', status: 'planned' }, 2],
    ['addWorklogEntry', 's-1', 'ISS-1', 'Work', 3],
    ['updateWorklogEntry', 's-1', 'ISS-1', 'W-1', 'Work done', undefined],
    ['deleteWorklogEntry', 's-1', 'ISS-1', 'W-1', 4],
    ['deleteIssue', 's-1', 'ISS-1', 3],
    ['deleteIssue', 's-1', 'ISS-1', undefined],
    ['setExecutorPreset', 'writer'],
    ['setExecutorModel', { provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' }],
    ['setExecutorModel', null],
    ['candidates', 's-1', ''],
  ])
})

test('dispatch rejects malformed payloads and unknown methods', async () => {
  const service = fakeService()
  const cases = [
    ['snapshot', null],
    ['snapshot', {}],
    ['snapshot', { sessionId: 's-1', extra: 1 }],
    ['createIssue', { sessionId: 's-1', title: 'T' }],
    ['createIssue', { sessionId: 's-1', title: '', topic: 'X' }],
    ['createIssue', { sessionId: 's-1', title: 'T', topic: 'X', plan: 5 }],
    ['createIssue', { sessionId: 's-1', title: 'T', topic: 'X', worklog: 'x'.repeat(20001) }],
    ['createIssue', { sessionId: 's-1', title: 'T', topic: 'X', status: 'nope' }],
    ['createIssue', { sessionId: 's-1', title: 'T', topic: 'X', extra: 1 }],
    ['updateIssue', { sessionId: 's-1', id: 'ISS-1', patch: { workspaceId: 'ws-2' } }],
    ['updateIssue', { sessionId: 's-1', id: 'ISS-1', patch: { status: 'nope' } }],
    ['updateIssue', { sessionId: 's-1', id: 'ISS-1', patch: {}, revision: 0 }],
    ['updateIssue', { sessionId: 's-1', id: 'ISS-1', patch: { title: 5 } }],
    ['updateIssue', { sessionId: 's-1', id: 'ISS-1', patch: { worklog: 5 } }],
    ['updateIssue', { sessionId: 's-1', id: 'ISS-1', patch: { worklog: 'x'.repeat(20001) } }],
    ['updateIssue', { sessionId: 's-1', id: 'ISS-1', patch: { title: 'T' }, worklog: 'x' }],
    ['addWorklogEntry', { sessionId: 's-1', id: 'ISS-1', text: '' }],
    ['addWorklogEntry', { sessionId: 's-1', id: 'ISS-1', text: 'x'.repeat(20001) }],
    ['addWorklogEntry', { sessionId: 's-1', id: 'ISS-1', text: 'ok', extra: true }],
    ['updateWorklogEntry', { sessionId: 's-1', id: 'ISS-1', text: 'ok' }],
    ['deleteWorklogEntry', { sessionId: 's-1', id: 'ISS-1', entryId: '' }],
    ['deleteIssue', { sessionId: 's-1', patch: {} }],
    ['deleteIssue', { sessionId: 's-1', id: 'ISS-1', revision: 0 }],
    ['deleteIssue', { sessionId: 's-1', id: 'ISS-1', extra: true }],
    ['setExecutorPreset', { preset: '' }],
    ['setExecutorModel', { reasoningingEffort: 'high' }],
    ['setExecutorModel', { reasoningEffort: 'high' }],
    ['setExecutorModel', { provider: 'deepseek', extra: true }],
    ['candidates', { sessionId: 's-1', query: 5 }],
  ]
  for (const [method, payload] of cases) {
    await assert.rejects(dispatch(service, method, payload), (error) => {
      assert.ok(error instanceof IssuesError)
      assert.equal(error.code, 'issues/invalid')
      return true
    })
  }
  await assert.rejects(dispatch(service, 'removeAll', {}), (error) => error.code === 'issues/unknown-method')
  assert.deepEqual(service.calls, [])
})

test('the RPC handler enforces owner access and maps service errors', async () => {
  let handler
  const ctx = {
    inject(deps, fn) {
      assert.deepEqual(deps, ['connection', 'webServer'])
      fn({ connection: { rpc: { handle(channel, value) { assert.equal(channel, CHANNEL); handler = value } } } })
    },
    logger: { warn() {} },
  }
  const service = {
    snapshot: async () => { throw new IssuesError('issues/no-workspace', 'no workspace') },
    updateIssue: async () => { throw new Error('boom') },
    setExecutorPreset: async (preset) => ({ executorPreset: preset }),
    candidates: async () => [],
  }
  registerRpc(ctx, service)
  assert.equal(typeof handler, 'function')

  const signal = new AbortController().signal
  const forbidden = await handler('snapshot', { sessionId: 's-1' }, signal, { principal: { kind: 'guest' } })
  assert.equal(forbidden.ok, false)
  assert.equal(forbidden.error.code, 'issues/forbidden')

  const owner = { principal: { kind: 'owner' } }
  const missing = await handler('snapshot', { sessionId: 's-1' }, signal, owner)
  assert.deepEqual(missing, { ok: false, error: { code: 'issues/no-workspace', message: 'no workspace', details: {} } })

  const internal = await handler('updateIssue', {
    sessionId: 's-1', id: 'ISS-1', patch: { title: 'T' },
  }, signal, owner)
  assert.equal(internal.ok, false)
  assert.equal(internal.error.code, 'issues/internal')

  const ok = await handler('setExecutorPreset', { preset: 'writer' }, signal, owner)
  assert.deepEqual(ok, { ok: true, value: { executorPreset: 'writer' } })

  const bad = await handler('candidates', { sessionId: 's-1', query: 7 }, signal, owner)
  assert.equal(bad.ok, false)
  assert.equal(bad.error.code, 'issues/invalid')
})
