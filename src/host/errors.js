/** Error with a stable code that RPC and tools may surface to callers. */
export class IssuesError extends Error {
  /**
   * @param {string} code Stable error code, e.g. `issues/conflict`.
   * @param {string} message Readable message.
   */
  constructor(code, message) {
    super(message)
    this.name = 'IssuesError'
    this.code = code
  }
}
