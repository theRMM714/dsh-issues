import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function loadClient() {
  const source = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
  let spec
  const sandbox = {
    window: { __ModuleLoader__: { load(value) { spec = value } } },
  }
  // Evaluate in this realm so arrays/objects keep their prototypes; the
  // browser global is the only injected value.
  new Function('window', source)(sandbox.window)
  assert.ok(spec, 'client module registers with the module loader')
  assert.equal(spec.id, 'dsh-issues')
  const reactStub = {
    createElement: () => null,
    useCallback: () => null,
    useEffect: () => undefined,
    useId: () => 'test',
    useRef: () => ({ current: null }),
    useState: () => [null, () => undefined],
  }
  const module = spec.factory((name) => {
    if (name === 'react') return reactStub
    throw new Error(`unexpected require: ${name}`)
  })
  return module
}

function fakeContext(rpcImpl) {
  const state = {
    locales: [], tabs: [], slots: [], sources: [], rpcCalls: [],
  }
  const ctx = {
    locale: {
      register: (ns, dicts) => { state.locales.push({ ns, dicts }); return () => undefined },
      bind: (ns) => (key, params) => {
        const value = state.locales[0].dicts.en[key] ?? key
        return params ? value.replace(/\{(\w+)\}/g, (match, name) => name in params ? String(params[name]) : match) : value
      },
    },
    sidebarRightTabs: {
      register: (definition) => { state.tabs.push(definition); return () => undefined },
    },
    slots: {
      inject: (key, callback) => callback(),
      register: (options, component) => { state.slots.push({ key: options.name, options, component }); return () => undefined },
    },
    connection: {
      rpc: {
        call: async (channel, method, payload, signal) => {
          state.rpcCalls.push({ channel, method, payload, signal })
          return rpcImpl(channel, method, payload, signal)
        },
      },
    },
    inputTriggers: {
      registerSource: (source) => { state.sources.push(source); return () => undefined },
    },
    effect: (fn) => fn(),
    get(name) {
      if (name === 'connection') return ctx.connection
      if (name === 'inputTriggers') return ctx.inputTriggers
      return undefined
    },
  }
  return { ctx, state }
}

test('client applies locale, sidebar tab, guide entry, panel slot and one @ source', () => {
  const module = loadClient()
  const { ctx, state } = fakeContext(async () => ({ ok: true, value: [] }))
  module.apply(ctx)

  assert.equal(state.locales.length, 1)
  assert.equal(state.locales[0].ns, 'issues')
  assert.ok(state.locales[0].dicts.en.title)
  assert.ok(state.locales[0].dicts.zh.title)
  const en = state.locales[0].dicts.en
  const zh = state.locales[0].dicts.zh
  for (const key of [
    'back', 'issueWorklog', 'worklogHint', 'delete', 'deleteIssueAria', 'deleteConfirm',
    'worklogEmpty', 'worklogAdd', 'worklogEntryNew', 'worklogEntryText', 'worklogEntryEdit',
    'worklogEntryDeleteAria', 'worklogEntryDeleteConfirm', 'worklogEntryAdded', 'worklogEntrySaved', 'worklogEntryDeleted', 'worklogToggleAria',
    'deleting', 'deleted', 'deleteConflict', 'deleteFailed', 'cancel',
    'newIssue', 'createIssue', 'created', 'requiredHint',
    'modelSettings', 'modelSettingsHint', 'modelInherit', 'effortLabel', 'effortDefault', 'modelSaved',
    'modelUnavailable', 'modelUnavailableOption', 'noModels', 'errorModelNotFound', 'errorModelEffort',
    'discardLeave', 'discardReload', 'discardChanges', 'keepEditing',
    'errorNotFound', 'errorInvalid', 'errorRecursion', 'errorPresetNotFound',
  ]) {
    assert.ok(en[key], `missing en.${key}`)
    assert.ok(zh[key], `missing zh.${key}`)
  }
  assert.equal(en.issueWorklog, 'Work log')
  assert.equal(zh.issueWorklog, '工作记录')
  assert.equal(zh.back, '返回列表')
  assert.equal(zh.newIssue, '新建议题')
  assert.equal(zh.createIssue, '创建议题')
  assert.equal(zh.created, '议题已创建。')

  assert.equal(state.tabs.length, 1)
  const tab = state.tabs[0]
  assert.equal(tab.id, 'dsh-issues')
  assert.equal(tab.kind, 'issues')
  assert.equal(tab.guide.length, 1)
  assert.equal(tab.guide[0].title(), 'Issues')
  assert.equal(typeof tab.guide[0].icon, 'function')

  assert.equal(state.slots.length, 1)
  assert.equal(state.slots[0].key, 'sidebar.right.pane.tab')
  assert.equal(state.slots[0].options.key, 'dsh-issues')
  assert.equal(state.slots[0].options.locale, 'issues')
  assert.deepEqual(state.slots[0].options.inject('s-1').rpc instanceof Function, true)

  assert.equal(state.sources.length, 1)
  assert.equal(state.sources[0].trigger, '@')
  assert.equal(state.sources[0].name, 'issues')
})

test('@ candidates map RPC items and picks insert a plain text issue mention', async () => {
  const module = loadClient()
  const { ctx, state } = fakeContext(async (channel, method, payload) => {
    assert.equal(channel, '/dsh-issues')
    assert.equal(method, 'candidates')
    assert.deepEqual(payload, { sessionId: 's-1', query: 'da' })
    return {
      ok: true,
      value: [{ id: 'ISS-2', title: 'Dark mode', status: 'planned' }],
    }
  })
  module.apply(ctx)
  const source = state.sources[0]
  const signal = { aborted: false }

  const candidates = await source.candidates({ sessionId: 's-1' }, { query: 'da', signal })
  assert.deepEqual(candidates, [{
    name: 'ISS-2',
    label: 'Dark mode',
    description: 'Plan agreed',
    value: 'ISS-2',
  }])

  assert.deepEqual(source.onPick({
    action: 'pick', candidate: { value: 'ISS-2' },
  }), { text: '@issue:ISS-2 ' })
  assert.equal(source.onPick({ action: 'drill', candidate: { value: 'ISS-2' } }), undefined)
  assert.equal(source.onPick({ action: 'pick', candidate: {} }), undefined)
})

test('@ candidates stay empty when the Host denies or rejects the query', async () => {
  const module = loadClient()
  const { ctx, state } = fakeContext(async () => ({
    ok: false, error: { code: 'issues/forbidden', message: 'no' },
  }))
  module.apply(ctx)
  const source = state.sources[0]
  assert.deepEqual(await source.candidates({ sessionId: 's-1' }, { query: '' }), [])
})
