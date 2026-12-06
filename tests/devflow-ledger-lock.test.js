'use strict'
// Issue #10: every ledger write holds a short lock, so two sessions (or a session and the Stop hook) keep each other's
// changes.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const tmpdir = require('./tmpdir')
const { spawn, spawnSync, execFileSync } = require('child_process')
const state = require('../bin/devflow-state')

const BRANCH = 'feat/1-x'
const ok = stdout => ({ code: 0, stdout, stderr: '' })
const block = () => ['## 현재 상태', '', '- 단계: build', `- 브랜치/PR: ${BRANCH}`].join('\n')
const issue = () => ({
  number: 1, title: 'T', state: 'OPEN', url: 'https://github.com/o/r/issues/1', authorAssociation: 'OWNER',
  body: `## 문제\nx\n\n## 수용 기준\n- [ ] a\n\n${block()}\n`, comments: { nodes: [] },
})

function repo(ledger) {
  const root = tmpdir('devflow-lock-')
  fs.writeFileSync(path.join(root, '.devflow.json'), '{}')
  if (ledger) {
    fs.mkdirSync(path.join(root, '.work/devflow/i1'), { recursive: true })
    fs.writeFileSync(path.join(root, '.work/devflow/i1/ledger.json'), JSON.stringify(ledger))
  }
  return root
}

function env(root, { gh = null, vars = {}, branch = BRANCH } = {}) {
  const calls = []
  return {
    calls,
    vars,
    run(cmd, args, opts = {}) {
      calls.push({ cmd, args, input: opts.input })
      const a = args.join(' ')
      if (cmd === 'git') {
        if (a === 'rev-parse --path-format=absolute --git-dir --git-common-dir --show-toplevel') return ok(`${path.join(root, '.git')}\n${path.join(root, '.git')}\n${root}\n`)
        if (a === 'rev-parse --path-format=absolute --git-dir --git-common-dir') return ok(`${path.join(root, '.git')}\n${path.join(root, '.git')}\n`)
        if (a === 'branch --show-current') return ok(branch + '\n')
        if (a === 'rev-parse --short HEAD') return ok('abc1234\n')
        if (a === 'remote get-url origin') return ok('https://github.com/o/r.git\n')
      }
      if (cmd === 'gh' && gh) return gh
      if (cmd === 'gh' && args[0] === 'api') return ok(JSON.stringify({ data: { repository: { issue: issue() } } }))
      if (cmd === 'gh') return ok('https://github.com/o/r/issues/1#issuecomment-9\n')
      return { code: 127, stdout: '', stderr: '' }
    },
  }
}

const dir = root => path.join(root, '.work', 'devflow', 'i1')
const ledgerOf = root => JSON.parse(fs.readFileSync(path.join(dir(root), 'ledger.json'), 'utf8'))
const lockFile = root => path.join(dir(root), 'ledger.lock')
const ghWrites = e => e.calls.filter(c => c.cmd === 'gh' && c.args[0] === 'issue')
// A child spawned for a concurrency test is waited on from the moment it starts, and gives up its own wait for the start
// signal after a while, so neither a child that ends early nor a test that fails first leaves anything hanging (#15).
const exitOf = kid => new Promise((resolve, reject) => { kid.once('exit', resolve); kid.once('error', reject) })
const awaitStart = start => `const end = Date.now() + 30000; while (!fs.existsSync(${JSON.stringify(start)})) if (Date.now() > end) process.exit(9);`

test('concurrent ledger writes from several processes keep every change', { timeout: 60000 }, async () => {
  const root = repo({ stage: 'build' })
  const start = path.join(root, 'start')
  const mod = JSON.stringify(path.resolve(__dirname, '../bin/devflow-state'))
  const kid = body => `const s = require(${mod}); const fs = require('fs'); const r = ${JSON.stringify(root)};` +
    `${awaitStart(start)} for (let i = 0; i < 20; i++) { ${body} }`
  const kids = [
    ...[0, 1, 2].map(k => kid(`if (!s.updateLedger(r, 1, l => ({ ledger: { ...l, ['k${k}_' + i]: i } }), { waitMs: 30000 }).ok) process.exit(3)`)),
    ...[0, 1, 2].map(k => kid(`if (!s.updateLedger(r, 1, l => ({ ledger: { ...l, notes: [...(l.notes || []), '${k}-' + i] } }), { waitMs: 30000 }).ok) process.exit(3)`)),
    ...[0, 1].map(() => kid(`if (!s.updateLedger(r, 1, l => ({ ledger: { ...l, count: (l.count || 0) + 1 } }), { waitMs: 30000 }).ok) process.exit(3)`)),
  ].map(script => spawn(process.execPath, ['-e', script], { stdio: 'ignore' }))
  const exits = kids.map(exitOf)
  await new Promise(r => setTimeout(r, 300))
  fs.writeFileSync(start, '')
  const codes = await Promise.all(exits)
  assert.deepEqual(codes, kids.map(() => 0))
  const l = ledgerOf(root)
  assert.equal(l.stage, 'build')
  for (const k of [0, 1, 2]) for (let i = 0; i < 20; i++) assert.equal(l[`k${k}_${i}`], i)
  assert.equal(l.notes.length, 60)
  assert.equal(l.count, 40)
  assert.ok(!fs.existsSync(lockFile(root)), 'the lock is gone')
  assert.deepEqual(fs.readdirSync(dir(root)).filter(f => /\.tmp$/.test(f)), [], 'no temp file is left')
})

// A legacy lock has no verifiable owner; its age cannot prove that it is safe to remove.
test('an ownerless lock is preserved and still ends at the wait limit', () => {
  const root = repo({ a: 1 })
  fs.writeFileSync(lockFile(root), 'old-token')
  const old = (Date.now() - 60000) / 1000
  fs.utimesSync(lockFile(root), old, old)
  const script = `const fs = require('fs'); const s = require(${JSON.stringify(path.resolve(__dirname, '../bin/devflow-state'))});` +
    `const t = Date.now(); const r = s.withLock(${JSON.stringify(root)}, 1, () => 'ran', { waitMs: 200 });` +
    `process.stdout.write(JSON.stringify({ r, ms: Date.now() - t }))`
  const run = require('child_process').spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', timeout: 8000 })
  assert.equal(run.error, undefined, 'withLock did not return within 8 seconds')
  const { r, ms } = JSON.parse(run.stdout)
  assert.deepEqual(r, { ok: false, why: 'busy' })
  // It waited out the limit; the bound above it is only a hang guard, as a loaded runner can stretch each try (#260).
  assert.ok(ms >= 200 && ms < 6000, `returned after ${ms} ms`)
  assert.equal(fs.readFileSync(lockFile(root), 'utf8'), 'old-token', 'the unknown owner is left as it was')
})

test('failed recovery of an exited owner is bounded and preserves the ledger and lock', () => {
  const root = repo({ a: 1 })
  const ended = spawnSync(process.execPath, ['-e', ''], { timeout: 5000, windowsHide: true })
  assert.equal(ended.status, 0)
  const owner = ended.pid + ':dddddddddddddddd'
  fs.writeFileSync(lockFile(root), owner)
  const script = `const fs = require('node:fs'); const state = require(${JSON.stringify(path.resolve(__dirname, '../bin/devflow-state'))});
    const lock = ${JSON.stringify(lockFile(root))}; const unlink = fs.unlinkSync; let attempts = 0;
    fs.unlinkSync = (file, ...args) => {
      if (file === lock) { attempts++; throw Object.assign(new Error('held'), { code: 'EPERM' }); }
      return unlink(file, ...args);
    };
    const started = Date.now();
    const result = state.updateLedger(${JSON.stringify(root)}, 1, () => { throw new Error('must remain held'); }, { waitMs: 200 });
    process.stdout.write(JSON.stringify({ result, attempts, ms: Date.now() - started }));`
  const child = spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', timeout: 8000,
    killSignal: 'SIGKILL', windowsHide: true })
  assert.equal(child.error, undefined, 'recovery must end even if its synchronous loop regresses')
  assert.equal(child.status, 0, child.stderr)
  const { result, attempts, ms } = JSON.parse(child.stdout)
  assert.deepEqual(result, { ok: false, why: 'busy' })
  assert.ok(attempts > 0, 'recovery tried to remove the confirmed exited owner lock')
  assert.ok(ms < 2000)
  assert.equal(fs.readFileSync(lockFile(root), 'utf8'), owner)
  assert.deepEqual(ledgerOf(root), { a: 1 })
  assert.deepEqual(fs.readdirSync(dir(root)).sort(), ['ledger.json', 'ledger.lock'])
})

test('only a confirmed exited owner is recovered; live and legacy locks remain held', () => {
  const root = repo({ a: 1 })
  const ended = spawnSync(process.execPath, ['-e', ''], { timeout: 5000, windowsHide: true })
  assert.equal(ended.status, 0)
  fs.writeFileSync(lockFile(root), ended.pid + ':aaaaaaaaaaaaaaaa')
  const old = (Date.now() - 11000) / 1000
  fs.utimesSync(lockFile(root), old, old)
  assert.equal(state.updateLedger(root, 1, l => ({ ledger: { ...l, b: 2 } })).ok, true)
  assert.deepEqual(ledgerOf(root), { a: 1, b: 2 })
  assert.ok(!fs.existsSync(lockFile(root)))
  const owner = process.pid + ':bbbbbbbbbbbbbbbb'
  fs.writeFileSync(lockFile(root), owner)
  fs.utimesSync(lockFile(root), old, old)
  const t = Date.now()
  assert.deepEqual(state.updateLedger(root, 1, l => ({ ledger: { ...l, c: 3 } }), { waitMs: 200 }), { ok: false, why: 'busy' })
  assert.ok(Date.now() - t >= 150, 'it waited')
  assert.equal(fs.readFileSync(lockFile(root), 'utf8'), owner, 'an old live owner keeps its lock')
  assert.deepEqual(ledgerOf(root), { a: 1, b: 2 })
  fs.writeFileSync(lockFile(root), 'legacy-token')
  fs.utimesSync(lockFile(root), old, old)
  assert.deepEqual(state.updateLedger(root, 1, () => assert.fail('unknown owner must not be replaced'),
    { waitMs: 0 }), { ok: false, why: 'busy' })
  assert.equal(fs.readFileSync(lockFile(root), 'utf8'), 'legacy-token')
})

test('an aged live ledger writer cannot lose a concurrent successful append', async () => {
  const root = repo({ notes: ['initial'] })
  const ready = path.join(root, 'writer-ready')
  const release = path.join(root, 'release-writer')
  const modulePath = JSON.stringify(path.resolve(__dirname, '../bin/devflow-state'))
  const writer = spawn(process.execPath, ['-e', `const fs = require('node:fs');
    const state = require(${modulePath}); const result = state.updateLedger(${JSON.stringify(root)}, 1, ledger => {
      const lock = ${JSON.stringify(lockFile(root))}; fs.utimesSync(lock, new Date(0), new Date(0));
      fs.writeFileSync(${JSON.stringify(ready)}, '');
      const end = Date.now() + 10000;
      while (!fs.existsSync(${JSON.stringify(release)})) {
        if (Date.now() > end) process.exit(9);
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
      }
      return { ledger: { ...ledger, notes: [...ledger.notes, 'first'] } };
    }); process.exit(result.ok ? 0 : 3);`], { stdio: 'ignore', windowsHide: true })
  const exited = exitOf(writer)
  try {
    const end = Date.now() + 5000
    while (!fs.existsSync(ready) && Date.now() < end) await new Promise(resolve => setTimeout(resolve, 10))
    assert.ok(fs.existsSync(ready), 'the first writer holds its aged lock')
    const blocked = state.updateLedger(root, 1, ledger => ({ ledger: { ...ledger, notes: [...ledger.notes, 'second'] } }),
      { waitMs: 0 })
    assert.deepEqual(blocked, { ok: false, why: 'busy' })
    fs.writeFileSync(release, '')
    assert.equal(await exited, 0)
    assert.equal(state.updateLedger(root, 1, ledger => ({ ledger: { ...ledger, notes: [...ledger.notes, 'second'] } })).ok, true)
    assert.deepEqual(ledgerOf(root).notes, ['initial', 'first', 'second'])
    assert.equal(fs.existsSync(lockFile(root)), false)
  } finally {
    fs.writeFileSync(release, '')
    await exited
  }
})

test('a lock is released only by the holder whose token it carries', () => {
  const root = repo({ a: 1 })
  const r = state.updateLedger(root, 1, l => {
    fs.writeFileSync(lockFile(root), 'someone-else')
    return { ledger: { ...l, b: 2 }, result: 'done' }
  })
  assert.deepEqual(r, { ok: true, ledger: { a: 1, b: 2 }, result: 'done' })
  assert.equal(fs.readFileSync(lockFile(root), 'utf8'), 'someone-else')
})

test('nothing is written when fn returns no ledger, and the result comes back', () => {
  const root = repo({ a: 1 })
  assert.deepEqual(state.updateLedger(root, 1, () => ({ result: 7 })), { ok: true, ledger: undefined, result: 7 })
  assert.deepEqual(ledgerOf(root), { a: 1 })
})

test('no lock, temp file or ledger is written through a linked Issue folder', () => {
  const root = repo()
  const outside = tmpdir('devflow-out-')
  fs.mkdirSync(path.join(root, '.work', 'devflow'), { recursive: true })
  fs.symlinkSync(outside, dir(root), 'junction')
  assert.deepEqual(state.updateLedger(root, 1, l => ({ ledger: { ...l, a: 1 } })), { ok: false, why: 'unsafe' })
  assert.deepEqual(fs.readdirSync(outside), [])
})

test('a failed rename leaves no temp file behind', () => {
  const root = repo()
  fs.mkdirSync(path.join(dir(root), 'ledger.json'), { recursive: true })
  assert.throws(() => state.writeLedger(root, 1, { a: 1 }))
  assert.deepEqual(fs.readdirSync(dir(root)).filter(f => /\.tmp$/.test(f)), [])
})

test('a write that fails part way leaves no temporary or lock candidate file behind (#326)', t => {
  const root = repo()
  fs.mkdirSync(dir(root), { recursive: true })
  // A full disk: the file is created and partly written, then the write fails.
  const real = fs.writeFileSync
  t.mock.method(fs, 'writeFileSync', (target, data, ...rest) => {
    real(target, String(data).slice(0, 3), ...rest)
    throw Object.assign(new Error('no space left on device'), { code: 'ENOSPC' })
  })
  assert.throws(() => state.writeLedger(root, 1, { a: 1 }), { code: 'ENOSPC' })
  assert.deepEqual(state.withLock(root, 1, () => 'held'), { ok: false, why: 'unsafe' })
  t.mock.restoreAll()
  assert.deepEqual(fs.readdirSync(dir(root)), [])
})

test('note appends one line to the branch Issue ledger under the lock', () => {
  const root = repo({ notes: ['a'], stage: 'build' })
  assert.deepEqual(state.note(env(root), '.', 1, 'second\nignored'), { code: 0, out: 'notes 2' })
  assert.deepEqual(ledgerOf(root).notes, ['a', 'second'])
  assert.equal(state.note(env(root), '.', 7, 'x').code, 1)
  assert.equal(state.note(env(root), '.', 1, '  ').code, 2)
})

// Issue #12: cleanup runs on main after the Issue branch is gone, and the ledger is where it is recorded.
const ledgerCmd = (root, branch, argv, input = '') => state.main(argv, () => input, env(root, { branch }), '.')
const issueDir = (root, n) => path.join(root, '.work', 'devflow', `i${n}`)

test('on a named branch that is no Issue branch, note appends only to a ledger that exists (#12)', () => {
  const root = repo({ notes: ['a'], stage: 'done' })
  assert.deepEqual(ledgerCmd(root, 'main', ['note', '1'], 'cleanup: branch deleted'), { code: 0, out: 'notes 2' })
  assert.deepEqual(ledgerOf(root).notes, ['a', 'cleanup: branch deleted'])
  // A number with no ledger is refused without creating its folder, so nothing is logged for it either.
  for (const argv of [['note', '7']]) {
    const r = ledgerCmd(root, 'main', argv, 'x')
    assert.equal(r.code, 1)
    assert.match(r.out, /no ledger for Issue #7/)
  }
  assert.equal(fs.existsSync(issueDir(root, 7)), false)
  // ledger-update still creates a ledger there: start does that before the Issue branch exists.
  assert.equal(ledgerCmd(root, 'main', ['ledger-update', '7'], '{"stage":"start"}').code, 0)
  assert.equal(JSON.parse(fs.readFileSync(path.join(issueDir(root, 7), 'ledger.json'), 'utf8')).stage, 'start')
})

test('on another Issue branch or a detached HEAD no ledger command writes that ledger (#12)', () => {
  const root = repo({ stage: 'build' })
  fs.mkdirSync(issueDir(root, 7), { recursive: true })
  fs.writeFileSync(path.join(issueDir(root, 7), 'ledger.json'), JSON.stringify({ stage: 'build', notes: [] }))
  const before = fs.readFileSync(path.join(issueDir(root, 7), 'ledger.json'), 'utf8')
  const cmds = [['note', '7'], ['ledger-update', '7']]
  const input = argv => (argv[0] === 'ledger-update' ? '{"x":1}' : 'x')
  for (const argv of cmds) {
    const r = ledgerCmd(root, BRANCH, argv, input(argv))
    assert.equal(r.code, 1, argv.join(' '))
    assert.match(r.out, /only to the branch's Issue #1/)
  }
  // A detached HEAD may be an Issue branch in the middle of a rebase: no ledger is written.
  for (const argv of cmds) {
    const r = ledgerCmd(root, '', argv, input(argv))
    assert.equal(r.code, 1, 'detached ' + argv.join(' '))
    assert.match(r.out, /detached HEAD/)
  }
  assert.equal(fs.readFileSync(path.join(issueDir(root, 7), 'ledger.json'), 'utf8'), before)
  assert.equal(fs.existsSync(path.join(issueDir(root, 7), 'guard-events.jsonl')), false)
})

test('a held lock refuses note without a guard-event file', () => {
  const root = repo({ stage: 'build' })
  fs.writeFileSync(lockFile(root), 'live-token')
  const r = state.note(env(root), '.', 1, 'x')
  assert.deepEqual(r, { code: 1, out: 'refused: another write holds the ledger of Issue #1; try again. ' +
    'If it stays held: .work/devflow/i1/ledger.lock names no owner, so keep it until its writer is reconciled' })
  assert.match(state.note(env(root), '.', 1, 'x').out, /another write holds the ledger/)
})

test('a held lock names its file and recorded owner PID, removable only once that PID is not devflow (#279)', () => {
  const root = repo({ stage: 'build' })
  fs.writeFileSync(lockFile(root), `${process.pid}:0123456789abcdef`)
  assert.equal(state.note(env(root), '.', 1, 'x').out, 'refused: another write holds the ledger of Issue #1; try again. ' +
    `If it stays held, confirm PID ${process.pid} is not devflow, then remove .work/devflow/i1/ledger.lock by hand`)
})

// Sessions: a write records its session (hashed); another session's write in the last 30 minutes is warned about.
const A = { CLAUDE_CODE_SESSION_ID: 'aaaaaaaa-1111' }
const B = { CLAUDE_CODE_SESSION_ID: 'bbbbbbbb-2222' }
const run = (root, vars, argv, input = '') => state.main(argv, () => input, env(root, { vars }), '.')
const sessionsFile = root => path.join(dir(root), 'sessions.json')
const WARN = /^Warning: another claude session \([0-9a-f]{6}\) wrote to Issue #1 \d+ min ago/m

test('a write by another session in the last 30 minutes is warned about; the same session is not', () => {
  const root = repo({ stage: 'build' })
  assert.doesNotMatch(run(root, A, ['note', '1'], 'a').out, WARN)
  assert.doesNotMatch(run(root, A, ['note', '1'], 'again').out, WARN, 'the same session')
  const r = run(root, B, ['note', '1'], 'b')
  assert.equal(r.code, 0)
  assert.match(r.out, WARN)
  assert.match(r.out, /release 1/)
  assert.match(run(root, A, ['ledger-update', '1'], '{"x":1}').out, WARN, 'A now sees B')
})

// #141: the warnings end with one line saying what to do, in the card and in a write's output alike.
const ACTION = /^Warning: hold this Issue's state and ledger key writes \(note appends may go on\) until the owner or that session confirms a handoff, and other writes their work may touch until a re-read rules that out; a re-read does not show they stopped\. After a write, re-read the current state to check what you wrote\. Keep independent work; never release or end another session by guessing\.$/m

test('the session warnings end with one action line, in the card and in write output, and only when warning', () => {
  const root = repo({ stage: 'build' })
  assert.doesNotMatch(run(root, A, ['note', '1'], 'a').out, ACTION, 'no other session, no action line')
  const write = run(root, B, ['note', '1'], 'b').out
  assert.match(write, ACTION)
  const card = state.card(env(root, { vars: A }), '.')
  assert.match(card, ACTION)
  assert.equal((card.match(ACTION) || []).length, 1)
  const lines = card.split('\n')
  assert.ok(lines.findIndex(l => ACTION.test(l)) > lines.findIndex(l => WARN.test(l)), 'after the session lines')
  assert.match(lines[lines.length - 1], /^Tool: node "/, 'the Tool line stays last')
})

test('activity older than 30 minutes is ignored and dropped', () => {
  const root = repo({ stage: 'build' })
  run(root, A, ['note', '1'], 'a')
  const s = JSON.parse(fs.readFileSync(sessionsFile(root), 'utf8'))
  const [hash] = Object.keys(s)
  s[hash].at = Date.now() - 31 * 60000
  fs.writeFileSync(sessionsFile(root), JSON.stringify(s))
  assert.doesNotMatch(run(root, B, ['note', '1'], 'b').out, WARN)
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(sessionsFile(root), 'utf8'))).length, 1, 'the old entry is gone')
  s[hash].at = Date.now() - 29 * 60000
  fs.writeFileSync(sessionsFile(root), JSON.stringify(s))
  assert.match(run(root, B, ['note', '1'], 'b').out, /29 min ago/)
})

test('release takes the session out of the warnings', () => {
  const root = repo({ stage: 'build' })
  run(root, A, ['note', '1'], 'a')
  assert.match(run(root, B, ['note', '1'], 'b').out, WARN)
  assert.deepEqual(run(root, A, ['release', '1']), { code: 0, out: 'released this session from Issue #1' })
  assert.doesNotMatch(run(root, B, ['note', '1'], 'c').out, WARN)
})

test('release preserves every non-target entry, including expired activity and metadata (#93)', () => {
  const root = repo({ stage: 'build' })
  run(root, A, ['note', '1'], 'a')
  const mine = JSON.parse(fs.readFileSync(sessionsFile(root), 'utf8'))
  const others = {
    [state.sessionId(B).hash]: { host: 'claude', at: Date.now(), extra: { keep: true } },
    [state.hashId('expired-peer')]: { host: 'codex', at: Date.now() - 31 * 60000, extra: 'keep' },
    unknown: null,
  }
  fs.writeFileSync(sessionsFile(root), JSON.stringify({ ...mine, ...others }))
  assert.equal(run(root, A, ['release', '1']).code, 0)
  assert.deepEqual(JSON.parse(fs.readFileSync(sessionsFile(root), 'utf8')), others)
})

test('release refuses unknown or invalid stores without overwriting them (#93)', () => {
  for (const before of [null, '{', 'null', '[]', '1', JSON.stringify({ large: 'x'.repeat(65536) })]) {
    const root = repo({ stage: 'build' })
    const file = sessionsFile(root)
    if (before !== null) fs.writeFileSync(file, before)
    assert.equal(state.releaseSessions(root, 1, [state.sessionId(A).hash]), false)
    if (before === null) assert.equal(fs.existsSync(file), false)
    else assert.equal(fs.readFileSync(file, 'utf8'), before)
    assert.equal(run(root, A, ['release', '1']).code, before === null ? 0 : 1)
    if (before !== null) assert.equal(fs.readFileSync(file, 'utf8'), before)
    assert.equal(fs.existsSync(lockFile(root)), false)
  }
})

test('release refuses an unreadable store without overwriting it (#93)', t => {
  const root = repo({ stage: 'build' })
  const file = sessionsFile(root)
  const before = JSON.stringify({ [state.sessionId(A).hash]: { host: 'claude', at: Date.now() } })
  fs.writeFileSync(file, before)
  const open = fs.openSync
  t.mock.method(fs, 'openSync', (p, ...args) => {
    if (p === file) throw Object.assign(new Error('unreadable fixture'), { code: 'EACCES' })
    return open(p, ...args)
  })
  assert.equal(state.releaseSessions(root, 1, [state.sessionId(A).hash]), false)
  assert.equal(run(root, A, ['release', '1']).code, 1)
  t.mock.restoreAll()
  assert.equal(fs.readFileSync(file, 'utf8'), before)
  assert.equal(fs.existsSync(lockFile(root)), false)
})

test('release refuses a linked sessions store and preserves its target (#93)', t => {
  const root = repo({ stage: 'build' })
  const file = sessionsFile(root)
  const target = path.join(root, 'other-sessions.json')
  const before = JSON.stringify({ [state.sessionId(A).hash]: { host: 'claude', at: Date.now() } })
  fs.writeFileSync(target, before)
  try { fs.symlinkSync(target, file, 'file') } catch (e) {
    if (process.platform === 'win32' && e.code === 'EPERM') return t.skip('file symlinks require Windows privilege')
    throw e
  }
  assert.equal(state.releaseSessions(root, 1, [state.sessionId(A).hash]), false)
  assert.equal(run(root, A, ['release', '1']).code, 1)
  assert.equal(fs.lstatSync(file).isSymbolicLink(), true)
  assert.equal(fs.readFileSync(target, 'utf8'), before)
})

test('release refuses a failed reread after a valid CLI precheck (#93)', t => {
  const root = repo({ stage: 'build' })
  run(root, A, ['note', '1'], 'a')
  const file = sessionsFile(root)
  const before = fs.readFileSync(file, 'utf8')
  const ledger = fs.readFileSync(path.join(dir(root), 'ledger.json'), 'utf8')
  const open = fs.openSync
  let reads = 0
  t.mock.method(fs, 'openSync', (p, ...args) => {
    if (p === file && ++reads > 1) throw Object.assign(new Error('unreadable fixture'), { code: 'EACCES' })
    return open(p, ...args)
  })
  assert.equal(run(root, A, ['release', '1']).code, 1)
  t.mock.restoreAll()
  assert.ok(reads >= 2)
  assert.equal(fs.readFileSync(file, 'utf8'), before)
  assert.equal(fs.readFileSync(path.join(dir(root), 'ledger.json'), 'utf8'), ledger)
  assert.equal(fs.existsSync(lockFile(root)), false)
})

test('release does not rewrite survivors when the target disappears after precheck (#93)', t => {
  const root = repo({ stage: 'build' })
  run(root, A, ['note', '1'], 'a')
  const file = sessionsFile(root)
  const survivors = JSON.stringify({ [state.sessionId(B).hash]: { host: 'claude', at: Date.now() } })
  const open = fs.openSync
  let reads = 0
  // The record is read through its descriptor (#304): the change lands before the reread opens it.
  t.mock.method(fs, 'openSync', (p, ...args) => {
    if (p === file && ++reads === 2) fs.writeFileSync(file, survivors)
    return open(p, ...args)
  })
  assert.equal(run(root, A, ['release', '1']).code, 0)
  t.mock.restoreAll()
  assert.ok(reads >= 2)
  assert.equal(fs.readFileSync(file, 'utf8'), survivors)
  assert.equal(fs.existsSync(lockFile(root)), false)
})

test('release refuses destructive output without claiming a lock collision (#93)', () => {
  for (const extra of ['-0', JSON.stringify(Array(9000).fill(0)), '1e999']) {
    const root = repo({ stage: 'build' })
    const file = sessionsFile(root)
    const before = `{"${state.sessionId(A).hash}":{"host":"claude","at":${Date.now()}},` +
      `"${state.sessionId(B).hash}":{"host":"claude","at":${Date.now()},"extra":${extra}}}`
    assert.ok(Buffer.byteLength(before) < 65536)
    fs.writeFileSync(file, before)
    const r = run(root, A, ['release', '1'])
    assert.equal(r.code, 1)
    assert.match(r.out, /could not safely release/)
    assert.doesNotMatch(r.out, /another write holds/)
    assert.equal(fs.readFileSync(file, 'utf8'), before)
    assert.equal(fs.existsSync(lockFile(root)), false)
  }
})

test('release preserves parsed metadata values without imposing a raw-number format (#93)', () => {
  for (const extra of ['9007199254740993', '9007199254740992', '1e21', '1.00000000000000001']) {
    const root = repo({ stage: 'build' })
    const file = sessionsFile(root)
    const mine = state.sessionId(A).hash
    const before = `{"${mine}":{"host":"claude","at":${Date.now()}},` +
      `"${state.sessionId(B).hash}":{"host":"claude","at":${Date.now()},"extra":${extra}}}`
    const expected = JSON.parse(before)
    delete expected[mine]
    fs.writeFileSync(file, before)
    assert.equal(run(root, A, ['release', '1']).code, 0)
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), expected)
  }
})

test('the session id is kept only as a hash, the Codex id wins, and no id means no record', () => {
  const root = repo({ stage: 'build' })
  run(root, { CODEX_THREAD_ID: 'cccc-3333', CLAUDE_CODE_SESSION_ID: 'aaaaaaaa-1111' }, ['note', '1'], 'a')
  const text = fs.readFileSync(sessionsFile(root), 'utf8')
  assert.doesNotMatch(text, /cccc-3333|aaaaaaaa-1111/)
  assert.deepEqual(Object.values(JSON.parse(text)).map(v => v.host), ['codex'])
  assert.match(run(root, A, ['note', '1'], 'b').out, /another codex session/)
  const root2 = repo({ stage: 'build' })
  run(root2, {}, ['note', '1'], 'a')
  assert.ok(!fs.existsSync(sessionsFile(root2)))
  run(root2, A, ['note', '1'], 'a')
  assert.doesNotMatch(run(root2, {}, ['note', '1'], 'b').out, WARN, 'without an id there is nothing to compare')
})

test('a mixed host release preserves the owner registration in the main workspace', () => {
  const root = repo({ stage: 'build' })
  const owner = { CODEX_THREAD_ID: 'cccc-3333' }
  run(root, owner, ['note', '1'], 'owned')
  const before = fs.readFileSync(sessionsFile(root), 'utf8')
  for (const marker of [{ CLAUDECODE: '1' }, { CLAUDE_CODE_ENTRYPOINT: 'cli' }, A, { DEVFLOW_SESSION_ID: 'inner' }]) {
    const result = run(root, { ...owner, ...marker }, ['release', '1'])
    assert.equal(result.code, 1)
    assert.match(result.out, /owning session/)
    assert.equal(fs.readFileSync(sessionsFile(root), 'utf8'), before)
  }
  assert.equal(run(root, owner, ['release', '1']).code, 0)
})

test('the resume card warns about another active session and not about its own', () => {
  const root = repo({ stage: 'build' })
  run(root, A, ['note', '1'], 'a')
  const ownByHook = state.card(env(root, { vars: {} }), '.', { sessionId: A.CLAUDE_CODE_SESSION_ID })
  assert.doesNotMatch(ownByHook, WARN)
  const hookAndShellDiffer = state.card(env(root, { vars: B }), '.', { sessionId: A.CLAUDE_CODE_SESSION_ID })
  assert.doesNotMatch(hookAndShellDiffer, WARN, 'the id the hook received counts as its own too')
  assert.doesNotMatch(state.card(env(root, { vars: A }), '.'), WARN)
  const other = state.card(env(root, { vars: B }), '.').split('\n')
  assert.match(other[1], WARN)
  assert.doesNotMatch(state.card(env(root, { vars: {} }), '.'), WARN, 'a card that knows no own id warns about nothing')
})

test('the hook resume card keeps an inherited outer writer visible', () => {
  const root = repo({ stage: 'build' })
  const outer = { CODEX_THREAD_ID: 'cccc-3333' }
  run(root, outer, ['note', '1'], 'outer')
  run(root, A, ['note', '1'], 'inner')
  const before = fs.readFileSync(sessionsFile(root), 'utf8')
  const card = state.card(env(root, { vars: { ...outer, ...A } }), '.', { sessionId: A.CLAUDE_CODE_SESSION_ID })
  assert.match(card, /Warning: another codex session/, 'the hook session must not also claim its inherited outer identity')
  assert.doesNotMatch(card, WARN, 'the current hook session is still its own')
  assert.equal(fs.readFileSync(sessionsFile(root), 'utf8'), before, 'rendering the card preserves both writers')
})

test('the resume card reports an unavailable hook identity without assuming the environment identity', () => {
  const root = repo({ stage: 'build' })
  run(root, A, ['note', '1'], 'active')
  const before = fs.readFileSync(sessionsFile(root), 'utf8')
  for (const sessionId of [null, '']) {
    const e = env(root, { vars: { CODEX_THREAD_ID: 'outer' } })
    const card = state.card(e, '.', { sessionId })
    assert.match(card, /session identity unavailable; other sessions not checked/)
    assert.doesNotMatch(card, /Warning: another/, 'an unknown hook identity must not fall back to the inherited identity')
    assert.doesNotMatch(card, ACTION, 'no action line without a session warning')
    const run0 = e.run
    e.run = (cmd, args, opts) => { if (cmd === 'gh') throw new Error('unavailable'); return run0(cmd, args, opts) }
    assert.match(state.card(e, '.', { sessionId }), /Warnings not checked: other sessions/)
  }
  assert.equal(fs.readFileSync(sessionsFile(root), 'utf8'), before)
})

test('#141: the minimal card of a failed lookup keeps the session warnings with the action line before Tool', () => {
  const root = repo({ stage: 'build' })
  run(root, B, ['note', '1'], 'other')
  const e = env(root, { vars: A })
  const run0 = e.run
  e.run = (cmd, args, opts) => { if (cmd === 'gh') throw new Error('unavailable'); return run0(cmd, args, opts) }
  const card = state.card(e, '.')
  assert.match(card, WARN)
  assert.equal((card.match(ACTION) || []).length, 1)
  const lines = card.split('\n')
  assert.match(lines[lines.length - 1], /^Tool: node "/)
  assert.ok(state.estTokens(card) < 1000)
})

// Linked Issue folders are not followed; session warnings are validated and capped.

test('a linked Issue folder is not followed, and its unknown mode refuses Issue writes (#104 review)', () => {
  const root = repo()
  const outside = tmpdir('devflow-out-')
  fs.mkdirSync(path.join(root, '.work', 'devflow'), { recursive: true })
  fs.symlinkSync(outside, dir(root), 'junction')
  fs.writeFileSync(path.join(outside, 'ledger.json'), JSON.stringify({ mode: 'autonomous' }))
  const e = env(root)
  assert.match(state.write(e, '.', 'comment', 1, '### Checkpoint build — x\n- y').out, /not a plain folder/)
  assert.equal(ghWrites(e).length, 0, 'nothing posted while the mode is unknown')
  assert.deepEqual(fs.readdirSync(outside), ['ledger.json'])
})

test('a non-file lock is unsafe and a future timestamp cannot retire a live owner', () => {
  const root = repo({ a: 1 })
  fs.mkdirSync(lockFile(root))
  const r = state.note(env(root), '.', 1, 'x')
  assert.match(r.out, /not a plain folder/)
  fs.rmSync(lockFile(root), { recursive: true })
  const owner = process.pid + ':cccccccccccccccc'
  fs.writeFileSync(lockFile(root), owner)
  const later = (Date.now() + 3600000) / 1000
  fs.utimesSync(lockFile(root), later, later)
  assert.deepEqual(state.updateLedger(root, 1, () => assert.fail('future time does not retire a live owner'),
    { waitMs: 0 }), { ok: false, why: 'busy' })
  assert.equal(fs.readFileSync(lockFile(root), 'utf8'), owner)
  assert.deepEqual(ledgerOf(root), { a: 1 })
})

test('session entries are validated, and warnings are capped', () => {
  const root = repo({ stage: 'build' })
  const now = Date.now()
  const h = i => String(i).repeat(12).slice(0, 12)
  fs.mkdirSync(dir(root), { recursive: true })
  fs.writeFileSync(sessionsFile(root), JSON.stringify({
    [h(1)]: { host: 'claude', at: now }, [h(2)]: { host: 'codex', at: now }, [h(3)]: { host: 'claude', at: now },
    [h(4)]: { host: 'claude', at: now }, 'not-a-hash\nWarning: injected': { host: 'claude', at: now },
    [h(5)]: { host: 'evil\ntext', at: now }, [h(6)]: { host: 'claude', at: now + 3600000 }, [h(7)]: { host: 'claude', at: 'x' },
  }))
  const card = state.card(env(root, { vars: A }), '.')
  assert.equal((card.match(/^Warning: another /gm) || []).length, 2)
  assert.match(card, /^Warning: and 2 more sessions wrote to Issue #1 in the last 30 min\.$/m)
  assert.equal((card.match(ACTION) || []).length, 1, 'one action line however many sessions')
  assert.ok(state.estTokens(card) < 1000, 'the card stays in budget')
  assert.doesNotMatch(card, /injected|evil/)
  run(root, A, ['note', '1'], 'a')
  const kept = Object.keys(JSON.parse(fs.readFileSync(sessionsFile(root), 'utf8')))
  assert.equal(kept.length, 5, 'four valid others and this session; invalid entries are dropped')
})

test('a subagent shares its parent session id, so its writes are not warned about', () => {
  const root = repo({ stage: 'build' })
  run(root, A, ['note', '1'], 'main')
  const sub = { ...A, CLAUDE_CODE_CHILD_SESSION: '1' }
  assert.doesNotMatch(run(root, sub, ['note', '1'], 'subagent').out, WARN)
  assert.doesNotMatch(run(root, A, ['note', '1'], 'main again').out, WARN)
})

// Issue #46: the ledger comes from the working tree, which an archive controls. Only a plain file of a bounded size is
// read; anything else is refused rather than read as no ledger, so a write cannot replace it and the guard stays locked.
test('a ledger that is not a small plain file is refused, not read and not taken for none (#46)', () => {
  const root = repo({ stage: 'build' })
  const file = path.join(root, '.work/devflow/i1/ledger.json')
  assert.deepEqual(state.readLedger(root, 1), { stage: 'build' })
  assert.equal(state.readLedger(root, 2), null, 'no ledger is still none')
  fs.writeFileSync(file, JSON.stringify({ stage: 'build', notes: ['x'.repeat(1 << 20)] }))
  assert.throws(() => state.readLedger(root, 1), /Issue #1's ledger is over 1 MiB/)
  fs.rmSync(file)
  fs.mkdirSync(file)
  assert.throws(() => state.readLedger(root, 1), /Issue #1's ledger is not a plain file/)
})

test('a FIFO ledger cannot hold a ledger read open (#46)', { skip: process.platform === 'win32' }, () => {
  const root = repo()
  fs.mkdirSync(path.join(root, '.work/devflow/i1'), { recursive: true })
  execFileSync('mkfifo', [path.join(root, '.work/devflow/i1/ledger.json')])
  const r = spawnSync(process.execPath, ['-e', 'const s = require(process.argv[1]); try { s.readLedger(process.argv[2], 1); console.log("read") } catch (e) { console.log("refused: " + e.message) }',
    path.resolve(__dirname, '../bin/devflow-state'), root], { encoding: 'utf8', timeout: 8000 })
  assert.equal(r.signal, null, 'the read did not return before the timeout')
  assert.match(r.stdout, /^refused: Issue #1's ledger is not a plain file/)
})

test('a write that would pass the size limit is refused and the ledger stays readable (#46 review)', () => {
  const root = repo({ stage: 'build' })
  const file = path.join(root, '.work/devflow/i1/ledger.json')
  const before = fs.readFileSync(file, 'utf8')
  assert.throws(() => state.main(['ledger-update', '1'], () => JSON.stringify({ notes: ['x'.repeat(1 << 20)] }), env(root), '.'),
    /Issue #1's ledger would grow past 1 MiB/)
  assert.equal(fs.readFileSync(file, 'utf8'), before)
  assert.deepEqual(state.readLedger(root, 1), { stage: 'build' })
  assert.equal(fs.existsSync(lockFile(root)), false, 'the lock is released')
})

// Issue #304: a ledger or sessions record is read through the descriptor its checks inspected, so a file swapped in or
// grown after the inspection is refused instead of read. act runs after each inspection of file, at most times times.
function afterInspection(file, act, fn, times = Infinity) {
  const real = fs.lstatSync
  fs.lstatSync = function (p, ...rest) {
    const st = real.call(this, p, ...rest)
    if (times > 0 && path.resolve(String(p)) === path.resolve(file)) { times--; act() }
    return st
  }
  try { return fn() } finally { fs.lstatSync = real }
}
const swap = (file, text) => () => { fs.writeFileSync(file + '.new', text); fs.renameSync(file + '.new', file) }
const grow = (file, bytes) => () => fs.writeFileSync(file, JSON.stringify({ stage: 'build', notes: ['x'.repeat(bytes)] }))

test('a ledger replaced or grown after its inspection is refused, not read (#304)', () => {
  const root = repo({ stage: 'build' })
  const file = path.join(root, '.work/devflow/i1/ledger.json')
  assert.throws(() => afterInspection(file, swap(file, '{"stage":"other"}'), () => state.readLedger(root, 1)),
    /Issue #1's ledger changed while it was read/)
  assert.deepEqual(state.readLedger(root, 1), { stage: 'other' }, 'the replacement reads on the next try')
  assert.throws(() => afterInspection(file, grow(file, 1 << 20), () => state.readLedger(root, 1)), /Issue #1's ledger is over 1 MiB/)
  fs.writeFileSync(file, '[]')
  assert.throws(() => state.readLedger(root, 1), /Issue #1's ledger is not a JSON object/)
})

test('a ledger or sessions record replaced once between its check and open, as a writer rename does, is read again (#304)', () => {
  const root = repo({ stage: 'build' })
  const file = path.join(root, '.work/devflow/i1/ledger.json')
  assert.deepEqual(afterInspection(file, swap(file, '{"stage":"other"}'), () => state.readLedger(root, 1), 1), { stage: 'other' })
  const sessions = sessionsFile(root)
  const entries = { aaaaaaaaaaaa: { host: 'claude', at: 1 } }
  for (const read of [() => state.sessionsRecord(root, 1), () => state.readSessions(root, 1, { strict: true })]) {
    fs.writeFileSync(sessions, '{}')
    assert.deepEqual(afterInspection(sessions, swap(sessions, JSON.stringify(entries)), read, 1), entries)
  }
})

test('a sessions record replaced or grown after its inspection is unknown, and its other outcomes stay (#304)', () => {
  const root = repo({ stage: 'build' })
  const file = sessionsFile(root)
  assert.deepEqual(state.sessionsRecord(root, 1), {}, 'no record is no sessions')
  const entries = { aaaaaaaaaaaa: { host: 'claude', at: 1 }, bbbbbbbbbbbb: { host: 'codex', at: 2 } }
  fs.writeFileSync(file, JSON.stringify(entries))
  assert.deepEqual(state.sessionsRecord(root, 1), entries)
  assert.deepEqual(state.readSessions(root, 1), entries)
  assert.equal(afterInspection(file, swap(file, '{}'), () => state.sessionsRecord(root, 1)), null)
  fs.writeFileSync(file, JSON.stringify(entries))
  assert.throws(() => afterInspection(file, swap(file, '{}'), () => state.readSessions(root, 1, { strict: true })),
    /sessions.json is not a small plain file/)
  fs.writeFileSync(file, JSON.stringify(entries))
  assert.deepEqual(afterInspection(file, swap(file, '{}'), () => state.readSessions(root, 1)), {})
  fs.writeFileSync(file, JSON.stringify(entries))
  assert.equal(afterInspection(file, grow(file, 65536), () => state.sessionsRecord(root, 1)), null)
  fs.writeFileSync(file, '{not json')
  assert.equal(state.sessionsRecord(root, 1), null, 'a corrupt record is unknown')
  fs.rmSync(file)
  fs.mkdirSync(file)
  assert.equal(state.sessionsRecord(root, 1), null, 'a folder is unknown')
})

// Issue #49: gh can fail after GitHub took the post (a timeout, a dropped connection). A comment or a new Issue is read
// back before it counts as failed, so the agent does not post it twice.
const COMMENT = '### Checkpoint build — x\n- y'
const answer = stdout => ({ code: 0, stdout, stderr: '' })
const TIMEOUT = { code: 'ETIMEDOUT', stdout: '', stderr: '' }
function ghAnswers(root, pick) {
  const e = env(root)
  const run = e.run
  e.run = (cmd, args, opts = {}) => {
    const a = cmd === 'gh' ? pick(args) : null
    if (!a) return run(cmd, args, opts)
    e.calls.push({ cmd, args, input: opts.input })
    return a
  }
  return e
}
const sent = (e, op) => e.calls.filter(c => c.cmd === 'gh' && c.args[0] === 'issue' && c.args[1] === op).length
const withComment = (body, at = new Date().toISOString()) => answer(JSON.stringify({ data: { repository: { issue: {
  ...issue(), comments: { nodes: [{ body, authorAssociation: 'OWNER', url: 'https://github.com/o/r/issues/1#issuecomment-7', createdAt: at }] } } } } }))

test('a comment gh reports as failed but GitHub has is not posted again (#49)', () => {
  const e = ghAnswers(repo(), args => (args[1] === 'comment' ? TIMEOUT : args[0] === 'api' ? withComment(COMMENT + '\n') : null))
  const r = state.write(e, '.', 'comment', 1, COMMENT)
  assert.equal(r.code, 0)
  assert.match(r.out, /issuecomment-7/)
  assert.match(r.out, /is on GitHub/)
  assert.equal(sent(e, 'comment'), 1)
})

test('a failed comment GitHub lacks stays a plain failure; one that cannot be read back is reported unknown (#49)', () => {
  const FAILED = { code: 1, stdout: '', stderr: '' }
  let e = ghAnswers(repo(), args => (args[1] === 'comment' ? FAILED : null))
  assert.deepEqual(state.write(e, '.', 'comment', 1, COMMENT), { code: 1, out: 'comment failed (gh exit 1)' })
  e = ghAnswers(repo(), args => (args[1] === 'comment' ? FAILED : args[0] === 'api' ? withComment(COMMENT, new Date(Date.now() - 3600e3).toISOString()) : null))
  assert.equal(state.write(e, '.', 'comment', 1, COMMENT).code, 1, 'an hour-old identical comment is not this one')
  // A gh killed by the time limit may have sent the post, and GitHub may not show it yet: missing is unknown then (review).
  e = ghAnswers(repo(), args => (args[1] === 'comment' ? TIMEOUT : null))
  assert.match(state.write(e, '.', 'comment', 1, COMMENT).out, /posting state unknown/)
  e = ghAnswers(repo(), args => (args[1] === 'comment' || args[0] === 'api' ? TIMEOUT : null))
  const r = state.write(e, '.', 'comment', 1, COMMENT)
  assert.equal(r.code, 1)
  assert.match(r.out, /posting state unknown/)
  assert.match(r.out, /look at the Issue before trying again/)
})

test('an authentication failure is a plain failure, not read back (#49)', () => {
  const e = ghAnswers(repo(), args => (args[1] === 'comment' ? { code: 4, stdout: '', stderr: '' } : null))
  assert.deepEqual(state.write(e, '.', 'comment', 1, COMMENT), { code: 1, out: 'comment failed (gh exit 4)' })
  assert.equal(e.calls.filter(c => c.cmd === 'gh' && c.args[0] === 'api').length, 0)
})

test('a remark gh reports as failed but GitHub has is not posted again; an auth failure is not read back (#77)', () => {
  const REMARK = '분석 의견'
  let e = ghAnswers(repo(), args => (args[1] === 'comment' ? TIMEOUT : args[0] === 'api' ? withComment(REMARK + '\n') : null))
  let r = state.write(e, '.', 'remark', 1, REMARK)
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /issuecomment-7 \(gh exit ETIMEDOUT, but the remark is on GitHub\)/)
  assert.equal(sent(e, 'comment'), 1)
  e = ghAnswers(repo(), args => (args[1] === 'comment' ? TIMEOUT : null))
  assert.match(state.write(e, '.', 'remark', 1, REMARK).out, /posting state unknown/)
  e = ghAnswers(repo(), args => (args[1] === 'comment' ? { code: 4, stdout: '', stderr: '' } : null))
  r = state.write(e, '.', 'remark', 1, REMARK)
  assert.match(r.out, /remark failed \(gh exit 4\)/)
  assert.equal(e.calls.filter(c => c.cmd === 'gh' && c.args[0] === 'api').length, 1, 'only the lookup before posting')
})

test('a new Issue gh reports as failed but GitHub has is not created again (#49)', () => {
  const body = '## 문제\nx\n\n## 수용 기준\n- [ ] a\n'
  const listed = answer(JSON.stringify([{ title: 'T2', body, url: 'https://github.com/o/r/issues/9', createdAt: new Date().toISOString() }]))
  const e = ghAnswers(repo(), args => (args[1] === 'create' ? TIMEOUT : args[1] === 'list' ? listed : null))
  const r = state.write(e, '.', 'create', undefined, body, 'T2')
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /issues\/9/)
  assert.equal(sent(e, 'create'), 1)
})

test('withLock and updateLedger pass waitMs through to the directory lock (#274)', t => {
  const locks = require('../hooks/local-state.js')
  const real = locks.withDirectoryLock
  const waits = []
  // devflow-state destructures withDirectoryLock when it loads, so the mock is in place before the fresh require.
  t.mock.method(locks, 'withDirectoryLock', (dir, name, fn, waitMs, ...rest) => { waits.push(waitMs); return real(dir, name, fn, waitMs, ...rest) })
  const at = require.resolve('../bin/devflow-state')
  delete require.cache[at]
  try {
    const fresh = require(at)
    const root = repo()
    assert.equal(fresh.withLock(root, 1, () => 'x', { waitMs: 123 }).value, 'x')
    assert.equal(fresh.updateLedger(root, 1, () => ({}), { waitMs: 456 }).ok, true)
    fresh.withLock(root, 1, () => 'x')
    assert.deepEqual(waits.slice(0, 2), [123, 456])
    assert.equal(waits[2], locks.LOCK_WAIT_MS, 'without the option the default wait applies')
    assert.equal(waits.length, 3)
  } finally {
    delete require.cache[at]
  }
})
