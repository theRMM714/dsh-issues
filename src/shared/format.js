// Shared text output and issue formatting for the Host read tools and the issues preset write tools.

/** Canonical text output shared by the issue tools. */
export const TEXT_OUTPUT = {
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: { content: { type: 'string' } },
    required: ['content'],
  },
  render: (_args, value) => [{ type: 'text', text: String(value?.content ?? '') }],
}

export function formatIssue(issue) {
  return JSON.stringify(issue, null, 2)
}

export function formatList(workspace, issues) {
  if (issues.length === 0) return `No issues in workspace "${workspace.title}".`
  const lines = issues.map(issue =>
    `${issue.id} [${issue.status}] rev ${issue.revision} — ${issue.title}`)
  return `Issues in workspace "${workspace.title}" (${issues.length}):\n${lines.join('\n')}`
}
