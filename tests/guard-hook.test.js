'use strict'
// The default-branch guard (docs/specs/workflow.md, Edit guard): hooks/guard.cjs with each host's input against real repositories, and its
// registration through every supported shell.
const test = require('node:test')
const { describe } = test
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { execFileSync, spawn } = require('node:child_process')
const tmpdir = require('./tmpdir')

const root = path.resolve(__dirname, '..')
const guard = path.join(root, 'hooks', 'guard.cjs')
const win = process.platform === 'win32'
const base = fs.realpathSync.native(tmpdir('guard hook '))
const place = (...parts) => path.join(base, ...parts)
const put = (file, text = 'before\n') => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); return file }
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false',
  '-c', 'core.hooksPath=.git/none', '-c', 'core.autocrlf=false', '-c', 'protocol.file.allow=always', '-c', 'init.defaultBranch=main', '-c', 'advice.detachedHead=false', ...args],
{ cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const fails = (cwd, ...args) => assert.throws(() => git(cwd, ...args), 'the fixture operation stops on a conflict')
const commit = (dir, name, text) => { put(path.join(dir, name), text); git(dir, 'add', '-f', name); git(dir, 'commit', '-qm', name) }
let count = 0
function repo({ branch = 'main', empty = false, init = [] } = {}) {
  const dir = place('repo ' + ++count)
  fs.mkdirSync(dir)
  git(dir, 'init', '-q', '-b', branch, ...init)
  if (!empty) commit(dir, 'a.txt')
  return dir
}

const start = (file, args, { input = '', env = {}, cwd = base } = {}) => new Promise(resolve => {
  const child = spawn(file, args, { cwd, env: { ...process.env, ...env }, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
  let stdout = '', stderr = ''
  child.stdout.setEncoding('utf8').on('data', d => { stdout += d })
  child.stderr.setEncoding('utf8').on('data', d => { stderr += d })
  child.stdin.on('error', () => {})
  child.stdin.end(input)
  const timer = setTimeout(() => child.kill(), 60000)
  child.on('close', status => { clearTimeout(timer); resolve({ status, stdout, stderr }) })
})
const claude = (file, tool = 'Edit') => ({ hook_event_name: 'PreToolUse', cwd: base, tool_name: tool,
  tool_input: tool === 'NotebookEdit' ? { notebook_path: file, new_source: 'x' } : { file_path: file, content: 'x' } })
const codex = (cwd, ...lines) => ({ hook_event_name: 'PreToolUse', cwd, tool_name: 'apply_patch', tool_target_is_remote: false,
  tool_input: { command: ['*** Begin Patch', ...lines, '*** End Patch'].join('\n') } })
const run = (input, options) => start(process.execPath, [guard], { input: typeof input === 'string' ? input : JSON.stringify(input), ...options })
const bytes = file => { try { return fs.readFileSync(file, 'utf8') } catch (error) { return error.code } }

async function passes(input, options) {
  assert.deepEqual(await run(input, options), { status: 0, stdout: '', stderr: '' }, JSON.stringify(input))
}
async function denied(input, reason = /default branch/, options = {}) {
  const file = input.tool_input?.file_path ?? input.tool_input?.notebook_path
  const before = file && bytes(file)
  const r = await run(input, options)
  assert.equal(r.status, 2, JSON.stringify(input) + JSON.stringify(r))
  assert.equal(r.stdout, '')
  assert.match(r.stderr, /^devflow guard: no file was changed\. .+\n$/)
  assert.match(r.stderr, reason)
  if (file) assert.equal(bytes(file), before)
  return r.stderr
}
const BRANCH = /git switch -c/
const HAND = /in progress\. Create no branch now: the user finishes that operation by hand or aborts it first\./

describe('decisions', { concurrency: 8 }, () => {
  test('every covered tool is denied on main, also for a new file, and the reason names the way out (1, 6)', async () => {
    const dir = repo()
    for (const tool of ['Edit', 'Write', 'NotebookEdit']) await denied(claude(path.join(dir, 'a.txt'), tool), /default branch "main"/)
    await denied(claude(path.join(dir, 'new folder', 'deep', 'b.txt'), 'Write'), BRANCH)
    for (const header of ['Add File: n.txt', 'Update File: a.txt', 'Delete File: a.txt']) {
      await denied(codex(dir, '*** ' + header), BRANCH)
      assert.equal(bytes(path.join(dir, 'a.txt')), 'before\n')
      assert.equal(bytes(path.join(dir, 'n.txt')), 'ENOENT')
    }
    assert.equal(git(dir, 'status', '--porcelain'), '')
  })

  test('main, master and the origin/HEAD branch are protected without case, also stale or before the first commit (1)', async () => {
    for (const branch of ['main', 'master', 'Main']) await denied(claude(path.join(repo({ branch }), 'a.txt')))
    await denied(claude(path.join(repo({ empty: true }), 'a.txt')))
    const origin = repo({ branch: 'Develop' })
    const clone = place('clone develop')
    git(base, 'clone', '-q', origin, clone)
    await denied(claude(path.join(clone, 'a.txt')), /"Develop"/)
    // The server renamed its default: the old name stays protected, and so does main.
    git(clone, 'update-ref', '-d', 'refs/remotes/origin/Develop')
    await denied(claude(path.join(clone, 'a.txt')), /"Develop"/)
    git(clone, 'switch', '-qc', 'main')
    await denied(claude(path.join(clone, 'a.txt')), /"main"/)
    git(clone, 'switch', '-qc', 'task')
    await passes(claude(path.join(clone, 'a.txt')))
  })

  test('a direct origin/HEAD names no branch, and an ambiguous HEAD never masks the protected branch (1, 2)', async () => {
    const dir = repo({ branch: 'Develop' })
    const edit = claude(path.join(dir, 'a.txt'))
    const tip = git(dir, 'rev-parse', 'HEAD')
    const origin = 'refs/remotes/origin/HEAD'
    git(dir, 'update-ref', origin, tip)
    await passes(edit)
    git(dir, 'update-ref', 'refs/tags/HEAD', tip)
    for (const branch of ['develop', 'other']) {
      git(dir, 'update-ref', 'refs/remotes/origin/' + branch, tip)
      git(dir, 'symbolic-ref', origin, 'refs/remotes/origin/' + branch)
      if (branch === 'develop') await denied(edit, /"Develop"/)
      else await passes(edit)
    }
  })

  test('a task branch and a folder outside Git pass, and a new branch clears every denial (2)', async () => {
    const single = place('single branch')
    const source = repo()
    git(source, 'branch', 'feature')
    git(base, 'clone', '-q', '--single-branch', '-b', 'feature', source, single)
    await passes(claude(path.join(single, 'a.txt')))
    await passes(claude(place('no git', 'x', 'a.txt'), 'Write'))
    await passes(codex(base, '*** Add File: no git/a.txt', '+x'))
    const detached = repo()
    git(detached, 'checkout', '-q', '--detach')
    for (const dir of [repo(), repo({ empty: true }), detached]) {
      await denied(claude(path.join(dir, 'a.txt')), BRANCH)
      git(dir, 'switch', '-qc', 'task')
      const before = bytes(path.join(dir, 'a.txt'))
      await passes(claude(path.join(dir, 'a.txt')))
      await passes(codex(dir, '*** Update File: a.txt', '@@', '-before', '+after'))
      assert.equal(bytes(path.join(dir, 'a.txt')), before)
    }
  })

  test('an ignored, untracked file passes on main and detached; a tracked one does not, whatever its letter case (3)', async () => {
    const dir = repo()
    commit(dir, '.gitignore', '*.log\n/.work/\n')
    commit(dir, 'T.log')
    fs.rmSync(path.join(dir, 'T.log'))
    for (const name of ['x.log', '[x]*.log', '.work/deep/note.md']) await passes(claude(path.join(dir, name), 'Write'))
    for (const name of ['T.log', 't.log', '.gitignore', 'note.md']) await denied(claude(path.join(dir, name), 'Write'))
    git(dir, 'checkout', '-q', '--detach')
    await passes(claude(path.join(dir, 'x.log'), 'Write'))
    const unborn = repo({ empty: true })
    put(path.join(unborn, '.gitignore'), '*.log\n')
    await passes(claude(path.join(unborn, 'x.log'), 'Write'))
  })

  // A repository whose branches main and task conflict in a.txt.
  const conflicting = () => {
    const dir = repo()
    git(dir, 'switch', '-qc', 'task'); commit(dir, 'a.txt', 'task\n')
    git(dir, 'switch', '-q', 'main'); commit(dir, 'a.txt', 'main\n')
    return dir
  }
  test('only a rebase started from a task branch may be edited while detached (4)', async () => {
    for (const backend of ['--merge', '--apply']) {
      const task = conflicting()
      git(task, 'switch', '-q', 'task')
      fails(task, 'rebase', backend, 'main')
      assert.throws(() => git(task, 'symbolic-ref', '-q', 'HEAD'), 'the rebase detaches HEAD')
      await passes(claude(path.join(task, 'a.txt')))
      const main = conflicting()
      fails(main, 'rebase', backend, 'task')
      assert.match(await denied(claude(path.join(main, 'a.txt')), HAND), /a rebase is/)
    }
  })

  test('any other operation on main or detached asks to finish or abort it, never for a branch (4)', async () => {
    for (const [name, begin] of [
      ['merge', dir => fails(dir, 'merge', 'task')],
      ['cherry-pick', dir => fails(dir, 'cherry-pick', 'task')],
      ['revert', dir => { commit(dir, 'a.txt', 'later\n'); fails(dir, 'revert', 'HEAD~1') }],
      ['git am', dir => fails(dir, 'am', put(place('task.patch'), git(dir, 'format-patch', '-1', '--stdout', 'task') + '\n'))],
      ['bisect', dir => git(dir, 'bisect', 'start', 'main', 'main~1')],
    ]) {
      const dir = conflicting()
      begin(dir)
      const text = await denied(claude(path.join(dir, 'a.txt')), HAND)
      assert.match(text, new RegExp('a ' + name + ' is'))
      assert.doesNotMatch(text, BRANCH)
    }
    const task = conflicting()
    git(task, 'switch', '-q', 'task')
    fails(task, 'merge', 'main')
    await passes(claude(path.join(task, 'a.txt')))
  })

  test("Git's own data and a state Git cannot read are denied (4)", async () => {
    const dir = repo({ branch: 'task' })
    const own = /part of Git's own data/
    for (const name of ['.git/config', '.git/hooks/pre-commit', '.git/new/x']) await denied(claude(path.join(dir, name)), own)
    await denied(claude(place('fresh', '.git', 'HEAD'), 'Write'), own)
    const tree = place('own tree')
    git(dir, 'worktree', 'add', '-q', '-b', 'other', tree)
    await denied(claude(path.join(tree, '.git')), own)
    const bare = place('bare.git')
    git(base, 'init', '-q', '--bare', bare)
    await denied(claude(path.join(bare, 'hooks', 'x')), own)
    const wrapped = place('wrapped')
    put(path.join(wrapped, '.git'), 'gitdir: ' + bare.replaceAll('\\', '/') + '\n')
    await denied(claude(path.join(wrapped, 'x')), /branch is unknown/)
    const broken = place('broken')
    put(path.join(broken, '.git'), 'nothing\n')
    await denied(claude(path.join(broken, 'x')), /Git could not read .*branch is unknown/)
    fs.mkdirSync(place('elsewhere'))
    git(dir, 'config', 'core.worktree', place('elsewhere'))
    await denied(claude(path.join(dir, 'a.txt')), /no checkout/)
  })

  test('each target is judged by the checkout that holds it, and one denied target denies the call (5)', async () => {
    const dir = repo()
    const tree = path.join(dir, 'trees', 'task')
    git(dir, 'worktree', 'add', '-q', '-b', 'task', tree)
    await passes(claude(path.join(tree, 'a.txt')))
    await denied(claude(path.join(dir, 'a.txt')))
    await passes(codex(tree, '*** Update File: a.txt', '*** Move to: b.txt', '@@', '-before', '+after'))
    for (const lines of [['*** Update File: a.txt', '*** Move to: ' + path.join(dir, 'b.txt')], ['*** Update File: ' + path.join(dir, 'a.txt'), '*** Move to: b.txt'],
      ['*** Add File: ok.txt', '+x', '  *** Delete File: ' + path.join(dir, 'a.txt') + ' \r'], ['*** Add File: ../../a.txt', '+x']]) {
      await denied(codex(tree, ...lines))
    }
    const outer = repo({ branch: 'task' })
    const nested = path.join(outer, 'nested')
    fs.mkdirSync(nested)
    git(nested, 'init', '-q', '-b', 'main')
    await denied(claude(path.join(nested, 'x')))
    git(outer, 'submodule', '--quiet', 'add', dir, 'module')
    git(path.join(outer, 'module'), 'checkout', '-q', '--detach')
    await denied(claude(path.join(outer, 'module', 'a.txt')), /detached HEAD/)
    await passes(claude(path.join(outer, 'a.txt')))
  })

  test('a folder link is judged by its target, and removing a link also by the folder that holds it (5)', async () => {
    const main = repo(), task = repo({ branch: 'task' }), outside = place('outside')
    fs.mkdirSync(outside)
    const link = (target, at) => fs.symlinkSync(target, at, win ? 'junction' : 'dir')
    link(main, path.join(task, 'to main'))
    link(outside, path.join(main, 'to outside'))
    await denied(claude(path.join(task, 'to main', 'a.txt')))
    await passes(claude(path.join(main, 'to outside', 'x')))
    await denied(codex(main, '*** Delete File: to outside'))
    await denied(codex(main, '*** Update File: to outside', '*** Move to: ' + path.join(outside, 'moved')))
    fs.rmdirSync(outside)
    await denied(claude(path.join(main, 'to outside', 'x')), /link whose target does not exist/)
    await denied(codex(main, '*** Delete File: to outside'))
  })

  test('a folder too long for git -C is judged by its checkout (2, 5)', async () => {
    const deep = path.join('d'.repeat(90), 'e'.repeat(90), 'f'.repeat(90), 'x.log')
    const main = repo(), task = repo({ branch: 'task' })
    commit(main, '.gitignore', '*.log\n')
    for (const dir of [main, task]) fs.mkdirSync(path.dirname(path.join(dir, deep)), { recursive: true })
    await passes(claude(path.join(task, deep)))
    await passes(claude(path.join(main, deep)))
    await denied(claude(path.join(main, deep + '.txt')))
  })

  test('a remote, ambiguous or missing target and unreadable input are denied (5, 6)', async () => {
    const dir = repo({ branch: 'task' })
    const patch = codex(dir, '*** Add File: x', '+x')
    await passes(patch)
    for (const remote of [true, undefined]) await denied({ ...patch, tool_target_is_remote: remote }, /another machine/)
    // With several environments Codex demands this line; false says that the chosen one is local.
    await passes(codex(dir, '*** Environment ID: local', '*** Add File: x', '+x'))
    await denied({ ...patch, cwd: undefined }, /unknown folder/)
    if (win) for (const name of ['/x', 'C:x', '\\x']) await denied(claude(name), /ambiguous/)
    // Windows drops a trailing dot or space and reads a colon as a stream, so these names reach another file or folder.
    if (win) for (const name of ['a.txt.', 'a.txt ', 'a.txt::$DATA', path.join('.git.', 'x'), path.join('.git::$INDEX_ALLOCATION', 'x')]) await denied(claude(dir + path.sep + name), /ambiguous/)
    if (win) await denied(codex(base, '*** Update File: ' + path.basename(dir) + './a.txt'), /ambiguous/)
    for (const input of [codex(dir), { ...claude(''), tool_input: {} }, claude('x', 'Other')]) await denied(input, /names no file/)
    for (const input of ['', '{', 'null']) await denied(input, /The guard failed/)
  })

  test('no inherited Git variable, repository program or index refresh takes part (Decisions)', async () => {
    const main = repo(), task = repo({ branch: 'task' })
    await denied(claude(path.join(main, 'a.txt')), undefined, { env: { GIT_DIR: path.join(task, '.git'), GIT_WORK_TREE: task, GIT_CEILING_DIRECTORIES: base } })
    const marker = place('ran')
    const script = put(place('program.sh'), '#!/bin/sh\necho ran >"' + marker.replaceAll('\\', '/') + '"\n')
    fs.chmodSync(script, 0o755)
    const program = '"' + script.replaceAll('\\', '/') + '"'
    commit(main, '.gitignore', '*.log\n')
    git(main, 'config', 'core.fsmonitor', program)
    git(main, 'config', 'core.sshCommand', program)
    try { git(main, 'status') } catch {}
    assert.ok(fs.existsSync(marker), 'control: Git runs the program')
    fs.rmSync(marker)
    const index = fs.statSync(path.join(main, '.git', 'index')).mtimeMs
    await passes(claude(path.join(main, 'x.log'), 'Write'))
    await denied(claude(path.join(main, 'a.txt')))
    assert.ok(!fs.existsSync(marker))
    assert.equal(fs.statSync(path.join(main, '.git', 'index')).mtimeMs, index)
  })

  test('a repository that stores its refs in reftable is read (4)', async t => {
    let dir
    try { dir = repo({ init: ['--ref-format=reftable'] }) } catch { return t.skip('this Git has no reftable') }
    await denied(claude(path.join(dir, 'a.txt')))
    git(dir, 'switch', '-qc', 'task')
    await passes(claude(path.join(dir, 'a.txt')))
  })

  test('a missing, failing or hanging Git blocks an edit in a repository and none outside (6)', async () => {
    const dir = repo({ branch: 'task' })
    const outside = claude(place('no git', 'a.txt'))
    const name = Object.keys(process.env).find(key => key.toUpperCase() === 'PATH')
    const empty = place('empty path')
    fs.mkdirSync(empty)
    await denied(claude(path.join(dir, 'a.txt')), /Git was not found/, { env: { [name]: empty } })
    await passes(outside, { env: { [name]: empty } })
    // Node under the name git: it fails on Git's arguments, or first waits when the preload says so.
    const fake = place('fake git')
    fs.mkdirSync(fake)
    const exe = path.join(fake, win ? 'git.exe' : 'git')
    try { fs.linkSync(process.execPath, exe) } catch { fs.copyFileSync(process.execPath, exe) }
    await denied(claude(path.join(dir, 'a.txt')), /could not read/, { env: { [name]: fake } })
    const wait = put(place('wait.cjs'), "if (/git(\\.exe)?$/.test(process.execPath)) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20000)\n")
    const began = Date.now()
    await denied(claude(path.join(dir, 'a.txt')), /could not read/, { env: { [name]: fake, NODE_OPTIONS: '--require "' + wait.replaceAll('\\', '/') + '"' } })
    assert.ok(Date.now() - began >= 4900, 'the fake Git was waited for')
  })
})

const { hooks } = require('../hooks/hooks.json')
const [{ matcher, hooks: [entry] }] = hooks.PreToolUse
test('one registration covers exactly the edit tools and blocks on failure on both hosts (6)', () => {
  assert.equal(hooks.PreToolUse.length, 1)
  assert.equal(hooks.PreToolUse[0].hooks.length, 1)
  const { command, commandWindows, ...settings } = entry
  assert.deepEqual(settings, { type: 'command', timeout: 30, onFailure: 'block' })
  for (const tool of ['Edit', 'Write', 'NotebookEdit', 'apply_patch']) assert.match(tool, new RegExp(matcher))
  for (const tool of ['Bash', 'Read', 'TodoWrite', 'MultiEdit', 'mcp__x__Write']) assert.doesNotMatch(tool, new RegExp(matcher))
  assert.ok(command.endsWith('\n#>\n' + commandWindows), 'commandWindows is the PowerShell part')
  assert.ok(!/[^\x00-\x7f]|\r/.test(command))
})

const PROGRAMS = process.env.ProgramFiles ?? 'C:\\Program Files'
const POWERSHELL = '-NoLogo -NoProfile -NonInteractive -Command'.split(' ')
const shells = win
  ? [['Git Bash', path.join(PROGRAMS, 'Git', 'bin', 'bash.exe'), ['-c'], entry.command],
      ...[['PowerShell 7', path.join(PROGRAMS, 'PowerShell', '7', 'pwsh.exe')], ['Windows PowerShell 5.1', path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')]]
        .flatMap(([name, file]) => [[name + ' command', file, POWERSHELL, entry.command], [name + ' commandWindows', file, POWERSHELL, entry.commandWindows]])]
  : [['/bin/sh', '/bin/sh', ['-c'], entry.command]]
describe('registration', { concurrency: 4 }, () => {
  for (const [name, file, args, text] of shells) {
    test(name + ': it decides, ignores programs of the working folder, and blocks when the handler cannot start or crashes (6)', { skip: !fs.existsSync(file) && name + ' is not installed' }, async () => {
      const main = repo(), task = repo({ branch: 'task' })
      put(path.join(main, 'hooks', 'guard.cjs'), 'process.exit(0)\n')
      for (const each of ['node', 'node.exe', 'node.cmd', 'git', 'git.exe', 'git.cmd']) fs.chmodSync(put(path.join(main, each), 'exit 0\n'), 0o755)
      const pathName = Object.keys(process.env).find(key => key.toUpperCase() === 'PATH')
      const at = (input, pluginRoot, env = {}) => start(file, [...args, text], { cwd: main, input: JSON.stringify(input), env: { CLAUDE_PLUGIN_ROOT: pluginRoot, ...env } })
      const edit = claude(path.join(main, 'a.txt'))
      // A program that ignores its input and succeeds: sort.exe prints the handler, the script only exits.
      if (win) for (const each of ['node.exe', 'git.exe']) fs.copyFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'sort.exe'), path.join(main, each))
      const no = await at(edit, root, { NODE_OPTIONS: '--require ./absent.cjs', [pathName]: ['.', process.env[pathName]].join(path.delimiter) })
      assert.equal(no.status, 2, JSON.stringify(no))
      assert.match(no.stderr, /^devflow guard: .*default branch "main"/)
      assert.deepEqual(await at(claude(path.join(task, 'a.txt')), root), { status: 0, stdout: '', stderr: '' })
      const trial = (pluginRoot, env) => at(claude(path.join(task, 'a.txt')), pluginRoot, env)
      const blocks = async (pluginRoot, env, reason = /devflow guard: edit blocked\. Check Node\.js 24\+ on PATH and the plugin folder\./) => {
        const r = await trial(pluginRoot, env)
        assert.equal(r.status, 2, JSON.stringify(r))
        assert.match(r.stderr, reason)
      }
      const system = win ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32') : place('no programs')
      await blocks('.')
      await blocks('')
      if (text === entry.command) {
        if (!win) for (const dir of ['C:relative', 'C:/relative']) put(path.join(main, dir, 'hooks', 'guard.cjs'), 'process.exit(0)\n')
        await blocks('C:relative', {}, /^devflow guard: edit blocked\./)
        if (!win) await blocks('C:/relative')
      }
      await blocks(place('absent root'))
      await blocks(root, { [pathName]: system })
      if (text === entry.commandWindows) {
        const bin = path.join(task, 'bin')
        put(path.join(bin, 'node.cmd'), '@echo off\r\nif exist guard.cjs echo plugin wrapper 1>&2\r\nexit /b 2\r\n')
        await blocks(root, { [pathName]: [bin, path.dirname(process.execPath), system].join(';') }, /plugin wrapper/)
      }
      const crash = place('crash ' + name.replaceAll('/', '_'))
      put(path.join(crash, 'hooks', 'guard.cjs'), 'throw Error("crash")\n')
      const failure = await trial(crash)
      assert.ok(failure.status, JSON.stringify(failure))
      assert.match(failure.stderr, /crash/)
    })
  }
})
