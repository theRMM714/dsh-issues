import { IssuesError } from './errors.js'
import {
  DEFAULT_EXECUTOR_PRESET,
  PRESET_ID,
  ISSUE_STATUSES,
} from './constants.js'
import {
  normalizeExpectedRevision,
  normalizeExecutorPresetId,
  normalizeIssueId,
  normalizePatch,
  normalizeStatus,
  normalizeText,
  normalizeTitle,
} from './validate.js'

const COUNTER_KEY = 'issues'
const EXECUTOR_KEY = 'executorPreset'
const CANDIDATE_LIMIT = 10

function issueIdFor(number) {
  return `ISS-${number}`
}

function byUpdatedDesc(a, b) {
  return b.updatedAt - a.updatedAt || b.id.localeCompare(a.id)
}

function workspaceInfo(workspace) {
  return { id: workspace.id, title: workspace.title }
}

/**
 * Create the issues service backed by the plugin's storage domain.
 * @param {object} ctx Host plugin context.
 * @param {object} domain Opened `dsh_issues` storage domain.
 */
export function createIssuesService(ctx, domain) {
  const issues = domain.table('issues')
  const counters = domain.table('counters')
  const settings = domain.table('settings')

  // Multi-step writes (counter + issue) and read-modify-write updates run one
  // at a time in this process; the domain itself serializes each record write.
  let tail = Promise.resolve()
  const serial = (job) => {
    const run = tail.then(job)
    tail = run.then(() => undefined, () => undefined)
    return run
  }

  const optional = (name) => ctx.get(name)

  const workspaceFor = async (sessionId) => {
    if (typeof sessionId !== 'string' || sessionId.length === 0) return undefined
    const registry = ctx.workspaceRegistry
    const direct = registry.resolveBySession(sessionId)
    if (direct !== undefined) return direct
    // A just-created live session may not be attached to its workspace yet;
    // fall back to the workspace whose main directory is the session directory.
    const agent = optional('agents')?.get(sessionId)
    if (agent === undefined) return undefined
    const directory = optional('workingDirectory')?.get(agent.session)
    if (typeof directory !== 'string' || directory.length === 0) return undefined
    try {
      return await registry.resolveByPath(directory)
    } catch {
      return undefined
    }
  }

  const requireWorkspace = async (sessionId) => {
    const workspace = await workspaceFor(sessionId)
    if (workspace === undefined) {
      throw new IssuesError(
        'issues/no-workspace',
        'This session is not attached to a workspace. Issues are bound to a workspace; open the session from a workspace and try again.',
      )
    }
    return workspace
  }

  const readAllForWorkspace = (workspaceId) =>
    [...issues.entries()]
      .map(([, value]) => value)
      .filter((value) => value.workspaceId === workspaceId)

  const listSorted = (workspaceId, status) =>
    readAllForWorkspace(workspaceId)
      .filter((value) => status === undefined || value.status === status)
      .sort(byUpdatedDesc)

  const findInWorkspace = async (sessionId, id) => {
    const workspace = await requireWorkspace(sessionId)
    const issue = issues.get(id)
    if (issue === undefined || issue.workspaceId !== workspace.id) {
      throw new IssuesError('issues/not-found', `Issue ${id} was not found in this workspace.`)
    }
    return { workspace, issue }
  }

  const readExecutorPreset = () =>
    settings.get(EXECUTOR_KEY)?.value ?? DEFAULT_EXECUTOR_PRESET

  const listPresets = async () => {
    try {
      const rows = await ctx.agentPresets.list()
      return rows
        .filter((row) => row.id !== PRESET_ID && row.broken === undefined)
        .map((row) => ({
          id: row.id,
          name: row.name ?? row.id,
          description: row.description ?? '',
        }))
    } catch {
      return []
    }
  }

  const isIssuesSession = (sessionId) => {
    const agent = optional('agents')?.get(sessionId)
    if (agent === undefined) return false
    const composed = ctx.agentPresets.composedPreset(agent.ctx)
    if (composed !== undefined) return composed === PRESET_ID
    return ctx.agentPresets.presetForSession(agent.session) === PRESET_ID
  }

  const service = {
    /** @param {string} sessionId @param {string} [status] */
    async listIssues(sessionId, status) {
      const workspace = await requireWorkspace(sessionId)
      const normalizedStatus = status === undefined ? undefined : normalizeStatus(status)
      return {
        workspace: workspaceInfo(workspace),
        issues: listSorted(workspace.id, normalizedStatus),
      }
    },

    /** @param {string} sessionId @param {string} id */
    async getIssue(sessionId, id) {
      const normalizedId = normalizeIssueId(id)
      const { issue } = await findInWorkspace(sessionId, normalizedId)
      return issue
    },

    /** @param {string} sessionId @param {object} input */
    async createIssue(sessionId, input) {
      const workspace = await requireWorkspace(sessionId)
      const source = typeof input === 'object' && input !== null ? input : {}
      const unknown = Object.keys(source).filter((key) => !['title', 'topic', 'plan', 'worklog', 'status'].includes(key))
      if (unknown.length > 0) throw new IssuesError('issues/invalid', `unknown field "${unknown[0]}"`)
      const title = normalizeTitle(source.title)
      const topic = normalizeText(source.topic, 'topic', { required: true })
      const plan = normalizeText(source.plan ?? '', 'plan')
      const worklog = normalizeText(source.worklog ?? '', 'worklog')
      const status = source.status === undefined ? 'open' : normalizeStatus(source.status)
      return serial(async () => {
        let next = counters.get(COUNTER_KEY)?.next ?? 1
        while (issues.get(issueIdFor(next)) !== undefined) next += 1
        const id = issueIdFor(next)
        const now = Date.now()
        const issue = {
          id,
          workspaceId: workspace.id,
          title,
          topic,
          plan,
          worklog,
          status,
          revision: 1,
          createdAt: now,
          updatedAt: now,
        }
        await counters.put(COUNTER_KEY, { next: next + 1 })
        await issues.put(id, issue)
        return issue
      })
    },

    /** @param {string} sessionId @param {string} id @param {object} patch @param {number} [revision] */
    async updateIssue(sessionId, id, patch, revision) {
      const normalizedId = normalizeIssueId(id)
      const expected = normalizeExpectedRevision(revision)
      const clean = normalizePatch(patch)
      return serial(async () => {
        const { issue: current } = await findInWorkspace(sessionId, normalizedId)
        if (expected !== undefined && expected !== current.revision) {
          throw new IssuesError(
            'issues/conflict',
            `Issue ${normalizedId} is at revision ${current.revision}, not ${expected}. Reload and try again.`,
          )
        }
        const updated = {
          ...current,
          ...clean,
          revision: current.revision + 1,
          updatedAt: Math.max(Date.now(), current.updatedAt),
        }
        await issues.put(normalizedId, updated)
        return updated
      })
    },

    /** @param {string} sessionId @param {string} id @param {number} [revision] */
    async deleteIssue(sessionId, id, revision) {
      const normalizedId = normalizeIssueId(id)
      const expected = normalizeExpectedRevision(revision)
      return serial(async () => {
        const { issue } = await findInWorkspace(sessionId, normalizedId)
        if (expected !== undefined && expected !== issue.revision) {
          throw new IssuesError(
            'issues/conflict',
            `Issue ${normalizedId} is at revision ${issue.revision}, not ${expected}. Reload and try again.`,
          )
        }
        await issues.delete(normalizedId)
        return { id: normalizedId }
      })
    },

    readExecutorPreset,

    /** @param {string} preset */
    async setExecutorPreset(preset) {
      const id = normalizeExecutorPresetId(preset)
      if (id === PRESET_ID) {
        throw new IssuesError(
          'issues/recursion',
          `The "${PRESET_ID}" preset cannot be the executor preset because it would recurse. Choose another preset.`,
        )
      }
      const rows = await ctx.agentPresets.list()
      const row = rows.find((candidate) => candidate.id === id)
      if (row === undefined) {
        throw new IssuesError('issues/preset-not-found', `Agent preset "${id}" does not exist.`)
      }
      if (row.broken !== undefined) {
        throw new IssuesError('issues/preset-not-found', `Agent preset "${id}" cannot be used: ${row.broken}`)
      }
      await settings.put(EXECUTOR_KEY, { value: id })
      return { executorPreset: id }
    },

    async listPresets() {
      return listPresets()
    },

    /** @param {string} sessionId */
    async snapshot(sessionId) {
      const workspace = await workspaceFor(sessionId)
      const presets = await listPresets()
      return {
        workspace: workspace === undefined ? null : workspaceInfo(workspace),
        issues: workspace === undefined ? [] : listSorted(workspace.id),
        settings: { executorPreset: readExecutorPreset() },
        presets,
      }
    },

    /** @param {string} sessionId @param {string} [query] */
    async candidates(sessionId, query = '') {
      if (!isIssuesSession(sessionId)) return []
      const workspace = await workspaceFor(sessionId)
      if (workspace === undefined) return []
      const needle = typeof query === 'string' ? query.trim().toLowerCase() : ''
      return readAllForWorkspace(workspace.id)
        .filter((issue) => needle === ''
          || issue.id.toLowerCase().includes(needle)
          || issue.title.toLowerCase().includes(needle))
        .sort(byUpdatedDesc)
        .slice(0, CANDIDATE_LIMIT)
        .map((issue) => ({ id: issue.id, title: issue.title, status: issue.status }))
    },

    isIssuesSession,
    workspaceFor,
  }
  return service
}

export { ISSUE_STATUSES }
