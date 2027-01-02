/** Storage domain owned by dsh-issues. */
export const DOMAIN_NAME = 'dsh_issues'
export const DOMAIN_VERSION = 1

/** Preset id declared by this bundle. */
export const PRESET_ID = 'issues'
/** Executor preset used until the user chooses another one. */
export const DEFAULT_EXECUTOR_PRESET = 'standard'
/** Storage key of the single executor model route record; absent means inherit the delegating agent. */
export const EXECUTOR_MODEL_KEY = 'current'

export const ISSUE_STATUSES = Object.freeze(['open', 'planned', 'in_progress', 'done', 'dropped'])
export const ISSUE_TITLE_MAX = 200
export const ISSUE_TEXT_MAX = 20000
export const ISSUE_ID_MAX = 64
export const EXECUTOR_PRESET_MAX = 200
export const MODEL_ROUTE_ID_MAX = 200
export const REASONING_EFFORT_MAX = 64
