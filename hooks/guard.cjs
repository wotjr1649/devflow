'use strict'
// The default-branch guard (docs/specs/workflow.md, Edit guard): a PreToolUse handler for the file-edit tools of Claude Code and Codex.
// Exit 0 without output makes no decision; exit 2 with a reason on stderr blocks the call on both hosts.
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const win = process.platform === 'win32'
// Git gets no inherited Git variable: one could point it at another repository or at a program. The rest stops a lazy fetch,
// an index refresh and, on Windows, a git.exe in the working folder.
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)))
Object.assign(env, { GIT_NO_LAZY_FETCH: '1', GIT_OPTIONAL_LOCKS: '0', GIT_DISCOVERY_ACROSS_FILESYSTEM: '1' })
if (win) env.NoDefaultCurrentDirectoryInExePath = process.env.NoDefaultCurrentDirectoryInExePath = '1'

class Denied extends Error {}
const deny = message => { throw new Denied(message) }
const fold = text => text.normalize('NFC').toLowerCase()

function git(dir, args, statuses = [0]) {
  const r = spawnSync('git', ['-C', dir, '-c', 'core.fsmonitor=false', ...args],
    { cwd: __dirname, env, encoding: 'utf8', timeout: 5000, maxBuffer: 1 << 28, windowsHide: true })
  if (r.error?.code === 'ENOENT') deny('Git was not found, so its branch is unknown. Install Git, then retry.')
  if (r.error || !statuses.includes(r.status) || (r.status === 128 && !r.stdout)) {
    deny(/dubious ownership/.test(r.stderr ?? '')
      ? 'Git refuses this repository because another user owns it, so its branch is unknown. Ask the user.'
      : 'Git could not read the state of its repository, so its branch is unknown. Ask the user.')
  }
  return { status: r.status, out: r.stdout.replace(/\r?\n$/, '') }
}

// Codex trims a line as Rust does (Unicode White_Space) before it looks for a header.
const SPACE = '[\\t-\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]+'
const EDGES = new RegExp('^' + SPACE + '|' + SPACE + '$', 'g')
// Every line that could be a header counts, also a context line that only looks like one: an extra target can only deny more.
function patchTargets(patch) {
  const targets = []
  for (const line of patch.split('\n').map(text => text.replace(EDGES, ''))) {
    const header = ['Add File', 'Delete File', 'Update File', 'Move to'].find(name => line.startsWith('*** ' + name + ': '))
    if (!header) continue
    if (header === 'Move to' && targets.length) targets.at(-1).removed = true
    targets.push({ name: line.slice(header.length + 6), removed: header === 'Delete File' })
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

const has = (dir, ...names) => names.every(name => fs.existsSync(path.join(dir, name)))
// The top of the checkout that holds the folder, if any; a path inside Git's own data is never edited. Git is asked from the top, because
// git -C fails in a folder with a long path on Windows.
function topOf({ real, folder }) {
  if (real.split(path.sep).some(part => fold(part) === '.git')) deny("It is part of Git's own data.")
  for (let at = folder; ; at = path.dirname(at)) {
    if (has(at, 'HEAD', 'objects', 'refs')) deny("It is part of Git's own data.")
    if (stat(path.join(at, '.git'))) return at
    if (path.dirname(at) === at) return
  }
}

const OPERATIONS = { 'rebase-merge': 'rebase', 'rebase-apply/applying': 'git am', 'rebase-apply': 'rebase', MERGE_HEAD: 'merge', BISECT_LOG: 'bisect' }
function operation(folder, gitDir) {
  const file = Object.keys(OPERATIONS).find(name => has(gitDir, name))
  if (file) return OPERATIONS[file]
  // These two are refs, which reftable keeps out of the Git folder.
  for (const [ref, name] of [['CHERRY_PICK_HEAD', 'cherry-pick'], ['REVERT_HEAD', 'revert']]) {
    if (git(folder, ['rev-parse', '-q', '--verify', ref], [0, 1]).status === 0) return name
  }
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
  const probe = git(folder, ['rev-parse', '--is-inside-work-tree', '--symbolic-full-name', 'HEAD', '--is-inside-git-dir', origin], [0, 128])
  const [inside, local, marker, target] = probe.out.split('\n')
  if (inside !== 'true') deny('Git has no checkout there, so its branch is unknown. Ask the user.')
  const known = marker === 'false' && local.startsWith('refs/heads/')
  const head = known ? local : symbolic(folder, 'HEAD')
  const resolved = known && probe.status === 0 && target?.startsWith('refs/remotes/origin/') && target !== origin
  const remote = (resolved ? target : symbolic(folder, origin))?.replace(/^refs\/remotes\/[^/]+\//, '')
  const isProtected = name => ['main', 'master', remote].some(each => each && fold(each) === fold(name))
  const branch = head?.replace(/^refs\/heads\//, '')
  if (branch && !isProtected(branch)) return
  const gitDir = git(folder, ['rev-parse', '--absolute-git-dir']).out
  if (!branch) {
    const file = ['rebase-merge', 'rebase-apply'].map(name => path.join(gitDir, name, 'head-name')).find(name => fs.existsSync(name))
    const started = file && /^refs\/heads\/(.+)$/.exec(fs.readFileSync(file, 'utf8').trim())?.[1]
    if (started && !isProtected(started)) return
  }
  const where = branch ? 'It is on the default branch ' + JSON.stringify(branch) + ' of its repository' : 'Its checkout is on no branch (detached HEAD)'
  const running = operation(folder, gitDir)
  return running
    ? where + ' while a ' + running + ' is in progress. Create no branch now: the user finishes that operation by hand or aborts it first.'
    : where + ". Create or reuse this task's named branch there (git switch -c), or use the absolute path of the task's own worktree, then repeat the edit. " +
      'This also holds when the user asked for the edit here. Do not write the file another way.'
}

// An ignored file never enters the branch, unless Git already tracks it, perhaps under another letter case.
function ignored(folder, real) {
  if (git(folder, ['check-ignore', '-q', '--', real], [0, 1]).status !== 0) return false
  const top = fs.realpathSync.native(git(folder, ['rev-parse', '--show-toplevel']).out)
  const name = fold(path.relative(top, real).split(path.sep).join('/'))
  return !git(top, ['ls-files', '-z']).out.split('\0').some(file => fold(file) === name)
}

const reasons = new Map()
function check(place) {
  const top = topOf(place)
  if (!top) return
  if (!reasons.has(top)) reasons.set(top, checkout(top))
  const reason = reasons.get(top)
  if (reason && !ignored(top, place.real)) deny(reason)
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
      check({ real: path.join(holder, path.basename(file)), folder: holder })
    }
    if (!link || fs.existsSync(file)) check(physical(file))
  }
} catch (error) {
  // Every other error blocks too: a guard that cannot decide must not look like a pass.
  const reason = error instanceof Denied ? error.message : 'The guard failed (' + (error?.code ?? error?.name) + '), so the edit is blocked.'
  fs.writeSync(2, 'devflow guard: no file was changed. ' + (current === undefined ? '' : JSON.stringify(current) + ': ') + reason + '\n')
  process.exitCode = 2
}
