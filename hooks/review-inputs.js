'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { fileStamp, hashFileInfo, strictLocalPath, canonicalLocalPath, noGitRepositoryOnDisk, realEnv,
  scopeKey, validContractPath, validEvidencePaths, verificationInputs, commitApprovalHash } = require('./local-state.js')
const { readinessMatcher } = require('./review-scope')

function reviewInputs(location, names, env, eventDeadline = Infinity) {
  env ??= realEnv
  const { root, record } = location
  const deadline = Math.min(Date.now() + 3000, eventDeadline)
  const vars = { ...env.vars, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '' }
  const run = args => {
    const timeout = deadline - Date.now()
    return timeout > 0 ? env.run('git', args, { cwd: root, env: vars, timeout, requireExit: true }) :
      { code: 'ETIMEDOUT', stdout: '' }
  }
  const directory = `docs/changes/${record.id}`
  const protectedPath = readinessMatcher(names, location)
  const localAt = relative => {
    const file = path.resolve(root, relative)
    const fromRoot = path.relative(root, file)
    if (!fromRoot || path.isAbsolute(fromRoot) || fromRoot === '..' || fromRoot.startsWith('..' + path.sep) ||
        protectedPath(fromRoot)) return null
    return canonicalLocalPath(file)
  }
  const approvedHash = (kind, relative) => {
    const approval = record.approvals?.[kind]
    if (approval?.commit === undefined) return approval?.sha256 ?? null
    return record.git === null ? null : commitApprovalHash(localAt(relative), relative, approval.commit, run)
  }
  const approved = new Map(['intent', 'spec', 'plan'].map(kind =>
    [`${directory}/${kind}.md`, approvedHash(kind, `${directory}/${kind}.md`)]))
  if (!Array.isArray(record.contracts) || record.contracts.length > 32 ||
      !record.contracts.every(contract => validContractPath(contract?.path))) return null
  for (const contract of record.contracts) approved.set(contract.path, contract.sha256)
  const files = new Set(approved.keys())
  const checks = record.verification ?? []
  if (!Array.isArray(checks) || checks.length > 16 || (record.git === null && !record.reviewPaths)) return null
  const scopes = checks.map(check => check?.paths)
  if (record.reviewPaths !== undefined) scopes.push(record.reviewPaths)
  const directories = []
  const seen = new Set()
  for (const paths of scopes) {
    if (!validEvidencePaths(paths)) return null
    const key = scopeKey(paths)
    if (seen.has(key)) continue
    seen.add(key)
    const scope = verificationInputs(paths, localAt, deadline)
    if (!scope.files) return null
    if (paths.some(relative => relative.endsWith('/'))) directories.push({ paths, files: scope.files })
    for (const relative of scope.files) files.add(relative)
  }
  const gitInputs = () => {
    if (typeof record.git?.common !== 'string' || !path.isAbsolute(record.git.common) ||
        typeof record.git.branch !== 'string') return null
    const head = run(['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir',
      'HEAD', '--symbolic-full-name', 'HEAD', '--abbrev-ref=loose', 'HEAD'])
    const [top, common, commit, branch, shortBranch, extra] = head.stdout.trimEnd().split(/\r?\n/)
    if (head.code !== 0 || !top || !common || extra !== undefined ||
        path.relative(root, top) || path.relative(record.git.common, common) ||
        !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(commit)) return null
    if (!branch && !shortBranch) {
      // A ref literally named HEAD can suppress the batched symbolic output.
      const symbolic = run(['symbolic-ref', '--quiet', '--short', 'HEAD'])
      if (symbolic.code !== 0 || symbolic.stdout.trim() !== record.git.branch) return null
    } else if (!branch?.startsWith('refs/heads/') || shortBranch !== record.git.branch) return null
    const status = run(['--no-optional-locks', 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all',
      '--', '.', ':(exclude,top).work'])
    if (status.code !== 0) return null
    const changes = status.stdout.split('\0').filter(item => item && !protectedPath(item.slice(3)))
    if (changes.length > 128) return null
    const changedPaths = changes.map(item => item.slice(3))
    const masked = []
    if (!record.reviewPaths) {
      // Git status omits changes to checked-out files masked by index flags.
      const tracked = run(['ls-files', '-v', '-z'])
      if (tracked.code !== 0) return null
      for (const entry of tracked.stdout.split('\0')) {
        if (!/^[a-zS] /.test(entry)) continue
        const relative = entry.slice(2)
        if (protectedPath(relative)) continue
        const local = strictLocalPath(path.join(root, relative))
        if (!local.ok) return null
        if (!local.absent) masked.push(relative)
      }
    }
    const deleted = new Set(changes.filter(item => /^(?:D.|.D) /.test(item)).map(item => item.slice(3)))
    const index = changedPaths.length && run(['--literal-pathspecs', 'ls-files', '--stage', '-z', '--', ...changedPaths])
    if (index && index.code !== 0) return null
    return { proof: JSON.stringify([commit, changes, index ? index.stdout : '', masked]), changedPaths, masked, deleted }
  }
  const gitFree = record.git === null
  const git = gitFree ? null : gitInputs()
  if (gitFree ? !noGitRepositoryOnDisk(root, vars) : !git) return null
  if (git) {
    for (const relative of [...git.changedPaths, ...git.masked]) files.add(relative)
  }
  if (files.size > 128) return null
  const entries = []
  const stamps = new Map()
  for (const relative of [...files].sort()) {
    if (Date.now() >= deadline) return null
    const file = localAt(relative)
    if (!file) {
      if (approved.has(relative) || !git?.deleted.has(relative) || !strictLocalPath(path.join(root, relative)).absent) return null
      entries.push([relative, null])
      continue
    }
    const { hash, stamp } = hashFileInfo(file, undefined, deadline)
    if (!hash || (approved.has(relative) && hash.sha256 !== approved.get(relative))) return null
    entries.push([relative, hash.sha256, hash.mode])
    stamps.set(relative, stamp)
  }
  // Keep directory identity and timestamps through the final Git check, which omits ignored additions.
  for (const scope of directories) {
    const { files: current } = verificationInputs(scope.paths, localAt, deadline, stamps)
    if (current?.size !== scope.files.size || [...scope.files].some(file => !current.has(file))) return null
  }
  if (gitFree ? !noGitRepositoryOnDisk(root, vars) : gitInputs()?.proof !== git.proof) return null
  for (const [relative, stamp] of stamps) {
    if (Date.now() >= deadline) return null
    const file = localAt(relative)
    try {
      if (!file || fileStamp(fs.lstatSync(file, { bigint: true })) !== stamp) return null
    } catch { return null }
  }
  for (const [relative, hash] of entries) {
    if (hash === null && !strictLocalPath(path.join(root, relative)).absent) return null
  }
  if (Date.now() >= deadline) return null
  return createHash('sha256').update(JSON.stringify([git?.proof ?? null, entries])).digest('hex')
}

module.exports = { reviewInputs }
