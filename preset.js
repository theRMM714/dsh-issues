import { registerIssuesTools } from './src/preset/tools.js'
import { registerSubagentTool } from './src/preset/subagent.js'
import { registerPrompt } from './src/preset/prompt.js'

export const name = 'dsh-issues/preset'
export const inject = ['tools', 'systemPrompt', 'issues', 'subagents', 'agentPresets']

/**
 * Install the issue tools, the executor-preset-aware `subagent` tool, and the
 * discussion workflow prompt inside the issues preset scope.
 * @param ctx Preset plugin context.
 */
export function apply(ctx) {
  registerIssuesTools(ctx)
  registerSubagentTool(ctx)
  registerPrompt(ctx)
}
