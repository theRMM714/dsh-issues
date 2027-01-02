import test from 'node:test'
import assert from 'node:assert/strict'
import { DOMAIN_SPEC, issueSchema } from '../src/host/domain.js'

const validIssue = {
  id: 'ISS-1',
  workspaceId: 'ws-1',
  title: 'Dark mode',
  topic: 'Add a dark theme',
  plan: '',
  worklog: [],
  status: 'open',
  revision: 1,
  createdAt: 1,
  updatedAt: 1,
}

test('domain declares the four tables at version 1', () => {
  assert.equal(DOMAIN_SPEC.name, 'dsh_issues')
  assert.equal(DOMAIN_SPEC.version, 1)
  assert.deepEqual(Object.keys(DOMAIN_SPEC.tables).sort(), ['counters', 'executor_model', 'issues', 'settings'])
  // DSH storage rejects any other shape at open time (the whole plugin fails to activate).
  for (const name of [...Object.keys(DOMAIN_SPEC.tables), DOMAIN_SPEC.name]) {
    assert.match(name, /^[a-z][a-z0-9_]*$/, `storage identifier ${name} is lowercase snake_case`)
  }
  for (const table of Object.values(DOMAIN_SPEC.tables)) {
    assert.equal(typeof table.valueSchema.parse, 'function')
    assert.equal(typeof table.valueSchema.safeParse, 'function')
  }
})

test('issue schema accepts a complete record and returns it unchanged', () => {
  assert.deepEqual(issueSchema.parse(validIssue), validIssue)
  assert.deepEqual(issueSchema.safeParse(validIssue).success, true)
  const withEntries = {
    ...validIssue,
    worklog: [{ id: 'W-1', text: 'Surveyed themes', createdAt: 1, updatedAt: 2 }],
  }
  assert.deepEqual(issueSchema.parse(withEntries), withEntries)
  assert.deepEqual(issueSchema.safeParse(withEntries), { success: true, data: withEntries })
})

test('legacy work logs are read as entries without a storage migration', () => {
  const { worklog, ...legacy } = validIssue
  assert.deepEqual(issueSchema.parse(legacy), validIssue)
  assert.deepEqual(issueSchema.safeParse(legacy), { success: true, data: validIssue })

  // Issues written before entries existed stored one plain string; it becomes their first entry.
  const legacyText = { ...validIssue, worklog: 'Surveyed themes' }
  assert.deepEqual(issueSchema.parse(legacyText), {
    ...validIssue,
    worklog: [{ id: 'W-1', text: 'Surveyed themes', createdAt: 1, updatedAt: 1 }],
  })
  assert.deepEqual(issueSchema.parse({ ...validIssue, worklog: '' }), validIssue)
})

test('issue schema rejects unknown keys, missing fields, and out-of-range values', () => {
  const bad = [
    { ...validIssue, extra: true },
    { ...validIssue, title: '' },
    { ...validIssue, status: 'closed' },
    { ...validIssue, revision: 0 },
    { ...validIssue, createdAt: -1 },
    { ...validIssue, createdAt: 1.5 },
    { ...validIssue, topic: 'x'.repeat(20001) },
    { ...validIssue, worklog: 5 },
    { ...validIssue, worklog: [5] },
    { ...validIssue, worklog: [{ id: 'W-1', text: '', createdAt: 1, updatedAt: 1 }] },
    { ...validIssue, worklog: [{ id: 'w-1', text: 'x', createdAt: 1, updatedAt: 1 }] },
    { ...validIssue, worklog: [{ id: 'W-1', text: 'x', createdAt: 1 }] },
    { ...validIssue, worklog: [{ id: 'W-1', text: 'x'.repeat(20001), createdAt: 1, updatedAt: 1 }] },
  ]
  for (const value of bad) {
    assert.throws(() => issueSchema.parse(value), TypeError)
    assert.equal(issueSchema.safeParse(value).success, false)
  }
  const { topic, ...missing } = validIssue
  assert.throws(() => issueSchema.parse(missing), TypeError)
})

test('counter and setting tables validate their records', () => {
  const counters = DOMAIN_SPEC.tables.counters.valueSchema
  assert.deepEqual(counters.parse({ next: 2 }), { next: 2 })
  assert.throws(() => counters.parse({ next: 1.5 }), TypeError)
  assert.throws(() => counters.parse({ next: 2, extra: 1 }), TypeError)

  const settings = DOMAIN_SPEC.tables.settings.valueSchema
  assert.deepEqual(settings.parse({ value: 'standard' }), { value: 'standard' })
  assert.throws(() => settings.parse({ value: '' }), TypeError)
  assert.throws(() => settings.parse({}), TypeError)

  const executorModel = DOMAIN_SPEC.tables.executor_model.valueSchema
  assert.deepEqual(executorModel.parse({ provider: 'deepseek', model: 'deepseek-chat' }), { provider: 'deepseek', model: 'deepseek-chat' })
  assert.deepEqual(
    executorModel.parse({ provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' }),
    { provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' },
  )
  assert.throws(() => executorModel.parse({ provider: 'deepseek' }), TypeError)
  assert.throws(() => executorModel.parse({ provider: 'deepseek', model: '', reasoningEffort: 'high' }), TypeError)
  assert.throws(() => executorModel.parse({ provider: 'deepseek', model: 'deepseek-chat', effort: 'high' }), TypeError)
})
