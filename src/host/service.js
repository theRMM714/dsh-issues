import { IssuesError } from './errors.js'
import {
  DEFAULT_EXECUTOR_PRESET,
  EXECUTOR_MODEL_KEY,
  PRESET_ID,
  ISSUE_STATUSES,
} from './constants.js'
import {
  normalizeExpectedRevision,
  normalizeExecutorPresetId,
  normalizeIssueId,
  normalizeModelRoute,
  normalizePatch,
  normalizeStatus,
  normalizeText,
  normalizeTitle,
  normalizeWorklogEntryId,
  normalizeWorklogEntryText,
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
  const executorModel = domain.table('executor_model')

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

  /**
   * Open a serialized update: locate the issue, check the caller's expected
   * revision, and hand back a copy whose fields and entries may be mutated.
   * @param {string} sessionId
   * @param {string} id Issue id.
   * @param {number | undefined} expected Revision the caller read, if any.
   */
  const openUpdate = async (sessionId, id, expected) => {
    const { issue: current } = await findInWorkspace(sessionId, id)
    if (expected !== undefined && expected !== current.revision) {
      throw new IssuesError(
        'issues/conflict',
        `Issue ${id} is at revision ${current.revision}, not ${expected}. Reload and try again.`,
      )
    }
    return { ...current, worklog: current.worklog.map((entry) => ({ ...entry })) }
  }

  /** Bump the revision and timestamp and persist the mutated copy. */
  const commit = async (issue) => {
    const updated = {
      ...issue,
      revision: issue.revision + 1,
      updatedAt: Math.max(Date.now(), issue.updatedAt),
    }
    await issues.put(issue.id, updated)
    return updated
  }

  /** Lowest unused work-log entry id within the issue (W-1, W-2, ...). */
  const nextWorklogEntryId = (entries) => {
    const used = new Set(entries.map((entry) => entry.id))
    let n = 1
    while (used.has(`W-${n}`)) n += 1
    return `W-${n}`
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

  /** The configured executor model route, or null when subagents inherit the delegating agent's model. */
  const readExecutorModel = () => {
    const record = executorModel.get(EXECUTOR_MODEL_KEY)
    return record === undefined ? null : { ...record }
  }

  /**
   * Resolve one model route against the live LLM adapters so a typo or a route
   * no adapter advertises is refused before it is stored.
   * @param {object} route Normalized `{ provider, model, reasoningEffort? }`.
   */
  const assertRouteAvailable = async (route) => {
    let info
    try {
      info = await ctx.llm.resolveModelInfo(route.provider, route.model)
    } catch (error) {
      throw new IssuesError(
        'issues/model-not-found',
        `Model "${route.model}" of provider "${route.provider}" is not available: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
    if (route.reasoningEffort === undefined) return
    const efforts = info?.reasoning?.efforts ?? []
    if (!efforts.some((effort) => effort.id === route.reasoningEffort)) {
      throw new IssuesError(
        'issues/model-effort-invalid',
        `Model "${route.model}" does not support reasoning effort "${route.reasoningEffort}".`,
      )
    }
  }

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
      const worklog = source.worklog === undefined
        ? []
        : [{ id: 'W-1', text: normalizeWorklogEntryText(source.worklog), createdAt: 0, updatedAt: 0 }]
      const status = source.status === undefined ? 'open' : normalizeStatus(source.status)
      return serial(async () => {
        let next = counters.get(COUNTER_KEY)?.next ?? 1
        while (issues.get(issueIdFor(next)) !== undefined) next += 1
        const id = issueIdFor(next)
        const now = Date.now()
        for (const entry of worklog) {
          entry.createdAt = now
          entry.updatedAt = now
        }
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
        return commit({ ...await openUpdate(sessionId, normalizedId, expected), ...clean })
      })
    },

    /**
     * Append one work-log entry.
     * @param {string} sessionId @param {string} id @param {string} text @param {number} [revision]
     */
    async addWorklogEntry(sessionId, id, text, revision) {
      const normalizedId = normalizeIssueId(id)
      const expected = normalizeExpectedRevision(revision)
      const body = normalizeWorklogEntryText(text)
      return serial(async () => {
        const draft = await openUpdate(sessionId, normalizedId, expected)
        const now = Date.now()
        draft.worklog.push({ id: nextWorklogEntryId(draft.worklog), text: body, createdAt: now, updatedAt: now })
        return commit(draft)
      })
    },

    /**
     * Replace the text of one work-log entry; the entry keeps its id and creation time.
     * @param {string} sessionId @param {string} id @param {string} entryId @param {string} text @param {number} [revision]
     */
    async updateWorklogEntry(sessionId, id, entryId, text, revision) {
      const normalizedId = normalizeIssueId(id)
      const normalizedEntryId = normalizeWorklogEntryId(entryId)
      const expected = normalizeExpectedRevision(revision)
      const body = normalizeWorklogEntryText(text)
      return serial(async () => {
        const draft = await openUpdate(sessionId, normalizedId, expected)
        const entry = draft.worklog.find((candidate) => candidate.id === normalizedEntryId)
        if (entry === undefined) {
          throw new IssuesError('issues/not-found', `Work log entry ${normalizedEntryId} was not found in issue ${normalizedId}.`)
        }
        entry.text = body
        entry.updatedAt = Date.now()
        return commit(draft)
      })
    },

    /**
     * Remove one work-log entry; later entries may take over its id.
     * @param {string} sessionId @param {string} id @param {string} entryId @param {number} [revision]
     */
    async deleteWorklogEntry(sessionId, id, entryId, revision) {
      const normalizedId = normalizeIssueId(id)
      const normalizedEntryId = normalizeWorklogEntryId(entryId)
      const expected = normalizeExpectedRevision(revision)
      return serial(async () => {
        const draft = await openUpdate(sessionId, normalizedId, expected)
        const remaining = draft.worklog.filter((entry) => entry.id !== normalizedEntryId)
        if (remaining.length === draft.worklog.length) {
          throw new IssuesError('issues/not-found', `Work log entry ${normalizedEntryId} was not found in issue ${normalizedId}.`)
        }
        draft.worklog = remaining
        return commit(draft)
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

    readExecutorModel,

    /**
     * Store the executor model route, or clear it so subagents inherit the delegating agent's model.
     * @param {object | null} route `{ provider, model, reasoningEffort? }` or null to inherit.
     */
    async setExecutorModel(route) {
      if (route === null) {
        await executorModel.delete(EXECUTOR_MODEL_KEY)
        return { executorModel: null }
      }
      const clean = normalizeModelRoute(route)
      await assertRouteAvailable(clean)
      await executorModel.put(EXECUTOR_MODEL_KEY, clean)
      return { executorModel: { ...clean } }
    },

    /**
     * Model catalog the panel offers: every provider with a registered adapter, its advertised
     * models, and the reasoning efforts each model's adapter declares. A provider whose catalog
     * fails to load is reported without models instead of hiding the others.
     */
    async listExecutorModels() {
      let providers
      try {
        providers = await ctx.llm.listProviders()
      } catch {
        return []
      }
      return Promise.all(providers.map(async (provider) => {
        const group = { provider: provider.id, providerName: provider.name ?? provider.id, models: [] }
        try {
          const models = await ctx.llm.listModels(provider.id)
          group.models = await Promise.all(models.map(async (model) => {
            const entry = { id: model.id, name: model.name ?? model.id }
            try {
              const info = await ctx.llm.resolveModelInfo(provider.id, model.id)
              const efforts = (info?.reasoning?.efforts ?? [])
                .map((effort) => ({ id: effort.id, name: effort.name ?? effort.id }))
              if (efforts.length > 0) {
                entry.efforts = efforts
                if (info.reasoning.defaultEffort !== undefined) entry.defaultEffort = info.reasoning.defaultEffort
              }
            } catch {
              // A model whose metadata cannot be resolved is still listed, without effort choices.
            }
            return entry
          }))
        } catch {
          group.unavailable = true
        }
        return group
      }))
    },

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
      const [workspace, presets, models] = await Promise.all([
        workspaceFor(sessionId), listPresets(), service.listExecutorModels(),
      ])
      return {
        workspace: workspace === undefined ? null : workspaceInfo(workspace),
        issues: workspace === undefined ? [] : listSorted(workspace.id),
        settings: { executorPreset: readExecutorPreset(), executorModel: readExecutorModel() },
        presets,
        models,
      }
    },

    /** @param {string} sessionId @param {string} [query] */
    async candidates(sessionId, query = '') {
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

    workspaceFor,
  }
  return service
}

export { ISSUE_STATUSES }
