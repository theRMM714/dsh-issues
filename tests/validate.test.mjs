import test from 'node:test'
import assert from 'node:assert/strict'
import { IssuesError } from '../src/host/errors.js'
import {
  normalizeExpectedRevision,
  normalizeExecutorPresetId,
  normalizeIssueId,
  normalizePatch,
  normalizeStatus,
  normalizeText,
  normalizeTitle,
  normalizeWorklogEntryId,
  normalizeWorklogEntryText,
} from '../src/host/validate.js'

function assertIssuesError(fn, code) {
  try {
    fn()
  } catch (error) {
    assert.ok(error instanceof IssuesError, `expected IssuesError, got ${error}`)
    assert.equal(error.code, code)
    return
  }
  assert.fail('expected function to throw')
}

test('titles are trimmed and bounded', () => {
  assert.equal(normalizeTitle('  Hello  '), 'Hello')
  assertIssuesError(() => normalizeTitle(''), 'issues/invalid')
  assertIssuesError(() => normalizeTitle('   '), 'issues/invalid')
  assertIssuesError(() => normalizeTitle(123), 'issues/invalid')
  assertIssuesError(() => normalizeTitle('x'.repeat(201)), 'issues/invalid')
})

test('text fields can be empty unless required', () => {
  assert.equal(normalizeText('  plan  ', 'plan'), 'plan')
  assert.equal(normalizeText('', 'plan'), '')
  assert.equal(normalizeText('', 'worklog'), '')
  assertIssuesError(() => normalizeText('  ', 'topic', { required: true }), 'issues/invalid')
  assertIssuesError(() => normalizeText(undefined, 'topic'), 'issues/invalid')
})

test('statuses are restricted to the enum', () => {
  for (const status of ['open', 'planned', 'in_progress', 'done', 'dropped']) {
    assert.equal(normalizeStatus(status), status)
  }
  assertIssuesError(() => normalizeStatus('closed'), 'issues/invalid')
  assertIssuesError(() => normalizeStatus(undefined), 'issues/invalid')
})

test('issue ids are trimmed non-empty strings', () => {
  assert.equal(normalizeIssueId(' ISS-1 '), 'ISS-1')
  assertIssuesError(() => normalizeIssueId(''), 'issues/invalid')
  assertIssuesError(() => normalizeIssueId('x'.repeat(65)), 'issues/invalid')
})

test('patches reject unknown and empty updates', () => {
  assert.deepEqual(normalizePatch({ title: ' T ', status: 'planned' }), { title: 'T', status: 'planned' })
  assert.deepEqual(normalizePatch({ plan: '' }), { plan: '' })
  assertIssuesError(() => normalizePatch({}), 'issues/invalid')
  assertIssuesError(() => normalizePatch({ workspaceId: 'other' }), 'issues/invalid')
  assertIssuesError(() => normalizePatch({ status: 'nope' }), 'issues/invalid')
  // The work log is maintained entry by entry, never through the issue patch.
  assertIssuesError(() => normalizePatch({ worklog: 'Done' }), 'issues/invalid')
  assertIssuesError(() => normalizePatch(null), 'issues/invalid')
})

test('work-log entry text and ids validate', () => {
  assert.equal(normalizeWorklogEntryText('  Done  '), 'Done')
  assertIssuesError(() => normalizeWorklogEntryText(''), 'issues/invalid')
  assertIssuesError(() => normalizeWorklogEntryText(5), 'issues/invalid')
  assertIssuesError(() => normalizeWorklogEntryText('x'.repeat(20001)), 'issues/invalid')
  assert.equal(normalizeWorklogEntryId(' W-2 '), 'W-2')
  assertIssuesError(() => normalizeWorklogEntryId(''), 'issues/invalid')
  assertIssuesError(() => normalizeWorklogEntryId('x'.repeat(65)), 'issues/invalid')
})

test('executor preset ids and revisions validate', () => {
  assert.equal(normalizeExecutorPresetId(' standard '), 'standard')
  assertIssuesError(() => normalizeExecutorPresetId(''), 'issues/invalid')
  assert.equal(normalizeExpectedRevision(undefined), undefined)
  assert.equal(normalizeExpectedRevision(2), 2)
  assertIssuesError(() => normalizeExpectedRevision(0), 'issues/invalid')
  assertIssuesError(() => normalizeExpectedRevision(1.5), 'issues/invalid')
})
