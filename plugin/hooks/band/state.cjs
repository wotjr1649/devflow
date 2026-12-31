'use strict'
// How far a devflow project's change is (docs/specs/band.md). `node state.cjs <top> <branch> <base>` prints it
// as JSON, or exits 1 where Git cannot tell. It only reads.
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { main: helper } = require('../../skills/devflow/scripts/devflow-check.cjs')

const LIST = 'docs/risk-paths.txt'
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const CHANGE = /^(docs\/(?:changes\/|archive\/\d{4}-\d{2}-\d{2}-)([a-z0-9]+(?:-[a-z0-9]+)*))\//
// The comparison the merge gate makes.
const fold = text => text.normalize('NFC').toUpperCase().toLowerCase()

// Git runs as in ../guard.cjs: no inherited Git variable, no lazy fetch or index refresh, no program the repository names or holds.
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)))
Object.assign(env, { GIT_NO_LAZY_FETCH: '1', GIT_OPTIONAL_LOCKS: '0', GIT_DISCOVERY_ACROSS_FILESYSTEM: '1' })
if (process.platform === 'win32') env.NoDefaultCurrentDirectoryInExePath = process.env.NoDefaultCurrentDirectoryInExePath = '1'

// Comparing contents would run the clean filters a repository's own configuration names. Those of the user's configuration stay, so that
// Git LFS files compare right, unless the repository names commands for Git LFS to run (`lfs.extension`).
// The environment takes any name; `-c` splits it at the first `=`.
function withoutFilters(top) {
  const r = run(top, ['config', '--show-scope', '--null', '--name-only', '--get-regexp', '^(filter|lfs)\\.'])
  if (r.status !== 0 && r.status !== 1) throw new Error('git config failed')
  const fields = r.stdout.split('\0')
  const isOwn = (_, i) => i % 2 && /^(?:local|worktree)$/.test(fields[i - 1])
  const hasExtension = fields.filter(isOwn).some(name => /^lfs\.extension\./i.test(name))
  const names = fields.filter(hasExtension ? (_, i) => i % 2 : isOwn).filter(name => name.startsWith('filter.'))
  const drivers = new Set(names.map(name => name.slice(0, name.lastIndexOf('.'))))
  const pairs = [...drivers].flatMap(driver => [[driver + '.clean', ''], [driver + '.process', ''], [driver + '.required', 'false']])
  env.GIT_CONFIG_COUNT = String(pairs.length)
  pairs.forEach(([key, value], i) => Object.assign(env, { ['GIT_CONFIG_KEY_' + i]: key, ['GIT_CONFIG_VALUE_' + i]: value }))
}

const run = (top, args) => spawnSync('git', ['-C', top, '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', ...args],
  { cwd: __dirname, env, encoding: 'utf8', timeout: 5000, maxBuffer: 1 << 28, windowsHide: true })

function git(top, ...args) {
  const r = run(top, args)
  if (r.status !== 0) throw new Error('git ' + args[0] + ' failed')
  return r.stdout.split('\0').filter(Boolean)
}

function approval(folder, top) {
  const { out } = helper(['approval', folder], top)
  const found = /^approval: (missing|stale|invalid|approved)\b/.exec(out)?.[1] ?? 'unknown'
  return found === 'approved' && !/^build: ready$/m.test(out) ? 'unknown' : found
}

// A merged branch is on the default branch, but not on that branch's own line of commits, where a new branch starts.
function isMerged(top, base) {
  const [head] = git(top, 'rev-parse', 'HEAD')
  const [ahead] = git(top, 'rev-list', '-1', 'HEAD', '--not', 'origin/' + base, '--')
  const [line = ''] = git(top, 'rev-list', '--first-parent', '--topo-order', '--parents', 'HEAD..origin/' + base, '--')
  const [, parent] = line.trim().split('\n').pop().split(' ')
  return !ahead && parent !== undefined && parent !== head.trim()
}

// A new branch can start where a merged one ended; the branch's own log tells whether anything was done on it.
function hasMoved(top, branch) {
  // Not `git reflog`: like `git log` it can check signatures, with a program the repository names.
  const log = git(top, 'rev-list', '--walk-reflogs', 'refs/heads/' + branch, '--').join('').trim().split('\n')
  const start = log.pop()
  return start !== '' && start !== git(top, 'rev-parse', 'HEAD')[0].trim()
}

function state(top, branch, base) {
  withoutFilters(top)
  // `dirty`: a submodule is a project of its own, and its status would run there.
  // Two commits are compared, not the folder: `git diff` with the folder writes the index, and status tells the rest.
  const changed = git(top, 'diff-tree', '-r', '--name-only', '--ignore-submodules=dirty', '--no-renames', '-z', '--merge-base', 'origin/' + base, 'HEAD', '--')
  const dirty = git(top, 'status', '--porcelain', '--ignore-submodules=dirty', '--no-renames', '--untracked-files=all', '-z')
  const files = [...new Set([...changed, ...dirty.map(entry => entry.slice(3))])]
  // The branch's own ref on the remote holds HEAD, whatever upstream the branch follows.
  const own = 'refs/remotes/origin/' + branch
  const isPushed = () => branch && git(top, 'for-each-ref', '--contains', 'HEAD', '--format=%(refname)%00', own).some(ref => ref.trim() === own)

  const list = path.join(top, LIST)
  const entries = [LIST, ...(fs.existsSync(list) ? fs.readFileSync(list, 'utf8') : '').split('\n').map(line => line.split('#')[0].trim()).filter(Boolean)].map(fold)
  const risks = files.filter(file => entries.some(entry => (fold(file) + '/').startsWith(entry + '/'))).length

  const folders = new Map(files.map(file => CHANGE.exec(file)).filter(Boolean).map(([, folder, id]) => [folder, id]))
  const suffix = branch.split('/').pop()
  if (SLUG.test(suffix)) folders.set('docs/changes/' + suffix, suffix)
  // A finished contract approves nothing new: a folder counts with a changed contract or while marked `open`. An older one, with
  // intent.md and plan.md, counts until it is archived.
  const isActive = folder => [files.includes(folder + '/contract.md') ? 'contract.md' : 'open', 'intent.md', 'plan.md'].some(name => fs.existsSync(path.join(top, folder, name)))
  let active = [...folders].filter(([folder]) => isActive(folder))
  // A later pull request of an `open` contract may change nothing in its folder and have a branch of any name.
  const root = path.join(top, 'docs/changes')
  if (!active.length && risks && fs.existsSync(root)) {
    active = fs.readdirSync(root).filter(id => SLUG.test(id)).map(id => ['docs/changes/' + id, id]).filter(([folder]) => isActive(folder))
  }
  const changes = active.map(([folder, id]) => ({ id, approval: approval(folder, top) }))
  const isUntouched = active.length > 0 && files.every(file => active.some(([folder]) => file.startsWith(folder + '/')))
  const work = !files.length ? (branch && isMerged(top, base) && hasMoved(top, branch) ? 'merged' : 'none') : isUntouched ? 'none' : dirty.length ? 'editing' : isPushed() ? 'pushed' : 'committed'
  return { changes, isEdited: files.length > 0, risks, work }
}

try {
  const [top, branch, base] = process.argv.slice(2)
  console.log(JSON.stringify(state(top, branch, base)))
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
