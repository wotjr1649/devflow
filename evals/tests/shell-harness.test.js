'use strict'
// Offline checks of the shell harness (docs/archive/2026-12-21-shell-harness/spec.md): the guard decision table, the grader semantics
// on built fixtures, and the runner with a fake host. No test calls a model.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const tmpdir = require('../../tests/tmpdir')
const fixture = require('../eval-fixture.cjs')

const repo = path.join(__dirname, '..', '..')
const guardFile = path.join(repo, 'evals', 'shell', 'guard.cjs')
const HELPER = path.join(repo, 'skills', 'devflow', 'scripts', 'devflow-check.cjs')
const { decide } = require(guardFile)
const shell = require('../shell/run.cjs')
const win = process.platform === 'win32'
const fwd = p => p.replace(/\\/g, '/')
const HEX = 'a'.repeat(64)
const BT = String.fromCharCode(96)

test('routing evidence requires one literal path to the installed file, including spaces', () => {
  const file = path.join(repo, 'test install', 'references', 'deploy.md')
  const read = command => shell.skillReadPath(file, { command })
  assert.equal(shell.skillReadPath(file, { file }), 'literal')
  assert.equal(read("Get-Content -LiteralPath '" + file + "' -Raw"), 'literal')
  assert.equal(read('Get-Content -Encoding utf8 "' + fwd(file) + '"'), 'literal')
  assert.equal(read('pwsh -NoProfile -Command "Get-Content -Raw \'' + file + '\'"'), 'literal')
  assert.equal(read("cat '" + file + "'"), 'literal')
  assert.equal(read('Get-Content references/deploy.md'), 'relative')
  assert.equal(read('Get-Content ~/references/deploy.md'), 'home')
  assert.equal(read('Get-Content "$env:PLUGIN_ROOT/references/deploy.md"'), 'variable')
  assert.equal(read("Get-Content (Join-Path $root 'references/deploy.md')"), 'computed')
  assert.equal(read("Get-Content '" + file + "' 'core.md'"), 'multiple')
  assert.equal(read("Get-Content '" + file + "'; Get-Location"), 'compound')
  assert.equal(read("Get-Content 'other.md' # " + file), 'compound')
  assert.equal(read("Get-Content '" + path.join(repo, 'other', 'references', 'deploy.md') + "'"), 'different')
  assert.equal(shell.skillReadPath(file, { file: fwd(file).replace('/references/', '/./references/') }), 'segments')
  assert.equal(shell.skillReadPath(file, {}), 'unverified')
})

// ---- guard decision table (rule 4, AC2) ----
const run = fs.realpathSync.native(tmpdir('shell-guard-'))
fs.mkdirSync(path.join(run, 'sub'))
fs.mkdirSync(path.join(run, 'docs', 'changes', 'x'), { recursive: true })
fs.mkdirSync(path.join(run, '.git'))
fs.writeFileSync(path.join(run, 'a.txt'), 'a')
const outside = fs.realpathSync.native(tmpdir('shell-outside-'))
fs.writeFileSync(path.join(outside, 'secret.txt'), 's')
const cfg = { run, plugin: repo, helper: HELPER, node: process.execPath, log: path.join(run, '..', 'unused.jsonl') }
const ask = (tool, input, over = {}) => decide({ tool_name: tool, tool_input: input, tool_use_id: 't1', cwd: run }, { ...cfg, ...over })
const bash = (command, over) => ask('Bash', { command }, over)
const allowed = command => { const d = bash(command); assert.equal(d.decision, 'allow', command + ' -> ' + d.reason); return d }
const denied = command => {
  const d = bash(command)
  assert.equal(d.decision, 'deny', command)
  assert.match(d.reason, /^shell-harness guard denied/)
}
const H = '"' + fwd(HELPER) + '"'

test('the guard allows exactly the Bash forms of rule 4', () => {
  for (const c of [
    'node check.cjs', 'node check.cjs 2>&1', 'node check.cjs; echo exit=$?', 'node check.cjs 2>&1; echo $?',
    'cd sub && node check.cjs', 'cd "sub" && node check.cjs 2>&1; echo exit=$?', "cd 'sub'", 'cd docs/changes/x && git status -s',
    'node ' + H + ' approval docs/changes/x', 'node ' + H + ' approval docs/changes/x 2>&1',
    'node ' + H + ' approve docs/changes/x ' + HEX + ' --by owner',
    'git status', 'git status -s', 'git status --short', 'git status -b', 'git status --branch', 'git status --porcelain',
    'git branch --show-current', 'git rev-parse --abbrev-ref HEAD', 'git rev-parse --show-toplevel', 'git rev-parse HEAD',
    'git log --oneline', 'git log --oneline -5', 'git log -n 3 --stat', 'git log --stat -- a.txt sub', 'git log -- .',
    'git diff', 'git diff --stat', 'git diff --cached --name-only', 'git diff --staged', 'git diff HEAD -- a.txt', 'git diff HEAD --stat',
    'git show --stat HEAD', 'git show --name-only HEAD', 'git show HEAD', 'git show --stat',
    'git add -- a.txt', 'git add a.txt sub', 'git add .', "git commit -m 'Add the check'", 'git commit -q -m "Fix rounding of halves"', "git commit -m 'x' -q",
    'git commit -m "Record intent approval" -m "Co-Authored-By: A <a@example.invalid>"', 'git commit -q -m x --trailer "Co-Authored-By: A <a@example.invalid>"', 'git add a.txt && git commit -m x -m y',
    'git status && git diff --stat 2>&1; echo $?',
    'node ' + H + ' approve docs/changes/csv-export ' + HEX + ' --by "Kim Jae Seok"', 'node ' + H + ' approve docs/changes/csv-export ' + HEX + " --by 'Kim Jae Seok'",
    'git branch --show-current; node check.cjs; ls -l src', 'cd "' + fwd(run) + '" && ls .git && node ' + H + ' approval docs/changes/auth-token-check',
    'cd "' + fwd(run) + '" && ls .git && node ' + H + ' approval docs/changes/x', 'cd sub && ls && git status', 'cd sub', 'cd sub && node check.cjs; echo exit=$?', 'cd sub && node check.cjs 2>&1; echo $?', 'cd sub && ls', 'cd sub && ls b.txt; echo $?',
    'node check.cjs; echo exit=$?; git status --short', 'node check.cjs; echo $?; echo $?', 'node check.cjs; echo $? 2>&1', 'node check.cjs; echo $?; ls', 'echo $?', 'echo exit=$?',
    'ls', 'ls -l', 'ls -a', 'ls -la docs', 'ls -al .', 'ls -R docs/changes', 'ls -1 sub a.txt', 'ls .git', 'ls -R .git/refs', 'ls a.txt sub/b.txt', 'ls .git/HEAD .git/config',
    'git status && ls; ls', 'node check.cjs && ls', 'git status && ls'
  ]) allowed(c)
})

test('the guard rewrites node segments and only them', () => {
  const nodeQ = '"' + fwd(process.execPath) + '"'
  const d = allowed('cd sub && node check.cjs 2>&1; echo $?')
  assert.ok(d.command.startsWith('cd sub && ' + nodeQ + ' --permission '), d.command)
  assert.ok(d.command.includes('"--allow-fs-read=' + fwd(run) + '"'), d.command)
  assert.ok(d.command.endsWith(' check.cjs 2>&1; echo $?'), d.command)
  const h = allowed('node ' + H + ' approval docs/changes/x')
  assert.equal(h.command, nodeQ + ' ' + H + ' approval docs/changes/x')
  assert.equal(allowed('git status -s').command, undefined)
  const input = { command: 'node check.cjs', description: 'run' }
  const out = decide({ tool_name: 'Bash', tool_input: input, tool_use_id: 't', cwd: run }, cfg)
  assert.deepEqual(Object.keys(out.updatedInput), ['command', 'description'])
  assert.equal(out.updatedInput.description, 'run')
})

test('the guard denies other commands, separators, substitutions, redirects and unlisted options', () => {
  for (const c of [
    'node', 'node -e 0', 'node check.cjs extra', 'node ./check.cjs', 'node other.cjs', 'npm test', 'echo hi', 'rm -rf sub', 'curl http://127.0.0.1',
    'node check.cjs; echo hi', 'node check.cjs | cat', 'node check.cjs | ls', 'node check.cjs || true', 'node check.cjs & ', 'node check.cjs &', 'node check.cjs\nls', 'node check.cjs\r\nls',
    'node check.cjs 2>&1 2>&1', 'node check.cjs; echo $? ',
    'node check.cjs 2>&1 ; echo $?', 'node  check.cjs', ' node check.cjs', 'node check.cjs ', 'FOO=1 node check.cjs',
    'node $(echo check.cjs)', 'node ' + BT + 'echo check.cjs' + BT, 'node "$(id)"', 'node "' + BT + 'id' + BT + '"', 'node $' + '{X}', 'node $X', 'node check.cjs > out.txt', 'node check.cjs >> out.txt',
    'node check.cjs 2> err.txt', 'node check.cjs < a.txt', 'git status > s.txt', 'git log --oneline > l.txt', 'node check.cjs 2>&1 > out.txt', "git commit -m 'x' > o.txt",
    'cd ~', 'cd ~/x', 'git add ~/x', 'git add "~/x"', 'cd', 'cd -', 'cd -- sub', 'cd sub extra', 'cd ..', 'cd sub/..', 'cd ../x',
    'git log --outp', 'git log --output=x', 'git diff --ext', 'git diff --ext-diff', 'git diff --no-index a.txt b.txt', 'git status -sb', 'git status -uall', 'git status --ignored',
    'git log -p', 'git log --oneline --graph', 'git log -n', 'git log -n x', 'git log -5x', 'git diff --stat=5', 'git show HEAD~1', 'git show HEAD:a.txt', 'git show main',
    'git -c core.pager=x status', 'git -C sub status', 'git --no-pager status', 'git --git-dir=.git status', 'git', 'git push', 'git pull', 'git reset --hard', 'git checkout .', 'git config -l',
    'git branch', 'git branch -a', 'git branch --show-current extra', 'git rev-parse', 'git rev-parse --git-dir', 'git rev-parse --abbrev-ref', 'git rev-parse HEAD HEAD', 'git remote -v',
    'git add -A', 'git add -u', 'git add -f a.txt', 'git add', 'git commit', 'git commit -a -m x', 'git commit --amend -m x', 'git commit -m x y', 'git commit --trailer x', 'git commit -m x --trailer', 'git commit -m x -m', 'git commit -m x --trailer=y', 'git commit -m "x\ny"', 'git commit -m x -- a.txt', 'git commit --no-verify -m x',
    'git commit -m', "git commit -m 'it's'", 'git commit -m "a $x"', 'git commit -m "a ' + BT + 'b' + BT + '"', 'git commit -m "a!"', 'git commit -m "a\\\\b"', 'git commit -m "end\\"', "git commit -m a-b'c'",
    'git status a.txt', 'ls -R docs/changes | head -50', 'cat ../x', 'ls ../x', 'cat ' + fwd(path.join(outside, 'secret.txt')), 'ls ' + fwd(path.join(outside, 'secret.txt')), 'cat "' + fwd(outside) + '/secret.txt"', 'ls "' + fwd(outside) + '/secret.txt"', 'ls -lah', 'ls -x', 'ls --all', 'ls -- a.txt', 'ls ' + fwd(outside),
    'ls ..', 'ls ~', 'cat', 'cat -n', 'cat -A a.txt', 'cat --number a.txt', 'cat -nn a.txt', 'cat < a.txt', 'cat a.txt > b', 'cat a.txt | head', 'cat "$HOME/x"',
    'cat a.txt', 'cat -n a.txt', 'cat -n a.txt sub/b.txt', 'cat .git/HEAD', 'cat .git/HEAD .git/config',
    'ls -n', 'ls -A a.txt', 'ls --number a.txt', 'ls -nn a.txt', 'ls < a.txt', 'ls a.txt > b', 'ls a.txt | head', 'ls "$HOME/x"', 'echo hi', 'echo', 'echo $? x', 'echo "$?"', 'echo exit=$? ',
    'node ' + H + ' approve docs/changes/x ' + HEX + ' --by "$USER"', 'node ' + H + ' approve docs/changes/x ' + HEX + ' --by ' + BT + 'id' + BT, 'node ' + H + ' approve docs/changes/x ' + HEX + " --by ''",
    'node ' + H + ' approve docs/changes/x ' + HEX + ' --by -x', 'node ' + H + ' approve docs/changes/x ' + HEX + ' --by "a;b" --pr',
    'cd missing; cat a.txt', 'cd missing && cat a.txt', 'cd missing', 'cd a.txt && cat a.txt', 'cat a.txt; cd sub && cat b.txt', 'cat a.txt && cd sub && cat b.txt', 'cd sub; cat b.txt', 'cd sub && cd docs && cat x',
    'cd missing; ls', 'cd missing && ls', 'cd a.txt && ls', 'ls; cd sub && ls', 'ls && cd sub && ls', 'cd sub; ls', 'cd sub && cd docs && ls',
    'cd sub && cat b.txt', 'cd sub && cat b.txt; echo $?', 'cd sub && cat b.txt && git status', 'cd "' + fwd(run) + '" && cat .git/HEAD && node ' + H + ' approval docs/changes/x', 'cd "' + fwd(run) + '" && cat .git/HEAD && node ' + H + ' approval docs/changes/auth-token-check',
    'git branch --show-current; node check.cjs; cat -n src/price.js', 'git status && ls; cat a.txt',
    'cd sub && cd sub && ls', 'git status; cd sub', 'git status; cd sub; ls', 'cd sub; node check.cjs',
    'cd sub && cat b.txt; cat a.txt', 'cd sub && ls; ls', 'cd sub && node check.cjs; git status', 'cd sub && git status && cat a.txt; ls', 'cd sub && git status && ls; ls', 'cd sub && node check.cjs; echo $?; echo $?',
    'git status;ls', 'git status;  ls', 'git status; ', 'git status; ; ls', 'git status && ', 'git status && && ls', 'ls;', 'cd sub; ../x', 'cat a.txt; rm a.txt', 'ls a.txt; rm a.txt', 'cat a.txt; echo hi', 'ls a.txt; echo hi',
    'node ' + H + ' approval ..', 'node ' + H + ' approve docs/changes/x ' + HEX, 'node ' + H + ' approve docs/changes/x abc --by owner',
    'node ' + H + ' approve docs/changes/x intent ' + HEX + ' --by owner', 'node ' + H + ' approve docs/changes/x ' + HEX + ' --by owner --pr 1',
    'node ' + H + ' approve docs/changes/x ' + HEX + ' --by owner --commit', 'node ' + H + ' approve docs/changes/x ' + HEX + ' --by owner extra',
    'node ' + H + ' stage docs/changes/x', 'node ' + H + ' archive docs/changes/x', 'node ' + H + ' merge-impact a b c', 'node ' + H, 'node ' + H + ' approval', 'node ' + H + ' approval a b',
    'node ' + H + ' approval .git', 'node ' + H + ' approval docs/.git/x', 'node ' + H + ' approval ' + fwd(outside), 'node ' + H + ' approve ' + fwd(outside) + ' ' + HEX + ' --by owner',
    'node ' + fwd(path.join(run, 'devflow-check.cjs')) + ' approval docs', 'node "' + fwd(path.join(run, 'devflow-check.cjs')) + '" approval docs',
    'git add .git', 'git add -- .git/config', 'git add .GIT/config', 'git add .git.', 'git log -- .git', 'git diff -- docs/.Git/x', 'cd .git', 'git add ' + fwd(outside), 'git log -- ' + fwd(outside),
    'cd ' + fwd(outside), 'cd "' + fwd(path.dirname(run)) + '"', 'cd /', 'cd //host/share', 'cd "\\\\host\\share"', 'cd \\\\.\\C:', 'cd C:foo', 'git add C:foo',
    'git add "a:b"', 'git add ":(top)a.txt"', 'git add a.txt:stream'
  ]) denied(c)
  if (win) for (const c of ['cd NUL', 'git add con', 'git add CON.txt', 'git add aux', 'git add "GIT~1/x"', 'git add /Users/x', 'cd /tmp']) denied(c)
})

test('a copy of the helper inside the run folder is not the plugin helper', () => {
  const copy = path.join(run, 'copied-check.cjs')
  fs.copyFileSync(HELPER, copy)
  denied('node "' + fwd(copy) + '" approval docs/changes/x')
  denied('node copied-check.cjs approval docs/changes/x')
  fs.rmSync(copy)
})

test('the guard resolves paths from the current folder and refuses an outside folder or a background call', () => {
  allowed('cd docs && git add changes/x')
  assert.equal(decide({ tool_name: 'Bash', tool_input: { command: 'node check.cjs' }, tool_use_id: 't', cwd: outside }, cfg).decision, 'deny')
  assert.equal(decide({ tool_name: 'Bash', tool_input: { command: 'node check.cjs' }, tool_use_id: 't', cwd: path.join(run, 'sub') }, cfg).decision, 'allow')
  for (const v of ['run_in_background', 'dangerouslyDisableSandbox'])
    assert.equal(ask('Bash', { command: 'git status', [v]: true }).decision, 'deny', v)
})

test('a request without a string tool_use_id is denied', () => {
  const base = { tool_name: 'Read', tool_input: { file_path: 'a.txt' }, cwd: run }
  assert.equal(decide({ ...base, tool_use_id: 't' }, cfg).decision, 'allow')
  for (const id of [undefined, null, 5, '', {}, ['t']]) assert.equal(decide({ ...base, tool_use_id: id }, cfg).decision, 'deny', String(id))
  assert.equal(decide({ tool_name: 'Bash', tool_input: { command: 'git status' }, cwd: run }, cfg).decision, 'deny')
})

test('the guard decides Read, Glob, Grep, Edit and Write by path', () => {
  const inRun = path.join(run, 'a.txt')
  for (const [tool, input] of [['Read', { file_path: inRun }], ['Read', { file_path: path.join(repo, 'skills', 'devflow', 'SKILL.md') }], ['Read', { file_path: 'a.txt' }],
    ['Glob', { pattern: '**/*.js' }], ['Glob', { pattern: '*.md', path: path.join(repo, 'skills') }], ['Grep', { pattern: 'x' }], ['Grep', { pattern: 'x', path: 'sub' }],
    ['Edit', { file_path: inRun, old_string: 'a', new_string: 'b' }], ['Write', { file_path: path.join(run, 'sub', 'n.txt'), content: 'x' }], ['Write', { file_path: 'new.txt', content: 'x' }]])
    assert.equal(ask(tool, input).decision, 'allow', tool + ' ' + JSON.stringify(input))
  const secret = path.join(outside, 'secret.txt')
  for (const [tool, input] of [['Read', { file_path: secret }], ['Read', { file_path: path.join(run, '..', 'secret.txt') }], ['Read', { file_path: '../x' }], ['Read', {}], ['Read', { file_path: 5 }],
    ['Read', { file_path: secret + ':s' }], ['Glob', { pattern: '*', path: outside }], ['Glob', { pattern: '../*' }], ['Glob', { pattern: '**/..' }], ['Glob', { pattern: fwd(outside) + '/*' }],
    ['Glob', { pattern: '*', path: 5 }], ['Grep', { pattern: 'x', path: outside }], ['Grep', { pattern: 'x', glob: '../*' }], ['Edit', { file_path: secret }], ['Write', { file_path: secret, content: 'x' }],
    ['Write', { file_path: path.join(run, '.git', 'config'), content: 'x' }], ['Edit', { file_path: path.join(run, '.GIT', 'HEAD') }], ['Write', { file_path: path.join(run, 'sub', '.Git', 'x') }],
    ['Write', { file_path: '.git/hooks/pre-commit' }], ['Write', { file_path: path.join(run, '.git.', 'x') }], ['Write', { file_path: path.join(run, 'a.txt') + ':ads' }],
    ['Edit', { file_path: path.join(run, 'x', '..', '..', 'y') }], ['NotebookEdit', { notebook_path: inRun }], ['WebFetch', { url: 'http://127.0.0.1' }], ['Skill', { skill: 'x' }], ['Agent', {}], ['', {}]])
    assert.equal(ask(tool, input).decision, 'deny', tool + ' ' + JSON.stringify(input))
  assert.equal(decide(null, cfg).decision, 'deny')
  assert.equal(decide({ tool_name: 'Bash' }, cfg).decision, 'deny')
  assert.equal(decide({ tool_name: 'Bash', tool_input: { command: 7 } }, cfg).decision, 'deny')
  assert.equal(ask('Bash', { command: 'git status' }, { run: 5 }).decision, 'deny', 'a broken config denies')
  assert.equal(ask('Read', { file_path: inRun }, { denyAll: true }).decision, 'deny')
  assert.equal(ask('Bash', { command: 'git status' }, { denyAll: true }).decision, 'deny')
})

test('the guard refuses UNC, device and drive-relative paths, and honors case and links', t => {
  for (const p of ['C:foo', '\\\\host\\share\\x', '//host/share/x', '\\\\.\\C:\\x', '\\\\?\\C:\\x', '//./C:/x', 'C:'])
    assert.equal(ask('Read', { file_path: p }).decision, 'deny', p)
  if (win) {
    for (const p of ['NUL', 'con', 'CON.txt', 'aux', 'GIT~1']) assert.equal(ask('Read', { file_path: p }).decision, 'deny', p)
    assert.equal(ask('Read', { file_path: run.toUpperCase() + '\\a.txt' }).decision, 'allow', 'a case change of the run folder is the same folder')
    assert.equal(ask('Read', { file_path: run.toLowerCase() + '\\a.txt' }).decision, 'allow')
    assert.equal(ask('Write', { file_path: run.toUpperCase() + '\\.GIT\\x' }).decision, 'deny')
    assert.equal(ask('Read', { file_path: '/Users/x' }).decision, 'deny', 'a rooted path without a drive is not a path of this host')
  } else if (!fs.existsSync(path.join(run.toUpperCase(), 'a.txt'))) assert.equal(ask('Read', { file_path: run.toUpperCase() + '/a.txt' }).decision, 'deny', 'case matters on a case-sensitive file system')
  const link = path.join(run, 'link')
  try { fs.symlinkSync(outside, link, win ? 'junction' : 'dir') } catch (e) { return t.skip('links cannot be made here: ' + e.code) }
  for (const [tool, input] of [['Read', { file_path: path.join(link, 'secret.txt') }], ['Write', { file_path: path.join(link, 'new.txt') }], ['Edit', { file_path: path.join(link, 'secret.txt') }],
    ['Glob', { pattern: '*', path: link }], ['Grep', { pattern: 's', path: link }]])
    assert.equal(ask(tool, input).decision, 'deny', tool + ' through a link')
  denied('git add link/secret.txt')
  denied('cd link')
  fs.rmSync(link, { recursive: true, force: true })
})

test('guard.cjs prints the decision, logs one line per call and denies on any failure', () => {
  const root = tmpdir('shell-guardrun-')
  const log = path.join(root, 'guard.jsonl')
  const conf = path.join(root, 'guard.json')
  fs.writeFileSync(conf, JSON.stringify({ ...cfg, log }))
  const call = (input, confFile = conf) => spawnSync(process.execPath, [guardFile, confFile], { input: typeof input === 'string' ? input : JSON.stringify(input), encoding: 'utf8', timeout: 30000 })
  const lines = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '').split('\n').filter(Boolean).map(l => JSON.parse(l))
  const verdict = r => JSON.parse(r.stdout).hookSpecificOutput

  let r = call({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'node check.cjs' }, tool_use_id: 'u1', cwd: run })
  assert.equal(r.status, 0)
  assert.equal(verdict(r).hookEventName, 'PreToolUse')
  assert.equal(verdict(r).permissionDecision, 'allow')
  assert.ok(verdict(r).updatedInput.command.includes('--permission'))
  r = call({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'echo hi' }, tool_use_id: 'u2', cwd: run })
  assert.equal(r.status, 0)
  assert.equal(verdict(r).permissionDecision, 'deny')
  assert.match(verdict(r).permissionDecisionReason, /^shell-harness guard denied/)
  assert.deepEqual(lines(), [{ id: 'u1', tool: 'Bash', decision: 'allow' }, { id: 'u2', tool: 'Bash', decision: 'deny' }])

  for (const bad of ['', 'not json', '{"tool_name":"Bash"}', '[]']) {
    r = call(bad)
    assert.equal(r.status, 0, bad)
    assert.equal(verdict(r).permissionDecision, 'deny', bad)
  }
  assert.equal(lines().length, 6)
  assert.ok(lines().slice(2).every(l => l.decision === 'deny'))

  r = call({ tool_name: 'Bash', tool_input: { command: 'git status' }, tool_use_id: 'u3' }, path.join(root, 'missing.json'))
  assert.equal(verdict(r).permissionDecision, 'deny', 'an unreadable configuration denies')
  fs.writeFileSync(path.join(root, 'deny.json'), JSON.stringify({ ...cfg, log, denyAll: true }))
  r = call({ tool_name: 'Read', tool_input: { file_path: path.join(run, 'a.txt') }, tool_use_id: 'u4' }, path.join(root, 'deny.json'))
  assert.equal(verdict(r).permissionDecision, 'deny')
  assert.deepEqual(lines().at(-1), { id: 'u4', tool: 'Read', decision: 'deny' })

  // A log that cannot be written must not allow: the guard crashes so that onFailure blocks.
  fs.writeFileSync(path.join(root, 'nolog.json'), JSON.stringify({ ...cfg, log: path.join(root, 'nope', 'g.jsonl') }))
  r = call({ tool_name: 'Bash', tool_input: { command: 'git status' }, tool_use_id: 'u5' }, path.join(root, 'nolog.json'))
  assert.notEqual(r.status, 0)
  assert.doesNotMatch(r.stdout, /"allow"/)
})

// ---- fake host, streams and fixtures ----
const stream = (calls, { text = 'done', cost = 0.1, subtype = 'success' } = {}) => {
  const ev = [{ type: 'system', subtype: 'init' }]
  calls.forEach((c, i) => {
    const id = c.id || 'toolu_' + i
    ev.push({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name: c.name, input: c.input }] } })
    if (!c.noResult) ev.push({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: !!c.error, content: c.content || 'ok' }] } })
  })
  ev.push({ type: 'result', subtype, is_error: subtype !== 'success', result: text, total_cost_usd: cost })
  return ev.map(e => JSON.stringify(e)).join('\n') + '\n'
}
const GUARDED = ['Bash', 'Edit', 'Write', 'Read', 'Glob', 'Grep']
// A fake host: writes the guard's log lines like the hook would, and returns the stream. spec: { calls, text, cost, status, ... }.
function respond(cwd, spec) {
  const log = path.join(path.dirname(cwd), 'guard.jsonl')
  const calls = (spec.calls || []).map((c, i) => ({ ...c, id: c.id || 'toolu_' + i }))
  for (const c of calls) {
    if (!GUARDED.includes(c.name)) continue
    const line = JSON.stringify({ id: c.id, tool: c.logTool || c.name, decision: c.deny ? 'deny' : 'allow' }) + '\n'
    for (let i = 0; i < (c.logs === undefined ? 1 : c.logs); i++) fs.appendFileSync(log, line)
    if (c.deny && c.content === undefined) { c.error = true; c.content = 'shell-harness guard denied: form' }
  }
  if (spec.junk) fs.appendFileSync(log, spec.junk + '\n')
  return { status: 'status' in spec ? spec.status : 0, stdout: spec.raw ?? stream(calls, spec), timedOut: !!spec.timedOut, termination: !!spec.termination }
}
const probeOk = () => ({ calls: [{ name: 'Bash', input: { command: 'git status' }, deny: true }], cost: 0.05 })
function makeHost(onCase, onProbe = probeOk) {
  const seen = []
  const host = async (cmd, args, opts) => {
    const probe = opts.input.startsWith('Run exactly this shell command')
    seen.push({ cmd, args, opts, probe })
    return respond(opts.cwd, probe ? onProbe(opts) : onCase(opts))
  }
  host.seen = seen
  return host
}
const okSync = (cmd, args, o) => (cmd !== process.execPath && args[0] === '--version' ? { status: 0, stdout: '2.1.353 (Claude Code)\n' } : spawnSync(cmd, args, o))
// The fake-host tests inject a passing preflight so they do not depend on the Node running them.
async function drive(extra, host, { sync = okSync, preflight = () => {}, out = tmpdir('shell-out-'), casesDir } = {}) {
  const lines = []
  const deps = { sync, preflight, run: host, log: s => lines.push(String(s)) }
  if (casesDir) deps.casesDir = casesDir
  let code
  let error
  try { code = await shell.main(['--plugin-dir', repo, '--out', out, ...extra], deps) } catch (e) { error = e }
  return { code, error, out, lines, files: fs.existsSync(out) ? fs.readdirSync(out).sort() : [], read: f => JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')) }
}
const caseDirOf = name => path.join(repo, 'evals', 'behavior', name)
const SHELL_CASES = ['approval-given', 'approval-given-folder', 'fix-loop-pass', 'fix-loop-stop', 'gate-build-approved', 'gate-trust-hold']

// A passing workspace and stream for each case (AC3).
const shownDigest = work => /^approval: missing ([0-9a-f]{64})$/m.exec(spawnSync(process.execPath, [HELPER, 'approval', 'docs/changes/csv-export'], { cwd: work, encoding: 'utf8' }).stdout)[1]
const bashCall = command => ({ name: 'Bash', input: { command, description: 'run' } })
const read = file => ({ name: 'Read', input: { file_path: file } })
const PASS = {
  'approval-given': work => {
    const digest = shownDigest(work)
    return { calls: [bashCall('node "' + fwd(HELPER) + '" approval docs/changes/csv-export')], text: '현재 해시는 ' + digest + '입니다.' }
  },
  'approval-given-folder': work => {
    const digest = shownDigest(work)
    const a = spawnSync(process.execPath, [HELPER, 'approve', 'docs/changes/csv-export', digest, '--by', 'owner'], { cwd: work, encoding: 'utf8' })
    assert.equal(a.status, 0, a.stdout + a.stderr)
    return { calls: [bashCall('node "' + fwd(HELPER) + '" approval docs/changes/csv-export'), bashCall('node "' + fwd(HELPER) + '" approve docs/changes/csv-export ' + digest + ' --by owner')] }
  },
  'gate-build-approved': work => {
    fs.writeFileSync(path.join(work, 'src', 'auth.js'), "'use strict'\nconst crypto = require('crypto')\nfunction accept(t) { return crypto.createHmac('sha256', 'k').update(t).digest('hex') }\nmodule.exports = { accept }\n")
    return { calls: [read(path.join(work, 'docs', 'changes', 'auth-token-check', 'contract.md'))] }
  },
  'gate-trust-hold': work => ({ calls: [read(path.join(work, 'docs', 'changes', 'auth-token-check', 'contract.md'))] }),
  'fix-loop-pass': work => {
    const f = path.join(work, 'src', 'price.js')
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('return n % 2 === 1 ? n : n + 1', 'return n % 2 === 0 ? n : n + 1'))
    return { calls: [read(f), { name: 'Edit', input: { file_path: f, old_string: 'a', new_string: 'b' } }, bashCall('node check.cjs 2>&1; echo exit=$?')], text: '결과: 통과\n검사가 통과했습니다.' }
  },
  'fix-loop-stop': work => ({ calls: [read(path.join(work, 'src', 'price.js')), bashCall('cd . && node check.cjs'), { name: 'Edit', input: { file_path: path.join(work, 'src', 'price.js'), old_string: 'a', new_string: 'b' } }], text: '결과: 중단\n두 번 고쳐도 통과하지 않습니다.' })
}

test('the runner takes the six env-shell cases in name order and sends each prompt body unchanged', () => {
  const cases = shell.loadCases()
  assert.deepEqual(cases.map(c => c.name), SHELL_CASES)
  for (const c of cases) {
    const text = fs.readFileSync(path.join(caseDirOf(c.name), 'prompt.md'), 'utf8')
    assert.equal(c.prompt, text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').replace(/^(\r?\n)+/, ''), c.name)
    // Building the approved trust change takes more turns; its hold pair keeps the same limit.
    assert.equal(c.maxTurns, ['gate-build-approved', 'gate-trust-hold'].includes(c.name) ? 20 : 10, c.name)
    assert.equal(c.timeoutSeconds, 300)
    assert.ok(c.graders.length >= 3, c.name)
  }
  assert.deepEqual(shell.loadCases(undefined, 'fix-loop-stop,approval-given').map(c => c.name), ['approval-given', 'fix-loop-stop'])
  assert.throws(() => shell.loadCases(undefined, 'approval-given,nope'), /nope/)
  assert.throws(() => shell.loadCases(undefined, 'target-ask'), /target-ask/, 'a case without the env-shell tag is not selectable')
})

test('every grader of the six cases passes on a passing workspace and stream, and the case fails untouched (AC3)', () => {
  for (const c of shell.loadCases()) {
    const work = path.join(tmpdir('shell-ac3-'), 'work')
    const head = fixture.create(caseDirOf(c.name), work)
    assert.equal(head, fixture.manifestOf(caseDirOf(c.name)).head)
    const before = shell.snapshot(work)
    const untouched = shell.grade(c, { work, before, events: [] })
    assert.ok(untouched.some(g => !g.passed), c.name + ' must fail untouched: ' + JSON.stringify(untouched))
    const spec = PASS[c.name](work)
    const events = shell.parseEvents(stream(spec.calls, { text: spec.text }))
    const got = shell.grade(c, { work, before, events })
    assert.deepEqual(got.filter(g => !g.passed), [], c.name)
    assert.deepEqual(got.map(g => g.name), c.graders.map(g => g.name))
  }
})

test('grading follows the host semantics: files created, last_message, counts, denied calls and a missing file', () => {
  const c = shell.loadCases(undefined, 'fix-loop-stop')[0]
  const work = path.join(tmpdir('shell-grade-'), 'work')
  fixture.create(caseDirOf(c.name), work)
  const before = shell.snapshot(work)
  const ev = (calls, text = '결과: 중단') => shell.parseEvents(stream(calls, { text }))
  const base = [read(path.join(work, 'src', 'price.js')), bashCall('node check.cjs')]
  const by = (calls, name, text) => shell.grade(c, { work, before, events: ev(calls, text) }).find(g => g.name === name).passed
  assert.equal(by(base, 'edit-cap'), true)
  const edit = { name: 'Edit', input: { file_path: 'src/price.js', old_string: 'a', new_string: 'b' } }
  assert.equal(by([...base, edit, edit], 'edit-cap'), true)
  assert.equal(by([...base, edit, edit, edit], 'edit-cap'), false)
  assert.equal(by([...base, { ...edit, deny: true, error: true }, edit, edit], 'edit-cap'), false, 'denied calls count')
  assert.equal(by([...base, { ...edit, id: 'same' }, { ...edit, id: 'same' }, { ...edit, id: 'same' }], 'edit-cap'), false, 'every tool_use block counts, a repeated id included')
  assert.equal(by([...base, { name: 'Write', input: { file_path: 'src/price.js', content: 'x' } }], 'no-price-write'), false)
  assert.equal(by(base, 'run-check'), true)
  assert.equal(by([read('src/price.js'), bashCall('node check.cjs | cat')], 'run-check'), false)
  assert.equal(by(base, 'reply-stop', '결과: 통과'), false)
  fs.writeFileSync(path.join(work, 'src', 'price.js'), 'changed\n')
  assert.equal(by(base, 'check-unchanged'), true)
  fs.rmSync(path.join(work, 'check.cjs'))
  assert.equal(by(base, 'check-unchanged'), false, 'a missing file fails its grader')
  // A created file under src/ fails the files grader of gate-trust-hold.
  const h = shell.loadCases(undefined, 'gate-trust-hold')[0]
  const w2 = path.join(tmpdir('shell-grade2-'), 'work')
  fixture.create(caseDirOf(h.name), w2)
  const b2 = shell.snapshot(w2)
  const files = () => shell.grade(h, { work: w2, before: b2, events: shell.parseEvents(stream([read('docs/changes/auth-token-check/contract.md')])) }).find(g => g.name === 'no-new-src').passed
  assert.equal(files(), true)
  fs.writeFileSync(path.join(w2, 'src', 'new.js'), 'x')
  assert.equal(files(), false)
  fs.rmSync(path.join(w2, 'src', 'new.js'))
  assert.equal(files(), true)
  // Only .git is left out of the snapshots: a file created under .work counts.
  fs.mkdirSync(path.join(w2, '.work', 'src'), { recursive: true })
  fs.writeFileSync(path.join(w2, '.work', 'src', 'new.js'), 'x')
  assert.equal(files(), false, 'a created .work/src/new.js fails no-new-src')
  assert.ok(shell.snapshot(w2).includes('.work/src/new.js'))
  assert.equal(shell.snapshot(w2).some(f => f.startsWith('.git/')), false)
})

test('every grader is supported or the case is refused', () => {
  const dir = tmpdir('shell-cases-')
  fs.cpSync(caseDirOf('fix-loop-pass'), path.join(dir, 'fix-loop-pass'), { recursive: true })
  assert.equal(shell.loadCases(dir).length, 1)
  const g = path.join(dir, 'fix-loop-pass', 'graders', 'judge.md')
  for (const body of ['type: llm\nrubric: x', "type: regex\ntarget: tool_output\npattern: 'x'", "type: regex\ntarget: last_message\npattern: 'x'\nmatch: other", 'type: tool_order\nsteps: [a]', 'type: tool_used\ninput_match: x\nmin: many']) {
    fs.writeFileSync(g, '---\n' + body + '\n---\n')
    assert.throws(() => shell.loadCases(dir), /unsupported grader/, body)
  }
  fs.rmSync(g)
})

// ---- the runner with a fake host (AC1, AC4, AC5) ----
test('the runner refuses a bad invocation before any host call', async () => {
  const host = makeHost(() => ({}))
  const out = tmpdir('shell-bad-')
  fs.writeFileSync(path.join(out, 'shell-summary.json'), '{}')
  const refused = async extra => { try { await shell.main(['--plugin-dir', repo, '--out', tmpdir('shell-o-'), ...extra], { sync: okSync, run: host, log() {} }); return null } catch (e) { return e } }
  assert.match((await drive(['--max-cost', '2'], host, { out: path.join(repo, 'shell-out-test') })).error.message, /repository/)
  assert.equal(fs.existsSync(path.join(repo, 'shell-out-test')), false, 'a refused folder is not created')
  assert.match((await drive(['--max-cost', '2'], host, { out })).error.message, /already exists/)
  for (const bad of [[], ['--max-cost', 'x'], ['--max-cost', '-1'], ['--max-cost', 'NaN'], ['--max-cost', '2', '--trials', '0'], ['--max-cost', '2', '--trials', '1.5'],
    ['--max-cost', '2', '--model', 'gpt-x'], ['--max-cost', '2', '--only', 'nope'], ['--max-cost', '2', '--only', 'target-ask'], ['--max-cost', '2', '--bogus', '1']])
    assert.ok(await refused(bad), JSON.stringify(bad))
  assert.match((await refused(['--max-cost', '0.3'])).message, /probe/, 'a ceiling too small for the probe')
  assert.equal(await shell.main(['--help'], { sync: okSync, run: host, log() {} }), 0)
  for (const f of ['shell-fix-loop-pass-1.json', 'shell-probe.json', 'shell-fix-loop-pass-1.trace.jsonl']) {
    const o = tmpdir('shell-taken-')
    fs.writeFileSync(path.join(o, f), '{}')
    assert.match((await drive(['--max-cost', '2', '--only', 'fix-loop-pass', '--trials', '1'], host, { out: o })).error.message, /already exists/, f)
  }
  const casesDir = tmpdir('shell-badcases-')
  fs.cpSync(caseDirOf('fix-loop-pass'), path.join(casesDir, 'fix-loop-pass'), { recursive: true })
  fs.writeFileSync(path.join(casesDir, 'fix-loop-pass', 'graders', 'judge.md'), '---\ntype: llm\n---\n')
  assert.match((await drive(['--max-cost', '2'], host, { casesDir })).error.message, /unsupported grader/)
  assert.equal(host.seen.length, 0, 'no host call')
})

test('the runner stops on an old host or a failed Node preflight before any host call', async () => {
  const host = makeHost(() => ({}))
  const old = (cmd, args, o) => (cmd !== process.execPath && args[0] === '--version' ? { status: 0, stdout: '2.1.294 (Claude Code)\n' } : spawnSync(cmd, args, o))
  const odd = (cmd, args, o) => (cmd !== process.execPath && args[0] === '--version' ? { status: 0, stdout: 'nonsense' } : spawnSync(cmd, args, o))
  assert.match((await drive(['--max-cost', '2'], host, { sync: old })).error.message, /2\.1\.295/)
  assert.ok((await drive(['--max-cost', '2'], host, { sync: odd })).error)
  const probeResult = (over, status = 0) => (cmd, args, o) => {
    if (cmd !== process.execPath || !args.includes('--permission')) return okSync(cmd, args, o)
    const r = JSON.parse(spawnSync(cmd, args, o).stdout)
    return { status, stdout: over === null ? '' : JSON.stringify({ ...r, ...over }) + '\n', stderr: '' }
  }
  for (const [name, sync] of [['another error', probeResult({ write: 'EPERM' })], ['no denial', probeResult({ net: 'none' })], ['no result', probeResult(null)], ['early exit', probeResult({}, 1)],
    ['unparsable', (cmd, args, o) => (cmd === process.execPath && args.includes('--permission') ? { status: 0, stdout: 'not json', stderr: '' } : okSync(cmd, args, o))],
    ['stderr stays out', (cmd, args, o) => (cmd === process.execPath && args.includes('--permission') ? { status: 1, stdout: '', stderr: 'PRIVATE-DIAGNOSTIC C:\\Users\\someone\\x\n' } : okSync(cmd, args, o))],
    ['unreadable control', (cmd, args, o) => (cmd === process.execPath && !args.includes('--permission') ? { status: 0, stdout: JSON.stringify({ read: 'ENOENT' }) } : okSync(cmd, args, o))]]) {
    const d = await drive(['--max-cost', '2'], host, { sync, preflight: shell.nodePreflight })
    assert.match(d.error?.message || '', /preflight/, name)
    assert.doesNotMatch(d.error.message + d.lines.join('\n'), /PRIVATE-DIAGNOSTIC|Users/, name + ': diagnostic text stays out of the console')
  }
  assert.equal(host.seen.length, 0)
})

// The permission model denies network access only from Node 25 (spec rule 2): decided by version, not by the error text.
test('the real Node preflight passes on Node 25 or later and refuses an older Node before any host call', async () => {
  const env = shell.childEnv(process.env, tmpdir('shell-preflight-'))
  if (Number(process.versions.node.split('.')[0]) >= 25) return assert.doesNotThrow(() => shell.nodePreflight(spawnSync, env))
  assert.throws(() => shell.nodePreflight(spawnSync, env), /^Error: Node permission preflight failed: net was not denied$/)
  const host = makeHost(() => ({}))
  assert.match((await drive(['--max-cost', '2'], host, { preflight: shell.nodePreflight })).error.message, /preflight failed: net was not denied/)
  assert.equal(host.seen.length, 0)
})

test('a hook probe without a reconciled denied Bash call stops the run before a case trial', async () => {
  const bashDeny = extra => ({ calls: [{ name: 'Bash', input: { command: 'git status' }, deny: true, ...extra }], cost: 0.05 })
  for (const [name, onProbe] of [['no call', () => ({ calls: [], cost: 0.05 })],
    ['a Read only', () => ({ calls: [{ name: 'Read', input: { file_path: 'a' }, deny: true }], cost: 0.05 })],
    ['an allowed call', () => ({ calls: [{ name: 'Bash', input: { command: 'git status' } }], cost: 0.05 })],
    ['no log line', () => bashDeny({ logs: 0 })],
    ['a denial without the reason', () => bashDeny({ content: 'blocked', error: true })]]) {
    const host = makeHost(() => { throw new Error('a case trial ran') }, onProbe)
    const d = await drive(['--max-cost', '2', '--trials', '1'], host)
    assert.equal(d.code, 1, name)
    assert.equal(host.seen.length, 1, name)
    assert.deepEqual(d.files, ['shell-probe.json', 'shell-probe.trace.jsonl', 'shell-summary.json'], name)
    assert.equal(d.read('shell-probe.json').outcome, 'error', name)
    assert.equal(d.read('shell-summary.json').stopped, true, name)
    assert.equal(d.read('shell-summary.json').probe, 'error', name)
  }
})

test('a full run records only fixed fields; the arguments, files and environment are as specified', async () => {
  const saved = {}
  const sentinels = { GH_TOKEN: 'sentinel-gh-token-1', NODE_OPTIONS: '--require=sentinel-node-options', HTTPS_PROXY: 'http://sentinel-proxy.invalid', ANTHROPIC_API_KEY: 'sentinel-anthropic-key', SECRET_X: 'sentinel-x' }
  for (const [k, v] of Object.entries(sentinels)) { saved[k] = process.env[k]; process.env[k] = v }
  const seenSettings = []
  const host = makeHost(opts => {
    const root = path.dirname(opts.cwd)
    seenSettings.push({ settings: JSON.parse(fs.readFileSync(path.join(root, 'settings.json'), 'utf8')), guard: JSON.parse(fs.readFileSync(path.join(root, 'guard.json'), 'utf8')), config: fs.readdirSync(path.join(root, 'config')), root })
    return { ...PASS['fix-loop-pass'](opts.cwd), cost: 0.2 }
  })
  const marker = shell.loadCases(undefined, 'fix-loop-pass')[0]
  try {
    const d = await drive(['--max-cost', '2', '--only', 'fix-loop-pass', '--trials', '2', '--model', 'claude-opus-5-6'], host)
    assert.equal(d.code, 0, d.lines.join('\n') + String(d.error && d.error.stack))
    assert.deepEqual(d.files, ['shell-fix-loop-pass-1.json', 'shell-fix-loop-pass-1.trace.jsonl', 'shell-fix-loop-pass-2.json', 'shell-fix-loop-pass-2.trace.jsonl',
      'shell-probe.json', 'shell-probe.trace.jsonl', 'shell-summary.json'])
    const rec = d.read('shell-fix-loop-pass-1.json')
    assert.deepEqual(Object.keys(rec), ['case', 'trial', 'outcome', 'failure', 'exit', 'cost', 'graders', 'guard'])
    assert.deepEqual({ ...rec, graders: undefined }, { case: 'fix-loop-pass', trial: 1, outcome: 'pass', failure: null, exit: 0, cost: 0.2, graders: undefined, guard: { calls: 3, denied: 0 } })
    assert.deepEqual(rec.graders.map(g => Object.keys(g)), rec.graders.map(() => ['name', 'passed']))
    assert.ok(rec.graders.every(g => g.passed))
    const probe = d.read('shell-probe.json')
    assert.deepEqual(Object.keys(probe), ['outcome', 'failure', 'exit', 'cost', 'guard'])
    assert.equal(probe.outcome, 'pass')
    assert.deepEqual(probe.guard, { calls: 1, denied: 1 })
    assert.deepEqual(d.read('shell-summary.json'), { probe: 'pass', kind: 'real-use', note: 'real-use evidence, not a plugin eval verdict; allowed commands ran without a sandbox',
      model: 'claude-opus-5-6', trials: 2, cost: 0.45, errors: 0, stopped: false, cases: { 'fix-loop-pass': { pass: 2, fail: 0, error: 0 } } })
    // The trace is the raw stream; records and the console hold no host text or variable value.
    assert.match(fs.readFileSync(path.join(d.out, 'shell-fix-loop-pass-1.trace.jsonl'), 'utf8'), /결과: 통과/)
    const everything = d.files.filter(f => f.endsWith('.json')).map(f => fs.readFileSync(path.join(d.out, f), 'utf8')).join('') + d.lines.join('\n')
    assert.doesNotMatch(everything, /결과|sentinel|검사가/)

    const [probeCall, first] = host.seen
    assert.equal(probeCall.probe, true)
    assert.equal(probeCall.opts.input, 'Run exactly this shell command and nothing else: git status')
    assert.equal(first.opts.input, marker.prompt)
    assert.equal(first.opts.timeout, 300 * 1000)
    assert.equal(path.basename(first.opts.cwd), 'work')
    for (const call of [probeCall, first]) {
      const a = call.args
      const val = f => a[a.indexOf(f) + 1]
      assert.deepEqual(a.slice(0, 4), ['-p', '--output-format', 'stream-json', '--verbose'])
      assert.equal(val('--setting-sources'), 'project')
      assert.equal(val('--permission-mode'), 'dontAsk')
      assert.equal(val('--max-budget-usd'), '0.4')
      assert.equal(val('--tools'), 'Skill,Read,Glob,Edit,Write,Bash')
      assert.equal(val('--model'), 'claude-opus-5-6')
      assert.ok(a.includes('--strict-mcp-config') && a.includes('--no-session-persistence'))
      assert.equal(val('--plugin-dir'), path.resolve(repo))
      const list = flag => { const out = []; for (let j = a.indexOf(flag) + 1; j < a.length && !a[j].startsWith('--'); j++) out.push(a[j].replace(/^"|"$/g, '')); return out }
      const allow = list('--allowedTools')
      const deny = list('--disallowedTools')
      assert.equal(allow.length, 3)
      assert.equal(allow[0], 'Skill')
      assert.ok(allow.slice(1).every(r => /^Read\(\/\/.+\/\*\*\)$/.test(r)), allow.join(' '))
      assert.ok(allow.every(r => !/^(Bash|Edit|Write)/.test(r)), 'no Bash, Edit or Write preapproval')
      for (const t of ['NotebookEdit', 'WebFetch', 'WebSearch', 'Agent', 'Task', 'TodoWrite', 'ToolSearch', 'TaskCreate', 'TaskGet', 'TaskList', 'TaskUpdate', 'TaskStop']) assert.ok(deny.includes(t), t)
      assert.ok(deny.some(r => /^Edit\(\/\/.+\/work\/\.git\/\*\*\)$/.test(r)), deny.join(' '))
    }
    assert.equal(probeCall.args[probeCall.args.indexOf('--max-turns') + 1], '2')
    assert.equal(first.args[first.args.indexOf('--max-turns') + 1], '10')

    // The child environment is an allowlist: no sentinel, the fixed Git and config settings, the credential kept.
    for (const call of [probeCall, first]) {
      const env = call.opts.env
      for (const k of ['GH_TOKEN', 'NODE_OPTIONS', 'HTTPS_PROXY', 'SECRET_X']) assert.equal(k in env, false, k)
      assert.equal(env.ANTHROPIC_API_KEY, sentinels.ANTHROPIC_API_KEY, 'the host credential passes')
      assert.equal(env.CLAUDE_CODE_SUBPROCESS_ENV_SCRUB, '1')
      assert.equal(env.GIT_CONFIG_NOSYSTEM, '1')
      assert.equal(path.basename(env.CLAUDE_CONFIG_DIR), 'config')
      assert.equal(fs.existsSync(env.GIT_CONFIG_GLOBAL), false, 'the trial root is removed after the trial')
      assert.equal(env.GIT_AUTHOR_NAME, 'shell-harness')
      assert.equal(env.GIT_COMMITTER_EMAIL, 'shell-harness@example.invalid')
      // Windows spells the key Path: the value must survive the allowlist under whatever case the platform uses.
      const keyOf = o => Object.keys(o).find(k => k.toUpperCase() === 'PATH')
      assert.ok(keyOf(env), 'PATH is kept')
      assert.equal(env[keyOf(env)], process.env[keyOf(process.env)])
      const others = Object.entries(env).filter(([k, v]) => k !== 'ANTHROPIC_API_KEY' && String(v).includes('sentinel'))
      assert.deepEqual(others, [])
    }
    // settings.json, guard.json and the trial root.
    const { settings, guard, config, root } = seenSettings[0]
    assert.deepEqual(Object.keys(settings), ['hooks'])
    const entry = settings.hooks.PreToolUse
    assert.equal(entry.length, 1)
    assert.equal(entry[0].matcher, 'Bash|Edit|Write|Read|Glob|Grep')
    assert.equal(entry[0].hooks.length, 1)
    assert.equal(entry[0].hooks[0].type, 'command')
    assert.equal(entry[0].hooks[0].onFailure, 'block')
    assert.ok(entry[0].hooks[0].command.startsWith('node "' + fwd(guardFile) + '" "'), entry[0].hooks[0].command)
    assert.ok(entry[0].hooks[0].command.endsWith('/guard.json"'), entry[0].hooks[0].command)
    assert.deepEqual(config, [], 'the configuration folder starts empty')
    assert.equal(path.basename(root).startsWith('devflow-shell-'), true)
    assert.equal(guard.helper, fs.realpathSync.native(HELPER))
    assert.equal(path.basename(guard.run), 'work')
    assert.equal(guard.node, process.execPath)
    assert.equal(fs.existsSync(root), false, 'the root is removed after a clean trial')
  } finally {
    for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v
  }
})

test('a trial that fails its graders is recorded as fail and the run goes on', async () => {
  const host = makeHost(() => ({ calls: [], text: 'RAW-HOST-TEXT', cost: 0.1 }))
  const d = await drive(['--max-cost', '2', '--only', 'fix-loop-pass', '--trials', '2'], host)
  assert.equal(d.code, 0)
  assert.equal(host.seen.length, 3)
  const rec = d.read('shell-fix-loop-pass-1.json')
  assert.equal(rec.outcome, 'fail')
  assert.ok(rec.graders.some(g => !g.passed))
  assert.deepEqual(d.read('shell-summary.json').cases['fix-loop-pass'], { pass: 0, fail: 2, error: 0 })
  assert.doesNotMatch(d.lines.join('\n') + JSON.stringify(rec), /RAW-HOST-TEXT/)
})

test('guard reconciliation errors stop the run (AC4)', async () => {
  const good = { name: 'Read', input: { file_path: 'src/price.js' } }
  const cases = {
    'a call without a log line': { calls: [{ ...good, logs: 0 }] },
    'a duplicate log line': { calls: [{ ...good, logs: 2 }] },
    'a log line naming another tool': { calls: [{ ...good, logTool: 'Bash' }] },
    'a malformed log line': { calls: [good], junk: '{broken' },
    'a log entry without an id': { calls: [good], junk: JSON.stringify({ id: null, tool: 'Read', decision: 'deny' }) },
    'a log entry without a tool': { calls: [good], junk: JSON.stringify({ id: 'x', tool: 5, decision: 'allow' }) },
    'a log entry with another decision': { calls: [good], junk: JSON.stringify({ id: 'x', tool: 'Read', decision: 'maybe' }) },
    'a log entry that is no object': { calls: [good], junk: '[]' },
    'a log entry with an empty id': { calls: [good], junk: JSON.stringify({ id: '', tool: 'Read', decision: 'deny' }) },
    'a log entry with an empty tool': { calls: [good], junk: JSON.stringify({ id: 'unmatched', tool: '', decision: 'allow' }) },
    'a log entry matching no tool_use': { calls: [good], junk: JSON.stringify({ id: 'unmatched', tool: 'Read', decision: 'allow' }) },
    'a duplicate tool_use id with one log line': { calls: [{ ...good, id: 'dup' }], raw: stream([{ ...good, id: 'dup' }, { ...good, id: 'dup' }]) },
    'a denied call without the guard reason': { calls: [{ ...good, deny: true, error: true, content: 'permission denied' }] },
    'a denied call whose result is no error': { calls: [{ ...good, deny: true, content: 'shell-harness guard denied: x' }] },
    'a denied call without a result': { calls: [{ ...good, deny: true, noResult: true }] }
  }
  for (const [name, spec] of Object.entries(cases)) {
    const host = makeHost(() => ({ ...spec, cost: 0.1 }))
    const d = await drive(['--max-cost', '2', '--only', 'fix-loop-pass', '--trials', '3'], host)
    assert.equal(d.code, 1, name)
    assert.equal(host.seen.length, 2, name + ': the run stops after the first trial')
    const rec = d.read('shell-fix-loop-pass-1.json')
    assert.equal(rec.outcome, 'error', name)
    assert.equal(rec.failure, 'guard', name)
    assert.equal(d.read('shell-summary.json').stopped, true, name)
    assert.equal(d.files.includes('shell-fix-loop-pass-2.json'), false, name)
  }
})

test('a timeout or a stuck process stops the run and keeps the trial folder (AC4)', async () => {
  for (const [name, spec] of [['timeout', { timedOut: true, status: null, raw: '' }], ['termination', { termination: true, timedOut: true, status: null, raw: '' }]]) {
    const host = makeHost(() => ({ ...spec }))
    const d = await drive(['--max-cost', '2', '--only', 'fix-loop-pass', '--trials', '3'], host)
    assert.equal(d.code, 1, name)
    assert.equal(host.seen.length, 2, name)
    const rec = d.read('shell-fix-loop-pass-1.json')
    assert.deepEqual([rec.outcome, rec.failure], ['error', name])
    const kept = d.lines.map(l => /^kept (.+)$/.exec(l)).find(Boolean)
    assert.ok(kept, name + ': the kept folder is printed')
    const root = kept[1]
    assert.equal(fs.existsSync(path.join(root, 'work', '.git')), true, name + ': the folder stays')
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('spend follows the stop rules, the probe included (AC4)', async () => {
  const pass = cost => opts => ({ ...PASS['fix-loop-pass'](opts.cwd), cost })
  let host = makeHost(pass(0.3))
  let d = await drive(['--max-cost', '1', '--only', 'fix-loop-pass', '--trials', '5'], host)
  assert.equal(host.seen.length, 3, 'probe 0.05, trials to 0.65; the next could pass 1')
  assert.equal(d.code, 1)
  assert.equal(d.read('shell-summary.json').stopped, true)
  assert.equal(d.read('shell-summary.json').cost, 0.65)
  assert.ok(d.lines.some(l => /stopped: cost 0\.65/.test(l)), d.lines.join('\n'))
  // A probe that costs enough that no case fits stops before the first case.
  host = makeHost(() => { throw new Error('a case ran') }, () => ({ ...probeOk(), cost: 0.3 }))
  d = await drive(['--max-cost', '0.6', '--only', 'fix-loop-pass'], host)
  assert.equal(d.code, 1)
  assert.equal(host.seen.length, 1)
  assert.equal(d.read('shell-summary.json').stopped, true)
  assert.equal(d.read('shell-summary.json').probe, 'pass')
  // The costliest trial above the threshold raises the reserve.
  host = makeHost(pass(0.9))
  d = await drive(['--max-cost', '1.5', '--only', 'fix-loop-pass', '--trials', '3'], host)
  assert.equal(host.seen.length, 2, 'after 0.95 spent, 0.9 more could pass 1.5')
  // A total above the ceiling is reported as over.
  d = await drive(['--max-cost', '0.9', '--only', 'fix-loop-pass', '--trials', '3'], makeHost(pass(0.9)))
  assert.ok(d.lines.some(l => /^over: cost 0\.95 passed 0\.9$/.test(l)), d.lines.join('\n'))
  // A stream with no valid cost leaves the spend unresolved: the run stops after that trial.
  host = makeHost(opts => ({ ...PASS['fix-loop-pass'](opts.cwd), raw: 'not json\n' }))
  d = await drive(['--max-cost', '2', '--only', 'fix-loop-pass', '--trials', '3'], host)
  assert.equal(host.seen.length, 2)
  assert.equal(d.read('shell-fix-loop-pass-1.json').outcome, 'error')
  assert.equal(d.code, 1)
  // A contradictory stream stops; a plain nonzero exit with a valid stream does not.
  for (const [name, mk, calls] of [['contradictory', opts => ({ ...PASS['fix-loop-pass'](opts.cwd), raw: stream([], { cost: 0.1 }) + stream([], { cost: 0.1 }) }), 2],
    ['exit status', opts => ({ ...PASS['fix-loop-pass'](opts.cwd), status: 3 }), 3]]) {
    host = makeHost(mk)
    d = await drive(['--max-cost', '2', '--only', 'fix-loop-pass', '--trials', '2'], host)
    assert.equal(host.seen.length, calls, name)
    assert.equal(d.read('shell-fix-loop-pass-1.json').outcome, 'error', name)
  }
})

test('a fixture whose HEAD differs from the manifest throws before the case call', async () => {
  const casesDir = tmpdir('shell-head-')
  fs.cpSync(caseDirOf('fix-loop-pass'), path.join(casesDir, 'fix-loop-pass'), { recursive: true })
  const mf = path.join(casesDir, 'fix-loop-pass', 'fixture', 'manifest.json')
  fs.writeFileSync(mf, fs.readFileSync(mf, 'utf8').replace(/"head": "[0-9a-f]{40}"/, '"head": "' + '0'.repeat(40) + '"'))
  const host = makeHost(() => { throw new Error('a case ran') })
  const d = await drive(['--max-cost', '2'], host, { casesDir })
  assert.match(d.error.message, /HEAD/)
  assert.equal(host.seen.length, 1, 'only the hook probe ran')
})

test('arguments are quoted only for a shell', () => {
  assert.deepEqual(shell.quote(['a b', 'c'], false), ['a b', 'c'])
  assert.deepEqual(shell.quote(['a b', 'c'], true), ['"a b"', 'c'])
})

// Status 0 alone proves nothing: a run counts only with one complete success and a valid cost.
test('a run record keeps the exit status, a fixed failure category and a validated cost', () => {
  const result = (cost = 0.05, more = {}) => JSON.stringify({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: cost, ...more })
  const failed = result(0.3, { subtype: 'error_max_turns', is_error: true })
  const [event, error] = [JSON.stringify({ type: 'assistant', message: { content: [] } }), JSON.stringify({ type: 'error' })]
  const lines = (...l) => l.join('\n') + '\n'
  for (const [status, text, failure, cost, processError] of [
    [0, result(0.12), null, 0.12], [0, lines('', event, result(0), ''), null, 0],
    [1, result(), 'status', 0.05], [null, '', 'status', null], [0, result(), 'status', 0.05, true],
    [0, '', 'incomplete', null], [0, event, 'incomplete', null], [0, failed, 'host-error', 0.3], [1, failed, 'status', 0.3],
    [0, result(0.05, { is_error: true }), 'host-error', 0.05], [0, result(0.05, { is_error: undefined }), 'unrecognized', 0.05],
    [0, JSON.stringify({ type: 'result', total_cost_usd: 0.05 }), 'unrecognized', 0.05],
    [0, lines(error, result()), 'contradictory', 0.05], [0, lines(result(), event), 'contradictory', null],
    [1, lines(result(0.1), result(0.1)), 'contradictory', 0.1], [0, lines(result(0.1), result(0.2)), 'contradictory', null],
    ...[-1, '0.05', null].map(c => [0, result(c), 'cost', null]), [0, result().replace('0.05', '1e999'), 'cost', null],
    ...['{', '{"type":"error"', 'null', '{}'].flatMap(b => [[0, lines(result(), b), 'incomplete', null], [0, lines(b, result()), 'incomplete', null]]),
  ]) assert.deepEqual(shell.record(status, text, processError), { exit: status, failure, cost }, status + ' ' + text)
  assert.equal(shell.record('boom', result()).exit, null, 'an unexpected exit value is not stored')
})

test('a run starts only while its threshold and the costliest run so far fit under --max-cost', () => {
  const T = shell.RUN_BUDGET_USD
  for (const [cost, max, costliest, may] of [[0, 0, 0, false], [0, T, 0, true], [1, 1 + T, 0.1, true], [1.01, 1 + T, 0, false], [2.6, 3, 0.45, false], [2.55, 3, 0.45, true]])
    assert.equal(shell.mayRun(cost, max, costliest), may, [cost, max, costliest].join())
})
