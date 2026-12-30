import { ISSUE_STATUSES } from '../host/constants.js'
import {
  optionalEnum,
  optionalPositiveInteger,
  optionalString,
  requireAgentSession,
  requireString,
} from './args.js'

const STATUS_DESCRIPTION =
  'Issue status: open (discussing or undecided), planned (plan agreed, not started), '
  + 'in_progress (executing), done (finished), or dropped (abandoned).'

/** Canonical text output shared by the issue tools. */
const TEXT_OUTPUT = {
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: { content: { type: 'string' } },
    required: ['content'],
  },
  render: (_args, value) => [{ type: 'text', text: String(value?.content ?? '') }],
}

function formatIssue(issue) {
  return JSON.stringify(issue, null, 2)
}

function formatList(workspace, issues) {
  if (issues.length === 0) return `No issues in workspace "${workspace.title}".`
  const lines = issues.map(issue =>
    `${issue.id} [${issue.status}] rev ${issue.revision} — ${issue.title}`)
  return `Issues in workspace "${workspace.title}" (${issues.length}):\n${lines.join('\n')}`
}

/**
 * Register the four issue tools in the calling preset's scope. Only agents
 * composed with the issues preset see them.
 * @param {object} ctx Preset plugin context.
 */
export function registerIssuesTools(ctx) {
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
        worklog: { type: 'string', description: 'Work log: what has actually been done so far. Omit for a new issue unless work already happened.' },
        status: { type: 'string', enum: [...ISSUE_STATUSES], description: `Initial status. Defaults to open. ${STATUS_DESCRIPTION}` },
      },
      required: ['title', 'topic'],
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      const sessionId = requireAgentSession(exec)
      const issue = await ctx.issues.createIssue(sessionId, {
        title: requireString(args, 'title', { max: 200 }),
        topic: requireString(args, 'topic', { max: 20000 }),
        plan: optionalString(args, 'plan', { max: 20000 }) ?? '',
        worklog: optionalString(args, 'worklog', { max: 20000 }) ?? '',
        status: optionalEnum(args, 'status', ISSUE_STATUSES),
      })
      return { content: formatIssue(issue) }
    },
  }), 'dsh-issues: tool issues_create')

  ctx.effect(() => ctx.tools.register({
    name: 'issues_list',
    description: 'List issues in the current workspace, most recently updated first. '
      + 'Returns one line per issue with id, status, revision, and title.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        status: { type: 'string', enum: [...ISSUE_STATUSES], description: 'Only list issues with this status.' },
      },
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      const sessionId = requireAgentSession(exec)
      const status = optionalEnum(args, 'status', ISSUE_STATUSES)
      const { workspace, issues } = await ctx.issues.listIssues(sessionId, status)
      return { content: formatList(workspace, issues) }
    },
  }), 'dsh-issues: tool issues_list')

  ctx.effect(() => ctx.tools.register({
    name: 'issues_get',
    description: 'Read one issue in the current workspace by id. Call this when the user mentions '
      + '`@issue:<id>` or before updating an issue, then use the returned revision for issues_update.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        id: { type: 'string', description: 'Issue id, for example ISS-3.' },
      },
      required: ['id'],
    },
    output: TEXT_OUTPUT,
    async execute(args, exec) {
      const sessionId = requireAgentSession(exec)
      const issue = await ctx.issues.getIssue(sessionId, requireString(args, 'id'))
      return { content: formatIssue(issue) }
    },
  }), 'dsh-issues: tool issues_get')

  ctx.effect(() => ctx.tools.register({
    name: 'issues_update',
    description: 'Update an issue\'s title, topic, plan, work log, or status in the current workspace. '
      + 'Pass the revision you last read so concurrent edits by the user are not overwritten. Returns the updated issue.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        id: { type: 'string', description: 'Issue id, for example ISS-3.' },
        title: { type: 'string', description: 'New short title, 1-200 characters.' },
        topic: { type: 'string', description: 'New issue description: background, problem, and goal.' },
        plan: { type: 'string', description: 'New agreed approach or plan. An empty string clears the plan.' },
        worklog: { type: 'string', description: 'New work log text. To record progress, read the current work log first and append a new entry instead of replacing the history; an empty string clears it.' },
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
      const worklog = optionalString(args, 'worklog', { max: 20000 })
      if (worklog !== undefined) patch.worklog = worklog
      const status = optionalEnum(args, 'status', ISSUE_STATUSES)
      if (status !== undefined) patch.status = status
      if (Object.keys(patch).length === 0) {
        throw new Error('Invalid arguments: provide at least one of title, topic, plan, worklog, or status.')
      }
      const revision = optionalPositiveInteger(args, 'revision')
      const issue = await ctx.issues.updateIssue(sessionId, id, patch, revision)
      return { content: formatIssue(issue) }
    },
  }), 'dsh-issues: tool issues_update')
}
