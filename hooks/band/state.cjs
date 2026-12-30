'use strict'
// How far a devflow project's change is (docs/specs/workflow.md, Session band). `node state.cjs <top> <branch> <base>` prints it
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
// Git LFS files compare right. The environment takes any name; `-c` splits it at the first `=`.
function withoutFilters(top) {
  const r = run(top, ['config', '--show-scope', '--null', '--name-only', '--get-regexp', '^filter\\.'])
  if (r.status !== 0 && r.status !== 1) throw new Error('git config failed')
  const fields = r.stdout.split('\0')
  const drivers = new Set(fields.filter((_, i) => i % 2 && /^(?:local|worktree)$/.test(fields[i - 1])).map(name => name.slice(0, name.lastIndexOf('.'))))
  const pairs = [...drivers].flatMap(driver => [[driver + '.clean', ''], [driver + '.process', ''], [driver + '.required', 'false']])
  env.GIT_CONFIG_COUNT = String(pairs.length)
  pairs.forEach(([key, value], i) => Object.assign(env, { ['GIT_CONFIG_KEY_' + i]: key, ['GIT_CONFIG_VALUE_' + i]: value }))
}

const run = (top, args) => spawnSync('git', ['-C', top, '-c', 'core.fsmonitor=false', ...args],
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

function state(top, branch, base) {
  withoutFilters(top)
  // `dirty`: a submodule is a project of its own, and its status would run there.
  const changed = git(top, 'diff', '--name-only', '--ignore-submodules=dirty', '--no-renames', '-z', '--merge-base', 'origin/' + base, '--')
  const dirty = git(top, 'status', '--porcelain', '--ignore-submodules=dirty', '--no-renames', '--untracked-files=all', '-z')
  const files = [...changed, ...dirty.filter(entry => entry.startsWith('?? ')).map(entry => entry.slice(3))]
  // The branch's own ref on the remote holds HEAD, whatever upstream the branch follows.
  const isPushed = () => branch && git(top, 'for-each-ref', '--contains', 'HEAD', '--format=%(refname)%00', 'refs/remotes/origin/' + branch).some(ref => ref.trim())
  const work = files.every(file => CHANGE.test(file)) ? 'none' : dirty.length ? 'editing' : isPushed() ? 'pushed' : 'committed'

  const folders = new Map(files.map(file => CHANGE.exec(file)).filter(Boolean).map(([, folder, id]) => [folder, id]))
  const suffix = branch.split('/').pop()
  if (SLUG.test(suffix)) folders.set('docs/changes/' + suffix, suffix)
  // A finished contract approves nothing new: a folder counts with a changed contract or while marked `open`.
  const isActive = folder => fs.existsSync(path.join(top, folder, files.includes(folder + '/contract.md') ? 'contract.md' : 'open'))
  const changes = [...folders].filter(([folder]) => isActive(folder)).map(([folder, id]) => ({ id, approval: approval(folder, top) }))

  const list = path.join(top, LIST)
  const entries = [LIST, ...(fs.existsSync(list) ? fs.readFileSync(list, 'utf8') : '').split('\n').map(line => line.split('#')[0].trim()).filter(Boolean)].map(fold)
  const risks = files.filter(file => entries.some(entry => (fold(file) + '/').startsWith(entry + '/'))).length
  return { changes, isEdited: files.length > 0, risks, work }
}

try {
  const [top, branch, base] = process.argv.slice(2)
  console.log(JSON.stringify(state(top, branch, base)))
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
