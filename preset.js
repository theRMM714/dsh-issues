import { registerWriteTools } from './src/preset/tools.js'
import { registerSubagentTool } from './src/preset/subagent.js'
import { registerPrompt } from './src/preset/prompt.js'

export const name = 'dsh-issues/preset'
export const inject = ['tools', 'systemPrompt', 'issues', 'subagents', 'agentPresets']

/**
 * Install the issue write tools, the executor-preset-aware `subagent` tool,
 * and the discussion workflow prompt inside the issues preset scope. The
 * read-only issue tools come from the Host plugin.
 * @param ctx Preset plugin context.
 */
export function apply(ctx) {
  registerWriteTools(ctx)
  registerSubagentTool(ctx)
  registerPrompt(ctx)
}
