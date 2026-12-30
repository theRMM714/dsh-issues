// Shared tool-argument validation for the Host read tools and the issues preset write tools.

/**
 * Extract the calling agent's session id from a tool execution context.
 * @param {object} exec Tool execution context.
 * @returns {string} Session id.
 */
export function requireAgentSession(exec) {
  const sessionId = exec?.agent?.session?.id
  if (typeof sessionId !== 'string' || sessionId.length === 0) {
    throw new Error('This tool requires an agent session.')
  }
  return sessionId
}

/**
 * Validate a required string argument.
 * @param {unknown} args Raw tool arguments.
 * @param {string} field Field name.
 * @param {{ max?: number }} [options] Optional maximum length.
 * @returns {string} The string value.
 */
export function requireString(args, field, { max } = {}) {
  const value = args?.[field]
  if (typeof value !== 'string') throw new Error(`Invalid arguments: "${field}" must be a string.`)
  if (max !== undefined && value.length > max) {
    throw new Error(`Invalid arguments: "${field}" must be at most ${max} characters.`)
  }
  return value
}

/**
 * Validate an optional string argument.
 * @param {unknown} args Raw tool arguments.
 * @param {string} field Field name.
 * @param {{ max?: number }} [options] Optional maximum length.
 * @returns {string | undefined} The string value when present.
 */
export function optionalString(args, field, { max } = {}) {
  const value = args?.[field]
  if (value === undefined) return undefined
  return requireString(args, field, { max })
}

/**
 * Validate an optional enum argument.
 * @param {unknown} args Raw tool arguments.
 * @param {string} field Field name.
 * @param {readonly string[]} values Allowed values.
 * @returns {string | undefined} The enum value when present.
 */
export function optionalEnum(args, field, values) {
  const value = args?.[field]
  if (value === undefined) return undefined
  if (typeof value !== 'string' || !values.includes(value)) {
    throw new Error(`Invalid arguments: "${field}" must be one of: ${values.join(', ')}.`)
  }
  return value
}

/**
 * Validate an optional positive integer argument.
 * @param {unknown} args Raw tool arguments.
 * @param {string} field Field name.
 * @returns {number | undefined} The integer when present.
 */
export function optionalPositiveInteger(args, field) {
  const value = args?.[field]
  if (value === undefined) return undefined
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`Invalid arguments: "${field}" must be a positive integer.`)
  }
  return value
}
