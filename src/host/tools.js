import { ISSUE_STATUSES } from './constants.js'
import { optionalEnum, requireAgentSession, requireString } from '../shared/args.js'
import { TEXT_OUTPUT, formatIssue, formatList } from '../shared/format.js'

/**
 * Register the read-only issue tools in the Host plugin's scope so that every
 * preset inheriting Host tools sees them, unless its allow/restrict list hides
 * them. Writes stay in the issues preset.
 * @param {object} ctx Host plugin context.
 */
export function registerReadTools(ctx) {
  ctx.effect(() => ctx.tools.register({
    name: 'issues_get',
    description: 'Read one issue in the current workspace by id. Use this when the user mentions '
      + '`@issue:<id>` or a task references an issue.',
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
}
