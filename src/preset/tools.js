import { ISSUE_STATUSES } from '../host/constants.js'
import {
  optionalEnum,
  optionalPositiveInteger,
  optionalString,
  requireAgentSession,
  requireString,
} from '../shared/args.js'
import { TEXT_OUTPUT, formatIssue } from '../shared/format.js'

const STATUS_DESCRIPTION =
  'Issue status: open (discussing or undecided), planned (plan agreed, not started), '
  + 'in_progress (executing), done (finished), or dropped (abandoned).'

/**
 * Register the write issue tools in the calling preset's scope. Only agents
 * composed with the issues preset see them.
 * @param {object} ctx Preset plugin context.
 */
export function registerWriteTools(ctx) {
  ctx.effect(() => ctx.tools.register({
    name: 'issues_create',
    description: 'Record a new issue in the current workspace: a topic the user and you are discussing, '
      + 'its agreed plan, its work log, and its execution status. Returns the created issue, including its id and revision.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        title: { type: 'string', description: 'Short issue title, 1-200 characters.' },
        topic: { type: 'string', description: 'What the issue is about: background, problem, and goal.' },
        plan: { type: 'string', description: 'Agreed approach or plan. Omit when not decided yet.' },
        worklog: { type: 'string', description: 'Text of the first work-log entry: what has actually been done so far. Omit for a new issue unless work already happened.' },
        status: { type: 'string', enum: [...ISSUE_STATUSES], description: `Initial status. Defaults to open. ${STATUS_DESCRIPTION}` },
      },
      required: ['title', 'topic'],
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      const sessionId = requireAgentSession(exec)
      const worklog = optionalString(args, 'worklog', { max: 20000 })
      const issue = await ctx.issues.createIssue(sessionId, {
        title: requireString(args, 'title', { max: 200 }),
        topic: requireString(args, 'topic', { max: 20000 }),
        plan: optionalString(args, 'plan', { max: 20000 }) ?? '',
        ...(worklog === undefined ? {} : { worklog }),
        status: optionalEnum(args, 'status', ISSUE_STATUSES),
      })
      return { content: formatIssue(issue) }
    },
  }), 'dsh-issues: tool issues_create')

  ctx.effect(() => ctx.tools.register({
    name: 'issues_update',
    description: 'Update an issue\'s title, topic, plan, or status in the current workspace. '
      + 'Pass the revision you last read so concurrent edits by the user are not overwritten. Returns the updated issue.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        id: { type: 'string', description: 'Issue id, for example ISS-3.' },
        title: { type: 'string', description: 'New short title, 1-200 characters.' },
        topic: { type: 'string', description: 'New issue description: background, problem, and goal.' },
        plan: { type: 'string', description: 'New agreed approach or plan. An empty string clears the plan.' },
        status: { type: 'string', enum: [...ISSUE_STATUSES], description: STATUS_DESCRIPTION },
        revision: { type: 'integer', description: 'Revision from the last issues_get or issues_create. Omit only when intentionally overwriting concurrent edits.' },
      },
      required: ['id'],
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      const sessionId = requireAgentSession(exec)
      const id = requireString(args, 'id')
      const patch = {}
      const title = optionalString(args, 'title', { max: 200 })
      if (title !== undefined) patch.title = title
      const topic = optionalString(args, 'topic', { max: 20000 })
      if (topic !== undefined) patch.topic = topic
      const plan = optionalString(args, 'plan', { max: 20000 })
      if (plan !== undefined) patch.plan = plan
      const status = optionalEnum(args, 'status', ISSUE_STATUSES)
      if (status !== undefined) patch.status = status
      if (Object.keys(patch).length === 0) {
        throw new Error('Invalid arguments: provide at least one of title, topic, plan, or status.')
      }
      const revision = optionalPositiveInteger(args, 'revision')
      const issue = await ctx.issues.updateIssue(sessionId, id, patch, revision)
      return { content: formatIssue(issue) }
    },
  }), 'dsh-issues: tool issues_update')

  /**
   * Shared execution for the three work-log entry tools: every call targets
   * one issue in the calling workspace and may carry the revision the model
   * last read, so a concurrent panel edit is reported instead of overwritten.
   * @param {object} exec Tool execution context.
   * @param {object} args Tool arguments.
   * @param {(sessionId: string, id: string, entryId: string | undefined, text: string | undefined, revision: number | undefined) => Promise<object>} run
   */
  async function runWorklogOp(exec, args, run) {
    const sessionId = requireAgentSession(exec)
    const id = requireString(args, 'id')
    const entryId = args.entryId === undefined ? undefined : requireString(args, 'entryId', { max: 64 })
    const text = optionalString(args, 'text', { max: 20000 })
    const revision = optionalPositiveInteger(args, 'revision')
    const issue = await run(sessionId, id, entryId, text, revision)
    return { content: formatIssue(issue) }
  }

  const REVISION_ARG = {
    type: 'integer',
    description: 'Revision from the last issues_get. Omit only when intentionally overwriting concurrent edits.',
  }
  const ENTRY_ID_ARG = {
    type: 'string',
    description: 'Work-log entry id, for example W-2, as returned by issues_get.',
  }

  ctx.effect(() => ctx.tools.register({
    name: 'issues_worklog_add',
    description: 'Append one entry to an issue\'s work log: what was actually done, changed, verified, or is still missing. '
      + 'Earlier entries are untouched. Returns the updated issue with the new entry id.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        id: { type: 'string', description: 'Issue id, for example ISS-3.' },
        text: { type: 'string', description: 'Entry text, 1-20000 characters. One fact per entry; do not restate earlier entries.' },
        revision: REVISION_ARG,
      },
      required: ['id', 'text'],
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      return runWorklogOp(exec, args, async (sessionId, id, _entryId, text, revision) => {
        if (text === undefined) throw new Error('Invalid arguments: "text" is required.')
        return ctx.issues.addWorklogEntry(sessionId, id, text, revision)
      })
    },
  }), 'dsh-issues: tool issues_worklog_add')

  ctx.effect(() => ctx.tools.register({
    name: 'issues_worklog_edit',
    description: 'Replace the text of one existing work-log entry, for example to fix a mistake in an entry you wrote. '
      + 'Other entries are untouched. Use issues_worklog_add to record new work instead of editing old entries.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        id: { type: 'string', description: 'Issue id, for example ISS-3.' },
        entryId: ENTRY_ID_ARG,
        text: { type: 'string', description: 'New text for the entry, 1-20000 characters.' },
        revision: REVISION_ARG,
      },
      required: ['id', 'entryId', 'text'],
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      return runWorklogOp(exec, args, async (sessionId, id, entryId, text, revision) => {
        if (entryId === undefined) throw new Error('Invalid arguments: "entryId" is required.')
        if (text === undefined) throw new Error('Invalid arguments: "text" is required.')
        return ctx.issues.updateWorklogEntry(sessionId, id, entryId, text, revision)
      })
    },
  }), 'dsh-issues: tool issues_worklog_edit')

  ctx.effect(() => ctx.tools.register({
    name: 'issues_worklog_delete',
    description: 'Delete one work-log entry, for example one that was recorded by mistake. Other entries are untouched. Confirm with the user before deleting an entry you did not write.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        id: { type: 'string', description: 'Issue id, for example ISS-3.' },
        entryId: ENTRY_ID_ARG,
        revision: REVISION_ARG,
      },
      required: ['id', 'entryId'],
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      return runWorklogOp(exec, args, async (sessionId, id, entryId, _text, revision) => {
        if (entryId === undefined) throw new Error('Invalid arguments: "entryId" is required.')
        return ctx.issues.deleteWorklogEntry(sessionId, id, entryId, revision)
      })
    },
  }), 'dsh-issues: tool issues_worklog_delete')
}
