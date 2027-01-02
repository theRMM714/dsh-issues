import { IssuesError } from './errors.js'
import {
  EXECUTOR_PRESET_MAX,
  ISSUE_ID_MAX,
  ISSUE_STATUSES,
  ISSUE_TEXT_MAX,
  ISSUE_TITLE_MAX,
  MODEL_ROUTE_ID_MAX,
  REASONING_EFFORT_MAX,
} from './constants.js'

const PATCH_FIELDS = new Set(['title', 'topic', 'plan', 'status'])

function invalid(message) {
  return new IssuesError('issues/invalid', message)
}

/**
 * Normalize an issue title.
 * @param {unknown} value Raw title.
 * @returns {string} Trimmed title.
 */
export function normalizeTitle(value) {
  if (typeof value !== 'string') throw invalid('title must be a string')
  const title = value.trim()
  if (title.length === 0) throw invalid('title must not be empty')
  if (title.length > ISSUE_TITLE_MAX) throw invalid(`title must be at most ${ISSUE_TITLE_MAX} characters`)
  return title
}

/**
 * Normalize a long text field (topic, plan, or worklog).
 * @param {unknown} value Raw value.
 * @param {string} field Field name for the error message.
 * @param {{ required?: boolean }} [options] Whether an empty value is rejected.
 * @returns {string} Trimmed text.
 */
export function normalizeText(value, field, { required = false } = {}) {
  if (typeof value !== 'string') throw invalid(`${field} must be a string`)
  const text = value.trim()
  if (required && text.length === 0) throw invalid(`${field} must not be empty`)
  if (text.length > ISSUE_TEXT_MAX) throw invalid(`${field} must be at most ${ISSUE_TEXT_MAX} characters`)
  return text
}

/**
 * Validate an issue status.
 * @param {unknown} value Raw status.
 * @returns {string} Status id.
 */
export function normalizeStatus(value) {
  if (typeof value !== 'string' || !ISSUE_STATUSES.includes(value)) {
    throw invalid(`status must be one of: ${ISSUE_STATUSES.join(', ')}`)
  }
  return value
}

/**
 * Validate an issue id as supplied by a model or the panel.
 * @param {unknown} value Raw id, e.g. `ISS-3`.
 * @returns {string} Trimmed id.
 */
export function normalizeIssueId(value) {
  if (typeof value !== 'string') throw invalid('id must be a string')
  const id = value.trim()
  if (id.length === 0 || id.length > ISSUE_ID_MAX) throw invalid(`id must be 1-${ISSUE_ID_MAX} characters`)
  return id
}

/**
 * Validate and normalize an update patch. Unknown keys are rejected so a
 * typo never silently does nothing.
 * @param {unknown} patch Raw patch object.
 * @param {string[]} [allowedFields] Fields this caller may change.
 * @returns {Record<string, string>} Normalized patch with at least one field.
 */
export function normalizePatch(patch, allowedFields = [...PATCH_FIELDS]) {
  if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) throw invalid('patch must be an object')
  const allowed = new Set(allowedFields)
  const clean = {}
  for (const [key, value] of Object.entries(patch)) {
    if (!allowed.has(key)) throw invalid(`patch field "${key}" is not updatable`)
    if (value === undefined) continue
    if (key === 'title') clean.title = normalizeTitle(value)
    else if (key === 'topic') clean.topic = normalizeText(value, 'topic')
    else if (key === 'plan') clean.plan = normalizeText(value, 'plan')
    else if (key === 'status') clean.status = normalizeStatus(value)
  }
  if (Object.keys(clean).length === 0) throw invalid('at least one of title, topic, plan, or status is required')
  return clean
}

/**
 * Validate the text of one work-log entry.
 * @param {unknown} value Raw text.
 * @returns {string} Trimmed text.
 */
export function normalizeWorklogEntryText(value) {
  if (typeof value !== 'string') throw invalid('text must be a string')
  const text = value.trim()
  if (text.length === 0) throw invalid('text must not be empty')
  if (text.length > ISSUE_TEXT_MAX) throw invalid(`text must be at most ${ISSUE_TEXT_MAX} characters`)
  return text
}

/**
 * Validate a work-log entry id as supplied by a model or the panel.
 * @param {unknown} value Raw entry id, e.g. `W-3`.
 * @returns {string} Trimmed entry id.
 */
export function normalizeWorklogEntryId(value) {
  if (typeof value !== 'string') throw invalid('entryId must be a string')
  const id = value.trim()
  if (id.length === 0 || id.length > ISSUE_ID_MAX) throw invalid(`entryId must be 1-${ISSUE_ID_MAX} characters`)
  return id
}

/**
 * Validate an executor preset id.
 * @param {unknown} value Raw preset id.
 * @returns {string} Trimmed preset id.
 */
export function normalizeExecutorPresetId(value) {
  if (typeof value !== 'string') throw invalid('preset must be a string')
  const id = value.trim()
  if (id.length === 0) throw invalid('preset must not be empty')
  if (id.length > EXECUTOR_PRESET_MAX) throw invalid(`preset must be at most ${EXECUTOR_PRESET_MAX} characters`)
  return id
}

function normalizeRouteId(value, field) {
  if (typeof value !== 'string') throw invalid(`${field} must be a string`)
  const id = value.trim()
  if (id.length === 0) throw invalid(`${field} must not be empty`)
  if (id.length > MODEL_ROUTE_ID_MAX) throw invalid(`${field} must be at most ${MODEL_ROUTE_ID_MAX} characters`)
  return id
}

/**
 * Validate an executor model route as supplied by the panel.
 * @param {unknown} value Raw route `{ provider, model, reasoningEffort? }`.
 * @returns {{ provider: string, model: string, reasoningEffort?: string }} Normalized route.
 */
export function normalizeModelRoute(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw invalid('model must be an object')
  for (const key of Object.keys(value)) {
    if (!['provider', 'model', 'reasoningEffort'].includes(key)) throw invalid(`model field "${key}" is not accepted`)
  }
  const route = {
    provider: normalizeRouteId(value.provider, 'model.provider'),
    model: normalizeRouteId(value.model, 'model.model'),
  }
  if (value.reasoningEffort !== undefined) {
    const effort = normalizeRouteId(value.reasoningEffort, 'model.reasoningEffort')
    if (effort.length > REASONING_EFFORT_MAX) throw invalid(`model.reasoningEffort must be at most ${REASONING_EFFORT_MAX} characters`)
    route.reasoningEffort = effort
  }
  return route
}

/**
 * Validate an optional expected revision.
 * @param {unknown} value Raw revision.
 * @returns {number | undefined} Validated revision or undefined.
 */
export function normalizeExpectedRevision(value) {
  if (value === undefined) return undefined
  if (!Number.isInteger(value) || value < 1) throw invalid('revision must be a positive integer')
  return value
}
