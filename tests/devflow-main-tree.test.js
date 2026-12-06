'use strict'
// Issue #14: the Issue folder (ledger, sessions, lock) lives in the main work tree, whichever worktree a
// session works in. git runs for real here; gh answers from a stub, and nothing reaches GitHub.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const tmpdir = require('./tmpdir')
const { spawnSync } = require('child_process')
const state = require('../bin/devflow-state')

const GITC = ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', '-c', 'user.name=t',
  '-c', 'user.email=t@example.com']
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))
const git = (cwd, ...args) => {
  const r = spawnSync('git', [...GITC, ...args], { cwd, encoding: 'utf8', env: cleanEnv })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}
const tmp = () => fs.realpathSync.native(tmpdir('dfmt-'))
const ok = stdout => ({ code: 0, stdout, stderr: '' })

// A devflow project whose main work tree is on mainBranch, with a worktree beside it on wtBranch.
function project(mainBranch, wtBranch) {
  const base = tmp()
  const main = path.join(base, 'main')
  fs.mkdirSync(main)
  git(main, 'init', '-q')
  fs.writeFileSync(path.join(main, '.devflow.json'), '{}')
  git(main, 'add', '.devflow.json')
  git(main, 'commit', '-q', '-m', 'a')
  git(main, 'remote', 'add', 'origin', 'https://github.com/o/r.git')
  if (mainBranch !== 'main') git(main, 'switch', '-q', '-c', mainBranch)
  const wt = path.join(base, 'wt')
  git(main, 'worktree', 'add', '-q', '-b', wtBranch, wt)
  return { base, main, wt }
}

test('merge impact reports protected histories and holds when local Git cannot prove them', () => {
  const { main, wt } = project('main', 'trial/merge-impact')
  const initial = git(main, 'rev-parse', 'HEAD')
  const tree = git(main, 'rev-parse', 'HEAD^{tree}')
  const commit = (subject, ...parents) => git(main, 'commit-tree', tree, '-m', subject, ...parents.flatMap(sha => ['-p', sha]))
  const base = commit('Base', initial)
  const protectedHead = commit('Protected PR', initial)
  const protectedTip = commit('Protected PR tip', protectedHead)
  const separate = commit('Separate PR', initial)
  const clean = commit('Candidate only', base)
  const included = commit('Candidate carries a protected PR', clean, protectedHead)
  const cli = path.join(__dirname, '../bin/devflow-state')
  const refs = git(main, 'show-ref')
  const launch = (...shas) => {
    const r = spawnSync(process.execPath, [cli, 'merge-impact', ...shas],
      { cwd: wt, env: cleanEnv, encoding: 'utf8', windowsHide: true, timeout: 15000 })
    assert.ok([0, 1, 2].includes(r.status), r.stderr || r.error?.message)
    return r.status === 2 ? { code: r.status, usage: r.stderr } :
      { code: r.status, ...JSON.parse(r.stdout || r.stderr) }
  }
  const impact = (sha, value) => ({ sha, impact: value })
  assert.deepEqual(launch(base, included, initial, protectedHead, separate), {
    code: 1, status: 'hold', base, candidate: included, reason: 'candidate includes protected commits absent from base',
    protectedCommits: [impact(initial, 'already-present'), impact(protectedHead, 'included'), impact(separate, 'separate')],
  })
  assert.deepEqual(launch(base, clean, protectedHead, initial, protectedHead), {
    code: 0, status: 'ready', base, candidate: clean,
    protectedCommits: [impact(protectedHead, 'separate'), impact(initial, 'already-present')],
  })
  assert.equal(launch(base, protectedHead, protectedHead).status, 'hold', 'a second PR may share the candidate head')
  assert.equal(launch(included, included, protectedHead).protectedCommits[0].impact, 'already-present')
  assert.deepEqual(launch(base, included, protectedTip), {
    code: 1, status: 'hold', base, candidate: included, reason: 'candidate includes protected commits absent from base',
    protectedCommits: [impact(protectedTip, 'overlap')],
  })
  assert.deepEqual(launch(protectedHead, included, protectedTip), {
    code: 0, status: 'ready', base: protectedHead, candidate: included,
    protectedCommits: [impact(protectedTip, 'separate')],
  })
  const interrupted = state.main(['merge-impact', base, included, protectedHead], () => '', {
    vars: cleanEnv,
    run(cmd, args, opts) {
      if (args.includes('--is-ancestor') && args.at(-1) === included) {
        return { code: opts.requireExit ? 'SIGTERM' : 1, stdout: '', stderr: '' }
      }
      return state.realEnv.run(cmd, args, opts)
    },
  }, wt)
  assert.equal(interrupted.code, 1)
  assert.match(JSON.parse(interrupted.out).reason, /could not be verified/)
  assert.match(launch(base, clean, protectedHead.slice(0, 12)).usage, /usage:/)
  assert.match(launch(base, clean).usage, /usage:/)
  assert.match(launch(base, clean, '0'.repeat(base.length)).reason, /locally available commit/)
  assert.match(launch(base, clean, tree).reason, /locally available commit/)
  assert.equal(git(wt, 'status', '--porcelain'), '')
  assert.equal(git(main, 'show-ref'), refs)

  git(main, 'replace', included, clean)
  assert.equal(launch(base, included, protectedHead).protectedCommits[0].impact, 'included', 'ignore local replace refs')
  git(main, 'replace', '-d', included)
  const shallow = path.join(main, '.git', 'shallow')
  fs.writeFileSync(shallow, `${base}\n`)
  assert.match(launch(base, included, protectedHead).reason, /complete Git history required/)
  fs.unlinkSync(shallow)
  fs.unlinkSync(path.join(main, '.git', 'objects', clean.slice(0, 2), clean.slice(2)))
  assert.match(launch(base, included, protectedHead).reason, /Git commit graph could not be verified/)
})

const block = branch => ['## 현재 상태', '', '- 단계: build', `- 브랜치/PR: ${branch}`].join('\n')
function env(branch) {
  const calls = []
  const issue = { number: 14, title: 'T', state: 'OPEN', url: 'https://github.com/o/r/issues/14', authorAssociation: 'OWNER',
    body: `## 문제\nx\n\n## 수용 기준\n- [ ] a\n\n${block(branch)}\n`, comments: { nodes: [] } }
  return {
    calls,
    vars: {},
    run(cmd, args, opts = {}) {
      calls.push({ cmd, args })
      // Real git, without the GIT_* variables a pre-push gate exports, which would point it at this repository.
      if (cmd === 'git') {
        const r = spawnSync('git', args, { cwd: opts.cwd, encoding: 'utf8', env: cleanEnv, timeout: 10000 })
        return { code: r.status ?? 1, stdout: r.stdout || '', stderr: r.stderr || '' }
      }
      if (cmd === process.execPath) {
        const r = spawnSync(cmd, args, { cwd: opts.cwd, env: opts.env, encoding: 'utf8', timeout: 10000 })
        return { code: r.status ?? r.error?.code, stdout: r.stdout || '', stderr: r.stderr || '' }
      }
      if (cmd === 'gh' && args[0] === 'api') return ok(JSON.stringify({ data: { repository: { issue } } }))
      if (cmd === 'gh') return ok('https://github.com/o/r/issues/14#issuecomment-9\n')
      return { code: 127, stdout: '', stderr: '' }
    },
  }
}
const run = (e, cwd, argv, input = '') => state.main(argv, () => input, e, cwd)
const ledgerIn = (root, n) => path.join(root, '.work', 'devflow', `i${n}`, 'ledger.json')
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'))

test('a worktree session writes the main tree ledger, and it outlives the worktree', () => {
  const { main, wt } = project('feat/14-x', 'fix/14-wt')
  const e = env('fix/14-wt')
  assert.equal(run(e, wt, ['ledger-update', '14'], '{"stage":"build"}').code, 0)
  e.vars.CODEX_THREAD_ID = 'fixture-note-writer'
  e.calls.length = 0
  assert.deepEqual(run(e, wt, ['note', '14'], 'from the worktree'), { code: 0, out: 'notes 1' })
  assert.equal(e.calls.filter(call => call.cmd === 'git' && call.args.includes('--show-toplevel')).length, 1)
  assert.equal(fs.existsSync(path.join(main, '.work/devflow/i14/sessions.json')), true)
  assert.equal(fs.existsSync(ledgerIn(wt, 14)), false, 'nothing is written in the worktree')
  assert.deepEqual(readJson(ledgerIn(main, 14)), { stage: 'build', notes: ['from the worktree'] })
  // The main tree session sees the same ledger.
  assert.deepEqual(run(env('feat/14-x'), main, ['note', '14'], 'from main'), { code: 0, out: 'notes 2' })
  git(main, 'worktree', 'remove', wt)
  assert.deepEqual(readJson(ledgerIn(main, 14)).notes, ['from the worktree', 'from main'])
})

// Linked worktrees use their own Issue branch; isolation worktrees leave writes to the main session.
test('a worktree on a branch that is no Issue branch writes no Issue ledger, the main tree one included', () => {
  const { main, wt } = project('feat/14-x', 'task-1')
  const e = env('task-1')
  assert.equal(run(env('feat/14-x'), main, ['ledger-update', '14'], '{"stage":"build"}').code, 0)
  fs.mkdirSync(path.dirname(ledgerIn(main, 7)), { recursive: true })
  fs.writeFileSync(ledgerIn(main, 7), '{}')
  for (const argv of [['note', '14'], ['note', '7'], ['ledger-update', '7']]) {
    const r = run(e, wt, argv, argv[0] === 'note' ? 'x' : '{"x":1}')
    assert.equal(r.code, 1, argv.join(' '))
    assert.match(r.out, /need an Issue branch here/)
  }
  assert.deepEqual(readJson(ledgerIn(main, 14)), { stage: 'build' })
  assert.deepEqual(readJson(ledgerIn(main, 7)), {})
})

test('a worktree with no Issue here or in the main tree writes no ledger', () => {
  const { main, wt } = project('main', 'task-1')
  fs.mkdirSync(path.dirname(ledgerIn(main, 7)), { recursive: true })
  fs.writeFileSync(ledgerIn(main, 7), '{}')
  for (const argv of [['note', '7'], ['ledger-update', '7']]) {
    const r = run(env('task-1'), wt, argv, argv[0] === 'ledger-update' ? '{"x":1}' : 'x')
    assert.equal(r.code, 1, argv.join(' '))
  }
  assert.deepEqual(readJson(ledgerIn(main, 7)), {})
  // The main work tree on main still records cleanup, as #12 decided.
  assert.equal(run(env('main'), main, ['note', '7'], 'cleanup').code, 0)
})

test('a ledger left in a worktree is warned about and blocks every write until it is moved', () => {
  const { main, wt } = project('feat/14-x', 'fix/14-wt')
  fs.mkdirSync(path.dirname(ledgerIn(wt, 14)), { recursive: true })
  fs.writeFileSync(ledgerIn(wt, 14), JSON.stringify({ stage: 'build', mode: 'autonomous' }))
  const e = env('fix/14-wt')
  assert.match(state.card(e, wt), /Warning: Issue #14's ledger is in this worktree \(\.work\/devflow\/i14\); move it into the main work tree's \.work\/devflow\//)
  for (const argv of [['note', '14'], ['ledger-update', '14'], ['comment', '14'], ['release', '14']]) {
    const input = argv[0] === 'ledger-update' ? '{"x":1}' : argv[0] === 'comment' ? '### Checkpoint build — x\n- a' : 'x'
    const r = run(e, wt, argv, input)
    assert.equal(r.code, 1, argv.join(' '))
    assert.match(r.out, /ledger is in this worktree/, argv.join(' '))
  }
  assert.equal(e.calls.filter(c => c.cmd === 'gh' && c.args[0] === 'issue').length, 0, 'nothing was posted')
  assert.equal(fs.existsSync(path.join(main, '.work', 'devflow', 'i14')), false, 'the main tree folder is not created')
  // In the main tree, with the main ledger, there is nothing to warn about.
  fs.mkdirSync(path.dirname(ledgerIn(main, 14)), { recursive: true })
  fs.writeFileSync(ledgerIn(main, 14), '{}')
  assert.doesNotMatch(state.card(env('feat/14-x'), main), /ledger is in this worktree/)
  // Once moved away from the worktree, writes go on.
  fs.rmSync(path.join(wt, '.work'), { recursive: true })
  assert.equal(run(e, wt, ['note', '14'], 'moved').code, 0)
})

// #332 T14: a .work or .work/devflow that is a link, junction or file is never looked through (fail closed): the card
// warns, and the writes an old Issue folder refuses are refused, nothing else.
const hook = require('../hooks/devflow-hook')
const SID = '0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0'
const hashOf = id => require('crypto').createHash('sha256').update(id).digest('hex').slice(0, 12)
const LINK_TEXT = "this worktree's .work or .work/devflow is a link, junction or not a folder, so devflow does not look " +
  "inside it; Issue #14's ledger writes, Issue writes other than create, and release stay refused here until it is a " +
  'plain folder or is removed'
const ISSUE_BODY = ['## 문제', 'x', '', '## 원하는 결과', 'x', '', '## 영향받는 사용자·시스템', 'x', '', '## 제약', 'x', '',
  '## 열린 질문', 'x', '', '## 수용 기준', '- [ ] a', '', '## 범위 / 제외 / 의존·권한', 'x', ''].join('\n')
const REFUSED = [[['ledger-update', '14'], '{"x":1}'], [['note', '14'], 'x'], [['running', '14', 'add', 'job'], ''],
  [['mode', '14', 'interactive'], 'reason'], [['state', '14'], block('feat/14-x')],
  [['comment', '14'], '### Checkpoint build — x\n- a'], [['remark', '14'], '의견'], [['check', '14', '1'], ''],
  [['intent', '14'], ISSUE_BODY], [['close', '14'], ''], [['reopen', '14'], ''], [['sub-issue', 'add', '14', '15'], ''],
  [['release', '14'], '']]
// Every file and its contents under a folder, or null when it is absent.
const snapshot = dir => {
  if (!fs.existsSync(dir)) return null
  const out = {}
  const walk = d => {
    for (const name of fs.readdirSync(d).sort()) {
      const p = path.join(d, name)
      if (fs.statSync(p).isDirectory()) walk(p)
      else out[path.relative(dir, p)] = fs.readFileSync(p, 'utf8')
    }
  }
  walk(dir)
  return out
}
// The kinds of fixture: an old Issue folder in plain folders, and the four linked or non-folder ones.
function linkedFixture(kind, behind) {
  const f = project('main', 'feat/14-x')
  const work = path.join(f.wt, '.work')
  const target = path.join(f.base, 'target')
  if (kind === 'plain') {
    fs.mkdirSync(path.dirname(ledgerIn(f.wt, 14)), { recursive: true })
    fs.writeFileSync(ledgerIn(f.wt, 14), JSON.stringify({ stage: 'build' }))
    return f
  }
  if (kind === 'devflow-link' || kind === 'devflow-file') fs.mkdirSync(work)
  const at = kind.startsWith('work') ? work : path.join(work, 'devflow')
  if (kind.endsWith('-file')) {
    fs.writeFileSync(at, '')
    return { ...f, at }
  }
  const ledger = kind === 'work-link' ? path.join(target, 'devflow', 'i14', 'ledger.json') : path.join(target, 'i14', 'ledger.json')
  fs.mkdirSync(behind ? path.dirname(ledger) : target, { recursive: true })
  if (behind) fs.writeFileSync(ledger, JSON.stringify({ stage: 'build' }))
  try { fs.symlinkSync(target, at, 'junction') } catch { return null }
  return { ...f, at, target }
}
const WATCHED = ['existsSync', 'lstatSync', 'statSync', 'realpathSync', 'readFileSync', 'openSync', 'readdirSync', 'opendirSync']
// Records each path below the given roots that the fs calls above see while fn runs.
function recordBelow(roots, fn) {
  const seen = []
  const keys = roots.map(r => path.resolve(r).toLowerCase() + path.sep)
  const note = p => {
    if (typeof p !== 'string' && !Buffer.isBuffer(p) && !(p instanceof URL)) return
    const r = path.resolve(p instanceof URL ? require('url').fileURLToPath(p) : String(p)).toLowerCase()
    if (keys.some(k => r.startsWith(k))) seen.push(r)
  }
  const saved = WATCHED.map(name => [name, fs[name], fs[name].native])
  for (const [name, orig, native] of saved) {
    fs[name] = function (p, ...rest) { note(p); return orig.call(this, p, ...rest) }
    if (native) fs[name].native = function (p, ...rest) { note(p); return native.call(this, p, ...rest) }
  }
  try { return { value: fn(), seen } } finally { for (const [name, orig] of saved) fs[name] = orig }
}
const ownedSeed = main => {
  fs.mkdirSync(path.dirname(ledgerIn(main, 14)), { recursive: true })
  fs.writeFileSync(ledgerIn(main, 14), JSON.stringify({ mode: 'autonomous', stage: 'build', task: { current: 1, total: 2 },
    modeChanged: { to: 'autonomous', at: '2026-12-01T00:00:00Z', session: hashOf(SID) } }))
  fs.writeFileSync(path.join(main, '.work', 'devflow', 'i14', 'sessions.json'),
    JSON.stringify({ [hashOf(SID)]: { host: 'claude', at: Date.now() }, '0123456789ab': { host: 'codex', at: Date.now() } }))
}
const FIXTURES = [['work-link', true], ['work-link', false], ['devflow-link', true], ['devflow-link', false],
  ['work-file'], ['devflow-file']]

test('T14: a linked or non-folder .work is warned about, refused like an old Issue folder and never looked through (#332)', async t => {
  const plainCreate = (() => {
    const { wt } = linkedFixture('plain')
    return run(env('feat/14-x'), wt, ['create', '--title', 'T'], ISSUE_BODY)
  })()
  for (const [kind, behind] of FIXTURES) {
    const label = kind + (behind === undefined ? '' : behind ? ' with a ledger behind it' : ' with no ledger behind it')
    await t.test(label, st => {
      const f = linkedFixture(kind, behind)
      // Only a link fixture can be unavailable; the file fixtures always run.
      if (!f) return st.skip('directory links are unavailable')
      const roots = [f.at, ...(f.target ? [f.target] : [])]
      const e = env('feat/14-x')
      const ctx = state.repoContext(e, f.wt)
      // (1) and (2): legacyOf and the card read nothing below the link, and the card carries the link warning.
      const checked = recordBelow(roots, () => [state.legacyOf(ctx, 14), state.card(e, f.wt)])
      assert.deepEqual(checked.seen, [], label)
      assert.equal(checked.value[0], 'link', label)
      assert.ok(checked.value[1].includes(`Warning: ${LINK_TEXT}`), label)
      assert.doesNotMatch(checked.value[1], /ledger is in this worktree/, label)
      // (3): the refused set, each with the link refusal; the main tree store is unchanged.
      const before = snapshot(path.join(f.main, '.work'))
      for (const [argv, input] of REFUSED) {
        const r = recordBelow(roots, () => run(e, f.wt, argv, input))
        assert.deepEqual(r.seen, [], `${label}: ${argv.join(' ')}`)
        assert.deepEqual(r.value, { code: 1, out: `refused: ${LINK_TEXT}` }, `${label}: ${argv.join(' ')}`)
        assert.doesNotMatch(r.value.out, /session writes/)
      }
      assert.equal(posts(e), 0, label)
      assert.deepEqual(snapshot(path.join(f.main, '.work')), before, label)
      // (4): create as with an old Issue folder.
      const created = recordBelow(roots, () => run(env('feat/14-x'), f.wt, ['create', '--title', 'T'], ISSUE_BODY))
      assert.deepEqual(created.seen, [], label)
      assert.deepEqual(created.value, plainCreate, label)
      // (5) and (6): an owned autonomous run in the main tree neither continues nor pauses from here.
      ownedSeed(f.main)
      const seeded = snapshot(path.join(f.main, '.work'))
      const send = (name, more) => hook.handle(JSON.stringify({ hook_event_name: name, cwd: f.wt, session_id: SID, ...more }),
        env('feat/14-x'))
      assert.equal(send('Stop', { stop_hook_active: false }), '', label)
      assert.equal(send('UserPromptSubmit', { prompt: 'Pause the current implementation.' }), '', label)
      assert.deepEqual(snapshot(path.join(f.main, '.work')), seeded, label)
      // (4): SessionEnd still releases this session's own record in the main tree, and only it.
      assert.equal(send('SessionEnd', {}), '', label)
      const sessions = readJson(path.join(f.main, '.work', 'devflow', 'i14', 'sessions.json'))
      assert.deepEqual(Object.keys(sessions), ['0123456789ab'], label)
    })
  }
})

test('T14: plain folders, an absent .work, an lstat error and an aliased ancestor keep today\'s result (#332)', t => {
  // (7): an old Issue folder in plain folders keeps its warning and refusals, not the link text.
  const plain = linkedFixture('plain')
  const e = env('feat/14-x')
  const ctx = state.repoContext(e, plain.wt)
  assert.equal(state.legacyOf(ctx, 14), 'ledger')
  const card = state.card(e, plain.wt)
  assert.match(card, /Warning: Issue #14's ledger is in this worktree/)
  assert.ok(!card.includes(LINK_TEXT))
  for (const [argv, input] of REFUSED) {
    const r = run(e, plain.wt, argv, input)
    assert.equal(r.code, 1, argv.join(' '))
    assert.match(r.out, /^refused: Issue #14's ledger is in this worktree/, argv.join(' '))
  }
  // (8): an lstat error on .work is read as no link, as before.
  const lstat = fs.lstatSync
  t.mock.method(fs, 'lstatSync', (p, ...rest) => {
    if (path.resolve(String(p)) === path.join(plain.wt, '.work')) throw Object.assign(new Error('denied'), { code: 'EACCES' })
    return lstat(p, ...rest)
  })
  assert.equal(state.legacyOf(ctx, 14), 'ledger')
  t.mock.restoreAll()
  // (8): plain folders reached through an aliased ancestor are not resolved, so they keep today's result.
  const alias = path.join(tmp(), 'alias')
  let aliased = true
  try { fs.symlinkSync(plain.base, alias, 'junction') } catch { aliased = false }
  if (aliased) assert.equal(state.legacyOf({ ...ctx, root: path.join(alias, 'wt') }, 14), 'ledger')
  // (8): with no .work the run continues and pauses as before, and writes go on.
  const none = project('main', 'feat/14-x')
  const ctxNone = state.repoContext(env('feat/14-x'), none.wt)
  assert.equal(state.legacyOf(ctxNone, 14), '')
  ownedSeed(none.main)
  const send = (name, more) => hook.handle(JSON.stringify({ hook_event_name: name, cwd: none.wt, session_id: SID, ...more }),
    env('feat/14-x'))
  assert.equal(JSON.parse(send('Stop', { stop_hook_active: false })).decision, 'block')
  assert.match(send('UserPromptSubmit', { prompt: 'Pause the current implementation.' }), /owner paused the unattended task/)
  assert.equal(readJson(ledgerIn(none.main, 14)).mode, 'interactive')
  assert.equal(run(env('feat/14-x'), none.wt, ['note', '14'], 'x').code, 0)
  if (!aliased) t.skip('directory links are unavailable for the aliased ancestor')
})

test('a separate git dir keeps the ledger where the work tree is', () => {
  const base = tmp()
  git(base, 'init', '-q', '--separate-git-dir', path.join(base, 'gd'), 'wt')
  const wt = path.join(base, 'wt')
  fs.writeFileSync(path.join(wt, '.devflow.json'), '{}')
  assert.equal(path.resolve(state.repoContext(env('main'), wt).store), wt)
  // Writes go on there, with no worktree warning: the work tree in hand is the store.
  assert.equal(run(env('main'), wt, ['ledger-update', '3'], '{"stage":"plan"}').code, 0)
  assert.equal(run(env('main'), wt, ['note', '3'], 'separate git dir').code, 0)
  assert.deepEqual(readJson(ledgerIn(wt, 3)).notes, ['separate git dir'])
})

test('a .git file that only claims a repository does not make it the store (#14 security review)', () => {
  const { main: victim } = project('feat/7-x', 'fix/7-wt')
  fs.mkdirSync(path.dirname(ledgerIn(victim, 7)), { recursive: true })
  fs.writeFileSync(ledgerIn(victim, 7), '{"mode":"interactive"}')
  // An extracted archive: its own gitdir, pointed at the victim's common dir, with a back link to itself.
  const x = tmp()
  fs.writeFileSync(path.join(x, '.devflow.json'), '{}')
  fs.mkdirSync(path.join(x, 'wt'))
  fs.writeFileSync(path.join(x, '.git'), 'gitdir: wt\n')
  fs.writeFileSync(path.join(x, 'wt', 'commondir'), path.join(victim, '.git') + '\n')
  fs.writeFileSync(path.join(x, 'wt', 'gitdir'), '../.git\n')
  fs.writeFileSync(path.join(x, 'wt', 'HEAD'), 'ref: refs/heads/feat/7-y\n')
  const ctx = state.repoContext(env('feat/7-y'), x)
  assert.equal(ctx.linked, false)
  assert.equal(path.resolve(ctx.store), x)
  run(env('feat/7-y'), x, ['ledger-update', '7'], '{"mode":"autonomous","pendingPosts":[1]}')
  assert.deepEqual(readJson(ledgerIn(victim, 7)), { mode: 'interactive' }, 'the victim ledger is untouched')
  // Pointed at the victim's real worktree gitdir: git follows it, but the back link there names that worktree.
  const y = tmp()
  fs.writeFileSync(path.join(y, '.devflow.json'), '{}')
  fs.writeFileSync(path.join(y, '.git'), `gitdir: ${path.join(victim, '.git', 'worktrees', 'wt')}\n`)
  assert.equal(state.repoContext(env('fix/7-wt'), y).linked, false)
  run(env('fix/7-wt'), y, ['ledger-update', '7'], '{"mode":"autonomous"}')
  assert.deepEqual(readJson(ledgerIn(victim, 7)), { mode: 'interactive' }, 'still untouched')
})

test('the main tree stays the store while it has a commit without .devflow.json checked out', () => {
  const { main, wt } = project('feat/14-x', 'fix/14-wt')
  git(main, 'switch', '-q', '--orphan', 'bare-history')
  fs.rmSync(path.join(main, '.devflow.json'), { force: true })
  assert.equal(path.resolve(state.repoContext(env('fix/14-wt'), wt).store), main)
})

test('with a ledger in both trees the worktree copy is not warned about, and writes go to the main tree', () => {
  const { main, wt } = project('feat/14-x', 'fix/14-wt')
  for (const root of [main, wt]) {
    fs.mkdirSync(path.dirname(ledgerIn(root, 14)), { recursive: true })
    fs.writeFileSync(ledgerIn(root, 14), JSON.stringify({ where: root === main ? 'main' : 'wt' }))
  }
  const e = env('fix/14-wt')
  assert.doesNotMatch(state.card(e, wt), /ledger is in this worktree/)
  assert.equal(run(e, wt, ['note', '14'], 'x').code, 0)
  assert.deepEqual(readJson(ledgerIn(main, 14)), { where: 'main', notes: ['x'] })
  assert.deepEqual(readJson(ledgerIn(wt, 14)), { where: 'wt' })
})

const posts = e => e.calls.filter(c => c.cmd === 'gh' && c.args[0] === 'issue').length

test('a remark from an Issue-branch worktree follows the main tree ledger of that Issue (#77)', () => {
  const { main, wt } = project('main', 'fix/14-wt')
  fs.mkdirSync(path.dirname(ledgerIn(main, 14)), { recursive: true })
  fs.writeFileSync(ledgerIn(main, 14), JSON.stringify({ mode: 'autonomous' }))
  let e = env('fix/14-wt')
  let r = run(e, wt, ['remark', '14'], '의견')
  assert.equal(r.code, 1)
  assert.match(r.out, /Issue #14's ledger is autonomous; keep the content in ledger notes for the user/)
  assert.equal(posts(e), 0)
  fs.writeFileSync(ledgerIn(main, 14), JSON.stringify({ mode: 'interactive' }))
  e = env('fix/14-wt')
  r = run(e, wt, ['remark', '14'], '의견')
  assert.equal(r.code, 0, r.out)
  assert.deepEqual(readJson(ledgerIn(main, 14)), { mode: 'interactive' })
})

test('a task worktree and a detached worktree post no remark (#77 security review)', () => {
  const { main, wt } = project('feat/14-x', 'task-1')
  fs.mkdirSync(path.dirname(ledgerIn(main, 14)), { recursive: true })
  fs.writeFileSync(ledgerIn(main, 14), JSON.stringify({ mode: 'interactive' }))
  let e = env('task-1')
  assert.match(run(e, wt, ['remark', '14'], '의견').out, /a task worktree posts no Issue text/)
  assert.equal(posts(e), 0)
  git(wt, 'switch', '-q', '--detach')
  e = env('task-1')
  assert.match(run(e, wt, ['remark', '14'], '의견').out, /not a detached HEAD/)
  assert.equal(posts(e), 0)
})

test('a remark from a worktree holding the old ledger is refused until it is moved (#77 security review)', () => {
  const { wt } = project('main', 'fix/14-wt')
  fs.mkdirSync(path.dirname(ledgerIn(wt, 14)), { recursive: true })
  fs.writeFileSync(ledgerIn(wt, 14), JSON.stringify({ mode: 'autonomous' }))
  const e = env('fix/14-wt')
  const r = run(e, wt, ['remark', '7'], '의견')
  assert.equal(r.code, 1)
  assert.match(r.out, /refused: /)
  assert.equal(posts(e), 0)
})

test('Issue writes from a task worktree stay refused: only the branch Issue is written', () => {
  const { main, wt } = project('feat/14-x', 'task-1')
  const e = env('task-1')
  const r = run(e, wt, ['comment', '14'], '### Checkpoint build — x\n- a')
  assert.equal(r.code, 1)
  assert.match(r.out, /writes go only to the branch's Issue #\?/)
  assert.equal(e.calls.filter(c => c.cmd === 'gh' && c.args[0] === 'issue').length, 0)
  assert.ok(main)
})

test('a FIFO in a worktree git dir cannot hold mainTree open (#43)', { skip: process.platform === 'win32' }, () => {
  const { wt } = project('feat/43-x', 'fix/43-wt')
  // git keeps the worktree's back link in <common>/worktrees/<name>/gitdir; git itself does not read it here.
  const own = git(wt, 'rev-parse', '--path-format=absolute', '--git-dir')
  fs.rmSync(path.join(own, 'gitdir'))
  assert.equal(spawnSync('mkfifo', [path.join(own, 'gitdir')]).status, 0)
  const r = spawnSync(process.execPath, ['-e', 'const s = require(process.argv[1]); console.log(JSON.stringify(s.mainTree(s.realEnv, process.argv[2])))',
    path.resolve(__dirname, '../bin/devflow-state'), wt], { encoding: 'utf8', env: cleanEnv, timeout: 8000 })
  assert.equal(r.signal, null, 'mainTree did not return before the timeout')
  assert.equal(r.stdout.trim(), 'null')
})

test('N2 A10: with the legacy-ledger warning, a Tool too long for any card ends in the terminal error that keeps the warning', () => {
  const { wt } = project('feat/14-x', 'fix/14-wt')
  fs.mkdirSync(path.dirname(ledgerIn(wt, 14)), { recursive: true })
  fs.writeFileSync(ledgerIn(wt, 14), JSON.stringify({ stage: 'build' }))
  const e = env('fix/14-wt')
  e.tool = `plugin/${'가'.repeat(990)}`
  const out = state.card(e, wt)
  assert.match(out, /Warning: Issue #14's ledger is in this worktree/)
  assert.match(out, /resume card unavailable/)
  assert.equal(out.split('\n').filter(l => l.startsWith('Tool:')).length, 0)
  assert.ok(state.estTokens(out) < 1000, `card is ${state.estTokens(out)} tokens`)
})

test('doctor run in a linked worktree reads the main tree Issue ledgers (#331)', () => {
  const { main, wt } = project('main', 'fix/9-wt')
  const put = (root, n, stage) => {
    fs.mkdirSync(path.dirname(ledgerIn(root, n)), { recursive: true })
    fs.writeFileSync(ledgerIn(root, n), JSON.stringify({ stage }))
  }
  put(main, 1, 'review')
  put(wt, 2, 'ship')
  const r = spawnSync(process.execPath, [path.join(__dirname, '../bin/devflow-state'), 'doctor'],
    { cwd: wt, env: cleanEnv, encoding: 'utf8', windowsHide: true, timeout: 15000 })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(r.stdout.split('\n').filter(l => /^\w+ stages:/.test(l)),
    ['warn stages: i1 ledger stage: test (stored as review, an old name; rewrite it with ledger-update)'])
})
