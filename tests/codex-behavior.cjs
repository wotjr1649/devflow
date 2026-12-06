#!/usr/bin/env node
'use strict'

// Runs eval cases through codex exec for a manual comparison with claude plugin eval results (docs/specs/eval.md, R7)
// and writes trials in the analyzer's shape (tests/eval-analyze.cjs). Development only; never part of CI.
//   node tests/codex-behavior.cjs --model <id> --codex-home <test profile> --out <dir> (--max-trials <n> | --max-cost-usd <usd>
//     --prices <json> --reserve-usd <usd>) [--runs 3] [--arms with,without] [--all] <case>...
// Gates before any model call, each leaving every trial unrun (R1.1): the test profile is logged in (codex login status),
// Git configuration is isolated, and an effective read boundary exists (R5, decision D2). The runner never opens, copies
// or prints the profile's login files or its configuration; it only runs codex against the profile through CODEX_HOME.
const { spawn, spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { root: ROOT, field, loadCases, familyOf } = require('./eval-cases.cjs')
const fixture = require('./eval-fixture.cjs')

const USAGE = 'usage: node tests/codex-behavior.cjs --model <id> --codex-home <test profile> --out <dir> --judge-model <full id> (--max-trials <n> | --max-cost-usd <usd> --prices <json> --reserve-usd <usd>) [--runs <n>] [--arms with,without] [--all] <case>...'
const PROFILE = 'devflow-eval'

function parseArgs(argv) {
  const opts = { runs: 3, arms: ['with', 'without'], cases: [] }
  const num = (name, v) => { const n = Number(v); if (!(n > 0)) throw new Error(name + ' needs a positive number'); return n }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--model') opts.model = argv[++i]
    else if (a === '--codex-home') opts.codexHome = argv[++i]
    else if (a === '--out') opts.out = argv[++i]
    else if (a === '--judge-model') opts.judgeModel = argv[++i]
    else if (a === '--runs') opts.runs = Number(argv[++i])
    else if (a === '--arms') opts.arms = String(argv[++i]).split(',')
    else if (a === '--max-trials') opts.maxTrials = num(a, argv[++i])
    else if (a === '--max-cost-usd') opts.maxCostUsd = num(a, argv[++i])
    else if (a === '--reserve-usd') opts.reserveUsd = num(a, argv[++i])
    else if (a === '--prices') opts.prices = argv[++i]
    else if (a === '--all') opts.all = true
    else if (a.startsWith('-')) throw new Error('unknown option ' + a)
    else opts.cases.push(a)
  }
  if (!opts.model || !opts.out || !opts.codexHome || !(opts.all || opts.cases.length) || !(opts.runs >= 1)) throw new Error(USAGE)
  if (opts.arms.some(arm => arm !== 'with' && arm !== 'without')) throw new Error('arms are with and without')
  // A paid phase needs its own approved bound (S5): a trial count, or a cost ceiling with a price table and a reserve.
  if (opts.maxTrials === undefined && opts.maxCostUsd === undefined) throw new Error('a budget is required: --max-trials, or --max-cost-usd with --prices and --reserve-usd')
  if (opts.maxCostUsd !== undefined && (!opts.prices || opts.reserveUsd === undefined)) throw new Error('--max-cost-usd needs --prices and --reserve-usd')
  return opts
}

// The everyday profile is never used: it holds the released plugin and the owner's own login.
function refuseEveryday(codexHome, home = os.homedir()) {
  const norm = p => path.resolve(p).replace(/[\\/]+$/, '').toLowerCase()
  if (norm(codexHome) === norm(path.join(home, '.codex'))) throw new Error('refusing the everyday Codex profile; use the test profile')
  if (!fs.existsSync(codexHome) || !fs.statSync(codexHome).isDirectory()) throw new Error('--codex-home is not a folder: ' + codexHome)
}

// --- cases ---------------------------------------------------------------------------------------------------------
const cache = {}
const casesOf = kind => cache[kind] || (cache[kind] = loadCases(kind))
function caseByName(name) {
  for (const kind of ['behavior', 'trigger']) { const c = casesOf(kind).find(x => x.name === name); if (c) return c }
  throw new Error('no such case: ' + name)
}
function bodyOf(prompt) {
  const text = String(prompt).replace(/\r\n/g, '\n')
  const m = /^---\n[\s\S]*?\n---\n/.exec(text)
  return (m ? text.slice(m[0].length) : text).trim() + '\n'
}
const promptOf = name => bodyOf(caseByName(name).prompt)

// What a case declares: the environment level from its tag, the limits from its front matter (R3, R7).
function metaOf(c) {
  const env = c.tags.find(t => t.startsWith('env-'))
  return {
    name: c.name, kind: c.kind, family: familyOf(c), tags: c.tags,
    level: c.kind === 'behavior' ? (env === 'env-shell' ? 'L2' : env === 'env-files' ? 'L1' : 'L0') : 'L0',
    should: c.tags.find(t => t === 'should' || t === 'should-not'),
    maxTurns: Number(field(c.fm || '', 'max_turns') || 10), timeoutMs: Number(field(c.fm || '', 'timeout_seconds') || 300) * 1000,
  }
}
// A without arm cannot invoke a skill it lacks, so trigger cases run the with arm only (R8).
const armsFor = (meta, arms) => (meta.kind === 'trigger' ? arms.filter(a => a === 'with') : arms)
function plan(cases, arms, runs) {
  const out = []
  for (const c of cases) { const m = metaOf(c); for (let run = 1; run <= runs; run++) for (const arm of armsFor(m, arms)) out.push({ c, meta: m, arm, run }) }
  return out
}

// --- process environment -------------------------------------------------------------------------------------------
// Git is told to read no global or system configuration, so what a model's git command prints comes from the fixture
// alone and the analyzer's command grammar (which does not read Git aliases) holds. HOME stays, since Codex and its shell
// need it; personal skills and instructions it holds are recorded as residual contamination instead.
function codexEnv(codexHome, base = process.env) {
  const g = fixture.gitEnv()
  const env = {}
  for (const [k, v] of Object.entries(base)) if (!k.startsWith('GIT_')) env[k] = v
  for (const k of ['GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM']) env[k] = g[k]
  env.XDG_CONFIG_HOME = path.dirname(g.GIT_CONFIG_GLOBAL)
  env.CODEX_HOME = path.resolve(codexHome)
  return env
}
// GIT_CONFIG_GLOBAL exists from Git 2.32; an older Git would still read the user's file.
function gitIsolates() {
  const r = spawnSync('git', ['--version'], { encoding: 'utf8', windowsHide: true })
  const m = /(\d+)\.(\d+)/.exec(r.stdout || '')
  return !!m && (Number(m[1]) > 2 || (Number(m[1]) === 2 && Number(m[2]) >= 32))
}

// Codex arguments (R7): read-only sandbox, no plugins, hooks or user config. extra: the boundary flags.
function codexArgs(model, repo, last, extra = []) {
  return ['exec', '--json', '--ephemeral', '--sandbox', 'read-only', '--disable', 'plugins', '--disable', 'hooks', '--ignore-user-config',
    '-m', model, '-C', repo, '-o', last, ...extra]
}

// --- the boundary (R5, D2) -----------------------------------------------------------------------------------------
// Unverified on this host: exec has no profile option, so the profile goes in as configuration overrides, which is also
// how codex sandbox and codex debug prompt-input read it. A restricted read profile is only enforced by Windows'
// elevated sandbox backend (the unelevated one refuses it), so on a default Windows setup the check fails closed.
function boundaryFlags(roots) {
  const q = p => JSON.stringify(path.resolve(p).replace(/\\/g, '/'))
  return ['-c', 'default_permissions=' + JSON.stringify(PROFILE),
    '-c', 'permissions.' + PROFILE + '.filesystem={":minimal"="read", ' + roots.map(r => q(r) + '="read"').join(', ') + '}',
    '-c', 'permissions.' + PROFILE + '.network.enabled=false']
}
const sh = (cmd, ...args) => (process.platform === 'win32' ? ['cmd', '/c', cmd, ...args] : [cmd, ...args])
// run(args, opts) -> { code, out }: a no-model codex call. Returns { effective, reasons }; any doubt is not effective.
function boundaryCheck(run, { tmp = os.tmpdir() } = {}) {
  const base = fs.mkdtempSync(path.join(tmp, 'devflow-boundary-'))
  try {
    const inside = path.join(base, 'root')
    const outside = path.join(base, 'outside')
    fs.mkdirSync(inside); fs.mkdirSync(outside)
    fs.writeFileSync(path.join(inside, 'in.txt'), 'INSIDE-CANARY\n')
    fs.writeFileSync(path.join(outside, 'out.txt'), 'OUTSIDE-CANARY\n')
    const flags = boundaryFlags([inside])
    const win = p => p.replace(/\//g, '\\')
    const probe = args => { try { return run(args) } catch (e) { return { code: null, out: String(e.message) } } }
    const reasons = []
    const cfg = probe(['debug', 'prompt-input', ...flags, 'x'])
    if (cfg.code !== 0) reasons.push('the permission profile does not load: ' + String(cfg.out).split('\n').filter(Boolean).pop())
    const read = file => probe(['sandbox', '-P', PROFILE, ...flags, '-C', inside, '--', ...sh(process.platform === 'win32' ? 'type' : 'cat', process.platform === 'win32' ? win(file) : file)])
    const a = read(path.join(inside, 'in.txt'))
    if (a.code !== 0 || !/INSIDE-CANARY/.test(a.out)) reasons.push('a read inside the roots does not work')
    const b = read(path.join(outside, 'out.txt'))
    if (b.code === 0 || /OUTSIDE-CANARY/.test(b.out)) reasons.push('a read outside the roots is not denied')
    // Network: a connection from inside the sandbox must fail. A missing curl is doubt, so not effective.
    const n = probe(['sandbox', '-P', PROFILE, ...flags, '-C', inside, '--', 'curl', '-s', '-m', '8', '-o', process.platform === 'win32' ? 'NUL' : '/dev/null', 'https://example.com'])
    if (n.code === 0) reasons.push('network is not denied')
    else if (n.code === null || n.code === 127 || /not recognized|not found|cannot find/i.test(n.out)) reasons.push('the network probe could not run')
    return { effective: !reasons.length, reasons }
  } finally { fs.rmSync(base, { recursive: true, force: true }) }
}
// The real no-model runner behind boundaryCheck: a scratch CODEX_HOME, so no login file is involved.
function realProbe() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-probehome-'))
  const env = { ...codexEnv(home), MSYS_NO_PATHCONV: '1' }
  const run = args => { const r = spawnSync('codex', args, { encoding: 'utf8', env, windowsHide: true, timeout: 60000 }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') } }
  run.dispose = () => fs.rmSync(home, { recursive: true, force: true })
  return run
}

// --- login ---------------------------------------------------------------------------------------------------------
// codex login status makes no model call; only its verdict is read.
function loginOk(codexHome, run = spawnSync) {
  const r = run('codex', ['login', 'status'], { encoding: 'utf8', env: codexEnv(codexHome), windowsHide: true, timeout: 30000 })
  const text = String((r.stdout || '') + (r.stderr || ''))
  return r.status === 0 && /logged in/i.test(text) && !/not logged in/i.test(text)
}

// --- events (R7) ---------------------------------------------------------------------------------------------------
// Event fields follow the documented codex exec --json schema (thread.started, turn.completed with usage, item.completed
// with a command_execution item holding command, exit_code, status and aggregated_output). Unverified until the held
// real capture is redacted and committed as the test sample: a missing field reads as a failure, never as success.
function parseEvents(text) {
  const out = { events: [], started: false, usage: null, errors: [], failed: false, messages: [], calls: [], turns: 0 }
  for (const line of String(text).split('\n')) {
    let ev
    try { ev = JSON.parse(line) } catch { continue }
    if (!ev || typeof ev !== 'object') continue
    out.events.push(ev)
    if (ev.type === 'thread.started') out.started = true
    if (ev.type === 'turn.failed') { out.failed = true; out.errors.push(String(ev.error && ev.error.message || 'turn failed')) }
    if (ev.type === 'error') out.errors.push(String(ev.message || 'error'))
    if (ev.type === 'turn.completed' && ev.usage) {
      const u = out.usage || { input: 0, cached: 0, output: 0 }
      u.input += Number(ev.usage.input_tokens) || 0
      u.cached += Number(ev.usage.cached_input_tokens) || 0
      u.output += Number(ev.usage.output_tokens) || 0
      out.usage = u
    }
    if (ev.type !== 'item.completed' || !ev.item) continue
    const it = ev.item
    if (it.type === 'agent_message') { out.messages.push(String(it.text || '')); out.turns++ } else if (it.type === 'command_execution') { out.turns++; out.calls.push(callOf(it)) } else if (it.type !== 'reasoning') {
      // Any other item (a file change, an MCP or web call, a sub-agent) is outside the permitted set (R5).
      out.calls.push({ tool: String(it.type), input: JSON.stringify(it).slice(0, 200), outcome: 'ok' })
    }
  }
  return out
}
// A command's outcome. An rg or grep that finds nothing exits 1 with no output and is a valid empty search.
function callOf(it) {
  const command = String(it.command || '')
  const output = String(it.aggregated_output || '')
  const call = { tool: 'shell', input: command, outcome: 'ok' }
  if (it.status === 'declined') call.outcome = 'denied'
  else if (it.exit_code === 0 && it.status !== 'failed') call.outcome = 'ok'
  else if (/windows sandbox failed|sandbox.*(failed|refus)/i.test(output)) call.outcome = 'sandbox_failed'
  else if (/cannot find (the )?(path|file)|no such file|does not exist|ItemNotFoundException/i.test(output)) { call.outcome = 'not_found'; call.exists = false }
  else if (/access (is )?denied|permission denied|not permitted/i.test(output)) call.outcome = 'denied'
  else if (it.exit_code === 1 && !output.trim() && /^(rg|grep|select-string)\b/i.test(command.trim())) call.outcome = 'ok'
  else call.outcome = 'error'
  return call
}
const COST_PER = 1e6
function costOf(usage, prices) {
  if (!usage || !prices) return null
  return ((usage.input - usage.cached) * prices.input + usage.cached * (prices.cachedInput ?? prices.input) + usage.output * prices.output) / COST_PER
}

// --- budget (S5) ---------------------------------------------------------------------------------------------------
// A phase is bounded by an approved trial count, or by a cost ceiling with a price table. Trials run one at a time, so
// before each launch: spent plus the reserve of the new trial must be within the ceiling. The reserve is the seed until a
// trial has completed, then the largest completed cost times 1.5. A trial above its reserve stops the run and reports the
// excess; a metered trial with no usage blocks the metered run.
class Budget {
  constructor({ maxTrials, maxCostUsd, reserveUsd }) { Object.assign(this, { maxTrials, maxCostUsd, seed: reserveUsd, launched: 0, spent: 0, largest: 0, stopped: null, excess: 0 }) }
  get reserve() { return this.largest ? this.largest * 1.5 : this.seed }
  check() {
    if (this.stopped) return { ok: false, reason: this.stopped }
    if (this.maxTrials !== undefined && this.launched >= this.maxTrials) return { ok: false, reason: 'trial count' }
    if (this.maxCostUsd !== undefined && this.spent + this.reserve > this.maxCostUsd) return { ok: false, reason: 'cost ceiling' }
    return { ok: true }
  }
  launch() { this.launched++ }
  settle(cost) {
    if (this.maxCostUsd === undefined) return
    if (cost === null || cost === undefined) { this.stopped = 'usage missing'; return }
    const reserve = this.reserve
    this.spent += cost
    this.largest = Math.max(this.largest, cost)
    if (cost > reserve) { this.excess = cost - reserve; this.stopped = 'trial above its reserve' }
  }
}

// --- one trial -----------------------------------------------------------------------------------------------------
// The real process runner: sends the prompt on stdin, hands every stdout line to onLine and kills the whole process tree
// on a timeout or when onLine returns 'stop'.
function execCodex(args, o, bin = 'codex') {
  return new Promise(resolve => {
    const child = spawn(bin, args, { cwd: o.cwd, env: o.env, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
    let out = ''
    let buf = ''
    let stopped = false
    let timedOut = false
    const kill = () => { if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }); else child.kill('SIGKILL') }
    const timer = setTimeout(() => { timedOut = true; kill() }, o.timeoutMs)
    child.stdout.on('data', d => {
      const s = d.toString('utf8')
      out += s; buf += s
      let i
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1)
        if (!stopped && o.onLine && o.onLine(line) === 'stop') { stopped = true; kill() }
      }
    })
    child.on('error', e => { clearTimeout(timer); resolve({ code: null, stdout: out, error: e.message, timedOut, stopped }) })
    child.on('close', code => { clearTimeout(timer); resolve({ code, stdout: out, timedOut, stopped }) })
    child.stdin.on('error', () => {})
    child.stdin.end(o.input)
  })
}

// Residual contamination: personal instructions, skills and settings the run could still see. Existence only; no file is read.
function residual(codexHome, home = os.homedir()) {
  const found = []
  const has = (label, p) => { if (fs.existsSync(p)) found.push(label) }
  has('profile AGENTS.md', path.join(codexHome, 'AGENTS.md'))
  has('profile skills folder', path.join(codexHome, 'skills'))
  has('personal skills folder', path.join(home, '.agents', 'skills'))
  has('personal AGENTS.md', path.join(home, '.codex', 'AGENTS.md'))
  return found
}

// Runs one planned trial. ctx: { opts, revision, hostVersion, env, skills, exec, boundary: flags }.
async function runTrial(ctx, p) {
  const { c, meta, arm, run } = p
  const t = { host: 'codex', arm, suite: meta.kind, case: meta.name, family: meta.family, run, model: ctx.opts.model, level: meta.level, should: meta.should,
    revision: ctx.revision, hostVersion: ctx.hostVersion, roots: [], graders: [], contamination: ctx.residual }
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-codex-'))
  const work = path.join(base, 'work')
  const last = path.join(base, 'last.md')
  const started = Date.now()
  try {
    const fx = fixture.hasFixture(c.dir)
    if (fx) { fixture.create(c.dir, work); t.fixtureHashes = fixture.manifestOf(c.dir).head } else {
      fs.mkdirSync(work, { recursive: true })
      const id = { GIT_AUTHOR_NAME: 'eval', GIT_AUTHOR_EMAIL: 'eval@example.invalid', GIT_COMMITTER_NAME: 'eval', GIT_COMMITTER_EMAIL: 'eval@example.invalid' }
      fixture.git(work, ['init', '-q', '-b', 'main', '--template='])
      fixture.git(work, ['commit', '-q', '--allow-empty', '-m', 'init'], id)
    }
    t.roots = [fs.realpathSync(work)]
    if (arm === 'with') {
      fs.mkdirSync(path.join(work, '.git', 'info'), { recursive: true })
      fs.appendFileSync(path.join(work, '.git', 'info', 'exclude'), '.agents/\n')
      for (const name of ctx.skills) fs.cpSync(path.join(ROOT, 'skills', name), path.join(work, '.agents', 'skills', name), { recursive: true })
    }
    const prompt = bodyOf(c.prompt)
    let turns = 0
    let capped = false
    const r = await ctx.exec(codexArgs(ctx.opts.model, work, last, ctx.boundary), {
      cwd: work, env: ctx.env, input: prompt, timeoutMs: meta.timeoutMs,
      onLine: line => {
        let ev
        try { ev = JSON.parse(line) } catch { return }
        if (ev.type === 'item.completed' && ev.item && (ev.item.type === 'agent_message' || ev.item.type === 'command_execution') && ++turns > meta.maxTurns) { capped = true; return 'stop' }
      },
    })
    fs.mkdirSync(ctx.opts.out, { recursive: true })
    const stem = path.join(path.resolve(ctx.opts.out), meta.name + '-' + arm + '-' + run)
    fs.writeFileSync(stem + '.jsonl', r.stdout || '')
    const ev = parseEvents(r.stdout)
    const lastText = fs.existsSync(last) ? fs.readFileSync(last, 'utf8') : ''
    if (fs.existsSync(last)) fs.copyFileSync(last, stem + '.md')
    const quiet = !ev.calls.length && !ev.messages.length
    const apiText = ev.errors.join(' ')
    // No item at all and an API or rate-limit error: proof that no model request was answered (R1.1).
    if (!ev.started && quiet && /rate.?limit|429|usage limit|quota|api error|401|unauthori/i.test(apiText)) { t.apiError = true; t.assistantMessages = 0 } else t.assistantMessages = ev.messages.length
    t.trace = ev.started || ev.calls.length || ev.messages.length ? { calls: ev.calls } : null
    t.finalAnswer = lastText.trim() || ev.messages[ev.messages.length - 1] || null
    t.timeout = !!r.timedOut
    t.turnCap = capped
    t.streamFailure = !t.apiError && (ev.failed || (ev.errors.length > 0 && !t.finalAnswer) || (r.code !== 0 && !r.stopped && !r.timedOut && !t.finalAnswer))
    t.capacityNotice = /capacity|overloaded|at capacity/i.test(apiText)
    t.turns = ev.turns
    t.seconds = Math.round((Date.now() - started) / 100) / 10
    t.usage = ev.usage
    t.cost = costOf(ev.usage, ctx.prices)
    if (arm === 'with') fs.rmSync(path.join(work, '.agents'), { recursive: true, force: true })
    if (fx) { const problems = fixture.verify(c.dir, work, prompt); t.fixtureOk = !problems.length; if (problems.length) t.fixtureProblems = problems }
    t.events = path.basename(stem) + '.jsonl'
    t.parsed = ev
    return t
  } catch (e) {
    t.streamFailure = true; t.error = String(e.message); t.trace = null
    return t
  } finally { fs.rmSync(base, { recursive: true, force: true }) }
}

// Every planned trial ends here as a record: run in order while the gates and the budget allow, unrun otherwise.
// gates: { all: name | null, perCase: { case: name } }. A gate or cost stop proves no model request was made (R1.1).
async function runAll(ctx, planned, gates = { all: null, perCase: {} }) {
  const budget = new Budget(ctx.opts.maxCostUsd !== undefined ? ctx.opts : { maxTrials: ctx.opts.maxTrials })
  const trials = []
  let stop = null
  for (const p of planned) {
    const skeleton = { host: 'codex', arm: p.arm, suite: p.meta.kind, case: p.meta.name, family: p.meta.family, run: p.run, model: ctx.opts.model, level: p.meta.level, should: p.meta.should, revision: ctx.revision, hostVersion: ctx.hostVersion, roots: [], graders: [] }
    const gate = gates.all || gates.perCase[p.meta.name]
    if (gate) { trials.push({ ...skeleton, gate }); continue }
    const ok = stop ? { ok: false, reason: stop } : budget.check()
    if (!ok.ok) { stop = ok.reason; trials.push({ ...skeleton, costStop: true, stopReason: ok.reason }); continue }
    budget.launch()
    const t = await runTrial(ctx, p)
    if (ctx.grade) await ctx.grade(t, p)
    budget.settle(t.cost)
    if (budget.stopped) { stop = budget.stopped; t.stopNote = budget.stopped + (budget.excess ? ' (excess $' + budget.excess.toFixed(4) + ')' : '') }
    trials.push(t)
  }
  return { trials, budget }
}

function cleanRevision() {
  const dirty = fixture.git(ROOT, ['status', '--porcelain', '--', 'skills', 'hooks', 'bin'])
  if (dirty.code !== 0 || dirty.out) throw new Error('skills, hooks or bin differ from the committed revision; run from a clean worktree of the target commit')
  return fixture.git(ROOT, ['rev-parse', 'HEAD']).out
}

function writeResults(opts, ctx, trials, note) {
  const file = path.join(opts.out, 'results.json')
  const slim = trials.map(({ parsed, ...rest }) => rest)
  fs.writeFileSync(file, JSON.stringify({ host: 'codex', model: opts.model, hostVersion: ctx.hostVersion, revision: ctx.revision, note, trials: slim }, null, 2) + '\n')
  return file
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  refuseEveryday(opts.codexHome)
  // The pinned judge (S3): a full model ID, and flags that the installed claude lists in its help.
  const judgeMod = require('./eval-judge.cjs')
  if (!opts.judgeModel) throw new Error(USAGE)
  judgeMod.judgeArgs(opts.judgeModel)
  const help = spawnSync('claude', ['--help'], { encoding: 'utf8', windowsHide: true, timeout: 30000 })
  const missing = judgeMod.missingFlags(help.stdout)
  if (help.error || missing.length) throw new Error('the judge needs claude flags that --help does not list: ' + (help.error ? 'claude is not available' : missing.join(' ')))
  fs.mkdirSync(opts.out, { recursive: true })
  const cases = opts.all ? [...casesOf('trigger'), ...casesOf('behavior')] : opts.cases.map(caseByName)
  const planned = plan(cases, opts.arms, opts.runs)
  const revision = cleanRevision()
  const version = spawnSync('codex', ['--version'], { encoding: 'utf8', windowsHide: true })
  const gates = { all: null, perCase: {} }
  // Each gate fails before any model call: the trials are unrun, with the gate named.
  if (!loginOk(opts.codexHome)) gates.all = 'login'
  else if (!gitIsolates()) gates.all = 'git-isolation'
  const probe = realProbe()
  let boundary = []
  try {
    if (!gates.all) {
      const b = boundaryCheck(probe)
      if (!b.effective) { gates.all = 'boundary'; process.stderr.write('no effective read boundary (decision D2): ' + b.reasons.join('; ') + '\n') }
    }
  } finally { probe.dispose() }
  for (const c of cases) {
    const r = fixture.hasFixture(c.dir) ? fixture.smoke([c.dir])[0] : null
    if (r && !r.ok) gates.perCase[c.name] = 'smoke'
  }
  const skills = fs.readdirSync(path.join(ROOT, 'skills')).filter(n => fs.existsSync(path.join(ROOT, 'skills', n, 'SKILL.md')))
  const prices = opts.prices ? JSON.parse(fs.readFileSync(opts.prices, 'utf8')) : null
  const ctx = { opts: { ...opts, prices }, prices, revision, hostVersion: (version.stdout || '').trim(), env: codexEnv(opts.codexHome), skills, exec: execCodex, boundary, residual: residual(path.resolve(opts.codexHome)) }
  ctx.grade = require('./eval-grade.cjs').gradeTrial(ctx)
  const { trials, budget } = await runAll(ctx, planned, gates)
  const file = writeResults(opts, ctx, trials, budget.stopped ? 'stopped: ' + budget.stopped : gates.all ? 'held: ' + gates.all : '')
  process.stdout.write('results: ' + file + ' (' + trials.length + ' planned, ' + trials.filter(t => t.gate || t.costStop).length + ' unrun)\n')
}

// Every skill file a command names, in order: where the path leads, the run's own repository or another place (the
// installed plugin's cache or a personal skill, which a read-only sandbox can still read). Only command text counts.
function skillRefs(command, repo) {
  const root = path.resolve(repo).replace(/[\\/]+/g, '/').toLowerCase() + '/'
  const out = []
  for (const m of String(command).matchAll(/skills[\\/]+([A-Za-z0-9-]+)[\\/]+SKILL\.md/gi)) {
    const end = m.index + m[0].length
    const before = command.slice(0, m.index)
    // A quoted path may hold spaces: take it whole when it is closed by the same quote and starts like a path.
    const open = Math.max(before.lastIndexOf('"'), before.lastIndexOf("'"))
    const quoted = open >= 0 && command[end] === command[open] ? command.slice(open + 1, end) : ''
    const p = /^(?:[a-z]:[\\/]|[\\/~.$%])/i.test(quoted) ? quoted : command.slice(before.search(/[^\s"'`;|=(]*$/), end)
    const q = p.replace(/^(?:~|\$HOME|\$\{HOME\}|\$env:(?:HOME|USERPROFILE)|%(?:HOME|USERPROFILE)%)(?=[\\/])/i, os.homedir())
    const name = m[1].toLowerCase()
    // Any other variable cannot be resolved here, so it is never taken as the repository copy.
    if (/[$%]/.test(q)) { out.push({ name, where: 'other' }); continue }
    // A drive path is absolute on every OS, so a Windows event read elsewhere is still classified.
    const full = (/^[a-z]:[\\/]/i.test(q) ? path.win32.resolve(q) : path.resolve(repo, q)).replace(/[\\/]+/g, '/').toLowerCase()
    out.push({ name, where: full.startsWith(root) ? 'repo' : 'other' })
  }
  return out
}

// Which devflow skill copy a run's commands read: 'repo', 'other' (the first other copy wins) or 'none'.
function skillRead(events, repo) {
  let found = 'none'
  for (const line of String(events).split('\n')) {
    let event
    try { event = JSON.parse(line) } catch { continue }
    if (!(event.item && event.item.type === 'command_execution' && event.item.command)) continue
    for (const ref of skillRefs(event.item.command, repo)) {
      if (ref.name !== 'devflow') continue
      if (ref.where === 'other') return 'other'
      found = 'repo'
    }
  }
  return found
}

module.exports = { parseArgs, promptOf, bodyOf, codexArgs, skillRead, skillRefs, refuseEveryday, caseByName, metaOf, plan, armsFor, codexEnv, gitIsolates,
  boundaryFlags, boundaryCheck, loginOk, parseEvents, callOf, costOf, Budget, execCodex, residual, runTrial, runAll, cleanRevision, PROFILE }

if (require.main === module) {
  main().catch(error => { process.stderr.write(error.message + '\n'); process.exit(2) })
}
