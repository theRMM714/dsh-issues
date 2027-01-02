import { DOMAIN_SPEC } from './src/host/domain.js'
import { createIssuesService } from './src/host/service.js'
import { registerRpc } from './src/host/rpc.js'
import { registerReadTools } from './src/host/tools.js'

export const name = 'dsh-issues'
export const inject = ['storageDomain', 'workspaceRegistry', 'agentPresets', 'tools', 'llm']

/**
 * Open the issues storage domain once, expose `ctx.issues`, and mount the
 * `/dsh-issues` RPC channel used by the panel and the `@` source. The
 * read-only issue tools are registered here so every preset that inherits Host
 * tools sees them; write tools stay in the issues preset. The `llm` service
 * backs the executor model catalog and route validation.
 * @param ctx Host plugin context.
 */
export async function apply(ctx) {
  const domain = await ctx.storageDomain.open(DOMAIN_SPEC)
  ctx.effect(() => async () => {
    await domain.close()
  }, 'dsh-issues: storage domain')
  const service = createIssuesService(ctx, domain)
  ctx.effect(() => ctx.provide('issues', service), 'dsh-issues: issues service')
  registerRpc(ctx, service)
  registerReadTools(ctx)
}
