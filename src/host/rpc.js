import { IssuesError } from './errors.js'
import { ISSUE_ID_MAX, ISSUE_STATUSES, ISSUE_TEXT_MAX, ISSUE_TITLE_MAX } from './constants.js'

/** Authenticated RPC channel between the issues panel / `@` source and the Host. */
export const CHANNEL = '/dsh-issues'

function invalid(message) {
  return new IssuesError('issues/invalid', message)
}

function expectPayload(payload, allowedKeys) {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    throw invalid('The request payload must be an object.')
  }
  for (const key of Object.keys(payload)) {
    if (!allowedKeys.includes(key)) throw invalid(`Unknown field "${key}".`)
  }
  return payload
}

function expectSessionId(payload) {
  if (typeof payload.sessionId !== 'string' || payload.sessionId.length < 1 || payload.sessionId.length > 512) {
    throw invalid('sessionId must be a non-empty string.')
  }
  return payload.sessionId
}

function expectIssueId(payload) {
  if (typeof payload.id !== 'string' || payload.id.length < 1 || payload.id.length > ISSUE_ID_MAX) {
    throw invalid('id must be a non-empty string.')
  }
  return payload.id
}

function expectEntryId(payload) {
  if (typeof payload.entryId !== 'string' || payload.entryId.length < 1 || payload.entryId.length > ISSUE_ID_MAX) {
    throw invalid('entryId must be a non-empty string.')
  }
  return payload.entryId
}

function expectRevision(payload) {
  if (payload.revision !== undefined && (!Number.isInteger(payload.revision) || payload.revision < 1)) {
    throw invalid('revision must be a positive integer.')
  }
  return payload.revision
}

function expectPatch(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw invalid('patch must be an object.')
  }
  const allowed = ['title', 'topic', 'plan', 'status']
  for (const [key, field] of Object.entries(value)) {
    if (!allowed.includes(key)) throw invalid(`patch field "${key}" is not updatable.`)
    if (field === undefined) continue
    if (typeof field !== 'string') throw invalid(`patch.${key} must be a string.`)
  }
  if (typeof value.title === 'string' && value.title.length > ISSUE_TITLE_MAX) {
    throw invalid(`patch.title must be at most ${ISSUE_TITLE_MAX} characters.`)
  }
  if (typeof value.topic === 'string' && value.topic.length > ISSUE_TEXT_MAX) {
    throw invalid(`patch.topic must be at most ${ISSUE_TEXT_MAX} characters.`)
  }
  if (typeof value.plan === 'string' && value.plan.length > ISSUE_TEXT_MAX) {
    throw invalid(`patch.plan must be at most ${ISSUE_TEXT_MAX} characters.`)
  }
  if (value.status !== undefined && !ISSUE_STATUSES.includes(value.status)) {
    throw invalid(`patch.status must be one of: ${ISSUE_STATUSES.join(', ')}.`)
  }
  return value
}

/**
 * Dispatch one validated RPC method to the issues service.
 * @param {object} service The `ctx.issues` service.
 * @param {string} method RPC method name.
 * @param {unknown} payload Untrusted payload.
 */
export async function dispatch(service, method, payload) {
  switch (method) {
    case 'snapshot': {
      const request = expectPayload(payload, ['sessionId'])
      return service.snapshot(expectSessionId(request))
    }
    case 'createIssue': {
      const request = expectPayload(payload, ['sessionId', 'title', 'topic', 'plan', 'worklog', 'status'])
      const sessionId = expectSessionId(request)
      if (typeof request.title !== 'string' || request.title.length < 1 || request.title.length > ISSUE_TITLE_MAX) {
        throw invalid(`title must be a non-empty string of at most ${ISSUE_TITLE_MAX} characters.`)
      }
      if (typeof request.topic !== 'string' || request.topic.length < 1 || request.topic.length > ISSUE_TEXT_MAX) {
        throw invalid(`topic must be a non-empty string of at most ${ISSUE_TEXT_MAX} characters.`)
      }
      for (const key of ['plan', 'worklog']) {
        const value = request[key]
        if (value !== undefined && (typeof value !== 'string' || value.length > ISSUE_TEXT_MAX)) {
          throw invalid(`${key} must be a string of at most ${ISSUE_TEXT_MAX} characters.`)
        }
      }
      if (request.status !== undefined && !ISSUE_STATUSES.includes(request.status)) {
        throw invalid(`status must be one of: ${ISSUE_STATUSES.join(', ')}.`)
      }
      const input = { title: request.title, topic: request.topic }
      if (request.plan !== undefined) input.plan = request.plan
      if (request.worklog !== undefined) input.worklog = request.worklog
      if (request.status !== undefined) input.status = request.status
      return service.createIssue(sessionId, input)
    }
    case 'updateIssue': {
      const request = expectPayload(payload, ['sessionId', 'id', 'patch', 'revision'])
      const sessionId = expectSessionId(request)
      return service.updateIssue(sessionId, expectIssueId(request), expectPatch(request.patch), expectRevision(request))
    }
    case 'addWorklogEntry': {
      const request = expectPayload(payload, ['sessionId', 'id', 'text', 'revision'])
      const sessionId = expectSessionId(request)
      if (typeof request.text !== 'string' || request.text.length < 1 || request.text.length > ISSUE_TEXT_MAX) {
        throw invalid(`text must be a non-empty string of at most ${ISSUE_TEXT_MAX} characters.`)
      }
      return service.addWorklogEntry(sessionId, expectIssueId(request), request.text, expectRevision(request))
    }
    case 'updateWorklogEntry': {
      const request = expectPayload(payload, ['sessionId', 'id', 'entryId', 'text', 'revision'])
      const sessionId = expectSessionId(request)
      if (typeof request.text !== 'string' || request.text.length < 1 || request.text.length > ISSUE_TEXT_MAX) {
        throw invalid(`text must be a non-empty string of at most ${ISSUE_TEXT_MAX} characters.`)
      }
      return service.updateWorklogEntry(
        sessionId, expectIssueId(request), expectEntryId(request), request.text, expectRevision(request),
      )
    }
    case 'deleteWorklogEntry': {
      const request = expectPayload(payload, ['sessionId', 'id', 'entryId', 'revision'])
      const sessionId = expectSessionId(request)
      return service.deleteWorklogEntry(sessionId, expectIssueId(request), expectEntryId(request), expectRevision(request))
    }
    case 'deleteIssue': {
      const request = expectPayload(payload, ['sessionId', 'id', 'revision'])
      return service.deleteIssue(expectSessionId(request), expectIssueId(request), expectRevision(request))
    }
    case 'setExecutorPreset': {
      const request = expectPayload(payload, ['preset'])
      if (typeof request.preset !== 'string' || request.preset.length < 1 || request.preset.length > 200) {
        throw invalid('preset must be a non-empty string.')
      }
      return service.setExecutorPreset(request.preset)
    }
    case 'setExecutorModel': {
      const request = expectPayload(payload, ['provider', 'model', 'reasoningEffort'])
      // Neither route field means "inherit the delegating agent's model"; an
      // effort without a route has nothing to apply to.
      if (request.provider === undefined && request.model === undefined) {
        if (request.reasoningEffort !== undefined) throw invalid('reasoningEffort requires provider and model.')
        return service.setExecutorModel(null)
      }
      return service.setExecutorModel(request)
    }
    case 'candidates': {
      const request = expectPayload(payload, ['sessionId', 'query'])
      const sessionId = expectSessionId(request)
      if (request.query !== undefined && (typeof request.query !== 'string' || request.query.length > 200)) {
        throw invalid('query must be a string of at most 200 characters.')
      }
      return service.candidates(sessionId, request.query ?? '')
    }
    default:
      throw new IssuesError('issues/unknown-method', `Unknown issues method "${String(method)}".`)
  }
}

/**
 * Mount the `/dsh-issues` RPC channel when the Web connection exists. Only the
 * profile owner may call it; the browser has no other write path to issues.
 * @param {object} ctx Host plugin context.
 * @param {object} service The `ctx.issues` service.
 */
export function registerRpc(ctx, service) {
  ctx.inject(['connection', 'webServer'], (scope) => {
    scope.connection.rpc.handle(CHANNEL, async (method, payload, signal, peer) => {
      if (peer?.principal?.kind !== 'owner') {
        return { ok: false, error: { code: 'issues/forbidden', message: 'Issues requests require owner access.', details: {} } }
      }
      try {
        signal?.throwIfAborted?.()
        const value = await dispatch(service, method, payload)
        return { ok: true, value }
      } catch (error) {
        if (signal?.aborted) throw error
        if (error instanceof IssuesError) {
          return { ok: false, error: { code: error.code, message: error.message, details: {} } }
        }
        ctx.logger?.warn?.('dsh-issues RPC failed', error)
        return {
          ok: false,
          error: { code: 'issues/internal', message: error instanceof Error ? error.message : 'Issues request failed.', details: {} },
        }
      }
    })
  })
}
