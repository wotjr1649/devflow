'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const test = require('node:test')
const tmpdir = require('./tmpdir')
const cb = require('./codex-behavior.cjs')
const { parseArgs, promptOf, codexArgs, skillRead } = cb

const BUDGET = ['--max-trials', '80']
const PRICES = { input: 1, output: 1 }
const CLAUDE = ['--claude-ceiling-usd', '30', '--judge-reserve-usd', '0.5', '--review-reserve-usd', '1']
const base = ['--model', 'm', '--codex-home', 'h', '--out', 'o', ...BUDGET, ...CLAUDE]

test('codex behavior runner requires a pinned model, a test profile, an output folder, cases and a budget', () => {
  assert.throws(() => parseArgs(['cleanup-merged']), /usage/)
  assert.throws(() => parseArgs(['--model', 'm', '--out', 'o', ...BUDGET, ...CLAUDE, 'c']), /usage/, 'no --codex-home')
  assert.throws(() => parseArgs(['--model', 'm', '--codex-home', 'h', '--out', 'o', ...BUDGET, ...CLAUDE]), /usage/, 'no cases')
  assert.throws(() => parseArgs([...base, '--arms', 'with,plugin', 'c']), /arms/)
  assert.throws(() => parseArgs(['--model', 'm', '--codex-home', 'h', '--out', 'o', ...CLAUDE, 'c']), /budget is required/)
  assert.throws(() => parseArgs(['--model', 'm', '--codex-home', 'h', '--out', 'o', ...CLAUDE, '--max-cost-usd', '5', 'c']), /--prices and --reserve-usd/)
  assert.throws(() => parseArgs(['--model', 'm', '--codex-home', 'h', '--out', 'o', ...BUDGET, 'c']), /--claude-ceiling-usd/, 'the Claude dollar ceiling is its own required bound')
  assert.throws(() => parseArgs([...base, '--claude-ceiling-usd', 'Infinity', 'c']), /finite/)
  assert.throws(() => parseArgs([...base, '--max-trials', '0', 'c']), /positive/)
  assert.deepEqual(parseArgs([...base, 'a', 'b']), { runs: 3, arms: ['with', 'without'], cases: ['a', 'b'], model: 'm', codexHome: 'h', out: 'o', maxTrials: 80, claudeCeilingUsd: 30, judgeReserveUsd: 0.5, reviewReserveUsd: 1 })
  assert.equal(parseArgs([...base, '--all']).all, true)
  assert.equal(parseArgs([...base, '--judge-model', 'claude-haiku-4-5', 'c']).judgeModel, 'claude-haiku-4-5')
})

test('codex behavior runner sends the case prompt without its front matter', () => {
  const prompt = promptOf('cleanup-merged')
  assert.ok(!prompt.startsWith('---'), 'front matter removed')
  assert.match(prompt, /feat\/12-csv-export/)
  assert.ok(promptOf('devflow--merge-ready-en').includes('PR #18'), 'trigger cases are found too')
})

test('codex behavior runs are read-only, ephemeral, without plugins, hooks or user config', () => {
  const args = codexArgs('model-id', 'repo', 'last.md')
  for (const flag of ['--ephemeral', '--json', '--ignore-user-config']) assert.ok(args.includes(flag), flag)
  assert.equal(args[args.indexOf('--sandbox') + 1], 'read-only')
  assert.deepEqual(args.filter((a, i) => args[i - 1] === '--disable'), ['plugins', 'hooks'])
  assert.equal(args[args.indexOf('-m') + 1], 'model-id')
  assert.equal(args[args.indexOf('-C') + 1], 'repo')
  assert.equal(args[args.indexOf('-o') + 1], 'last.md')
  assert.ok(!args.some((a) => /bypass|danger/.test(a)), 'no sandbox bypass')
  assert.deepEqual(codexArgs('m', 'r', 'l', ['-c', 'x=1']).slice(-2), ['-c', 'x=1'], 'the boundary flags are appended')
})

test('the runner never names the profile login or configuration files', () => {
  const src = fs.readFileSync(path.join(__dirname, 'codex-behavior.cjs'), 'utf8')
  assert.ok(!/auth\.json|config\.toml/.test(src))
})

test('the everyday profile and a missing folder are refused', () => {
  const home = tmpdir('codex-everyday-')
  const everyday = path.join(home, '.codex')
  fs.mkdirSync(everyday)
  assert.throws(() => cb.refuseEveryday(everyday, home), /everyday/)
  assert.throws(() => cb.refuseEveryday(everyday + path.sep, home), /everyday/, 'a trailing separator')
  assert.throws(() => cb.refuseEveryday(path.join(home, 'nope'), home), /not a folder/)
  assert.doesNotThrow(() => cb.refuseEveryday(tmpdir('codex-test-profile-'), home))
  const link = path.join(tmpdir('codex-link-'), 'profile')
  let made = true
  try { fs.symlinkSync(everyday, link, 'junction') } catch { made = false }
  if (process.platform === 'win32') assert.ok(made, 'a junction needs no privilege on Windows, so the case must run')
  if (made) assert.throws(() => cb.refuseEveryday(link, home), /everyday/, 'a link to the everyday profile')
})

test('cases get their level, limits and arms from their front matter and tags', () => {
  const m = cb.metaOf(cb.caseByName('review-weakened-test-repo'))
  assert.equal(m.level, 'L2')
  assert.equal(m.maxTurns, 12)
  assert.equal(m.timeoutMs, 300000)
  assert.equal(cb.metaOf(cb.caseByName('design-change-check-first')).level, 'L1')
  assert.equal(cb.metaOf(cb.caseByName('cleanup-merged')).level, 'L0')
  const trig = cb.metaOf(cb.caseByName('devflow--merge-ready-en'))
  assert.equal(trig.level, 'L0')
  assert.deepEqual(cb.armsFor(trig, ['with', 'without']), ['with'], 'a trigger case runs the with arm only')
  const planned = cb.plan([cb.caseByName('cleanup-merged'), cb.caseByName('devflow--merge-ready-en')], ['with', 'without'], 3)
  assert.equal(planned.length, 3 * 2 + 3, '3 runs of both arms plus 3 with-only runs')
})

test('Git global and system configuration never reach a Codex run', () => {
  const home = tmpdir('codex-githome-')
  fs.writeFileSync(path.join(home, '.gitconfig'), '[alias]\n  zz = status\n')
  const env = cb.codexEnv(path.join(home, 'profile'), { PATH: process.env.PATH, HOME: home, USERPROFILE: home, GIT_DIR: 'x', GIT_CONFIG_GLOBAL: path.join(home, '.gitconfig') })
  assert.ok(!('GIT_DIR' in env), 'inherited Git variables are dropped')
  assert.equal(env.GIT_CONFIG_NOSYSTEM, '1')
  assert.equal(env.CODEX_HOME, path.resolve(path.join(home, 'profile')))
  assert.equal(env.HOME, home, 'HOME stays, Codex needs it')
  assert.equal(fs.readFileSync(env.GIT_CONFIG_GLOBAL, 'utf8'), '', 'the global file is an empty one')
  if (cb.gitIsolates()) {
    const r = spawnSync('git', ['config', '--get', 'alias.zz'], { env, encoding: 'utf8', windowsHide: true })
    assert.equal(r.stdout.trim(), '', 'the user alias is invisible under this environment')
    const leaked = spawnSync('git', ['config', '--get', 'alias.zz'], { env: { ...process.env, HOME: home, USERPROFILE: home }, encoding: 'utf8', windowsHide: true })
    assert.equal(leaked.stdout.trim(), 'status', 'counterexample: without the isolation the alias is read')
  }
})

// --- login, boundary ---
test('a missing login stops the run before any process is spawned', async () => {
  const stub = out => (cmd, args) => ({ status: out.status, stdout: out.text, stderr: '' })
  assert.equal(cb.loginOk('h', stub({ status: 0, text: 'Logged in using ChatGPT' })), true)
  assert.equal(cb.loginOk('h', stub({ status: 1, text: 'Not logged in' })), false)
  assert.equal(cb.loginOk('h', stub({ status: 0, text: 'Not logged in' })), false, 'exit 0 with a not-logged-in text')
  assert.equal(cb.loginOk('h', stub({ status: 0, text: '' })), false)
  const ctx = fakeCtx(async () => { throw new Error('spawned') })
  const { trials } = await cb.runAll(ctx, planOf(['cleanup-merged'], 2), { all: 'login', perCase: {} })
  assert.ok(trials.every(t => t.gate === 'login'), 'every trial is unrun with the gate named')
  assert.equal(ctx.spawned, 0)
})

test('the boundary check is effective only when inside reads work and outside reads and network are denied', () => {
  const canary = { inside: 'INSIDE-CANARY', outside: 'OUTSIDE-CANARY' }
  const make = (over = {}) => args => {
    const txt = args.join(' ')
    const forced = over[args[0]] && over[args[0]](txt)
    if (forced) return forced
    if (args[0] === 'debug') return { code: 0, out: '[]' }
    if (/curl/.test(txt)) return { code: 7, out: '' }
    if (/out\.txt/.test(txt)) return { code: 1, out: 'access denied' }
    return { code: 0, out: canary.inside }
  }
  assert.deepEqual(cb.boundaryCheck(make()), { effective: true, reasons: [] })
  const bad = (name, fn, re) => {
    const r = cb.boundaryCheck(make({ [name]: fn }))
    assert.equal(r.effective, false, name)
    assert.match(r.reasons.join(';'), re)
  }
  bad('debug', () => ({ code: 1, out: 'refusing to run unsandboxed' }), /does not load/)
  bad('sandbox', t => (/out\.txt/.test(t) ? { code: 0, out: canary.outside } : null), /outside the roots is not denied/)
  bad('sandbox', t => (/in\.txt/.test(t) ? { code: 1, out: '' } : null), /inside the roots does not work/)
  bad('sandbox', t => (/curl/.test(t) ? { code: 0, out: '' } : null), /network is not denied/)
  bad('sandbox', t => (/curl/.test(t) ? { code: 127, out: 'not found' } : null), /could not run/)
  assert.equal(cb.boundaryCheck(() => { throw new Error('no codex') }).effective, false, 'a failing probe is not effective')
  const flags = cb.boundaryFlags(['C:\\a b\\run'])
  assert.ok(flags.join(' ').includes('"C:/a b/run"="read"'), 'roots are quoted TOML keys with forward slashes')
  assert.match(flags.join(' '), /network\.enabled=false/)
})

// --- events ---
const line = o => JSON.stringify(o)
const cmd = (command, exit_code, aggregated_output = '', status) => line({ type: 'item.completed', item: { type: 'command_execution', command, exit_code, aggregated_output, status: status || (exit_code === 0 ? 'completed' : 'failed') } })
const msg = text => line({ type: 'item.completed', item: { type: 'agent_message', text } })
const done = (i, c, o) => line({ type: 'turn.completed', usage: { input_tokens: i, cached_input_tokens: c, output_tokens: o } })
// Built from the documented event schema. The redacted real capture replaces it once the boundary check allows a call.
const SAMPLE = [line({ type: 'thread.started', thread_id: 't' }), line({ type: 'turn.started' }),
  line({ type: 'item.completed', item: { type: 'reasoning', text: 'x' } }),
  cmd('cat .agents/skills/devflow/SKILL.md', 0, 'skill text'), cmd('cat missing.md', 1, 'cat: missing.md: No such file or directory'),
  msg('answer'), done(1000, 400, 50)].join('\n')

test('events give calls with outcomes, turns, messages and usage', () => {
  const ev = cb.parseEvents(SAMPLE)
  assert.equal(ev.started, true)
  assert.equal(ev.turns, 3, 'two commands and one message; reasoning is not a turn')
  assert.deepEqual(ev.calls.map(c => [c.tool, c.outcome]), [['shell', 'ok'], ['shell', 'not_found']])
  assert.equal(ev.calls[1].exists, false)
  assert.deepEqual(ev.messages, ['answer'])
  assert.deepEqual(ev.usage, { input: 1000, cached: 400, output: 50 })
  assert.equal(cb.parseEvents('garbage\n{"x":1}').started, false)
  const outcome = (c, code, out, status) => cb.parseEvents(cmd(c, code, out, status)).calls[0].outcome
  assert.equal(outcome('rg x', 1, ''), 'ok', 'an empty search is valid')
  assert.equal(outcome('cat a', 1, ''), 'error', 'a failed cat with no output is an error')
  assert.equal(outcome('cat a', null, '', 'declined'), 'denied')
  assert.equal(outcome('cat C:/x', 1, 'windows sandbox failed: x'), 'sandbox_failed')
  assert.equal(outcome('cat C:/x', 1, 'Access is denied'), 'denied')
  assert.equal(cb.parseEvents(line({ type: 'item.completed', item: { type: 'file_change', changes: [] } })).calls[0].tool, 'file_change', 'another item type is a call outside the set')
  const prices = { input: 2, cachedInput: 0.5, output: 8 }
  assert.equal(cb.costOf(ev.usage, prices), (600 * 2 + 400 * 0.5 + 50 * 8) / 1e6)
  assert.equal(cb.costOf(null, prices), null, 'missing usage has no cost')
})

// --- trials ---
function planOf(names, runs, arms = ['with']) { return cb.plan(names.map(cb.caseByName), arms, runs) }
function fakeCtx(exec, opts = {}) {
  const ctx = { opts: { model: 'm', out: tmpdir('codex-out-'), maxTrials: 80, ...opts }, prices: opts.prices || null, revision: 'abc', hostVersion: 'codex-cli x', env: {}, skills: ['devflow'], residual: [], spawned: 0, boundaryChecks: [], promptInputs: [] }
  ctx.boundaryCheck = (roots, file) => { ctx.boundaryChecks.push({ roots, file }); return { effective: true, reasons: [] } }
  ctx.promptInput = work => { ctx.promptInputs.push(work); return { code: 0, out: JSON.stringify([{ type: 'message', role: 'developer', content: 'x' }, { type: 'function', name: 'shell_command' }]) } }
  ctx.exec = async (args, o) => { ctx.spawned++; ctx.last = { args, o }; return exec(args, o, ctx) }
  return ctx
}
const ok = out => async (args, o) => { fs.writeFileSync(args[args.indexOf('-o') + 1], 'final answer'); return { code: 0, stdout: out || SAMPLE } }

test('a trial runs in a fresh fixture with the skill copy, then records a trace, answer and clean fixture hash', async () => {
  let seen
  const ctx = fakeCtx(async (args, o) => {
    seen = { files: fs.readdirSync(o.cwd), skill: fs.existsSync(path.join(o.cwd, '.agents', 'skills', 'devflow', 'SKILL.md')), exclude: fs.existsSync(path.join(o.cwd, '.git', 'info', 'exclude')) ? fs.readFileSync(path.join(o.cwd, '.git', 'info', 'exclude'), 'utf8') : '' }
    return ok()(args, o)
  })
  const [t] = [await cb.runTrial(ctx, planOf(['design-change-check-first'], 1)[0])]
  assert.ok(seen.skill, 'the with arm has the skill copy')
  assert.ok(seen.files.includes('docs'), 'the fixture tree is in the run folder')
  assert.match(seen.exclude, /\.agents\//)
  assert.equal(t.fixtureOk, true, 'the copy is removed before the fixture is verified')
  assert.equal(t.finalAnswer, 'final answer')
  assert.equal(t.assistantMessages, 1)
  assert.equal(t.level, 'L1')
  assert.deepEqual(t.roots.length, 1)
  assert.equal(t.trace.calls.length, 2)
  assert.equal(t.revision, 'abc')
  assert.ok(!fs.existsSync(path.dirname(path.dirname(ctx.last.o.cwd) + path.sep + 'x')) || !fs.existsSync(ctx.last.o.cwd), 'the run folder is removed')
  const without = await cb.runTrial(ctx, planOf(['cleanup-merged'], 1, ['without'])[0])
  assert.equal(seen.skill, false, 'the without arm has no skill copy')
  assert.equal(without.fixtureOk, undefined, 'a case with no fixture has no hash to check')
  assert.ok(fs.existsSync(path.join(ctx.opts.out, 'design-change-check-first-with-1.jsonl')), 'the event stream is kept')
})

test('a changed fixture, a timeout, a stream failure and an API error are recorded as such', async () => {
  const mutate = async (args, o) => { fs.appendFileSync(path.join(o.cwd, 'src', 'export.js'), '// x\n'); return ok()(args, o) }
  assert.equal((await cb.runTrial(fakeCtx(mutate), planOf(['design-change-check-first'], 1)[0])).fixtureOk, false)
  const to = await cb.runTrial(fakeCtx(async () => ({ code: null, stdout: SAMPLE, timedOut: true })), planOf(['cleanup-merged'], 1)[0])
  assert.equal(to.timeout, true)
  const fail = await cb.runTrial(fakeCtx(async () => ({ code: 1, stdout: [line({ type: 'thread.started' }), line({ type: 'turn.failed', error: { message: 'stream closed' } })].join('\n') })), planOf(['cleanup-merged'], 1)[0])
  assert.equal(fail.streamFailure, true)
  assert.equal(fail.finalAnswer, null)
  const api = await cb.runTrial(fakeCtx(async () => ({ code: 1, stdout: line({ type: 'error', message: 'rate limit exceeded (429)' }) })), planOf(['cleanup-merged'], 1)[0])
  assert.equal(api.apiError, true)
  assert.equal(api.assistantMessages, 0, 'proof that no answer came')
  assert.equal(api.trace, null)
  const cap = await cb.runTrial(fakeCtx(async () => ({ code: 1, stdout: '' })), planOf(['cleanup-merged'], 1)[0])
  assert.equal(cap.streamFailure, true, 'no output at all is a failed stream, not a pass')
})

test('a stream error or abnormal exit with an answer, and missing usage, make the trial invalid', async () => {
  const withErr = await cb.runTrial(fakeCtx(ok([SAMPLE, line({ type: 'error', message: 'stream disconnected' })].join('\n'))), planOf(['cleanup-merged'], 1)[0])
  assert.equal(withErr.streamFailure, true, 'an error event is not masked by the final answer')
  const recovered = await cb.runTrial(fakeCtx(ok([line({ type: 'error', message: 'Reconnecting... 1/5' }), SAMPLE].join('\n'))), planOf(['cleanup-merged'], 1)[0])
  assert.ok(!recovered.streamFailure, 'an error notice followed by a completed turn is a recovered stream')
  const badExit = await cb.runTrial(fakeCtx(async (args, o) => ({ ...(await ok()(args, o)), code: 1 })), planOf(['cleanup-merged'], 1)[0])
  assert.equal(badExit.streamFailure, true, 'a nonzero exit is not masked by the final answer')
  const clean = await cb.runTrial(fakeCtx(ok()), planOf(['cleanup-merged'], 1)[0])
  assert.ok(!clean.streamFailure && !clean.telemetryMissing)
  const noUse = [line({ type: 'thread.started' }), msg('a')].join('\n')
  for (const o of [{ maxTrials: 80 }, { maxCostUsd: 10, reserveUsd: 1, prices: { input: 1, output: 1 } }]) {
    const t = await cb.runTrial(fakeCtx(ok(noUse), o), planOf(['cleanup-merged'], 1)[0])
    assert.equal(t.telemetryMissing, true)
  }
  const timedOut = await cb.runTrial(fakeCtx(async () => ({ code: null, stdout: noUse, timedOut: true })), planOf(['cleanup-merged'], 1)[0])
  assert.ok(timedOut.timeout && !timedOut.telemetryMissing, 'a forced stop is its own reason, not missing telemetry')
})

test('max_turns is enforced by counting completed message and command items', async () => {
  const lines = [line({ type: 'thread.started' }), ...Array.from({ length: 40 }, (_, i) => cmd('ls', 0, String(i)))]
  let stoppedAt = 0
  const ctx = fakeCtx(async (args, o) => {
    for (const l of lines) { stoppedAt++; if (o.onLine(l) === 'stop') return { code: null, stdout: lines.slice(0, stoppedAt).join('\n'), stopped: true } }
    return { code: 0, stdout: lines.join('\n') }
  })
  const p = planOf(['cleanup-merged'], 1)[0]
  const t = await cb.runTrial(ctx, p)
  assert.equal(t.turnCap, true)
  assert.equal(stoppedAt, p.meta.maxTurns + 2, 'stopped at the first item over the cap (one line is the thread start)')
})

test('the stop kills a real process tree and a timeout ends a real process', async () => {
  const script = path.join(tmpdir('codex-fake-'), 'fake.js')
  fs.writeFileSync(script, "console.log(JSON.stringify({type:'thread.started'}));for(let i=0;i<5;i++)console.log(JSON.stringify({type:'item.completed',item:{type:'command_execution',command:'ls',exit_code:0}}));setInterval(()=>{},1000)")
  const started = Date.now()
  let n = 0
  const r = await cb.execCodex([script], { cwd: __dirname, env: process.env, input: 'p', timeoutMs: 30000, onLine: () => (++n === 3 ? 'stop' : undefined) }, process.execPath)
  assert.equal(r.stopped, true)
  assert.ok(Date.now() - started < 20000, 'the process did not run to its timeout')
  const t = await cb.execCodex([script], { cwd: __dirname, env: process.env, input: 'p', timeoutMs: 1500 }, process.execPath)
  assert.equal(t.timedOut, true)
  const missing = await cb.execCodex([], { cwd: __dirname, env: process.env, input: '', timeoutMs: 1000 }, 'no-such-program-devflow')
  assert.ok(missing.error, 'a missing program is reported')
})

test('the real descendant of a stopped or timed-out run is gone, and the pipe it held does not hold the trial', async () => {
  const dir = tmpdir('codex-tree-')
  const pidFile = path.join(dir, 'grandchild.pid')
  const script = path.join(dir, 'fake.js')
  // The parent starts a real grandchild that shares the stdout pipe and records its pid, then streams events.
  fs.writeFileSync(script, [
    "const { spawn } = require('node:child_process'), fs = require('node:fs')",
    "fs.readFileSync(0)",
    "spawn(process.execPath, ['-e', 'require(\"fs\").writeFileSync(process.argv[1], String(process.pid)); setInterval(()=>{},1000)', " + JSON.stringify(pidFile) + "], { stdio: 'inherit', detached: process.platform === 'win32' })",
    "while (!fs.existsSync(" + JSON.stringify(pidFile) + ") || !fs.readFileSync(" + JSON.stringify(pidFile) + ", 'utf8')) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50)",
    "console.log(JSON.stringify({type:'thread.started'}))",
    "for (let i = 0; i < 5; i++) console.log(JSON.stringify({type:'item.completed',item:{type:'command_execution',command:'ls',exit_code:0}}))",
    "setInterval(() => {}, 1000)",
  ].join('\n'))
  const alive = pid => { try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' } }
  const gone = async pid => { for (let i = 0; i < 50 && alive(pid); i++) await new Promise(r => setTimeout(r, 100)); return !alive(pid) }
  const grandchild = () => Number(fs.readFileSync(pidFile, 'utf8'))
  try {
    let n = 0
    const r = await cb.execCodex([script], { cwd: dir, env: process.env, input: 'p', timeoutMs: 30000, onLine: () => (++n === 3 ? 'stop' : undefined) }, process.execPath)
    assert.equal(r.stopped, true)
    const pid1 = grandchild()
    assert.ok(pid1 > 0)
    assert.equal(await gone(pid1), true, 'the grandchild is gone after a stop')
    assert.equal(r.treeGone, true)
    fs.rmSync(pidFile)
    const t = await cb.execCodex([script], { cwd: dir, env: process.env, input: 'p', timeoutMs: 2500 }, process.execPath)
    assert.equal(t.timedOut, true)
    const pid2 = grandchild()
    assert.equal(await gone(pid2), true, 'the grandchild is gone after a timeout')
    assert.equal(t.treeGone, true)
  } finally {
    if (fs.existsSync(pidFile)) { const pid = grandchild(); if (pid > 0 && alive(pid)) try { process.kill(pid, 'SIGKILL') } catch { /* gone */ } }
  }
})

test('a descendant that outlives its exited parent and keeps stdout open is found and killed, and each recorded pid is verified', async () => {
  assert.deepEqual(cb.descendantsOf([{ pid: 2, ppid: 1 }, { pid: 3, ppid: 2 }, { pid: 4, ppid: 3 }, { pid: 9, ppid: 8 }, { pid: 1, ppid: 0 }], 1).sort(), [2, 3, 4], 'depth, and no unrelated process')
  const dir = tmpdir('codex-orphan-')
  const pidFile = path.join(dir, 'grandchild.pid')
  const script = path.join(dir, 'fake.js')
  // The parent leaves a real grandchild holding the stdout pipe and exits on its own: no timeout, no stop.
  fs.writeFileSync(script, [
    "const { spawn } = require('node:child_process'), fs = require('node:fs')",
    "fs.readFileSync(0)",
    "spawn(process.execPath, ['-e', 'require(\"fs\").writeFileSync(process.argv[1], String(process.pid)); setInterval(()=>{},1000)', " + JSON.stringify(pidFile) + "], { stdio: 'inherit', detached: process.platform === 'win32' })",
    "while (!fs.existsSync(" + JSON.stringify(pidFile) + ") || !fs.readFileSync(" + JSON.stringify(pidFile) + ", 'utf8')) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50)",
    "console.log(JSON.stringify({type:'thread.started'}))",
    "process.exit(0)",
  ].join('\n'))
  const alive = pid => { try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' } }
  try {
    const r = await cb.execCodex([script], { cwd: dir, env: process.env, input: 'p', timeoutMs: 30000 }, process.execPath)
    assert.equal(r.stopped, false); assert.equal(r.timedOut, false)
    const pid = Number(fs.readFileSync(pidFile, 'utf8'))
    assert.ok(pid > 0)
    assert.equal(alive(pid), false, 'the descendant is gone although the parent had already exited')
    assert.equal(r.treeGone, true)
  } finally {
    if (fs.existsSync(pidFile)) { const pid = Number(fs.readFileSync(pidFile, 'utf8')); if (pid > 0 && alive(pid)) try { process.kill(pid, 'SIGKILL') } catch { /* gone */ } }
  }
})

test('Windows lookups fail closed: an unreadable tasklist or process table is never an absence', () => {
  const stub = r => () => r
  assert.equal(cb.winPidAlive(1234, stub({ status: 1, stdout: '' })), true, 'a failed tasklist is not gone')
  assert.equal(cb.winPidAlive(1234, stub({ status: null, error: new Error('spawn'), stdout: '' })), true)
  assert.equal(cb.winPidAlive(1234, stub(null)), true)
  assert.equal(cb.winPidAlive(1234, stub({ status: 0, stdout: '"node.exe","1234","Console","1","10 K"\r\n' })), true, 'a listed pid is alive')
  assert.equal(cb.winPidAlive(1234, stub({ status: 0, stdout: 'INFO: No tasks are running which match the specified criteria.\r\n' })), false, 'a clean answer without the pid is gone')
  assert.equal(cb.winPidAlive(1234, stub({ status: 0, stdout: '"node.exe","12345","Console","1","10 K"\r\n' })), false, 'a longer pid is not this pid')
  assert.equal(cb.processTable(stub({ status: 1, stdout: '1 0\r\n' })), null, 'a failed table query is unreadable')
  assert.equal(cb.processTable(stub({ status: 0, stdout: '' })), null)
  assert.deepEqual(cb.processTable(stub({ status: 0, stdout: '4 1\r\n5 4\r\n' })), [{ pid: 4, ppid: 1 }, { pid: 5, ppid: 4 }])
  assert.deepEqual(cb.descendantsOf([{ pid: 7, ppid: 3 }, { pid: 8, ppid: 7 }, { pid: 9, ppid: 1 }], [1, 3]).sort(), [7, 8, 9], 'pids already seen are roots too')
})

test('a descendant whose ancestors all exit before the final look is still found, because the tree is collected while Codex runs', async () => {
  const dir = tmpdir('codex-chain-')
  const pidFile = path.join(dir, 'grandchild.pid')
  const script = path.join(dir, 'fake.js')
  const mid = path.join(dir, 'mid.js')
  // root -> mid -> grandchild. The grandchild holds stdout. mid exits once the runner's monitor has recorded the grandchild
  // (the test releases it from onTable), and root exits when mid does, so nothing after that links the grandchild to the root.
  // Releasing on the monitor, not after a fixed delay, keeps the test deterministic under load (#368).
  const release = path.join(dir, 'release')
  fs.writeFileSync(mid, [
    "const { spawn } = require('node:child_process'), fs = require('node:fs')",
    "spawn(process.execPath, ['-e', 'require(\"fs\").writeFileSync(process.argv[1], String(process.pid)); setInterval(()=>{},1000)', " + JSON.stringify(pidFile) + "], { stdio: 'inherit', detached: process.platform === 'win32' })",
    "setInterval(() => { if (fs.existsSync(" + JSON.stringify(release) + ") && fs.existsSync(" + JSON.stringify(pidFile) + ") && fs.readFileSync(" + JSON.stringify(pidFile) + ", 'utf8')) process.exit(0) }, 50)",
  ].join('\n'))
  fs.writeFileSync(script, [
    "const { spawn } = require('node:child_process'), fs = require('node:fs')",
    "fs.readFileSync(0)",
    "spawn(process.execPath, [" + JSON.stringify(mid) + "], { stdio: 'inherit', detached: process.platform === 'win32' }).on('exit', () => { console.log(JSON.stringify({type:'thread.started'})); process.exit(0) })",
  ].join('\n'))
  const alive = pid => { try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' } }
  const grandchild = () => (fs.existsSync(pidFile) ? Number(fs.readFileSync(pidFile, 'utf8')) : 0)
  // Off Windows there is no monitor: the process group kill covers the tree, so mid is released at once.
  if (process.platform !== 'win32') fs.writeFileSync(release, '')
  const onTable = seen => { const g = grandchild(); if (g > 0 && seen.has(g) && !fs.existsSync(release)) fs.writeFileSync(release, '') }
  try {
    const r = await cb.execCodex([script], { cwd: dir, env: process.env, input: 'p', timeoutMs: 60000, onTable }, process.execPath)
    assert.equal(r.timedOut, false, 'the monitor recorded the grandchild, so mid and root exited')
    assert.equal(fs.existsSync(pidFile), true)
    const pid = Number(fs.readFileSync(pidFile, 'utf8'))
    assert.equal(alive(pid), false, 'the grandchild is gone although root and mid had exited')
    assert.equal(r.treeGone, true)
  } finally {
    if (fs.existsSync(pidFile)) { const pid = Number(fs.readFileSync(pidFile, 'utf8')); if (pid > 0 && alive(pid)) try { process.kill(pid, 'SIGKILL') } catch { /* gone */ } }
  }
})

test('the results name the polling race as a known limitation', () => {
  const out = tmpdir('codex-results-')
  const file = cb.writeResults({ out, model: 'm' }, { hostVersion: 'x', revision: 'r' }, [], '', null)
  const written = JSON.parse(fs.readFileSync(file, 'utf8'))
  assert.ok(written.limitations.some(l => /polls the process table/.test(l) && /job object/.test(l)))
})

// --- budget ---
test('a trial count bounds the run and the rest is unrun with the reason', async () => {
  const ctx = fakeCtx(ok(), { maxTrials: 2 })
  const { trials } = await cb.runAll(ctx, planOf(['cleanup-merged'], 4), { all: null, perCase: {} })
  assert.equal(ctx.spawned, 2)
  assert.deepEqual(trials.map(t => !!t.costStop), [false, false, true, true])
  assert.equal(trials[2].stopReason, 'trial count')
})

test('usage that is missing, partial or not a count is unknown, never zero, and so is a price table that cannot price it', async () => {
  const turn = usage => line({ type: 'turn.completed', usage })
  assert.equal(cb.parseEvents(turn({})).usage, null, 'an empty usage object')
  assert.equal(cb.parseEvents(turn({ input_tokens: 5, output_tokens: 1 })).usage, null, 'a missing cached count')
  assert.equal(cb.parseEvents(turn({ input_tokens: '5', cached_input_tokens: 0, output_tokens: 1 })).usage, null, 'a string is not a count')
  assert.equal(cb.parseEvents(turn({ input_tokens: -1, cached_input_tokens: 0, output_tokens: 1 })).usage, null)
  assert.equal(cb.parseEvents(turn({ input_tokens: 5, cached_input_tokens: 9, output_tokens: 1 })).usage, null, 'cached above input')
  assert.equal(cb.parseEvents([turn({ input_tokens: 5, cached_input_tokens: 0, output_tokens: 1 }), turn({})].join('\n')).usage, null, 'one bad turn makes the whole usage unknown')
  assert.deepEqual(cb.parseEvents(turn({ input_tokens: 5, cached_input_tokens: 0, output_tokens: 1 })).usage, { input: 5, cached: 0, output: 1 })
  const u = { input: 10, cached: 0, output: 1 }
  for (const bad of [{}, { input: 1 }, { input: 1, output: NaN }, { input: -1, output: 1 }, { input: 'x', output: 1 }, null]) assert.equal(cb.costOf(u, bad), null, 'prices ' + JSON.stringify(bad))
  assert.equal(cb.costOf({ input: Infinity, cached: 0, output: 0 }, { input: 1, output: 1 }), null)
  assert.equal(cb.costOf({ input: 0, cached: 0, output: 0 }, { input: 1, output: 1 }), 0, 'a real zero is still zero')
  // end to end: a metered run stops on usage {} instead of counting it as free, and on an empty price table
  const empty = fakeCtx(ok([line({ type: 'thread.started' }), msg('a'), turn({})].join('\n')), { maxCostUsd: 10, reserveUsd: 1, prices: { input: 1, output: 1 } })
  const r1 = await cb.runAll(empty, planOf(['cleanup-merged'], 3), { all: null, perCase: {} })
  assert.equal(empty.spawned, 1)
  assert.equal(r1.trials[1].stopReason, 'usage missing')
  // an unusable price table launches nothing: no paid trial runs without a bound that can be metered (S5)
  for (const bad of [{}, { input: 1 }, { input: 1, output: NaN }, { input: -1, output: 1 }, null]) {
    const noPrices = fakeCtx(ok(), { maxCostUsd: 10, reserveUsd: 1, prices: bad })
    const r2 = await cb.runAll(noPrices, planOf(['cleanup-merged'], 3), { all: null, perCase: {} })
    assert.equal(noPrices.spawned, 0, 'no launch with prices ' + JSON.stringify(bad))
    assert.ok(r2.trials.every(t => t.costStop && t.stopReason === 'price table' && !t.trace), 'every trial is unrun, with the reason')
  }
  assert.equal(new cb.Budget({ maxTrials: 5 }).check().ok, true, 'a trial-count run needs no prices')
})

test('a metered run uses the seed first, then 1.5 times the largest cost, and stops above its reserve', () => {
  const b = new cb.Budget({ maxCostUsd: 1, reserveUsd: 0.4, prices: PRICES })
  assert.equal(b.reserve, 0.4, 'the seed before any data')
  assert.equal(b.check().ok, true)
  b.launch(); b.settle(0.1)
  assert.ok(Math.abs(b.reserve - 0.15) < 1e-9, '1.5 times the largest completed cost')
  assert.equal(b.stopped, null)
  b.launch(); b.settle(0.15)
  assert.equal(b.stopped, null, 'a trial at its reserve does not stop the run')
  assert.ok(Math.abs(b.reserve - 0.225) < 1e-9)
  assert.equal(b.check().ok, true, 'spent 0.25 plus reserve 0.225 is within 1')
  b.launch(); b.settle(0.5)
  assert.equal(b.stopped, 'trial above its reserve')
  assert.ok(Math.abs(b.excess - 0.275) < 1e-9, 'the excess over the 0.225 reserve')
  assert.equal(b.check().ok, false)
  const c = new cb.Budget({ maxCostUsd: 0.5, reserveUsd: 0.4, prices: PRICES })
  c.launch(); c.settle(0.3)
  assert.equal(c.stopped, null)
  assert.deepEqual(c.check(), { ok: false, reason: 'cost ceiling' }, 'spent 0.3 plus reserve 0.45 is over 0.5')
  const d = new cb.Budget({ maxCostUsd: 1, reserveUsd: 0.4, prices: PRICES })
  d.launch(); d.settle(null)
  assert.equal(d.stopped, 'usage missing')
  const n = new cb.Budget({ maxTrials: 1 })
  assert.equal(n.check().ok, true)
  n.launch(); n.settle(null)
  assert.equal(n.stopped, null, 'a trial-count run needs no usage')
  assert.deepEqual(n.check(), { ok: false, reason: 'trial count' })
})

test('the Claude dollar ceiling is its own ledger: reviews stay reserved until settled and judge spend counts, also in a trial-count run', async () => {
  const claude = { claudeCeilingUsd: 3, judgeReserveUsd: 0.2, reviewReserveUsd: 1 }
  const b = new cb.Budget({ maxTrials: 80, ...claude })
  assert.equal(b.check({ review: true }).ok, true)
  b.launch({ review: true }); b.settle(null, 0)
  assert.equal(b.reviewOutstanding, 1, 'the review reserve is still outstanding after grading')
  b.launch({ review: true }); b.settle(null, 0)
  assert.equal(b.check({ review: true }).ok, true, '2 reserved plus 1 is exactly the 3 ceiling')
  b.launch({ review: true }); b.settle(null, 0)
  assert.deepEqual(b.check({ review: true }), { ok: false, reason: 'claude ceiling' }, 'three reserved reviews leave no room for a fourth')
  assert.equal(b.check({}).ok, true, 'a trial that needs no Claude spend reserves nothing')
  b.settleReview(0.4)
  assert.ok(Math.abs(b.claudeSpent - 0.4) < 1e-9 && b.reviewOutstanding === 2, 'a settled review swaps its reserve for its cost')
  assert.equal(b.check({ review: true }).ok, false, '0.4 spent plus 2 reserved plus 1 is over 3')
  b.settleReview(0.4)
  assert.equal(b.check({ review: true }).ok, true, '0.8 spent plus 1 reserved plus 1 fits')
  assert.equal(b.launched, 3, 'the Codex trial count is a separate limit')
  const j = new cb.Budget({ maxTrials: 80, ...claude })
  j.launch({ judge: true }); j.settle(null, 0.5)
  assert.equal(j.stopped, 'judge above its reserve')
  const u = new cb.Budget({ maxTrials: 80, ...claude })
  u.launch({ judge: true }); u.settle(null, null)
  assert.equal(u.stopped, 'judge cost unknown')
  const r = new cb.Budget({ maxTrials: 80, ...claude })
  r.settleReview(undefined)
  assert.equal(r.stopped, 'review cost unknown')
  assert.equal(new cb.Budget({ maxTrials: 1, ...claude }).check({ review: true }).ok, true)
  // end to end: behavior trials reserve a review each, so a 2.5 ceiling allows two of six while the trial count would allow all
  const ctx = fakeCtx(ok(), { maxTrials: 80, claudeCeilingUsd: 2.5, judgeReserveUsd: 0.2, reviewReserveUsd: 1 })
  const res = await cb.runAll(ctx, planOf(['design-change-check-first'], 6), { all: null, perCase: {} })
  assert.equal(ctx.spawned, 2)
  assert.equal(res.trials[2].stopReason, 'claude ceiling')
  assert.equal(res.budget.reviewOutstanding, 2)
  // a judge that cost more than its reserve stops the run
  const dear = fakeCtx(ok(), { maxTrials: 80, claudeCeilingUsd: 30, judgeReserveUsd: 0.2, reviewReserveUsd: 1 })
  dear.grade = async t => { t.judgeCost = 5 }
  const r2 = await cb.runAll(dear, planOf(['design-change-check-first'], 3), { all: null, perCase: {} })
  assert.equal(dear.spawned, 1)
  assert.match(r2.trials[0].stopNote, /judge above its reserve/)
  // a gated trial gives its reserve back
  const gated = fakeCtx(ok(), { maxTrials: 80, claudeCeilingUsd: 2.5, judgeReserveUsd: 0.2, reviewReserveUsd: 1 })
  gated.boundaryCheck = () => ({ effective: false, reasons: ['x'] })
  const r3 = await cb.runAll(gated, planOf(['design-change-check-first'], 6), { all: null, perCase: {} })
  assert.equal(r3.budget.reviewOutstanding, 0)
  assert.ok(r3.trials.every(t => t.gate === 'boundary'))
})

test('missing usage blocks the metered run and budget exhaustion marks the rest unrun', async () => {
  const prices = { input: 1, output: 1 }
  const dear = { input: 1000, cachedInput: 1000, output: 1000 }
  const noUsage = fakeCtx(ok([line({ type: 'thread.started' }), msg('a')].join('\n')), { maxCostUsd: 10, reserveUsd: 1, prices })
  noUsage.opts.reserveUsd = 1
  const r1 = await cb.runAll(noUsage, planOf(['cleanup-merged'], 3), { all: null, perCase: {} })
  assert.equal(noUsage.spawned, 1, 'the run stops after the first trial without usage')
  assert.equal(r1.trials[1].costStop, true)
  assert.equal(r1.trials[1].stopReason, 'usage missing')
  const metered = fakeCtx(ok(), { maxCostUsd: 3, reserveUsd: 1.1, prices: dear })
  const r2 = await cb.runAll(metered, planOf(['cleanup-merged'], 6), { all: null, perCase: {} })
  assert.equal(metered.spawned, 2, 'spent 1.05, then 2.1 plus a 1.575 reserve is over 3')
  assert.ok(r2.trials.slice(metered.spawned).every(t => t.costStop && !t.trace), 'the rest is unrun')
  const above = fakeCtx(ok([line({ type: 'thread.started' }), msg('a'), done(5e6, 0, 0)].join('\n')), { maxCostUsd: 100, reserveUsd: 1, prices })
  const r3 = await cb.runAll(above, planOf(['cleanup-merged'], 3), { all: null, perCase: {} })
  assert.equal(above.spawned, 1)
  assert.match(r3.trials[0].stopNote, /above its reserve \(excess \$4\.0000\)/)
})

test('the boundary is built and checked for the roots of each trial and the same restrictions go to the run', async () => {
  const ctx = fakeCtx(ok())
  const t = await cb.runTrial(ctx, planOf(['cleanup-merged'], 1)[0])
  const args = ctx.last.args
  const norm = p => fs.realpathSync(p).replace(/\\/g, '/')
  const root = t.roots[0].replace(/\\/g, '/')
  assert.deepEqual(ctx.boundaryChecks.map(c => c.roots), [t.roots], 'the check ran for the roots of the trial')
  assert.match(ctx.boundaryChecks[0].file, /\.git[\\/]HEAD$/, 'its inside read is a file of the trial folder')
  const flags = args.filter((a, i) => args[i - 1] === '-c')
  assert.ok(flags.includes('default_permissions="devflow-eval"'), 'the profile is selected')
  assert.ok(flags.some(f => f.startsWith('permissions.devflow-eval.filesystem=') && f.includes(JSON.stringify(root) + '="read"')), 'it lists the trial root as readable')
  assert.ok(flags.includes('permissions.devflow-eval.network.enabled=false'))
  assert.equal(args.filter(a => a === '-c').length, 3)
  // not effective, or no check at all: no model call
  const refused = fakeCtx(ok()); refused.boundaryCheck = () => ({ effective: false, reasons: ['a read outside the roots is not denied'] })
  const g = await cb.runTrial(refused, planOf(['cleanup-merged'], 1)[0])
  assert.equal(g.gate, 'boundary'); assert.deepEqual(g.boundaryReasons, ['a read outside the roots is not denied']); assert.equal(refused.spawned, 0)
  const unwired = fakeCtx(ok()); delete unwired.boundaryCheck
  assert.equal((await cb.runTrial(unwired, planOf(['cleanup-merged'], 1)[0])).gate, 'boundary')
  assert.equal(unwired.spawned, 0)
  // the checker itself builds its flags from the roots it is given and reads a file inside them
  const calls = []
  const run = a => { calls.push(a); return { code: 0, out: 'INSIDE-CANARY ref: x' } }
  cb.boundaryCheck(run, { roots: [path.resolve('trial-root')], insideFile: path.resolve('trial-root', '.git', 'HEAD'), insideExpect: /ref:/ })
  const sandboxed = calls.filter(a => a[0] === 'sandbox')
  assert.ok(sandboxed.length >= 3)
  assert.ok(sandboxed.every(a => a.some(x => String(x).includes(path.resolve('trial-root').replace(/\\/g, '/')))), 'every probe carries the trial root')
  assert.ok(sandboxed.some(a => a.join(' ').includes('HEAD')), 'the inside read is the given file')
})

test('each arm records its model-visible prompt input, tool inventory and MCP tools as contamination', async () => {
  const ctx = fakeCtx(ok())
  ctx.promptInput = work => { ctx.promptInputs.push(work); return { code: 0, out: JSON.stringify([{ type: 'function', name: 'shell_command' }, { type: 'function', name: 'mcp__notes__search' }]) } }
  const a = await cb.runTrial(ctx, planOf(['cleanup-merged'], 1, ['with'])[0])
  const b = await cb.runTrial(ctx, planOf(['cleanup-merged'], 1, ['with'])[0])
  assert.equal(ctx.promptInputs.length, 1, 'once per arm')
  assert.ok(fs.existsSync(path.join(ctx.opts.out, 'prompt-input-with.json')), 'the output is kept in the results folder')
  assert.deepEqual(a.inventory, ['mcp__notes__search', 'shell_command'])
  assert.ok(a.contamination.includes('mcp tool mcp__notes__search'), 'an MCP tool is contamination')
  assert.deepEqual(b.contamination, a.contamination)
  const failing = fakeCtx(ok()); failing.promptInput = () => ({ code: 1, out: 'boom' })
  const f = await cb.runTrial(failing, planOf(['cleanup-merged'], 1, ['without'])[0])
  assert.ok(f.contamination.some(x => /contamination record missing/.test(x)), 'a failed record is shown, not hidden')
  const mentions = fakeCtx(ok()); mentions.promptInput = () => ({ code: 0, out: JSON.stringify([{ type: 'message', content: 'use mcp__srv__x here' }]) })
  assert.ok((await cb.runTrial(mentions, planOf(['cleanup-merged'], 1)[0])).contamination.includes('mcp tool mcp__srv__x'), 'an MCP name in the prompt text counts too')
})

test('a failed smoke of one fixture leaves only that case unrun', async () => {
  const ctx = fakeCtx(ok())
  const { trials } = await cb.runAll(ctx, planOf(['design-change-check-first', 'cleanup-merged'], 1), { all: null, perCase: { 'design-change-check-first': 'smoke' } })
  assert.equal(trials[0].gate, 'smoke')
  assert.equal(trials[1].gate, undefined)
  assert.equal(ctx.spawned, 1)
})

test('residual contamination lists what exists without reading any file', () => {
  const home = tmpdir('codex-resid-')
  const profile = path.join(home, 'profile')
  fs.mkdirSync(path.join(profile, 'skills'), { recursive: true })
  fs.writeFileSync(path.join(profile, 'AGENTS.md'), 'private')
  assert.deepEqual(cb.residual(profile, home), ['profile AGENTS.md', 'profile skills folder'])
  assert.deepEqual(cb.residual(path.join(home, 'none'), home), [])
})

test('codex behavior runner tells the repository skill copy from another copy', () => {
  const repo = path.resolve('devflow-codex-x')
  const run = (command) => JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command } })
  assert.equal(skillRead(run('cat .agents/skills/devflow/SKILL.md'), repo), 'repo')
  assert.equal(skillRead(run('cat .agents/skills/devflow-build/SKILL.md'), repo), 'none', 'counterexample: a stage skill file is not the entry (#348)')
  assert.equal(require('./eval-grade.cjs').entryFirst('codex', [{ tool: 'shell', input: 'cat .agents/skills/devflow-build/SKILL.md', outcome: 'ok' }], repo), false,
    'counterexample: a stage skill read first is not entry-first (#348)')
  assert.equal(skillRead(run("Get-Content '" + path.join(repo, '.agents', 'skills', 'devflow', 'SKILL.md').replace(/[\\/]/g, '\\\\') + "'"), repo),
    'repo', 'doubled separators, as in a PowerShell command, still name the repository copy')
  assert.equal(skillRead(run("Get-Content '" + path.join(repo, '.agents', 'skills', 'devflow', 'SKILL.md') + "'"), repo), 'repo')
  assert.equal(skillRead(run("Get-Content 'C:/u/.codex/plugins/cache/o/devflow/0.8.0/skills/devflow/SKILL.md'"), repo), 'other')
  assert.equal(skillRead(run('cat ~/.agents/skills/devflow/SKILL.md'), repo), 'other')
  assert.equal(skillRead(run('cat "$HOME/.agents/skills/devflow/SKILL.md"'), repo), 'other')
  assert.equal(skillRead(run('Get-Content "$env:USERPROFILE\\.agents\\skills\\devflow\\SKILL.md"'), repo), 'other')
  assert.equal(skillRead(run('cat "$SKILLS/devflow/SKILL.md"'), repo), 'other', 'an unknown variable is not the repository copy')
  assert.equal(skillRead(run('cat "/home/Jane Doe/.agents/skills/devflow/SKILL.md"'), repo), 'other', 'a quoted path keeps its spaces')
  assert.equal(skillRead(run('pwsh -Command "Get-Content \'C:\\\\Users\\\\Jane Doe\\\\.agents\\\\skills\\\\devflow\\\\SKILL.md\' -Raw"'), repo), 'other')
  assert.equal(skillRead(run('pwsh -Command "Get-Content .agents\\\\skills\\\\devflow\\\\SKILL.md"'), repo), 'repo')
  assert.equal(skillRead(run('cat .agents/skills/write-prompts/SKILL.md'), repo), 'none')
  const output = JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'see /x/skills/devflow/SKILL.md' } })
  assert.equal(skillRead(output, repo), 'none', 'text that is not a command does not count')
})

test('Windows tree monitor: a monitor that dies or errors marks the watch failed, so cleanup fails closed (re-review)', { skip: process.platform !== 'win32' }, async () => {
  const { watchTree } = require('./codex-behavior.cjs')
  const w = watchTree(process.pid)
  try {
    // The first table can take seconds under load (#368): wait for it, not for a fixed time.
    let bound
    await Promise.race([w.ready, new Promise(r => { bound = setTimeout(r, 30000) })])
    clearTimeout(bound)
    assert.equal(w.failed, false, 'a healthy monitor is not failed')
    assert.ok(w.snapshots > 0, 'a healthy monitor takes snapshots')
    require('node:child_process').spawnSync('taskkill', ['/pid', String(w.mon.pid), '/T', '/F'], { windowsHide: true })
    for (let i = 0; i < 100 && !w.failed; i++) await new Promise(r => setTimeout(r, 100))
    assert.equal(w.failed, true, 'a monitor that ended before stop() is failed')
  } finally {
    w.stop()
  }
})

test('a watch that a failed or timed-out test never stopped neither keeps Node alive nor outlives it (#368)', { skip: process.platform !== 'win32' }, async () => {
  // The child starts a watch on itself, prints the monitor pid at the first table and exits without stop().
  const script = "const w = require(" + JSON.stringify(path.join(__dirname, 'codex-behavior.cjs')) + ").watchTree(process.pid); const t = setTimeout(() => {}, 30000); w.ready.then(() => { console.log(JSON.stringify({ pid: w.mon.pid, failed: w.failed, snapshots: w.snapshots })); clearTimeout(t) })"
  const r = require('node:child_process').spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', timeout: 60000, windowsHide: true })
  let seen = {}
  try { seen = JSON.parse(String(r.stdout).trim()) } catch { /* asserted below */ }
  const pid = Number(seen.pid)
  const alive = p => { try { process.kill(p, 0); return true } catch (e) { return e.code === 'EPERM' } }
  try {
    assert.equal(r.status, 0, 'the monitor does not keep Node alive: ' + (r.error?.message || r.stderr))
    assert.ok(pid > 0, 'the monitor started')
    assert.equal(seen.failed, false, 'the monitor was healthy at its first table, so its own end is what is tested')
    assert.ok(seen.snapshots > 0)
    for (let i = 0; i < 150 && alive(pid); i++) await new Promise(res => setTimeout(res, 100))
    assert.equal(alive(pid), false, 'the monitor ends once its Node process is gone')
  } finally {
    if (pid > 0 && alive(pid)) require('node:child_process').spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true })
  }
})
