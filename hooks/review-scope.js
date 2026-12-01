'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { strictLocalPath } = require('../bin/devflow-state')

const normalize = value => value.replaceAll('\\', '/').toLowerCase()
const cleanPath = value => {
  const normalized = normalize(value)
  return (normalized.startsWith('//') ? '/' : '') + path.posix.normalize(normalized).replace(/\/$/, '')
}
const defaultEvidence = /(?:^|[^\w-])(?:delivery\.md|(?:pr|merge|deployment|release)[-_.](?:evidence|proof)\.[\w]+)\b/
const broadPattern = /^(?:\.\/)?(?:\*\*\/)*\*{1,2}(?:\.(?:md|json|log|txt|xml|ya?ml))?$/
const shell = /^(?:Bash|PowerShell|exec_command)$/i

function namedPaths(request) {
  const files = []
  const plain = request.replace(/([\x60"'])([^"\x60'\r\n]+)\1/g, (match, _, value) => {
    if (!/^(?:[a-z]:)?[/\\]*(?:[\p{L}\p{N}_. -]+[/\\])*[\p{L}\p{N}_. -]+\.[a-z0-9]{2,12}$/iu.test(value)) return match
    files.push(value)
    return ' '
  })
  files.push(...(plain.match(/(?:[a-z]:)?[/\\]*(?:[\p{L}\p{N}_.-]+[/\\])*[\p{L}\p{N}_.-]+\.[a-z0-9]{2,12}\b/giu) || []))
  return [...new Set(files.map(cleanPath))]
}

const resolveAt = (base, value) => cleanPath(path.resolve(base, value.replaceAll('\\', '/')))
const covers = (base, target) => base === target || target.startsWith(base + '/')

function evidenceTargets(paths, location) {
  return paths.flatMap(file => [resolveAt(location.root, file), resolveAt(location.cwd, file)])
}

function overlapsSearch(input, location, paths, readiness = false) {
  const glob = /^glob$/i.test(input.tool_name)
  if (!glob && !/^grep$/i.test(input.tool_name)) return false
  const args = input.tool_input || {}
  const pattern = normalize(String((glob ? args.pattern : args.glob) || ''))
  const base = resolveAt(location.cwd, typeof args.path === 'string' ? args.path : '.')
  const targets = evidenceTargets(paths, location)
  if (!glob && typeof args.path === 'string' && targets.includes(base)) return true
  const wildcard = pattern.search(/[*?[\]{}!]/)
  const prefix = pattern.slice(0, (wildcard < 0 ? pattern : pattern.slice(0, wildcard)).lastIndexOf('/') + 1)
  const scope = prefix ? resolveAt(base, prefix) : base
  if (readiness) {
    const rootSearch = !args.path || base === resolveAt(location.root, '.') ||
      /^(?:\.|[./]?\/)$/.test(normalize(String(args.path)))
    if (rootSearch && (!pattern && !glob || broadPattern.test(pattern))) return true
    if (defaultEvidence.test(path.posix.basename(scope))) return true
  }
  const selector = pattern.slice(prefix.length)
  const extension = !/[[\]{}!,]/.test(selector) && /^[\w.*?-]*[*?][\w.*?-]*\.([a-z0-9]+)$/
    .exec(path.posix.basename(selector))?.[1]
  const canMatch = file => !selector || (wildcard < 0 ? path.posix.basename(file) === selector :
    !extension || file.endsWith('.' + extension))
  return targets.some(file => canMatch(file) && covers(scope, file)) ||
    paths.some(file => !file.includes('/') && canMatch(file))
}

// Accept standalone diffs with individual literal paths. Hold broad, compound, and ambiguous forms.
const gitDiff = /\bgit(?:\.exe)?["']?(?:[ \t]+(?:--no-pager|-[cC][ \t]+(?:"[^"\r\n]+"|'[^'\r\n]+'|[^\s;&|]+)))*[ \t]+diff(?=\s|$)/i
const simpleDiff = /^[ \t]*(?:&[ \t]+)?(?:git(?:\.exe)?|["']git(?:\.exe)?["'])[ \t]+(?:--no-pager[ \t]+)?diff([ \t][^\r\n;&|<>()$\x60]+)$/i
const literalPathspec = /\s*(?:"((?:[a-z]:[/\\])?[\p{L}\p{N}_./\\#{}! -]+)"|'((?:[a-z]:[/\\])?[\p{L}\p{N}_./\\#{}! -]+)'|((?:[a-z]:[/\\])?[\p{L}\p{N}_./\\-]+))(?=\s|$)/iuy
const singleReadStart = /^[ \t]*(?:cat(?:[ \t]+--)?[ \t]+|(get-content)[ \t]+(?:-raw[ \t]+)?-literalpath[ \t]+)/i

function diffIncludesEvidence(args, location, names) {
  const command = String(args.command || '')
  if (!gitDiff.test(command)) return null
  const tail = simpleDiff.exec(command)?.[1]
  const separator = tail && /[ \t]--[ \t]+/.exec(tail)
  if (!separator || /["'\\]|(?:^|\s)--no-index(?:\s|$)/i.test(tail.slice(0, separator.index))) return true
  const workdir = args.workdir ?? args.cwd
  if (workdir != null && typeof workdir !== 'string') return true
  const cwd = path.resolve(location.cwd, workdir || '.')
  const root = resolveAt(location.root, '.')
  if (!covers(root, resolveAt(cwd, '.'))) return true
  const specs = tail.slice(separator.index + separator[0].length).trimEnd()
  if (!specs) return true
  const targets = evidenceTargets(names, location)
  literalPathspec.lastIndex = 0
  while (literalPathspec.lastIndex < specs.length) {
    const item = literalPathspec.exec(specs)
    if (!item) return true
    const filename = path.resolve(cwd, (item[1] || item[2] || item[3]).replaceAll('\\', '/'))
    const candidate = cleanPath(filename)
    if (!covers(root, candidate) || candidate === root ||
        targets.some(file => covers(candidate, file)) || isReadinessFile(filename, names, location)) return true
    try {
      const stat = fs.lstatSync(filename, { throwIfNoEntry: false })
      if (stat ? !stat.isFile() && !stat.isSymbolicLink() : !path.extname(filename)) return true
    } catch {
      return true
    }
  }
  return false
}

function isReadinessPath(value, names) {
  const normalized = normalize(value)
  return defaultEvidence.test(normalized) || names.some(file => normalized.includes(path.posix.basename(file)))
}

function isReadinessFile(value, names, location) {
  const target = resolveAt(location.root, value)
  return defaultEvidence.test(target) || names.some(file => !file.includes('/') ?
    path.posix.basename(target).includes(file) :
    target === resolveAt(location.root, file) || target === resolveAt(location.cwd, file))
}

function readIncludesEvidence(args, location, names) {
  const command = String(args.command || '')
  if (/[\r\n]/.test(command)) return null
  const start = singleReadStart.exec(command)
  if (!start) return null
  literalPathspec.lastIndex = start[0].length
  const item = literalPathspec.exec(command)
  if (!item) return null
  const end = command.slice(literalPathspec.lastIndex).trim()
  if (end && (!start[1] || !/^-raw$/i.test(end))) return null
  const relative = item[1] || item[2] || item[3]
  if (relative.startsWith('-') || (!start[1] && relative.includes('\\'))) return null
  const workdir = args.workdir ?? args.cwd
  if (workdir != null && typeof workdir !== 'string') return null
  const file = path.resolve(location.cwd, workdir || '.', relative.replaceAll('\\', '/'))
  const root = resolveAt(location.root, '.')
  if (!covers(root, cleanPath(file))) return null
  if (isReadinessFile(file, names, location)) return true
  // Only narrow an existing same-name denial if the local file resolves within this checkout.
  if (!isReadinessPath(file, names)) return false
  const local = strictLocalPath(file)
  if (!local.ok || local.absent) return null
  try {
    const actual = fs.realpathSync(file)
    return covers(root, cleanPath(actual)) && fs.lstatSync(actual).isFile() ?
      isReadinessFile(actual, names, location) : null
  } catch {
    return null
  }
}

function blocksReadiness(input, location, paths, query) {
  if (defaultEvidence.test(query)) return true
  const args = input.tool_input || {}
  if (/^(?:Glob|Grep)$/i.test(input.tool_name)) {
    return typeof args.path === 'string' && isReadinessFile(resolveAt(location.cwd, args.path), paths, location) ||
      overlapsSearch(input, location, paths, true)
  }
  if (/^Read$/i.test(input.tool_name) && typeof args.file_path === 'string') {
    return isReadinessFile(resolveAt(location.cwd, args.file_path), paths, location)
  }
  return (shell.test(input.tool_name) ?
    diffIncludesEvidence(args, location, paths) ?? readIncludesEvidence(args, location, paths) : null) ??
    isReadinessPath(query, paths)
}

module.exports = { namedPaths, isReadinessPath, isReadinessFile, overlapsSearch, blocksReadiness }
