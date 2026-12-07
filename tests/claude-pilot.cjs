#!/usr/bin/env node
'use strict'

// The Claude pilot runner (docs/changes/i341-eval-reliability, T9, R5, R10): prints (--dry-run) or runs, one after another, the
// claude plugin eval commands for the pilot set in evals/pilot.json. The owner runs it from an authenticated terminal; the tests call no model.
//   node tests/claude-pilot.cjs [--probe] [--dry-run] --model <id> --judge-model <id> --ceiling-usd <usd> --expect-head <sha>
// --probe runs one case on both arms and only checks the exposed tools. After each run the kept trace.jsonl and out/ are copied to
// artifacts/ (ignored by Git), hash-verified, and only then is the kept temp folder deleted. No retries and no saved state.
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { root: ROOT, field } = require('./eval-cases.cjs')
const fixture = require('./eval-fixture.cjs')
const { runFolder } = require('./eval-analyze.cjs')
const judgeMod = require('./eval-judge.cjs')

const USAGE = 'usage: node tests/claude-pilot.cjs [--probe | --baseline [--cases <name,...>]] [--dry-run] --model <full id> --judge-model <full id> --ceiling-usd <usd> --expect-head <sha> [--base <sha>] [--runs <n>] [--reserve-usd 0.5] [--out <dir>] [--trust-plugin] [--timeout-minutes 30]'
const DEFAULT_BASE = '0164860'
// R5 lists Agent TodoWrite TaskCreate TaskGet TaskList TaskUpdate TaskStop. The trace names the subagent tool Task, and the 2.1.337
// probe still showed Task, TaskStop and ToolSearch with allowed_tools [Read, Glob, Grep], so those are removed too.
const DISALLOW = ['Agent', 'Task', 'TodoWrite', 'TaskCreate', 'TaskGet', 'TaskList', 'TaskUpdate', 'TaskStop', 'ToolSearch']

const nonneg = x => typeof x === 'number' && Number.isFinite(x) && x >= 0
const finitePos = (name, v) => { const n = Number(v); if (!(Number.isFinite(n) && n > 0)) throw new Error(name + ' needs a positive finite number'); return n }
function parseArgs(argv) {
  const o = { base: DEFAULT_BASE, runs: 1, reserve: 0.5, timeoutMinutes: 30, out: path.join(ROOT, 'artifacts', 'handoff', 'i341-pilot'), target: ROOT }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--probe') o.probe = true
    else if (a === '--baseline') o.baseline = true
    else if (a === '--cases') {
      o.cases = String(argv[++i] ?? '').split(',').map(s => s.trim()).filter(Boolean)
      if (!o.cases.length) throw new Error('--cases needs at least one case name')
    }
    else if (a === '--dry-run') o.dryRun = true
    else if (a === '--trust-plugin') o.trust = true
    else if (a === '--model') o.model = argv[++i]
    else if (a === '--judge-model') o.judge = argv[++i]
    else if (a === '--ceiling-usd') o.ceiling = finitePos(a, argv[++i])
    else if (a === '--runs') o.runs = finitePos(a, argv[++i])
    else if (a === '--reserve-usd') o.reserve = finitePos(a, argv[++i])
    else if (a === '--timeout-minutes') o.timeoutMinutes = finitePos(a, argv[++i])
    else if (a === '--expect-head') o.expectHead = argv[++i]
    else if (a === '--base') o.base = argv[++i]
    else if (a === '--out') o.out = path.resolve(argv[++i])
    else throw new Error('unknown option ' + a + '\n' + USAGE)
  }
  for (const [k, name] of [['model', '--model'], ['judge', '--judge-model']]) {
    if (!judgeMod.FULL_ID.test(String(o[k]))) throw new Error(name + ' must be a full model ID, not an alias: ' + o[k])
  }
  if (!Number.isInteger(o.runs)) throw new Error('--runs needs a whole number')
  if (o.cases && !o.baseline) throw new Error('--cases selects from the --baseline set; pass --baseline')
  if (o.ceiling === undefined) throw new Error('--ceiling-usd is required (the approved ceiling)\n' + USAGE)
  if (!o.dryRun && !o.expectHead) throw new Error('--expect-head <sha> is required for a real run\n' + USAGE)
  return o
}

// --- the set and the commands --------------------------------------------------------------------------------------
const pilotFile = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'evals', 'pilot.json'), 'utf8'))
const caseDir = (kind, name) => path.join(ROOT, 'evals', kind, name)
// Invocations in order: trigger (one arm), behavior without a scaffold, behavior with one (--scaffold only where case.yaml names a
// scaffold_script). A behavior case runs both arms (R10). The probe is its own list of one case.
// A behavior case whose prompt front matter says arm: with-only runs on the with arm alone (#348): a stage command means
// nothing without the plugin. Any other arm value is refused, so a typo never runs a case on the wrong arms.
function armsOf(kind, promptText) {
  if (kind === 'trigger') return ['with']
  const arm = field((/^---\r?\n([\s\S]*?)\r?\n---/.exec(promptText) || [])[1] || '', 'arm')
  if (arm === undefined) return ['with', 'without']
  if (arm === 'with-only') return ['with']
  throw new Error('unknown arm in prompt front matter: ' + arm)
}
function plan(pilot = pilotFile()) {
  const promptOf = (kind, name) => fs.readFileSync(path.join(caseDir(kind === 'trigger' ? 'trigger' : 'behavior', name), 'prompt.md'), 'utf8')
  const inv = (kind, name, scaffold) => ({ id: kind + '-' + name, kind, case: name, arms: armsOf(kind, promptOf(kind, name)), scaffold })
  const hasScaffold = name => !!fixture.scaffoldPath(caseDir('behavior', name))
  const behavior = pilot.claude.behavior
  return {
    probe: inv('probe', pilot.claude.probe, hasScaffold(pilot.claude.probe)),
    pilot: [...pilot.trigger.map(n => inv('trigger', n, false)),
      ...behavior.filter(n => !hasScaffold(n)).map(n => inv('behavior', n, false)),
      ...behavior.filter(hasScaffold).map(n => inv('behavior', n, true))],
    // R10 baseline: every case; a shell case (env-shell) runs on Codex only (D1).
    baseline: (() => {
      const { loadCases } = require('./eval-cases.cjs')
      const all = loadCases('behavior').filter(c => !(c.tags || []).includes('env-shell')).map(c => c.name)
      return [...loadCases('trigger').map(c => inv('trigger', c.name, false)),
        ...all.filter(n => !hasScaffold(n)).map(n => inv('behavior', n, false)), ...all.filter(hasScaffold).map(n => inv('behavior', n, true))]
    })(),
  }
}
const trials = list => list.reduce((n, i) => n + i.arms.length, 0)
// --cases keeps the named invocations in their order in the list, each once; an unknown name refuses the whole run (#342).
function select(list, names) {
  if (!names) return list
  const unknown = names.filter(n => !list.some(i => i.case === n))
  if (unknown.length) throw new Error('unknown case for --cases: ' + unknown.join(', '))
  return list.filter(i => names.includes(i.case))
}

// The target comes first: --disallow-tools and --json read a target that follows them as their own value.
function evalArgs(inv, o, maxCost, jsonPath, outDir) {
  return ['plugin', 'eval', o.target, '--case', inv.case, '--runs', String(o.runs), '--ablation', inv.arms.length === 1 ? 'none' : 'with-without',
    '--model', o.model, '--judge-model', o.judge, '--disallow-tools', ...DISALLOW, '--max-cost-usd', String(maxCost),
    '--no-publish', '--keep-temp', ...(inv.scaffold ? ['--scaffold'] : []), ...(o.trust ? ['--trust-plugin'] : []), '--output-dir', outDir, '--json', jsonPath]
}
// PowerShell 7 and POSIX shells both accept single quotes; a quote inside is doubled for PowerShell.
const quote = s => (/^[A-Za-z0-9_\-.:\/\\=@,]+$/.test(s) ? s : "'" + String(s).replace(/'/g, "''") + "'")
const commandLine = args => 'claude ' + args.map(quote).join(' ')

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
// Reads the written result JSON (2.1.337 shape: suite, cases[].arms.<arm>[] with costUsd, judgeCostUsd, tracePath), copies and checks
// each trace, then removes that run's kept folder. Anything missing or odd is a problem, never a pass.
function readResult(inv, result, o, dest, deps = {}) {
  const tmp = deps.tmp || os.tmpdir()
  // costUnknown: a launched invocation whose result cannot give every run's cost (no result, no case, a missing run, a bad cost)
  const out = { trials: [], problems: [], cost: 0, costUnknown: false }
  if (!result || typeof result !== 'object') { out.problems.push('no readable result'); out.costUnknown = true; return out }
  const s = result.suite || {}
  if (!Array.isArray(s.plugins) || s.plugins.length !== 1) out.problems.push('the result lists ' + (Array.isArray(s.plugins) ? s.plugins.length : 'no') + ' plugins, not one')
  if (s.modelOverride !== o.model) out.problems.push('model is ' + s.modelOverride + ', pinned ' + o.model)
  if (s.judgeModel !== o.judge) out.problems.push('judge is ' + s.judgeModel + ', pinned ' + o.judge)
  if (result.partial) out.problems.push('the run is partial')
  const c = (result.cases || []).find(x => x.name === inv.case)
  if (!c) { out.problems.push('the result has no case ' + inv.case); out.costUnknown = true; return out }
  const expected = expectedTools(inv.case)
  const kept = new Map()
  for (const arm of inv.arms) {
    const runs = c.arms && c.arms[arm]
    if (!Array.isArray(runs) || runs.length !== o.runs) { out.problems.push(arm + ' arm has ' + (Array.isArray(runs) ? runs.length : 'no') + ' runs, expected ' + o.runs); out.costUnknown = true; continue }
    runs.forEach((r, i) => {
      const t = { id: inv.id, case: inv.case, arm, run: i + 1, passed: r.passed, error: r.error || null, problems: [] }
      // A cost that is missing or not a finite number is unknown, never zero: it ends the run (no further paid launch). A run with
      // no llm grader may have no judge cost; one that is present must be a finite number.
      const judge = r.judgeCostUsd === undefined ? 0 : r.judgeCostUsd
      t.cost = nonneg(r.costUsd) && nonneg(judge) ? r.costUsd + judge : null
      if (t.cost === null) { out.costUnknown = true; t.problems.push('cost unknown'); out.problems.push(arm + ' run ' + (i + 1) + ': cost unknown') } else out.cost += t.cost
      if (t.error) t.problems.push('run error: ' + String(t.error).slice(0, 200))
      if (typeof r.tracePath !== 'string' || !fs.existsSync(r.tracePath)) t.problems.push('no kept trace')
      else {
        const src = path.dirname(r.tracePath)
        const copyTo = path.join(dest, runFolder(arm, i + 1, runs.length)) // where fromClaude looks for it
        const v = copyVerify(src, copyTo, deps.copy)
        if (!v.ok) t.problems.push('trace copy not verified: ' + v.problems.join('; '))
        else {
          t.trace = path.relative(o.out, path.join(copyTo, 'trace.jsonl')).replace(/\\/g, '/')
          t.toolCheck = toolCheck(fs.readFileSync(path.join(copyTo, 'trace.jsonl'), 'utf8'), expected)
          if (!t.toolCheck.ok) t.problems.push('exposed tools differ from R5: ' + t.toolCheck.problems.join('; '))
        }
        const tempRoot = path.dirname(src)
        kept.set(tempRoot, (kept.get(tempRoot) ?? true) && v.ok)
      }
      t.valid = !t.problems.length
      out.trials.push(t)
    })
  }
  // A kept folder goes only after every run in it has a verified copy (runs may share one folder).
  for (const [tempRoot, ok] of kept) if (ok && removableTemp(tempRoot, tmp)) fs.rmSync(tempRoot, { recursive: true, force: true })
  return out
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

// Runs the invocations in order; deps.run(args, timeoutMs) -> { status, error } writes the result JSON. --max-cost-usd is what is left
// of the ceiling. A problem of an invocation, or tools that differ from R5, would repeat in every later run, so the run stops there.
function runInvocations(list, o, deps = {}) {
  const run = deps.run || spawnClaude
  const summary = { head: o.head, model: o.model, judge: o.judge, ceilingUsd: o.ceiling, invocations: [], trials: [], unrun: [], spentUsd: 0, stopped: null }
  for (const inv of list) {
    // S5: the host checks --max-cost-usd before each trial, so the last one started can pass it by its own cost; that trial is
    // covered by the reserve kept out of the limit (default $0.50, the seed per Claude trial).
    const left = Math.floor((o.ceiling - summary.spentUsd - (o.reserve ?? 0.5)) * 1e4) / 1e4
    if (summary.stopped || left <= 0) { summary.stopped = summary.stopped || 'cost ceiling'; summary.unrun.push(inv.id); continue }
    const outDir = path.join(o.out, inv.id)
    const jsonPath = path.join(outDir, 'result.json')
    fs.mkdirSync(outDir, { recursive: true })
    const args = evalArgs(inv, o, left, jsonPath, outDir)
    const r = run(args, o.timeoutMinutes * 60000)
    let result = null
    try { result = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) } catch { /* no usable result */ }
    const read = readResult(inv, result, o, outDir, deps)
    if (r.status !== 0 && r.status !== 1) read.problems.push('claude exited ' + r.status + (r.error ? ' (' + r.error + ')' : ''))
    const unknownCost = read.costUnknown
    if (unknownCost) summary.costUnknown = true // spentUsd is then only what was reported: a lower bound
    summary.invocations.push({ id: inv.id, command: commandLine(args), exit: r.status, costUsd: read.cost, ...(unknownCost ? { costUnknown: true } : {}), problems: read.problems })
    summary.trials.push(...read.trials)
    summary.spentUsd += read.cost
    if (read.problems.length) summary.stopped = 'invocation problem: ' + read.problems[0]
    else if (read.trials.some(t => !t.valid)) summary.stopped = 'a trial is invalid: ' + read.trials.find(t => !t.valid).problems[0]
    const over = read.trials.find(t => (t.costUsd ?? t.cost ?? 0) > (o.reserve ?? 0.5) + 1e-9)
    if (over && !summary.stopped) summary.stopped = 'a trial cost more than its reserve: $' + (over.costUsd ?? over.cost)
  }
  fs.mkdirSync(o.out, { recursive: true })
  fs.writeFileSync(path.join(o.out, o.probe ? 'probe-summary.json' : 'summary.json'), JSON.stringify(summary, null, 2) + '\n')
  return summary
}

function main(argv) {
  let o
  try { o = parseArgs(argv) } catch (e) { console.error(e.message); return 2 }
  const p = plan()
  let list
  try { list = select(o.probe ? [p.probe] : o.baseline ? p.baseline : p.pilot, o.cases) } catch (e) { console.error(e.message); return 2 }
  const pre = preflight(o)
  o.head = pre.head
  if (o.dryRun) {
    console.log('# dry run: nothing is launched; --max-cost-usd is the whole ceiling here, a real run passes what is left of it')
    for (const inv of list) console.log(commandLine(evalArgs(inv, o, o.ceiling, path.join(o.out, inv.id, 'result.json'), path.join(o.out, inv.id))))
    console.log('# ' + list.length + ' invocations, ' + trials(list) + ' trials')
    console.log(pre.problems.length ? '# a real run would refuse now: ' + pre.problems.join('; ') : '# preflight: ok')
    return 0
  }
  if (pre.problems.length) { console.error('refusing to start:\n- ' + pre.problems.join('\n- ')); return 1 }
  const summary = runInvocations(list, o)
  for (const t of summary.trials) console.log(t.id + ' ' + t.arm + ': ' + (t.valid ? 'valid' : 'INVALID ' + t.problems.join('; ')) + (t.toolCheck && t.toolCheck.tools ? ' tools=' + t.toolCheck.tools.join(',') : ''))
  console.log('cost $' + summary.spentUsd.toFixed(4) + ' of $' + o.ceiling + '; ' + summary.trials.length + ' trials, ' + summary.trials.filter(t => !t.valid).length + ' invalid, ' + summary.unrun.length + ' invocations unrun' + (summary.costUnknown ? '; a cost was not reported, so the total is a lower bound' : '') + (summary.stopped ? '; stopped: ' + summary.stopped : ''))
  return summary.stopped ? 1 : 0
}

module.exports = { DISALLOW, DEFAULT_BASE, parseArgs, armsOf, plan, trials, select, evalArgs, quote, commandLine, expectedTools, initOf, toolCheck, copyVerify, removableTemp, readResult, preflight, pluginCopiesBelow, runInvocations }
if (require.main === module) process.exitCode = main(process.argv.slice(2))
