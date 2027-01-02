import { PRESET_ID } from '../host/constants.js'
import { requireString } from '../shared/args.js'

const TOOL_NAME = 'subagent'

function requireDescription(args) {
  const value = requireString(args, 'description')
  if (value.trim().length === 0) throw new Error('Invalid arguments: "description" must not be empty.')
  return value
}

function requirePrompt(args) {
  const value = requireString(args, 'prompt')
  if (value.trim().length === 0) throw new Error('Invalid arguments: "prompt" must not be empty.')
  return value
}

function optionalName(args) {
  if (args?.name === undefined) return undefined
  const value = requireString(args, 'name')
  return value.trim().length === 0 ? undefined : value
}

/**
 * Register the issue preset's delegation tool. It mirrors the built-in spawn
 * `subagent` tool but reads the user-configured executor preset and model
 * route at call time, so the child never inherits the issues preset, runs on
 * the configured model when one is set, and the user can change the executor
 * without editing the preset declaration. Without a model route the child
 * inherits the delegating agent's model.
 * @param {object} ctx Preset plugin context.
 */
export function registerSubagentTool(ctx) {
  ctx.effect(() => ctx.tools.register({
    name: TOOL_NAME,
    host: 'independent',
    description: 'Delegate a self-contained task to a subagent (a separate agent that works in its own context) '
      + 'to offload implementation, investigation, or verification so it does not consume this conversation\'s '
      + 'context. The subagent runs with the executor preset and model the user configured for issues; '
      + 'you cannot choose them. '
      + 'The subagent returns its result, not its intermediate steps. This tool starts an independently managed '
      + 'subagent and immediately returns its name. If you are still online when it finishes, the runtime '
      + 'automatically delivers its completion notice. The notice includes the final answer unless the child sent '
      + 'you a message just before finishing. Use `send_message` to steer it while running or continue its '
      + 'conversation after it finishes.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        description: {
          type: 'string',
          description: 'A short (3-5 word) description of the delegated task, for display. '
            + "Use the language of the user's current request.",
        },
        name: {
          type: 'string',
          description: 'Optional short name for the subagent, unique among the subagents you create: lower-case '
            + 'letters, digits, and hyphens, starting with a letter, at most 32 characters; lead is reserved for '
            + 'the root agent. Omitted names default to agent-1, agent-2, and so on.',
        },
        prompt: {
          type: 'string',
          description: 'The complete, self-contained task for the subagent. It does not share this '
            + 'conversation\'s context, so include everything it needs.',
        },
      },
      required: ['description', 'prompt'],
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          kind: { type: 'string', const: 'activation' },
          name: { type: 'string' },
        },
        required: ['kind', 'name'],
      },
      render: (_args, value) => [{ type: 'text', text: `started subagent ${value.name}` }],
      presentationMeta: (_args, value) => ({ kind: value.kind, name: value.name }),
    },
    guidance: {
      section: 'tool:subagent',
      order: 'TOOL_SUBAGENT',
      retirement: 'The subagent delegation tools are no longer available. Their instructions no longer apply.',
      text: (available) => `Start independent delegations with ${available.map(name => `\`${name}\``).join(' or ')} together in one assistant message and continue useful work while they run. The concurrency limit of all the subagents is ${ctx.subagents.maxActiveSubagents}. When only waiting for their results remains, end your turn instead of sleeping or polling; the next result starts a new turn. Collect the subagent results required to complete the task before giving the user a final answer.\n\nBash, formatters, code generators, and scripts can overwrite concurrent edits without conflict detection; coordinate their changes explicitly. The agent integrating the work must review the final diff and run relevant tests.`,
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const parent = exec?.agent
      if (parent === undefined) throw new Error('subagent tool requires a calling agent.')
      const description = requireDescription(args)
      const prompt = requirePrompt(args)
      const name = optionalName(args)
      const executor = ctx.issues.readExecutorPreset()
      if (executor === PRESET_ID) {
        throw new Error(`The configured executor preset is "${PRESET_ID}", which would recurse. `
          + 'Ask the user to choose another executor preset in the Issues panel settings.')
      }
      const rows = await ctx.agentPresets.list()
      const row = rows.find(candidate => candidate.id === executor)
      if (row === undefined || row.broken !== undefined) {
        const reason = row === undefined ? 'it does not exist' : row.broken
        throw new Error(`The configured executor preset "${executor}" is not available (${reason}). `
          + 'Ask the user to choose another executor preset in the Issues panel settings.')
      }
      exec.signal?.throwIfAborted?.()
      const maxDepth = typeof ctx.subagents.resolveMaxDepth === 'function'
        ? ctx.subagents.resolveMaxDepth(undefined)
        : undefined
      const model = ctx.issues.readExecutorModel()
      const agentOptions = model === null
        ? undefined
        : {
          provider: model.provider,
          model: model.model,
          ...(model.reasoningEffort === undefined ? {} : { reasoningEffort: model.reasoningEffort }),
        }
      const started = await ctx.subagents.startActivation({
        provider: 'spawn',
        label: description,
        ...(name === undefined ? {} : { name }),
        prompt: [{ type: 'text', text: prompt }],
        parent,
        agentPreset: executor,
        ...(agentOptions === undefined ? {} : { agentOptions }),
        ...(maxDepth === undefined ? {} : { maxDepth }),
        signal: exec.signal,
        delivery: 'parent',
      })
      return { kind: 'activation', name: started.name }
    },
  }), 'dsh-issues: subagent delegation tool')
}
