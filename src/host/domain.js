import {
  DOMAIN_NAME,
  DOMAIN_VERSION,
  EXECUTOR_PRESET_MAX,
  ISSUE_ID_MAX,
  ISSUE_STATUSES,
  ISSUE_TEXT_MAX,
  ISSUE_TITLE_MAX,
} from './constants.js'

export {
  DEFAULT_EXECUTOR_PRESET,
  DOMAIN_NAME,
  DOMAIN_VERSION,
  EXECUTOR_PRESET_MAX,
  ISSUE_ID_MAX,
  ISSUE_STATUSES,
  ISSUE_TEXT_MAX,
  ISSUE_TITLE_MAX,
  PRESET_ID,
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

function validateIssue(value) {
  // `worklog` was added after the first issues were stored; a record without
  // it is read as an empty work log instead of failing the whole domain.
  expectObject(value, 'issue', ISSUE_KEYS, ['worklog'])
  expectString(value.id, 'issue.id', 1, ISSUE_ID_MAX)
  expectString(value.workspaceId, 'issue.workspaceId', 1, 512)
  expectString(value.title, 'issue.title', 1, ISSUE_TITLE_MAX)
  expectString(value.topic, 'issue.topic', 0, ISSUE_TEXT_MAX)
  expectString(value.plan, 'issue.plan', 0, ISSUE_TEXT_MAX)
  if ('worklog' in value) expectString(value.worklog, 'issue.worklog', 0, ISSUE_TEXT_MAX)
  if (!ISSUE_STATUSES.includes(value.status)) throw new TypeError('issue.status is not a known status')
  expectInteger(value.revision, 'issue.revision', 1)
  expectInteger(value.createdAt, 'issue.createdAt', 0)
  expectInteger(value.updatedAt, 'issue.updatedAt', 0)
}

function parseIssue(value) {
  validateIssue(value)
  return 'worklog' in value ? value : { ...value, worklog: '' }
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
  },
}
