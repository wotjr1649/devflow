#!/usr/bin/env node
'use strict'

// The Claude pilot runner (docs/changes/i341-eval-reliability, T9, R5, R10, S5): builds the exact claude plugin eval commands for
// the pilot set in evals/pilot.json, prints them (--dry-run) or runs them one after another from an authenticated terminal.
// Development only; the owner runs it, it is never part of CI and the tests call no model.
//   node tests/claude-pilot.cjs --probe --model <id> --judge-model <id> --ceiling-usd <usd> --expect-head <sha>
//   node tests/claude-pilot.cjs         --model <id> --judge-model <id> --ceiling-usd <usd> --expect-head <sha>
// The probe runs one case first and checks that the session exposes exactly the tools R5 allows; the pilot refuses to start
// without a passing probe for the same commit. After each run the kept trace.jsonl and out/ are copied to private artifacts/,
// hash-verified and only then is the kept temp folder deleted.
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { root: ROOT, field, loadCases } = require('./eval-cases.cjs')
const fixture = require('./eval-fixture.cjs')
const judgeMod = require('./eval-judge.cjs')

const USAGE = 'usage: node tests/claude-pilot.cjs [--probe] [--dry-run] --model <full id> --judge-model <full id> --ceiling-usd <usd> --expect-head <sha> [--base <sha>] [--already-spent-usd 0.11] [--seed-reserve-usd 0.5] [--review-reserve-usd 0.25] [--out <dir>] [--trust-plugin] [--timeout-minutes 30]'
const DEFAULT_BASE = '0164860'
// R5 lists Agent TodoWrite TaskCreate TaskGet TaskList TaskUpdate TaskStop. The trace names the subagent tool Task, and the 2.1.337
// probe still showed Task, TaskStop and ToolSearch with allowed_tools [Read, Glob, Grep], so those are removed too.
const DISALLOW = ['Agent', 'Task', 'TodoWrite', 'TaskCreate', 'TaskGet', 'TaskList', 'TaskUpdate', 'TaskStop', 'ToolSearch']
const LIMITATIONS = [
  'The init tool list is read from the kept trace (a system init event with a tools array), a shape not yet seen in a real trace; a trace without it is invalid.',
  'A child that outlives the timeout is killed through its direct process only; the owner is present and can stop the run.',
]

const finitePos = (name, v) => { const n = Number(v); if (!(Number.isFinite(n) && n > 0)) throw new Error(name + ' needs a positive finite number'); return n }
function parseArgs(argv) {
  const o = { base: DEFAULT_BASE, alreadySpent: 0.11, seedReserve: 0.5, reviewReserve: 0.25, timeoutMinutes: 30, out: path.join(ROOT, 'artifacts', 'handoff', 'i341-pilot'), target: ROOT }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--probe') o.probe = true
    else if (a === '--dry-run') o.dryRun = true
    else if (a === '--trust-plugin') o.trust = true
    else if (a === '--model') o.model = argv[++i]
    else if (a === '--judge-model') o.judge = argv[++i]
    else if (a === '--ceiling-usd') o.ceiling = finitePos(a, argv[++i])
    else if (a === '--already-spent-usd') { const n = Number(argv[++i]); if (!nonneg(n)) throw new Error(a + ' needs a finite number of 0 or more'); o.alreadySpent = n }
    else if (a === '--seed-reserve-usd') o.seedReserve = finitePos(a, argv[++i])
    else if (a === '--review-reserve-usd') o.reviewReserve = finitePos(a, argv[++i])
    else if (a === '--timeout-minutes') o.timeoutMinutes = finitePos(a, argv[++i])
    else if (a === '--expect-head') o.expectHead = argv[++i]
    else if (a === '--base') o.base = argv[++i]
    else if (a === '--out') o.out = path.resolve(argv[++i])
    else throw new Error('unknown option ' + a + '\n' + USAGE)
  }
  for (const [k, name] of [['model', '--model'], ['judge', '--judge-model']]) {
    if (!judgeMod.FULL_ID.test(String(o[k]))) throw new Error(name + ' must be a full model ID, not an alias: ' + o[k])
  }
  if (o.ceiling === undefined) throw new Error('--ceiling-usd is required (the approved ceiling)\n' + USAGE)
  if (!o.dryRun && !o.expectHead) throw new Error('--expect-head <sha> is required for a real run\n' + USAGE)
  return o
}

// --- the set and the commands --------------------------------------------------------------------------------------
const pilotFile = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'evals', 'pilot.json'), 'utf8'))
const caseDir = (kind, name) => path.join(ROOT, 'evals', kind, name)
// Invocations in order: trigger (one arm), behavior without a scaffold, behavior with one (--scaffold only where case.yaml names a
// scaffold_script). A behavior case runs both arms (R10). The probe is its own list of one case.
function plan(pilot = pilotFile()) {
  const inv = (kind, name, scaffold) => ({ id: kind + '-' + name, kind, case: name, arms: kind === 'trigger' ? ['with'] : ['with', 'without'], scaffold })
  const hasScaffold = name => !!fixture.scaffoldPath(caseDir('behavior', name))
  const behavior = pilot.claude.behavior
  return {
    probe: inv('probe', pilot.claude.probe, hasScaffold(pilot.claude.probe)),
    pilot: [...pilot.trigger.map(n => inv('trigger', n, false)),
      ...behavior.filter(n => !hasScaffold(n)).map(n => inv('behavior', n, false)),
      ...behavior.filter(hasScaffold).map(n => inv('behavior', n, true))],
  }
}
const trials = list => list.reduce((n, i) => n + i.arms.length, 0)

// The target comes first: --disallow-tools and --json read a target that follows them as their own value.
function evalArgs(inv, o, maxCost, jsonPath, outDir) {
  return ['plugin', 'eval', o.target, '--case', inv.case, '--runs', '1', '--ablation', inv.kind === 'trigger' ? 'none' : 'with-without',
    '--model', o.model, '--judge-model', o.judge, '--disallow-tools', ...DISALLOW, '--max-cost-usd', String(maxCost),
    '--no-publish', '--keep-temp', ...(inv.scaffold ? ['--scaffold'] : []), ...(o.trust ? ['--trust-plugin'] : []), '--output-dir', outDir, '--json', jsonPath]
}
// PowerShell 7 and POSIX shells both accept single quotes; a quote inside is doubled for PowerShell.
const quote = s => (/^[A-Za-z0-9_\-.:\/\\=@,]+$/.test(s) ? s : "'" + String(s).replace(/'/g, "''") + "'")
const commandLine = args => 'claude ' + args.map(quote).join(' ')

// --- cost (S5) -----------------------------------------------------------------------------------------------------
// Before each launch: spent plus every outstanding reserve plus the new reserve within the ceiling, else the rest is unrun. The reserve
// is the seed until a trial has completed, then the largest completed cost x 1.5. A behavior trial also keeps a review reserve
// outstanding until settleReview. A cost that is unknown, or above its reserve, stops the run; the excess is recorded.
const nonneg = x => typeof x === 'number' && Number.isFinite(x) && x >= 0
class Ledger {
  constructor({ ceiling, seed, review }) { Object.assign(this, { ceiling, seed, review, spent: 0, largest: 0, reviewOutstanding: 0, excess: 0, stopped: null, reserveAtLaunch: 0 }) }
  get reserve() { return this.largest ? this.largest * 1.5 : this.seed }
  reviews(inv) { return inv.kind === 'trigger' ? 0 : inv.arms.length * this.review }
  need(inv) { return this.reviewOutstanding + this.reviews(inv) + inv.arms.length * this.reserve }
  check(inv) {
    if (this.stopped) return { ok: false, reason: this.stopped }
    if (this.spent + this.need(inv) > this.ceiling || this.maxCost(inv) <= 0) return { ok: false, reason: 'cost ceiling' }
    return { ok: true }
  }
  // The host checks the cost spent so far in one invocation before each run launches; this ceiling makes that check the S5 rule
  // for every run after the first (the first is checked by check()).
  maxCost(inv) { return Math.floor((this.ceiling - this.spent - this.reviewOutstanding - this.reviews(inv) - this.reserve) * 1e4) / 1e4 }
  launch(inv) { this.reserveAtLaunch = this.reserve; this.reviewOutstanding += this.reviews(inv) }
  settle(costs) {
    for (const c of costs) {
      if (!nonneg(c)) { this.stopped = this.stopped || 'cost unknown'; continue }
      this.spent += c; this.largest = Math.max(this.largest, c)
      if (c > this.reserveAtLaunch) { this.excess = Math.max(this.excess, c - this.reserveAtLaunch); this.stopped = this.stopped || 'trial above its reserve' }
    }
  }
  settleReview(cost) {
    if (!nonneg(cost)) { this.stopped = this.stopped || 'review cost unknown'; return }
    this.reviewOutstanding -= this.review; this.spent += cost
  }
}

// --- the exposed-tool check (R5) -----------------------------------------------------------------------------------
const expectedTools = caseName => {
  const kind = fs.existsSync(caseDir('trigger', caseName)) ? 'trigger' : 'behavior'
  const fm = (/^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(path.join(caseDir(kind, caseName), 'prompt.md'), 'utf8')) || [])[1] || ''
  return (field(fm, 'allowed_tools') || '').replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(Boolean).sort()
}
// The first system init event of a stream-json trace: its tool names and MCP servers; null without one.
function initOf(traceText) {
  for (const line of String(traceText).split('\n')) {
    let ev
    try { ev = JSON.parse(line) } catch { continue }
    if (ev && ev.type === 'system' && ev.subtype === 'init') {
      if (!Array.isArray(ev.tools)) return null
      return { tools: ev.tools.map(t => (typeof t === 'string' ? t : t && t.name)).filter(Boolean).sort(), mcp: Array.isArray(ev.mcp_servers) ? ev.mcp_servers : [] }
    }
  }
  return null
}
function toolCheck(traceText, expected) {
  const init = initOf(traceText)
  if (!init) return { ok: false, expected, tools: null, problems: ['the trace has no init event with a tool list'] }
  const extra = init.tools.filter(t => !expected.includes(t))
  const missing = expected.filter(t => !init.tools.includes(t))
  const problems = []
  if (extra.length) problems.push('exposed beyond R5: ' + extra.join(' '))
  if (missing.length) problems.push('missing from the session: ' + missing.join(' '))
  if (init.mcp.length) problems.push('MCP servers present: ' + init.mcp.map(m => (m && m.name) || String(m)).join(' '))
  return { ok: !problems.length, expected, tools: init.tools, problems }
}

// --- copies (R10) --------------------------------------------------------------------------------------------------
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const filesOf = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? filesOf(dir, path.join(rel, e.name)) : [path.join(rel, e.name)])).sort()
// Copies src (the kept out/ folder) to dest and compares the sha256 of every file; { ok, problems }.
function copyVerify(src, dest, copy = (a, b) => fs.cpSync(a, b, { recursive: true })) {
  if (!fs.existsSync(path.join(src, 'trace.jsonl'))) return { ok: false, problems: ['no trace.jsonl in ' + path.basename(src)] }
  copy(src, dest)
  const from = filesOf(src)
  const to = fs.existsSync(dest) ? filesOf(dest) : []
  const problems = []
  if (JSON.stringify(from) !== JSON.stringify(to)) problems.push('the copy lists different files')
  else for (const f of from) if (sha(path.join(src, f)) !== sha(path.join(dest, f))) problems.push('hash differs: ' + f)
  return { ok: !problems.length, problems }
}
// Only the kept folder this tool created may be removed: claude-eval-* directly under the temp folder.
function removableTemp(tempRoot, tmp = os.tmpdir()) {
  const rel = path.relative(fs.realpathSync(tmp), fs.realpathSync(tempRoot))
  return /^claude-eval-[^\\/]+$/.test(rel)
}

// --- one invocation's result ---------------------------------------------------------------------------------------
// Reads the written result JSON (as 2.1.337 writes it: suite, cases[].arms.<arm>[] with costUsd, judgeCostUsd, tracePath), keeps
// the traces, and returns the trial records and the invocation's problems. Anything missing or odd is a problem, never a pass.
function readResult(inv, result, o, dest, deps = {}) {
  const tmp = deps.tmp || os.tmpdir()
  const out = { trials: [], problems: [], costs: [], version: result && result.claudeVersion }
  if (!result || typeof result !== 'object') { out.problems.push('no readable result'); return out }
  const s = result.suite || {}
  if (!Array.isArray(s.plugins) || s.plugins.length !== 1) out.problems.push('the result lists ' + (Array.isArray(s.plugins) ? s.plugins.length : 'no') + ' plugins, not one')
  if (s.modelOverride !== o.model) out.problems.push('model is ' + s.modelOverride + ', pinned ' + o.model)
  if (s.judgeModel !== o.judge) out.problems.push('judge is ' + s.judgeModel + ', pinned ' + o.judge)
  if (result.partial) out.problems.push('the run is partial')
  const c = (result.cases || []).find(x => x.name === inv.case)
  if (!c) { out.problems.push('the result has no case ' + inv.case); return out }
  const llm = loadCasesOnce(inv).graders.some(g => /^type:\s*llm$/m.test(g.fm || ''))
  const expected = expectedTools(inv.case)
  for (const arm of inv.arms) {
    const runs = c.arms && c.arms[arm]
    if (!Array.isArray(runs) || runs.length !== 1) { out.problems.push(arm + ' arm has ' + (Array.isArray(runs) ? runs.length : 'no') + ' runs, expected 1'); out.costs.push(null); continue }
    const r = runs[0]
    const t = { id: inv.id, case: inv.case, arm, passed: r.passed, score: r.score, turns: r.turns, seconds: r.durationSeconds, error: r.error || null, problems: [] }
    // A judge cost that is absent counts only for a case with no llm grader (nothing was judged).
    const judge = r.judgeCostUsd === undefined && !llm ? 0 : r.judgeCostUsd
    t.cost = nonneg(r.costUsd) && nonneg(judge) ? r.costUsd + judge : null
    out.costs.push(t.cost)
    if (t.error) t.problems.push('run error: ' + String(t.error).slice(0, 200))
    if (typeof r.tracePath !== 'string' || !fs.existsSync(r.tracePath)) t.problems.push('no kept trace')
    else {
      const src = path.dirname(r.tracePath)
      const copyTo = path.join(dest, arm)
      const v = copyVerify(src, path.join(copyTo, 'out'), deps.copy)
      if (!v.ok) t.problems.push('trace copy not verified: ' + v.problems.join('; '))
      else {
        t.trace = path.relative(o.out, path.join(copyTo, 'out', 'trace.jsonl')).replace(/\\/g, '/')
        t.toolCheck = toolCheck(fs.readFileSync(path.join(copyTo, 'out', 'trace.jsonl'), 'utf8'), expected)
        if (!t.toolCheck.ok) t.problems.push('exposed tools differ from R5: ' + t.toolCheck.problems.join('; '))
        // Only now is the kept folder of this run removed.
        const tempRoot = path.dirname(src)
        if (removableTemp(tempRoot, tmp)) fs.rmSync(tempRoot, { recursive: true, force: true })
        else t.problems.push('kept temp folder left in place: not a claude-eval folder under the temp folder')
      }
    }
    t.valid = !t.problems.length
    out.trials.push(t)
  }
  return out
}
const loaded = {}
function loadCasesOnce(inv) {
  const kind = inv.kind === 'trigger' ? 'trigger' : 'behavior'
  loaded[kind] = loaded[kind] || loadCases(kind)
  return loaded[kind].find(c => c.name === inv.case)
}

// --- checks before any model call ------------------------------------------------------------------------------------
const gitIn = (args) => { const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', windowsHide: true }); return { code: r.status, out: (r.stdout || '').trim() } }
function pluginCopiesBelow(target) {
  const found = []
  const walk = (dir, depth) => {
    if (depth > 6) return
    let entries = []
    try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      if (e.name === '.git' || e.name === 'node_modules') continue
      const p = path.join(dir, e.name)
      if (e.isFile() && e.name === 'plugin.json') found.push(p)
      else if (e.isDirectory()) walk(p, depth + 1)
    }
  }
  walk(path.join(target, '.work'), 0)
  return found
}
function preflight(o, deps = {}) {
  const git = deps.git || gitIn
  const problems = []
  const bash = (deps.bashProblem || fixture.bashProblem)()
  if (bash) problems.push(bash)
  if (git(['status', '--porcelain']).out) problems.push('the worktree is not clean')
  const head = git(['rev-parse', 'HEAD']).out
  if (!o.expectHead) problems.push('no --expect-head given')
  else if (!head || !head.startsWith(o.expectHead)) problems.push('HEAD is ' + (head || 'unknown') + ', expected ' + o.expectHead)
  if (git(['cat-file', '-e', o.base + '^{commit}']).code !== 0) problems.push('the base ' + o.base + ' is not a commit here')
  else if (git(['diff', '--quiet', o.base, '--', 'skills', 'hooks', 'bin']).code !== 0) problems.push('skills, hooks or bin differ from ' + o.base)
  const smoke = (deps.smoke || (() => fixture.smoke(['design-change-check-first', 'test-weakened-assertion', 'review-weakened-test-repo'].map(n => caseDir('behavior', n)))))()
  for (const r of smoke) if (!r.ok) problems.push('fixture smoke failed for ' + r.name + ': ' + r.problems.join('; '))
  const copies = (deps.pluginCopies || pluginCopiesBelow)(o.target)
  if (copies.length) problems.push('a plugin copy lies below the target and would be measured too: ' + copies.length + ' found under .work')
  return { problems, head }
}

// --- the run ---------------------------------------------------------------------------------------------------------
const spawnClaude = (args, timeoutMs) => { const r = spawnSync('claude', args, { stdio: 'inherit', timeout: timeoutMs, windowsHide: true }); return { status: r.status, error: r.error && r.error.message } }

// Runs the invocations in order. deps.run(args, timeoutMs) -> { status, error } writes the result JSON; deps.tmp is the temp folder.
function runInvocations(list, o, deps = {}) {
  const ledger = new Ledger({ ceiling: o.ceiling, seed: o.seedReserve, review: o.reviewReserve })
  ledger.spent = o.alreadySpent || 0 // earlier spend under the same ceiling (the T4 probe, the exposed-tool probe)
  const summary = { head: o.head, base: o.base, model: o.model, judge: o.judge, ceilingUsd: o.ceiling, invocations: [], trials: [], unrun: [], limitations: LIMITATIONS }
  const run = deps.run || spawnClaude
  let stop = null
  for (const inv of list) {
    const ok = stop ? { ok: false, reason: stop } : ledger.check(inv)
    if (!ok.ok) { stop = ok.reason; summary.unrun.push({ id: inv.id, trials: inv.arms.length, reason: ok.reason }); continue }
    const outDir = path.join(o.out, inv.id)
    const jsonPath = path.join(outDir, 'result.json')
    fs.mkdirSync(outDir, { recursive: true })
    const maxCost = ledger.maxCost(inv)
    ledger.launch(inv)
    const args = evalArgs(inv, o, maxCost, jsonPath, outDir)
    const r = run(args, o.timeoutMinutes * 60000)
    let result = null
    try { result = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) } catch { /* no usable result */ }
    const read = readResult(inv, result, o, outDir, deps)
    // Exit 0 or 1 with a written JSON is a usable measurement; anything else is partial or failed (the trials without a trace are invalid).
    const exitOk = r.status === 0 || r.status === 1
    if (!exitOk) read.problems.push('claude exited ' + r.status + (r.error ? ' (' + r.error + ')' : ''))
    summary.invocations.push({ id: inv.id, command: commandLine(args), exit: r.status, maxCostUsd: maxCost, claudeVersion: read.version, problems: read.problems })
    summary.trials.push(...read.trials)
    // A problem of the invocation itself (model, judge, plugin count, exit, no result) or exposed tools that differ from R5 would repeat in
    // every later run, so the run stops there; what was spent is still settled.
    if (read.problems.length) ledger.stopped = ledger.stopped || 'invocation problem: ' + read.problems[0]
    else if (read.trials.some(t => t.toolCheck && !t.toolCheck.ok)) ledger.stopped = ledger.stopped || 'exposed tools differ from R5'
    ledger.settle(read.costs.length ? read.costs : inv.arms.map(() => null))
    if (ledger.stopped) stop = ledger.stopped
    summary.spentUsd = ledger.spent
    summary.reviewReservesOutstandingUsd = ledger.reviewOutstanding
    summary.stopped = stop
    summary.excessUsd = ledger.excess
    fs.writeFileSync(path.join(o.out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n')
  }
  summary.spentUsd = ledger.spent
  summary.reviewReservesOutstandingUsd = ledger.reviewOutstanding
  summary.stopped = stop
  summary.excessUsd = ledger.excess
  summary.alreadySpentUsd = o.alreadySpent || 0
  return { summary, ledger }
}

// The pilot starts only after a probe that passed for this commit with this disallow list.
function probeProblem(o) {
  const f = path.join(o.out, 'probe.json')
  let p
  try { p = JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return 'no probe result: run with --probe first' }
  if (!p.ok) return 'the probe found exposed tools that differ from R5; fix that before the pilot'
  if (p.head !== o.head) return 'the probe was run at ' + p.head + ', not at ' + o.head
  if (JSON.stringify(p.disallow) !== JSON.stringify(DISALLOW)) return 'the probe used another disallow list'
  return ''
}

function estimate(p, o) {
  const n = trials(p.pilot)
  const behaviorTrials = p.pilot.filter(i => i.kind === 'behavior').reduce((x, i) => x + i.arms.length, 0)
  return { invocations: p.pilot.length, trials: n, probeTrials: trials([p.probe]), seedReservesUsd: +(n * o.seedReserve).toFixed(2), reviewReservesUsd: +(behaviorTrials * o.reviewReserve).toFixed(2), ceilingUsd: o.ceiling }
}

// The probe: the probe case on both arms; its trace tool lists must match R5. Writes probe.json for the pilot to check.
function runProbe(o, p, deps = {}) {
  fs.mkdirSync(o.out, { recursive: true })
  const { summary } = runInvocations([p.probe], o, deps)
  const trialsOf = summary.trials
  const ok = trialsOf.length === 2 && trialsOf.every(t => t.toolCheck && t.toolCheck.ok) && !summary.stopped
  fs.writeFileSync(path.join(o.out, 'probe.json'), JSON.stringify({ ok, head: o.head, disallow: DISALLOW, case: p.probe.case, trials: trialsOf.map(t => ({ arm: t.arm, tools: t.toolCheck && t.toolCheck.tools, expected: t.toolCheck && t.toolCheck.expected, problems: t.problems })), spentUsd: summary.spentUsd, stopped: summary.stopped }, null, 2) + '\n')
  const lines = trialsOf.map(t => t.arm + ' arm tools: ' + ((t.toolCheck && t.toolCheck.tools) || []).join(' ') + (t.problems.length ? '\n  ' + t.problems.join('\n  ') : '  (matches R5)'))
  lines.push(ok ? 'probe ok' : 'probe FAILED' + (summary.stopped ? ' (' + summary.stopped + ')' : ': the exposed tools differ from R5'))
  return { ok, summary, lines }
}

function main(argv) {
  let o
  try { o = parseArgs(argv) } catch (e) { console.error(e.message); return 2 }
  const p = plan()
  const list = o.probe ? [p.probe] : p.pilot
  const pre = preflight(o)
  o.head = pre.head
  if (o.dryRun) {
    const ledger = new Ledger({ ceiling: o.ceiling, seed: o.seedReserve, review: o.reviewReserve })
    ledger.spent = o.alreadySpent
    console.log('# dry run: nothing is launched. --max-cost-usd below assumes every earlier trial cost its full reserve; a real run recomputes it from what was spent.')
    for (const inv of list) {
      const max = ledger.maxCost(inv)
      console.log(commandLine(evalArgs(inv, o, max, path.join(o.out, inv.id, 'result.json'), path.join(o.out, inv.id))))
      ledger.spent += inv.arms.length * ledger.reserve; ledger.reviewOutstanding += ledger.reviews(inv)
    }
    console.log('# ' + JSON.stringify(estimate(p, o)))
    console.log(pre.problems.length ? '# a real run would refuse now:\n# ' + pre.problems.join('\n# ') : '# preflight: ok')
    return 0
  }
  if (pre.problems.length) { console.error('refusing to start:\n- ' + pre.problems.join('\n- ')); return 1 }
  if (!o.probe) {
    const pp = probeProblem(o)
    if (pp) { console.error('refusing to start: ' + pp); return 1 }
    o.alreadySpent += JSON.parse(fs.readFileSync(path.join(o.out, 'probe.json'), 'utf8')).spentUsd || 0
  }
  fs.mkdirSync(o.out, { recursive: true })
  if (o.probe) {
    const r = runProbe(o, p)
    console.log(r.lines.join('\n'))
    return r.ok ? 0 : 1
  }
  const { summary } = runInvocations(list, o)
  console.log('spent $' + summary.spentUsd.toFixed(4) + ' of $' + o.ceiling + '; review reserves outstanding $' + summary.reviewReservesOutstandingUsd.toFixed(2) + '; ' + summary.trials.length + ' trials, ' + summary.trials.filter(t => !t.valid).length + ' invalid, ' + summary.unrun.reduce((n, u) => n + u.trials, 0) + ' unrun' + (summary.stopped ? '; stopped: ' + summary.stopped : ''))
  console.log('summary: ' + path.join(o.out, 'summary.json'))
  return summary.stopped || summary.trials.some(t => !t.valid) ? 1 : 0
}

module.exports = { DISALLOW, DEFAULT_BASE, parseArgs, plan, trials, evalArgs, quote, commandLine, Ledger, expectedTools, initOf, toolCheck, copyVerify, removableTemp, readResult, preflight, pluginCopiesBelow, runInvocations, runProbe, probeProblem, estimate }
if (require.main === module) process.exitCode = main(process.argv.slice(2))
