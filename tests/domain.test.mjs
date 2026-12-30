import test from 'node:test'
import assert from 'node:assert/strict'
import { DOMAIN_SPEC, issueSchema } from '../src/host/domain.js'

const validIssue = {
  id: 'ISS-1',
  workspaceId: 'ws-1',
  title: 'Dark mode',
  topic: 'Add a dark theme',
  plan: '',
  worklog: '',
  status: 'open',
  revision: 1,
  createdAt: 1,
  updatedAt: 1,
}

test('domain declares the three tables at version 1', () => {
  assert.equal(DOMAIN_SPEC.name, 'dsh_issues')
  assert.equal(DOMAIN_SPEC.version, 1)
  assert.deepEqual(Object.keys(DOMAIN_SPEC.tables).sort(), ['counters', 'issues', 'settings'])
  for (const table of Object.values(DOMAIN_SPEC.tables)) {
    assert.equal(typeof table.valueSchema.parse, 'function')
    assert.equal(typeof table.valueSchema.safeParse, 'function')
  }
})

test('issue schema accepts a complete record and returns it unchanged', () => {
  assert.deepEqual(issueSchema.parse(validIssue), validIssue)
  assert.deepEqual(issueSchema.safeParse(validIssue).success, true)
})

test('a stored issue without a work log is read with an empty work log', () => {
  const { worklog, ...legacy } = validIssue
  assert.deepEqual(issueSchema.parse(legacy), validIssue)
  assert.deepEqual(issueSchema.safeParse(legacy), { success: true, data: validIssue })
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
    { ...validIssue, worklog: 'x'.repeat(20001) },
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
})
