'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { hashFileInfo, noGitRepositoryOnDisk, realEnv, strictLocalPath,
  validEvidencePaths, verificationInputs } = require('../bin/devflow-state')
const { isReadinessPath } = require('./review-scope')

function reviewInputs(location, names, env = realEnv) {
  const { root, record } = location
  const deadline = Date.now() + 3000
  const vars = { ...env.vars, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '' }
  const run = args => env.run('git', args, { cwd: root, env: vars, timeout: Math.max(1, deadline - Date.now()) })
  const directory = `docs/changes/${record.id}`
  const protectedPath = relative => isReadinessPath(relative, names)
  const localAt = relative => {
    const file = path.resolve(root, relative)
    const fromRoot = path.relative(root, file)
    if (!fromRoot || path.isAbsolute(fromRoot) || fromRoot === '..' || fromRoot.startsWith('..' + path.sep) ||
        protectedPath(fromRoot)) return null
    const local = strictLocalPath(file)
    return local.ok && !local.absent ? file : null
  }
  const documents = ['intent', 'spec', 'plan'].map(kind => `${directory}/${kind}.md`)
  const files = new Set([...documents, ...(record.contracts || []).map(contract => contract.path)])
  const checks = record.verification || []
  if (!Array.isArray(checks) || checks.length > 16) return null
  for (const policy of checks) {
    if (!validEvidencePaths(policy?.paths)) return null
    const scope = verificationInputs(policy.paths, localAt)
    if (!scope.files) return null
    for (const relative of scope.files) files.add(relative)
  }
  let git = null
  let deleted = new Set()
  if (record.git === null) {
    if (!noGitRepositoryOnDisk(root, vars) || !checks.length) return null
  } else {
    const head = run(['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir', '--verify', 'HEAD'])
    const branch = run(['symbolic-ref', '--quiet', '--short', 'HEAD'])
    const [top, common, commit] = head.stdout.trimEnd().split(/\r?\n/)
    if (head.code !== 0 || branch.code !== 0 || !record.git?.common ||
        path.relative(root, top) || path.relative(record.git.common, common) ||
        branch.stdout.trim() !== record.git.branch || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(commit)) return null
    const status = run(['--no-optional-locks', 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all',
      '--', '.', ':(exclude,top).work'])
    if (status.code !== 0) return null
    const changes = status.stdout.split('\0').filter(item => item && !protectedPath(item.slice(3)))
    if (changes.length > 128) return null
    const changedPaths = changes.map(item => item.slice(3))
    for (const relative of changedPaths) files.add(relative)
    deleted = new Set(changes.filter(item => /^(?:D.|.D) /.test(item)).map(item => item.slice(3)))
    const index = changedPaths.length && run(['--literal-pathspecs', 'ls-files', '--stage', '-z', '--', ...changedPaths])
    if (index && index.code !== 0) return null
    git = [commit, changes, index ? index.stdout : '']
  }
  if (files.size > 128) return null
  const entries = []
  for (const relative of [...files].sort()) {
    if (Date.now() >= deadline) return null
    const file = localAt(relative)
    if (!file) {
      if (!deleted.has(relative) || !strictLocalPath(path.join(root, relative)).absent) return null
      entries.push([relative, null])
      continue
    }
    const { hash } = hashFileInfo(file, undefined, deadline)
    if (!hash) return null
    entries.push([relative, hash.sha256, hash.mode])
  }
  return createHash('sha256').update(JSON.stringify([git, entries])).digest('hex')
}

module.exports = { reviewInputs }
