import path from 'node:path'

const ANSI_PATTERN =
  // biome-ignore lint/suspicious/noControlCharactersInRegex: strips terminal escapes from hook output
  /\u001b\[[0-9;]*m/g

const ISSUE_PATTERN = /^\s*(\d+):(\d+)\s+(error|warning)\s+(.+?)\s{2,}([@/\w.-]+)\s*$/

function stripAnsi(text) {
  return text.replace(ANSI_PATTERN, '')
}

function normalizeFilePath(filePath) {
  const normalized = filePath.replaceAll('\\', '/')
  const cwd = process.cwd().replaceAll('\\', '/')

  if (normalized.startsWith(cwd)) {
    return path.posix.relative(cwd, normalized)
  }

  return normalized
}

function looksLikeFilePath(line) {
  return /\.[cm]?[jt]sx?$/.test(line.trim())
}

export function extractEslintIssues(output) {
  const lines = stripAnsi(output).split(/\r?\n/)
  const issues = []
  let currentFile = null

  for (const rawLine of lines) {
    const line = rawLine.trimEnd()

    if (!line.trim()) {
      continue
    }

    if (looksLikeFilePath(line) && !line.includes('eslint')) {
      currentFile = normalizeFilePath(line.trim())
      continue
    }

    const match = line.match(ISSUE_PATTERN)
    if (!match || !currentFile) {
      continue
    }

    const [, lineNumber, columnNumber, severity, message, rule] = match

    issues.push({
      file: currentFile,
      line: Number(lineNumber),
      column: Number(columnNumber),
      severity,
      message: message.trim(),
      rule,
    })
  }

  return issues
}

export function formatEslintSummary(issues) {
  if (issues.length === 0) {
    return ''
  }

  const lines = ['Pre-Commit: Error', 'Blocked by ESLint:']

  for (const issue of issues) {
    lines.push(`- ${issue.file}:${issue.line}:${issue.column} ${issue.rule} ${issue.message}`)
  }

  lines.push('Fix listed lines or run ESLint on file and retry commit.')

  return lines.join('\n')
}
