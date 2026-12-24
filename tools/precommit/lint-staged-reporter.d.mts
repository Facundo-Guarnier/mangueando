export function extractEslintIssues(output: string): Array<{
  file: string
  line: number
  column: number
  severity: string
  message: string
  rule: string
}>
export function formatEslintSummary(issues: unknown[]): string
