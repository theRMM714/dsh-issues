import {
  DOMAIN_NAME,
  DOMAIN_VERSION,
  EXECUTOR_MODEL_KEY,
  EXECUTOR_PRESET_MAX,
  ISSUE_ID_MAX,
  ISSUE_STATUSES,
  ISSUE_TEXT_MAX,
  ISSUE_TITLE_MAX,
  MODEL_ROUTE_ID_MAX,
  REASONING_EFFORT_MAX,
} from './constants.js'

export {
  DEFAULT_EXECUTOR_PRESET,
  DOMAIN_NAME,
  DOMAIN_VERSION,
  EXECUTOR_MODEL_KEY,
  EXECUTOR_PRESET_MAX,
  ISSUE_ID_MAX,
  ISSUE_STATUSES,
  ISSUE_TEXT_MAX,
  ISSUE_TITLE_MAX,
  MODEL_ROUTE_ID_MAX,
  PRESET_ID,
  REASONING_EFFORT_MAX,
} from './constants.js'

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function expectObject(value, label, keys, optionalKeys = []) {
  if (!isPlainObject(value)) throw new TypeError(`${label} must be an object`)
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) throw new TypeError(`${label} has unknown field "${key}"`)
  }
  for (const key of keys) {
    if (optionalKeys.includes(key)) continue
    if (!(key in value)) throw new TypeError(`${label} is missing field "${key}"`)
  }
}

function expectString(value, label, min, max) {
  if (typeof value !== 'string' || value.length < min || value.length > max) {
    throw new TypeError(`${label} must be a string of ${min}-${max} characters`)
  }
}

function expectInteger(value, label, min) {
  if (!Number.isInteger(value) || value < min) {
    throw new TypeError(`${label} must be an integer >= ${min}`)
  }
}

/**
 * Validate one stored record. The storage domain's DomainSpec types its table
 * schema as a zod schema and calls `.parse()` at the durable boundary, so the
 * plugin supplies that minimal contract without a runtime dependency; the
 * draft-07 style `safeParse` shape is included for forward compatibility.
 * @param {(value: unknown) => void} validate Throws on any violation.
 * @returns {{ parse: (value: unknown) => unknown, safeParse: (value: unknown) => object }} Schema-like validator.
 */
function recordSchema(validate) {
  return {
    parse(value) {
      validate(value)
      return value
    },
    safeParse(value) {
      try {
        validate(value)
        return { success: true, data: value }
      } catch (error) {
        return { success: false, error }
      }
    },
  }
}

const ISSUE_KEYS = ['id', 'workspaceId', 'title', 'topic', 'plan', 'worklog', 'status', 'revision', 'createdAt', 'updatedAt']
const WORKLOG_ENTRY_KEYS = ['id', 'text', 'createdAt', 'updatedAt']

function validateIssue(value) {
  expectObject(value, 'issue', ISSUE_KEYS, ['worklog'])
  expectString(value.id, 'issue.id', 1, ISSUE_ID_MAX)
  expectString(value.workspaceId, 'issue.workspaceId', 1, 512)
  expectString(value.title, 'issue.title', 1, ISSUE_TITLE_MAX)
  expectString(value.topic, 'issue.topic', 0, ISSUE_TEXT_MAX)
  expectString(value.plan, 'issue.plan', 0, ISSUE_TEXT_MAX)
  if (!ISSUE_STATUSES.includes(value.status)) throw new TypeError('issue.status is not a known status')
  expectInteger(value.revision, 'issue.revision', 1)
  expectInteger(value.createdAt, 'issue.createdAt', 0)
  expectInteger(value.updatedAt, 'issue.updatedAt', 0)
}

/**
 * Read the work log as entries. A record without `worklog` (written before the
 * field existed) or a legacy plain-text work log (one string for the whole
 * issue) is normalized at this boundary so old records stay loadable without
 * a storage migration; the next write stores the entry form.
 * @param {unknown} value Stored `worklog` value.
 * @param {object} issue The owning record, used to date a legacy entry.
 * @returns {{ id: string, text: string, createdAt: number, updatedAt: number }[]} Entries in recorded order.
 */
function parseWorklogEntries(value, issue) {
  if (value === undefined) return []
  if (typeof value === 'string') {
    if (value.length === 0) return []
    return [{ id: 'W-1', text: value, createdAt: issue.createdAt, updatedAt: issue.updatedAt }]
  }
  if (!Array.isArray(value)) throw new TypeError('issue.worklog must be an array of entries')
  return value.map((entry) => {
    expectObject(entry, 'worklog entry', WORKLOG_ENTRY_KEYS)
    expectString(entry.id, 'worklog entry.id', 1, ISSUE_ID_MAX)
    if (!/^W-[1-9]\d*$/.test(entry.id)) throw new TypeError('worklog entry.id must have the form W-<n>')
    expectString(entry.text, 'worklog entry.text', 1, ISSUE_TEXT_MAX)
    expectInteger(entry.createdAt, 'worklog entry.createdAt', 0)
    expectInteger(entry.updatedAt, 'worklog entry.updatedAt', 0)
    return { ...entry }
  })
}

function parseIssue(value) {
  validateIssue(value)
  return { ...value, worklog: parseWorklogEntries(value.worklog, value) }
}

export const issueSchema = {
  parse: parseIssue,
  safeParse(value) {
    try {
      return { success: true, data: parseIssue(value) }
    } catch (error) {
      return { success: false, error }
    }
  },
}

const counterSchema = recordSchema((value) => {
  expectObject(value, 'counter', ['next'])
  expectInteger(value.next, 'counter.next', 1)
})

const settingSchema = recordSchema((value) => {
  expectObject(value, 'setting', ['value'])
  expectString(value.value, 'setting.value', 1, EXECUTOR_PRESET_MAX)
})

const executorModelSchema = recordSchema((value) => {
  expectObject(value, 'executorModel', ['provider', 'model', 'reasoningEffort'], ['reasoningEffort'])
  expectString(value.provider, 'executorModel.provider', 1, MODEL_ROUTE_ID_MAX)
  expectString(value.model, 'executorModel.model', 1, MODEL_ROUTE_ID_MAX)
  if ('reasoningEffort' in value) {
    expectString(value.reasoningEffort, 'executorModel.reasoningEffort', 1, REASONING_EFFORT_MAX)
  }
})

/**
 * Domain declaration handed to `ctx.storageDomain.open()`. The storage domain
 * validates every stored record at its boundary.
 */
export const DOMAIN_SPEC = {
  name: DOMAIN_NAME,
  version: DOMAIN_VERSION,
  tables: {
    issues: { valueSchema: issueSchema },
    counters: { valueSchema: counterSchema },
    settings: { valueSchema: settingSchema },
    executor_model: { valueSchema: executorModelSchema },
  },
}
