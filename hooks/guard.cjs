'use strict'
// The default-branch guard (docs/specs/workflow.md, Edit guard): a PreToolUse handler for the file-edit tools of Claude Code and Codex.
// Exit 0 without output makes no decision; exit 2 with a reason on stderr blocks the call on both hosts. The same reason goes out as JSON.
const fs = require('node:fs')
const path = require('node:path')

const win = process.platform === 'win32'

class Denied extends Error {}
const deny = message => { throw new Denied(message) }
const fold = text => text.normalize('NFC').toLowerCase()

let env, spawnSync
function git(dir, args, statuses = [0], input) {
  if (!env) {
    spawnSync = require('node:child_process').spawnSync
    // Git gets no inherited Git variable: one could point it at another repository or at a program. The rest stops a lazy fetch,
    // an index refresh and, on Windows, a git.exe in the working folder.
    env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)))
    Object.assign(env, { GIT_NO_LAZY_FETCH: '1', GIT_OPTIONAL_LOCKS: '0', GIT_DISCOVERY_ACROSS_FILESYSTEM: '1' })
    if (win) env.NoDefaultCurrentDirectoryInExePath = process.env.NoDefaultCurrentDirectoryInExePath = '1'
  }
  const r = spawnSync('git', ['-C', dir, '-c', 'core.fsmonitor=false', ...args],
    { cwd: __dirname, env, input, encoding: 'utf8', timeout: 5000, maxBuffer: 1 << 28, windowsHide: true })
  if (r.error?.code === 'ENOENT') deny('Git was not found, so its branch is unknown. Install Git, then retry.')
  if (r.error || !statuses.includes(r.status) || (r.status === 128 && !r.stdout)) {
    deny(/dubious ownership/.test(r.stderr ?? '')
      ? 'Git refuses this repository because another user owns it, so its branch is unknown. Ask the user.'
      : 'Git could not read the state of its repository, so its branch is unknown. Ask the user.')
  }
  return { status: r.status, out: r.stdout.replace(/\r?\n$/, '') }
}

// Codex trims Unicode white space, but preserves leading spaces in update hunks as context markers.
const EDGES = /^\p{White_Space}+|\p{White_Space}+$/gu
function patchTargets(patch) {
  const targets = []
  let updating = false
  for (const raw of patch.split('\n')) {
    if (updating ? !raw.startsWith('*** ') : !raw.includes('*** ')) continue
    const header = /^\*\*\* (Add File|Delete File|Update File|Move to): (.+)$/s.exec(raw.replace(EDGES, ''))
    if (!header) continue
    const [, kind, name] = header
    if (kind === 'Move to' && targets.length) targets.at(-1).removed = true
    else updating = kind === 'Update File'
    targets.push({ name, removed: kind === 'Delete File' })
  }
  return targets
}

function targetsOf({ tool_name: tool, tool_input: input, tool_target_is_remote: remote }) {
  if (tool === 'apply_patch') {
    // Codex marks a patch in the local environment with false, also when it names one; anything else is another machine or unknown.
    if (remote !== false) deny('The patch may change files on another machine, whose branch cannot be checked here.')
    if (typeof input?.command === 'string') return patchTargets(input.command)
  }
  const name = tool === 'NotebookEdit' ? input?.notebook_path : tool === 'Edit' || tool === 'Write' ? input?.file_path : undefined
  return typeof name === 'string' && name ? [{ name }] : []
}

function absolute(name, cwd) {
  // On Windows "/x" and "C:x" depend on a current drive or folder the guard does not know.
  const root = path.parse(name).root
  if (!name || name.includes('\0') || (win && root && !/^(?:[A-Za-z]:[\\/]|[\\/]{2})/.test(root))) deny('Its path is ambiguous. Use an absolute path.')
  if (!path.isAbsolute(name) && !(typeof cwd === 'string' && path.isAbsolute(cwd))) deny('Its path is relative to an unknown folder. Use an absolute path.')
  const file = path.resolve(cwd ?? '', name)
  // Windows drops a dot or space that ends a name and reads a colon as a stream, so such a path reaches a file under another name.
  if (win && /[. ](?:[\\/]|$)|:/.test(file.slice(path.parse(file).root.length))) deny('Its path is ambiguous. Use the plain name of the file.')
  return file
}

const stat = file => fs.lstatSync(file, { throwIfNoEntry: false })
// The physical path, also for a file or folder that does not exist yet, and the deepest existing folder on it.
function physical(file) {
  const missing = []
  for (let at = file; ; at = path.dirname(at)) {
    let real
    try { real = fs.realpathSync.native(at) } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error
      if (error.code === 'ENOENT' && stat(at)) deny('It goes through a link whose target does not exist.')
      if (path.dirname(at) === at) deny('Its drive or share cannot be read.')
      missing.unshift(path.basename(at))
      continue
    }
    const folder = missing.length && fs.statSync(real).isDirectory() ? real : path.dirname(real)
    return { real: path.join(real, ...missing), folder }
  }
}

const has = (dir, name) => fs.existsSync(path.join(dir, name))
function looksBare(dir) {
  const file = path.join(dir, 'HEAD')
  const head = stat(file)
  if (!head) return false
  const objects = stat(path.join(dir, 'objects')), refs = stat(path.join(dir, 'refs'))
  if (!objects || !refs) return false
  if (!head.isFile() || !objects.isFile() || !refs.isFile()) return true
  // Git can accept three regular files if HEAD starts with a symbolic ref or an object ID.
  const fd = fs.openSync(file, 'r')
  try {
    const prefix = Buffer.alloc(40)
    if (fs.readSync(fd, prefix) !== Math.min(head.size, prefix.length)) return true
    return /^(?:ref:|[0-9a-f]{40})/i.test(prefix.toString('latin1'))
  } finally { fs.closeSync(fd) }
}

// Ask Git at the checkout root because git -C can fail on long paths on Windows.
function topOf(folder) {
  for (let at = folder; ; at = path.dirname(at)) {
    if (looksBare(at)) deny("It is part of Git's own data.")
    if (stat(path.join(at, '.git'))) return at
    if (path.dirname(at) === at) return
  }
}

const OPERATIONS = { 'rebase-merge': 'rebase', 'rebase-apply/applying': 'git am', 'rebase-apply': 'rebase', MERGE_HEAD: 'merge', BISECT_LOG: 'bisect' }
const OP_REFS = { CHERRY_PICK_HEAD: 'cherry-pick', REVERT_HEAD: 'revert' }
function operation(folder, gitDir, format) {
  const file = Object.keys(OPERATIONS).find(name => has(gitDir, name))
  if (file) return OPERATIONS[file]
  // Only root refs count. Revision lookup would also accept same-named tags and branches.
  const names = Object.keys(OP_REFS)
  const refs = format === 'reftable'
    ? git(folder, ['for-each-ref', '--include-root-refs', '--format=%(refname)', ...names]).out.split('\n')
    : null
  const ref = names.find(name => refs ? refs.includes(name) : has(gitDir, name))
  if (ref) return OP_REFS[ref]
  return has(gitDir, 'sequencer') ? 'cherry-pick or revert' : undefined
}

const symbolic = (folder, ref) => {
  const r = git(folder, ['symbolic-ref', '-q', ref], [0, 1])
  return r.status === 0 ? r.out : undefined
}

// Why an edit in this checkout is refused, or undefined.
function checkout(folder) {
  // A missing ref can stop rev-parse early (128), and an ambiguous one can drop a line.
  // Ask about the checkout first and separate the two refs with a known false.
  const origin = 'refs/remotes/origin/HEAD'
  const probe = git(folder, ['rev-parse', '--is-inside-work-tree', '--show-ref-format', '--symbolic-full-name', 'HEAD', '--is-inside-git-dir', origin], [0, 128])
  const [inside, format, local, marker, target] = probe.out.split('\n')
  if (inside !== 'true') deny('Git has no checkout there, so its branch is unknown. Ask the user.')
  const known = marker === 'false' && local.startsWith('refs/heads/')
  const head = known ? local : symbolic(folder, 'HEAD')
  const dotGit = path.join(folder, '.git')
  const isProtected = name => {
    const branch = fold(name)
    if (branch === 'main' || branch === 'master') return true
    if (known && probe.status === 0 && target?.startsWith('refs/remotes/origin/') && target !== origin) {
      return branch === fold(target.slice('refs/remotes/origin/'.length))
    }
    // A symbolic ref cannot be packed. Only a plain files checkout can prove its absence here.
    if (format === 'files' && stat(dotGit)?.isDirectory() && !stat(path.join(dotGit, 'commondir')) && !stat(path.join(dotGit, origin))) return false
    const remote = symbolic(folder, origin)?.replace(/^refs\/remotes\/[^/]+\//, '')
    return remote && branch === fold(remote)
  }
  const branch = head?.replace(/^refs\/heads\//, '')
  if (branch && !isProtected(branch)) return
  const gitDir = stat(dotGit)?.isDirectory() ? dotGit : git(folder, ['rev-parse', '--absolute-git-dir']).out
  if (!branch) {
    const file = ['rebase-merge', 'rebase-apply'].map(name => path.join(gitDir, name, 'head-name')).find(name => fs.existsSync(name))
    const started = file && /^refs\/heads\/(.+)$/.exec(fs.readFileSync(file, 'utf8').trim())?.[1]
    if (started && !isProtected(started)) return
  }
  const where = branch ? 'It is on the default branch ' + JSON.stringify(branch) + ' of its repository' : 'Its checkout is on no branch (detached HEAD)'
  const running = operation(folder, gitDir, format)
  return running
    ? where + ' while a ' + running + ' is in progress. Create no branch now: the user finishes that operation by hand or aborts it first.'
    : where + ". Create or reuse this task's named branch there (git switch -c), or use the absolute path of the task's own worktree, then repeat the edit. " +
      'This also holds when the user asked for the edit here. Do not write the file another way.'
}

// Group real targets per checkout for this one call. Always check the path itself, even in a known folder.
const roots = new Map()
const groups = new Map()
function collect({ real, folder }) {
  if (real.split(path.sep).some(part => fold(part) === '.git')) deny("It is part of Git's own data.")
  if (!roots.has(folder)) roots.set(folder, topOf(folder))
  const top = roots.get(folder)
  if (!top) return
  if (!groups.has(top)) groups.set(top, new Map())
  groups.get(top).set(real, current)
}

function check(folder, files) {
  current = files.values().next().value
  const reason = checkout(folder)
  if (!reason) return
  const input = [...files.keys()].join('\0') + '\0'
  const ignored = new Set(git(folder, ['check-ignore', '-z', '--stdin'], [0, 1], input).out.split('\0'))
  for (const [real, name] of files) {
    current = name
    if (!ignored.has(real)) deny(reason)
  }
  // Check the index once, including tracked files under another letter case.
  const top = fs.realpathSync.native(git(folder, ['rev-parse', '--show-toplevel']).out)
  const wanted = new Map(Array.from(files, ([real, name]) => [fold(path.relative(top, real).split(path.sep).join('/')), name]))
  for (const file of git(top, ['ls-files', '-z']).out.split('\0')) {
    const name = wanted.get(fold(file))
    if (name) { current = name; deny(reason) }
  }
}

let current
try {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'))
  const targets = targetsOf(input)
  if (!targets.length) deny('The edit call names no file the guard can read.')
  for (const { name, removed } of targets) {
    current = name
    const file = absolute(name, input.cwd)
    const link = removed && stat(file)?.isSymbolicLink()
    if (link) {
      // Removing a link changes the folder that holds it, whatever it points to.
      const holder = fs.realpathSync.native(path.dirname(file))
      collect({ real: path.join(holder, path.basename(file)), folder: holder })
    }
    if (!link || fs.existsSync(file)) collect(physical(file))
  }
  for (const [folder, files] of groups) check(folder, files)
} catch (error) {
  // Every other error blocks too: a guard that cannot decide must not look like a pass.
  const reason = error instanceof Denied ? error.message : 'The guard failed (' + (error?.code ?? error?.name) + '), so the edit is blocked.'
  const message = 'devflow guard: no file was changed. ' + (current === undefined ? '' : JSON.stringify(current) + ': ') + reason
  process.exitCode = 2
  fs.writeSync(2, message + '\n')
  // Claude Code puts the whole hook command before stderr and documents to use this reason instead of stderr. Codex reads only stderr on exit 2.
  // ASCII, because PowerShell may re-encode it. The block stands without it.
  const output = { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: message }
  try {
    fs.writeSync(1, JSON.stringify({ hookSpecificOutput: output }).replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '\n')
  } catch {}
}
