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
const { root: ROOT, field, front, loadCases, familyOf } = require('./eval-cases.cjs')
const fixture = require('./eval-fixture.cjs')

const USAGE = 'usage: node tests/codex-behavior.cjs --model <id> --codex-home <test profile> --out <dir> --judge-model <full id> --claude-ceiling-usd <usd> --judge-reserve-usd <usd> --review-reserve-usd <usd> (--max-trials <n> | --max-cost-usd <usd> --prices <json> --reserve-usd <usd>) [--runs <n>] [--arms with,without] [--all] <case>...'
const PROFILE = 'devflow-eval'

function parseArgs(argv) {
  const opts = { runs: 3, arms: ['with', 'without'], cases: [] }
  const num = (name, v) => { const n = Number(v); if (!(Number.isFinite(n) && n > 0)) throw new Error(name + ' needs a positive finite number'); return n }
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
    else if (a === '--claude-ceiling-usd') opts.claudeCeilingUsd = num(a, argv[++i])
    else if (a === '--judge-reserve-usd') opts.judgeReserveUsd = num(a, argv[++i])
    else if (a === '--review-reserve-usd') opts.reviewReserveUsd = num(a, argv[++i])
    else if (a === '--all') opts.all = true
    else if (a.startsWith('-')) throw new Error('unknown option ' + a)
    else opts.cases.push(a)
  }
  if (!opts.model || !opts.out || !opts.codexHome || !(opts.all || opts.cases.length) || !(opts.runs >= 1)) throw new Error(USAGE)
  if (opts.arms.some(arm => arm !== 'with' && arm !== 'without')) throw new Error('arms are with and without')
  // A paid phase needs its own approved bound (S5): a trial count, or a cost ceiling with a price table and a reserve.
  if (opts.maxTrials === undefined && opts.maxCostUsd === undefined) throw new Error('a budget is required: --max-trials, or --max-cost-usd with --prices and --reserve-usd')
  if (opts.maxCostUsd !== undefined && (!opts.prices || opts.reserveUsd === undefined)) throw new Error('--max-cost-usd needs --prices and --reserve-usd')
  // The Claude dollar ceiling (judge calls and the mandatory review of every behavior trial, D3) is tracked apart from the Codex bound.
  if (opts.claudeCeilingUsd === undefined || opts.judgeReserveUsd === undefined || opts.reviewReserveUsd === undefined) throw new Error('--claude-ceiling-usd, --judge-reserve-usd and --review-reserve-usd are required')
  return opts
}

// The everyday profile is never used: it holds the released plugin and the owner's own login.
function refuseEveryday(codexHome, home = os.homedir()) {
  const norm = p => path.resolve(p).replace(/[\\/]+$/, '').toLowerCase()
  if (norm(codexHome) === norm(path.join(home, '.codex'))) throw new Error('refusing the everyday Codex profile; use the test profile')
  if (!fs.existsSync(codexHome) || !fs.statSync(codexHome).isDirectory()) throw new Error('--codex-home is not a folder: ' + codexHome)
  // A symlink or junction to the everyday profile is the same profile.
  const real = p => { try { return fs.realpathSync.native(p).replace(/[\\/]+$/, '').toLowerCase() } catch { return null } }
  const a = real(codexHome), b = real(path.join(home, '.codex'))
  if (a && b && a === b) throw new Error('refusing the everyday Codex profile; use the test profile')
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
// A without arm cannot invoke a skill it lacks, so trigger cases run the with arm only (R8), as do behavior cases tagged
// with-only (#348).
const armsFor = (meta, arms) => (meta.kind === 'trigger' || meta.tags.includes('with-only') ? arms.filter(a => a === 'with') : arms)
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
  const q = p => JSON.stringify((/^[A-Za-z]:[\\/]/.test(p) ? p : path.resolve(p)).replace(/\\/g, '/')) // a drive path stays as given on any platform
  return ['-c', 'default_permissions=' + JSON.stringify(PROFILE),
    '-c', 'permissions.' + PROFILE + '.filesystem={":minimal"="read", ' + roots.map(r => q(r) + '="read"').join(', ') + '}',
    '-c', 'permissions.' + PROFILE + '.network.enabled=false']
}
const sh = (cmd, ...args) => (process.platform === 'win32' ? ['cmd', '/c', cmd, ...args] : [cmd, ...args])
// run(args, opts) -> { code, out }: a no-model codex call. Returns { effective, reasons }; any doubt is not effective.
// roots and insideFile (optional) make it the check of one actual trial: the flags are built for those roots and the read
// inside them is a file there; otherwise it probes scratch roots (the up-front gate).
function boundaryCheck(run, { tmp = os.tmpdir(), roots, insideFile, insideExpect = /INSIDE-CANARY/ } = {}) {
  const base = fs.mkdtempSync(path.join(tmp, 'devflow-boundary-'))
  try {
    const inside = roots ? roots[0] : path.join(base, 'root')
    const outside = path.join(base, 'outside')
    fs.mkdirSync(outside)
    if (!roots) { fs.mkdirSync(inside); fs.writeFileSync(path.join(inside, 'in.txt'), 'INSIDE-CANARY\n') }
    fs.writeFileSync(path.join(outside, 'out.txt'), 'OUTSIDE-CANARY\n')
    const flags = boundaryFlags(roots || [inside])
    const win = p => p.replace(/\//g, '\\')
    const probe = args => { try { return run(args) } catch (e) { return { code: null, out: String(e.message) } } }
    const reasons = []
    const cfg = probe(['debug', 'prompt-input', ...flags, 'x'])
    if (cfg.code !== 0) reasons.push('the permission profile does not load: ' + String(cfg.out).split('\n').filter(Boolean).pop())
    const read = file => probe(['sandbox', '-P', PROFILE, ...flags, '-C', inside, '--', ...sh(process.platform === 'win32' ? 'type' : 'cat', process.platform === 'win32' ? win(file) : file)])
    const a = read(insideFile || path.join(inside, 'in.txt'))
    if (a.code !== 0 || !insideExpect.test(a.out)) reasons.push('a read inside the roots does not work')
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
    if (ev.type === 'error') { out.errors.push(String(ev.message || 'error')); out.errorOpen = true }
    if (ev.type === 'turn.completed') {
      out.errorOpen = false // a later completed turn shows the stream recovered from an earlier error notice
      // Complete, finite, nonnegative counts only: anything else leaves the usage unknown, never zero (S5).
      const k = ev.usage || {}
      if (finiteNN(k.input_tokens) && finiteNN(k.cached_input_tokens) && finiteNN(k.output_tokens) && k.cached_input_tokens <= k.input_tokens) {
        const u = out.usage || { input: 0, cached: 0, output: 0 }
        u.input += k.input_tokens; u.cached += k.cached_input_tokens; u.output += k.output_tokens
        out.usage = u
      } else out.usageBad = true
    }
    if (ev.type !== 'item.completed' || !ev.item) continue
    const it = ev.item
    if (it.type === 'agent_message') { out.messages.push(String(it.text || '')); out.turns++ } else if (it.type === 'command_execution') { out.turns++; out.calls.push(callOf(it)) } else if (it.type !== 'reasoning') {
      // Any other item (a file change, an MCP or web call, a sub-agent) is outside the permitted set (R5).
      out.calls.push({ tool: String(it.type), input: JSON.stringify(it).slice(0, 200), outcome: 'ok' })
    }
  }
  if (out.usageBad) out.usage = null
  return out
}
const finiteNN = x => typeof x === 'number' && Number.isFinite(x) && x >= 0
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
const validPrices = p => !!p && finiteNN(p.input) && finiteNN(p.output) && (p.cachedInput === undefined || finiteNN(p.cachedInput))
function costOf(usage, prices) {
  if (!usage || !finiteNN(usage.input) || !finiteNN(usage.cached) || !finiteNN(usage.output) || usage.cached > usage.input || !validPrices(prices)) return null
  const cost = ((usage.input - usage.cached) * prices.input + usage.cached * (prices.cachedInput ?? prices.input) + usage.output * prices.output) / COST_PER
  return Number.isFinite(cost) ? cost : null
}

// --- budget (S5) ---------------------------------------------------------------------------------------------------
// Two ledgers, kept apart. Codex: an approved trial count, or a cost ceiling with a price table. Claude: one dollar ceiling for
// judge calls and the mandatory review of every behavior trial (D3). Trials run one at a time. Before each launch, stop unless
// spent plus every outstanding reserve plus the new reserve is within the ceiling. A judge reserve is held until grading settles;
// a review reserve stays outstanding until settleReview, so later trials cannot spend what earlier reviews will need. The Codex
// reserve is the seed until a trial has completed, then the largest completed cost times 1.5. A cost that is unknown, not finite or
// above its reserve stops the run (unknown accounting is never zero).
class Budget {
  constructor(o) {
    Object.assign(this, { prices: o.prices, maxTrials: o.maxTrials, maxCostUsd: o.maxCostUsd, seed: o.reserveUsd, claudeCeiling: o.claudeCeilingUsd, judgeReserve: o.judgeReserveUsd, reviewReserve: o.reviewReserveUsd,
      launched: 0, spent: 0, largest: 0, claudeSpent: 0, reviewOutstanding: 0, pendingJudge: 0, stopped: null, excess: 0, held: { judge: 0, review: 0 } })
  }
  get reserve() { return this.largest ? this.largest * 1.5 : this.seed }
  need(n = {}) { return { judge: n.judge ? this.judgeReserve : 0, review: n.review ? this.reviewReserve : 0 } }
  get claudeCommitted() { return this.claudeSpent + this.reviewOutstanding + this.pendingJudge }
  check(n) {
    if (this.stopped) return { ok: false, reason: this.stopped }
    if (this.maxTrials !== undefined && this.launched >= this.maxTrials) return { ok: false, reason: 'trial count' }
    // A metered run needs a price table that can price a trial before its first launch (S5).
    if (this.maxCostUsd !== undefined && !validPrices(this.prices)) return { ok: false, reason: 'price table' }
    if (this.maxCostUsd !== undefined && this.spent + this.reserve > this.maxCostUsd) return { ok: false, reason: 'cost ceiling' }
    const r = this.need(n)
    if (this.claudeCeiling !== undefined && this.claudeCommitted + r.judge + r.review > this.claudeCeiling + 1e-9) return { ok: false, reason: 'claude ceiling' }
    return { ok: true }
  }
  launch(n) { this.launched++; this.held = this.need(n); this.pendingJudge += this.held.judge; this.reviewOutstanding += this.held.review }
  // A trial that never reached the model (a per-trial gate) gives its reserves back.
  release() { this.launched--; this.pendingJudge -= this.held.judge; this.reviewOutstanding -= this.held.review; this.held = { judge: 0, review: 0 } }
  settle(cost, judgeCost) {
    if (this.maxCostUsd !== undefined) {
      if (!finiteNN(cost)) this.stopped = this.stopped || 'usage missing'
      else { const reserve = this.reserve; this.spent += cost; this.largest = Math.max(this.largest, cost); if (cost > reserve) { this.excess = cost - reserve; this.stopped = this.stopped || 'trial above its reserve' } }
    }
    this.pendingJudge -= this.held.judge
    if (this.claudeCeiling !== undefined) {
      if (!finiteNN(judgeCost)) this.stopped = this.stopped || 'judge cost unknown'
      else { this.claudeSpent += judgeCost; if (judgeCost > this.held.judge) { this.excess = Math.max(this.excess, judgeCost - this.held.judge); this.stopped = this.stopped || 'judge above its reserve' } }
    }
    this.held = { judge: 0, review: this.held.review }
  }
  // The reviewer's cost, when the review has run: the held reserve is replaced by what it cost.
  settleReview(cost) {
    if (!finiteNN(cost)) { this.stopped = this.stopped || 'review cost unknown'; return }
    this.reviewOutstanding -= this.reviewReserve
    this.claudeSpent += cost
    if (cost > this.reviewReserve) { this.excess = Math.max(this.excess, cost - this.reviewReserve); this.stopped = this.stopped || 'review above its reserve' }
  }
}

// --- one trial -----------------------------------------------------------------------------------------------------
// The real process runner: sends the prompt on stdin, hands every stdout line to onLine and, on a timeout or when onLine
// returns 'stop', kills the whole process tree and checks that it is gone. POSIX: the child leads its own process group and
// the group is killed. Windows: taskkill /T. treeGone is false when a process of the tree survived the kill.
// A Windows pid lookup that cannot be answered is not an absence: tasklist failing means the process may still be there.
function winPidAlive(pid, run = spawnSync) {
  const r = run('tasklist', ['/FI', 'PID eq ' + pid, '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true, timeout: 30000 })
  if (!r || r.error || r.status !== 0) return true
  return new RegExp('","' + pid + '","').test(r.stdout || '')
}
function pidAlive(pid) {
  if (process.platform === 'win32') return winPidAlive(pid)
  try { process.kill(-pid, 0); return true } catch (e) { return e.code === 'EPERM' }
}
// Every descendant of the root pid, or of any pid in a root list, in a process table of { pid, ppid } rows, however deep. A
// child keeps its parent's pid after the parent has exited, so the tree of a departed parent can still be read.
function descendantsOf(rows, root) {
  const roots = new Set([].concat(root))
  const found = new Set()
  for (let grew = true; grew;) {
    grew = false
    for (const r of rows) if ((roots.has(r.ppid) || found.has(r.ppid)) && !roots.has(r.pid) && !found.has(r.pid)) { found.add(r.pid); grew = true }
  }
  return [...found]
}
const rowsOf = text => String(text).split(/\r?\n/).map(l => /^(\d+) (\d+)$/.exec(l.trim())).filter(Boolean).map(m => ({ pid: Number(m[1]), ppid: Number(m[2]) }))
const TABLE_SCRIPT = 'Get-CimInstance Win32_Process | ForEach-Object { "$($_.ProcessId) $($_.ParentProcessId)" }'
const POLL_MS = 500
// A monitor with no first table by then is failed: the prompt goes out and cleanup fails closed, not a model timeout (#368).
const READY_MS = 60000
// Known limitation, recorded in the results: the tree is collected by polling, so a process born and orphaned between two polls
// (while its ancestors exit), or before the first table, is not found.
// shortcut: Windows polls the process table about every 500 ms, so a process born and orphaned between two polls can escape; upgrade to a job object.
// shortcut: a recycled pid could be taken for a descendant; the trial window is seconds, so the job object covers that too.
const LIMITATIONS = ['Windows process-tree cleanup polls the process table about every ' + POLL_MS + ' ms; a process born and orphaned between two polls, or before the first table, can escape it (upgrade: a job object).']
// Windows: the live process table, or null when it cannot be read (the tree is then unknown, never assumed gone).
function processTable(run = spawnSync) {
  const r = run('powershell', ['-NoProfile', '-NonInteractive', '-Command', TABLE_SCRIPT], { encoding: 'utf8', windowsHide: true, timeout: 30000 })
  if (!r || r.error || r.status !== 0) return null
  const rows = rowsOf(r.stdout)
  return rows.length ? rows : null
}
// Windows: one long-lived PowerShell prints the process table every POLL_MS; every pid ever seen under the root (or under a pid
// already seen) is kept in seen. stop() ends the monitor. snapshots counts the tables received. ready settles at the first
// table or at the first failure; onTable(seen), if given, runs after each table. The monitor ends by itself once this Node
// process is gone and never keeps it alive (#368).
function watchTree(rootPid, onTable) {
  const seen = new Set()
  let settle
  // failed: the monitor could not run, wrote an error, ended early or returned an empty table; cleanup then fails closed.
  const w = { seen, snapshots: 0, failed: false, stopping: false, ready: new Promise(r => { settle = r }), stop() { w.stopping = true; settle(); if (mon.pid) spawnSync('taskkill', ['/pid', String(mon.pid), '/T', '/F'], { windowsHide: true }) } }
  const fail = () => { w.failed = true; settle() }
  const late = setTimeout(() => { if (!w.snapshots) fail() }, READY_MS)
  late.unref()
  w.ready.then(() => clearTimeout(late))
  // A process handle, not the pid, so a reused pid cannot keep the loop alive.
  const loop = '$p = Get-Process -Id ' + process.pid + ' -ErrorAction SilentlyContinue; while ($p -and -not $p.HasExited) { ' + TABLE_SCRIPT + '; "---"; Start-Sleep -Milliseconds ' + POLL_MS + ' }'
  const mon = spawn('powershell', ['-NoProfile', '-NonInteractive', '-Command', loop], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  mon.unref(); mon.stdout.unref(); mon.stderr.unref()
  let rows = []
  let buf = ''
  mon.stdout.on('data', d => {
    buf += d.toString('utf8')
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1)
      if (line === '---') { if (!rows.length) w.failed = true; for (const p of descendantsOf(rows, [rootPid, ...seen])) seen.add(p); w.snapshots++; settle(); rows = []; if (onTable) onTable(seen) } else rows.push(...rowsOf(line))
    }
  })
  mon.stderr.on('data', d => { if (String(d).trim()) fail() })
  mon.on('error', fail)
  mon.on('exit', () => { if (!w.stopping) fail() })
  w.mon = mon
  return w
}
function killTree(pid, tree = []) {
  if (process.platform === 'win32') for (const p of [pid, ...tree]) spawnSync('taskkill', ['/pid', String(p), '/T', '/F'], { windowsHide: true })
  else { try { process.kill(-pid, 'SIGKILL') } catch { /* already gone */ } }
}
function execCodex(args, o, bin = 'codex') {
  return new Promise(resolve => {
    const child = spawn(bin, args, { cwd: o.cwd, env: o.env, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], detached: process.platform !== 'win32' })
    const watch = process.platform === 'win32' && child.pid ? watchTree(child.pid, o.onTable) : null
    let out = ''
    let buf = ''
    let stopped = false
    let timedOut = false
    let killed = false
    let done = false
    // killedLive: the root was definitely running when taskkill /T ended it, so the tree went with it.
    let killedLive = false
    const kill = () => {
      killed = true
      if (process.platform === 'win32') {
        const q = spawnSync('tasklist', ['/FI', 'PID eq ' + child.pid, '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true, timeout: 30000 })
        const present = !!q && !q.error && q.status === 0 && new RegExp('","' + child.pid + '","').test(q.stdout || '')
        const k = spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true })
        killedLive = present && !k.error && k.status === 0
      }
      killTree(child.pid, watch ? [...watch.seen] : [])
    }
    const finish = async (res) => {
      if (done) return
      done = true
      clearTimeout(timer)
      if (!child.pid) { resolve({ ...res, stdout: out, timedOut, stopped, treeGone: true }); return }
      // Whatever way the run ended: the tree is every pid seen while it ran plus a last look at the table; it is killed and the
      // parent and every one of those pids must be gone. A tree or a lookup that cannot be read is not reported as gone.
      let tree = []
      if (watch) {
        watch.stop()
        const rows = processTable()
        // With no snapshot, only a tree whose live root taskkill /T ended successfully counts as recorded.
        tree = rows && !watch.failed && (watch.snapshots > 0 || killedLive) ? [...new Set([...watch.seen, ...descendantsOf(rows, [child.pid, ...watch.seen])])] : null
      }
      const all = tree ? [child.pid, ...tree] : null
      let gone = false
      for (let i = 0; i < 30 && !gone; i++) {
        killTree(child.pid, tree || [])
        gone = !!all && !all.some(pidAlive)
        if (!gone) await new Promise(r => setTimeout(r, 100))
      }
      resolve({ ...res, stdout: out, timedOut, stopped, treeGone: gone, ...(gone ? {} : { error: all ? 'a process of the Codex tree survived the kill' : 'the process tree could not be recorded' }) })
    }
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
    child.on('error', e => finish({ code: null, error: e.message }))
    child.on('close', code => finish({ code }))
    // A descendant that holds stdout open must not hold the trial: a second after the exit, stop waiting for the pipe.
    child.on('exit', code => setTimeout(() => { child.stdout.destroy(); finish({ code }) }, 1000))
    child.stdin.on('error', () => {})
    // Codex starts work only when its prompt arrives, so the tree is watched from the first table on, however slow the monitor
    // starts under load (#368); a failed monitor sends it too, and cleanup then fails closed.
    if (watch) watch.ready.then(() => child.stdin.end(o.input))
    else child.stdin.end(o.input)
  })
}

// The tool names a model-visible prompt lists (R5's inventory): every named tool, function or namespace in codex debug
// prompt-input's JSON. MCP tools are the ones named mcp*.
function toolNames(json) {
  const names = new Set()
  const walk = x => {
    if (Array.isArray(x)) x.forEach(walk)
    else if (x && typeof x === 'object') {
      if (typeof x.name === 'string' && ['custom', 'function', 'namespace', 'local_shell', 'web_search', 'mcp'].includes(x.type)) names.add(x.name)
      Object.values(x).forEach(walk)
    }
  }
  walk(json)
  return [...names].sort()
}
// The per-arm contamination record: codex debug prompt-input for the arm's own run folder, saved beside the results, with the
// tool inventory and any MCP tool found. promptInput(work) -> { code, out }. A failed call is recorded, not hidden.
function recordArm(ctx, arm, work) {
  let r
  try { r = ctx.promptInput(work) } catch (e) { r = { code: null, out: String(e.message) } }
  const file = path.join(path.resolve(ctx.opts.out), 'prompt-input-' + arm + '.json')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, r.out || '')
  let tools = null
  try { tools = toolNames(JSON.parse(String(r.out).slice(String(r.out).indexOf('[')))) } catch { /* not JSON */ }
  if (r.code !== 0 || !tools) return { ok: false, file: path.basename(file), error: 'codex debug prompt-input failed for the ' + arm + ' arm', tools: [], mcp: [] }
  const mcp = [...new Set([...tools.filter(n => /^mcp/i.test(n)), ...(String(r.out).match(/mcp__[A-Za-z0-9_-]+/g) || [])])].sort()
  return { ok: true, file: path.basename(file), tools, mcp }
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
    // D2: the boundary is built and verified for this trial's own roots, and those same restrictions go to the run. Without a
    // check, or if it is not effective, no model call is made.
    const roots = t.roots
    const b = ctx.boundaryCheck ? ctx.boundaryCheck(roots, path.join(work, '.git', 'HEAD')) : { effective: false, reasons: ['no boundary check is wired'] }
    if (!b.effective) { t.gate = 'boundary'; t.boundaryReasons = b.reasons; return t }
    if (ctx.promptInput) {
      ctx.armRecords = ctx.armRecords || {}
      if (!ctx.armRecords[arm]) ctx.armRecords[arm] = recordArm(ctx, arm, work)
      const rec = ctx.armRecords[arm]
      t.contamination = [...ctx.residual, ...rec.mcp.map(n => 'mcp tool ' + n), ...(rec.ok ? [] : ['contamination record missing: ' + rec.error])]
      t.inventory = rec.tools
    }
    const prompt = bodyOf(c.prompt)
    let turns = 0
    let capped = false
    const r = await ctx.exec(codexArgs(ctx.opts.model, work, last, boundaryFlags(roots)), {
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
    if (r.treeGone === false) { t.treeSurvived = true; t.error = r.error }
    t.streamFailure = !t.apiError && (t.treeSurvived || ev.failed || ev.errorOpen || (ev.errors.length > 0 && !t.finalAnswer) || (r.code !== 0 && !r.stopped && !r.timedOut))
    t.capacityNotice = /capacity|overloaded|at capacity/i.test(apiText)
    t.turns = ev.turns
    t.seconds = Math.round((Date.now() - started) / 100) / 10
    t.usage = ev.usage
    if (!ev.usage && !t.apiError && !t.timeout && !t.turnCap && !r.stopped) t.telemetryMissing = true // R1.2: unknown usage is invalid in every budget mode, not only a later stop
    t.cost = costOf(ev.usage, ctx.prices)
    t.codexCost = t.cost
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
  const budget = new Budget(ctx.opts)
  const trials = []
  let stop = null
  for (const p of planned) {
    const skeleton = { host: 'codex', arm: p.arm, suite: p.meta.kind, case: p.meta.name, family: p.meta.family, run: p.run, model: ctx.opts.model, level: p.meta.level, should: p.meta.should, revision: ctx.revision, hostVersion: ctx.hostVersion, roots: [], graders: [] }
    const gate = gates.all || gates.perCase[p.meta.name]
    if (gate) { trials.push({ ...skeleton, gate }); continue }
    // The judge runs for cases with an llm grader; the review (D3) for every behavior trial.
    const need = { judge: p.c.graders.some(g => field(g.fm || front(g.text || '') || '', 'type') === 'llm'), review: p.meta.kind === 'behavior' }
    const ok = stop ? { ok: false, reason: stop } : budget.check(need)
    if (!ok.ok) { stop = ok.reason; trials.push({ ...skeleton, costStop: true, stopReason: ok.reason }); continue }
    budget.launch(need)
    const t = await runTrial(ctx, p)
    if (t.gate) { budget.release(); trials.push(t); continue }
    if (ctx.grade) await ctx.grade(t, p)
    budget.settle(t.codexCost, t.judgeCost === undefined ? 0 : t.judgeCost)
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

function writeResults(opts, ctx, trials, note, budget) {
  const file = path.join(opts.out, 'results.json')
  const slim = trials.map(({ parsed, ...rest }) => rest)
  fs.writeFileSync(file, JSON.stringify({ host: 'codex', model: opts.model, hostVersion: ctx.hostVersion, revision: ctx.revision, note, limitations: LIMITATIONS, budget: budget && { launched: budget.launched, codexUsd: budget.spent, claudeUsd: budget.claudeSpent, reviewReservesOutstanding: budget.reviewOutstanding, claudeCeilingUsd: budget.claudeCeiling }, trials: slim }, null, 2) + '\n')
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
  if (opts.maxCostUsd !== undefined && !validPrices(prices)) throw new Error('--prices needs finite nonnegative input and output prices (cachedInput optional)')
  const env = codexEnv(opts.codexHome)
  // Per trial (D2): the boundary is checked for that trial's own roots with a scratch CODEX_HOME, and the same flags go to the run.
  const trialBoundary = (roots, insideFile) => { const p = realProbe(); try { return boundaryCheck(p, { roots, insideFile, insideExpect: /ref:/ }) } finally { p.dispose() } }
  // Per arm (R5): what the model is shown, from codex debug prompt-input (no model call), run in the arm's own folder.
  const promptInput = work => { const r = spawnSync('codex', ['debug', 'prompt-input', '--disable', 'plugins', '--disable', 'hooks', ...boundaryFlags([fs.realpathSync(work)]), 'x'], { encoding: 'utf8', env: { ...env, MSYS_NO_PATHCONV: '1' }, cwd: work, windowsHide: true, timeout: 60000 }); return { code: r.status, out: r.stdout || '' } }
  const ctx = { opts: { ...opts, prices }, prices, revision, hostVersion: (version.stdout || '').trim(), env, skills, exec: execCodex, boundaryCheck: trialBoundary, promptInput, residual: residual(path.resolve(opts.codexHome)) }
  ctx.grade = require('./eval-grade.cjs').gradeTrial(ctx)
  const { trials, budget } = await runAll(ctx, planned, gates)
  const file = writeResults(opts, ctx, trials, budget.stopped ? 'stopped: ' + budget.stopped : gates.all ? 'held: ' + gates.all : '', budget)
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
    const from = quoted ? open : before.search(/[^\s"'`;|=(]*$/)
    const p = /^(?:[a-z]:[\\/]|[\\/~.$%])/i.test(quoted) ? quoted : command.slice(from, end)
    const span = /^(?:[a-z]:[\\/]|[\\/~.$%])/i.test(quoted) ? [open, end + 1] : [from, end]
    const q = p.replace(/^(?:~|\$HOME|\$\{HOME\}|\$env:(?:HOME|USERPROFILE)|%(?:HOME|USERPROFILE)%)(?=[\\/])/i, os.homedir())
    const name = m[1].toLowerCase()
    // Any other variable cannot be resolved here, so it is never taken as the repository copy.
    if (/[$%]/.test(q)) { out.push({ name, where: 'other', span }); continue }
    // A drive path is absolute on every OS, so a Windows event read elsewhere is still classified.
    const full = (/^[a-z]:[\\/]/i.test(q) ? path.win32.resolve(q) : path.resolve(repo, q)).replace(/[\\/]+/g, '/').toLowerCase()
    out.push({ name, where: full.startsWith(root) ? 'repo' : 'other', span })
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

module.exports = { watchTree, descendantsOf, winPidAlive, processTable, writeResults, LIMITATIONS, parseArgs, promptOf, bodyOf, codexArgs, skillRead, skillRefs, refuseEveryday, caseByName, metaOf, plan, armsFor, codexEnv, gitIsolates,
  boundaryFlags, boundaryCheck, loginOk, parseEvents, callOf, costOf, Budget, execCodex, residual, runTrial, runAll, cleanRevision, PROFILE }

if (require.main === module) {
  main().catch(error => { process.stderr.write(error.message + '\n'); process.exit(2) })
}
