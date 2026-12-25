#!/usr/bin/env node
'use strict'
// Routing check (docs/specs/eval.md#routing-check): compare how often a host loads the devflow entry in a synthetic
// project without (arm A) and with (arm B) the project routing line. Calls models: run only with the owner's approval.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawnSync } = require('child_process')

const HERE = __dirname
const USAGE = `usage: node evals/routing/run.cjs --host claude|codex --out <dir> [options]
  --plugin-dir <path>  devflow source for Claude Code (required with --host claude); Codex tests the plugin installed in the active CODEX_HOME, hooks included
  --runs <n>           runs per request and arm (default: 5 for claude, 3 for codex)
  --max-cost <usd>     stop before a Claude Code run that could take the recorded cost past this (default 8)
  --model <id>         model for Claude Code (default claude-sonnet-5-6); for Codex, overrides the configured model
  --only <ids>         comma-separated request ids to run (default: every request)
  --arms <dir>         fixed folder for the Codex arms A and B, trusted once in the active CODEX_HOME (required with --host codex)`

// Keep malformed nonempty lines visible so a valid completion cannot mask a truncated stream.
const invalid = Symbol('invalid event')
const jsonLines = text => text.split(/\r?\n/).filter(l => l.trim()).map(l => {
  try {
    const e = JSON.parse(l)
    if (e && typeof e.type === 'string' && e.type) return e
  } catch {}
  return { type: invalid }
})

// A load is a Skill call for devflow:devflow (Claude Code), or a command that succeeded in reading
// skills/devflow/SKILL.md, its output showing the entry's name line (Codex).
function loadObserved(host, events) {
  if (host === 'claude')
    return events.some(e => (Array.isArray(e.message?.content) ? e.message.content : []).some(b =>
      b && b.type === 'tool_use' && b.name === 'Skill' && b.input?.skill === 'devflow:devflow'))
  return events.some(e => e.type === 'item.completed' && e.item?.type === 'command_execution' &&
    e.item.exit_code === 0 && /skills[\\/]+devflow[\\/]+skill\.md/i.test(e.item.command || '') &&
    /name:\s*devflow\s*$/m.test(e.item.aggregated_output || ''))
}

const loaded = (host, text) => loadObserved(host, jsonLines(text))
const validCost = c => typeof c === 'number' && Number.isFinite(c) && c >= 0

// The cost a Claude Code run recorded, failed runs included: one valid cost (equal repeats count once), or undefined when
// it recorded none, an invalid one or conflicting ones.
function eventCost(events) {
  if (events.some(e => e.type === invalid) || events.at(-1)?.type !== 'result') return undefined
  const costs = events.filter(e => e.type === 'result').map(e => e.total_cost_usd)
  return costs.length && validCost(costs[0]) && costs.every(c => c === costs[0]) ? costs[0] : undefined
}

const recordedCost = text => eventCost(jsonLines(text))

// Fixed failure categories; no host text reaches a record or the console.
const FAILURES = ['status', 'host-error', 'contradictory', 'incomplete', 'unrecognized', 'cost']

// The first reason the events of a run are no complete success, or null. An explicit error wins over load evidence.
function failureOf(host, events) {
  if (events.some(e => e.type === invalid)) return 'incomplete'
  const count = pred => events.filter(pred).length
  if (host === 'claude') {
    const results = events.filter(e => e.type === 'result')
    if (results.length > 1) return 'contradictory'
    const r = results[0]
    if (!r) return 'incomplete'
    if (events.at(-1) !== r) return 'contradictory'
    if (events.some(e => e.type === 'error')) return 'contradictory'
    if (r.is_error === true || (typeof r.subtype === 'string' && r.subtype.startsWith('error'))) return 'host-error'
    if (r.subtype !== 'success' || r.is_error !== false) return 'unrecognized'
    return validCost(r.total_cost_usd) ? null : 'cost'
  }
  // A failed tool item alone is no failed turn; a top-level error event is fatal.
  const bad = count(e => e.type === 'turn.failed' || e.type === 'error')
  const done = count(e => e.type === 'turn.completed')
  if (bad) return done ? 'contradictory' : 'host-error'
  if (!done) return 'incomplete'
  if (done > 1 || count(e => e.type === 'turn.started') > 1 || events.at(-1).type !== 'turn.completed') return 'contradictory'
  return null
}

// One attempt's record, from the exit status and host stdout only: outcome 'error' unless the host ran to a normal end,
// else 'load' or 'quiet'; the observed load; the integer exit status; a fixed failure category; the validated cost.
function record(host, status, text, processError = false) {
  const events = jsonLines(text)
  const observed = loadObserved(host, events)
  // A broken stream must still stop spending when the host also failed to exit cleanly.
  const stream = failureOf(host, events)
  const broken = stream === 'contradictory' || stream === 'unrecognized'
  const failure = !broken && (processError || status !== 0) ? 'status' : stream
  const cost = host === 'claude' ? eventCost(events) ?? null : null
  return { outcome: failure ? 'error' : observed ? 'load' : 'quiet', loaded: observed,
    exit: Number.isInteger(status) ? status : null, failure, cost }
}
const classify = (host, status, text) => record(host, status, text).outcome

// A record is created exclusively, so a prior one is never rewritten; assertFresh checks a whole plan before any host call.
function saveAttempt(file, host, status, text, processError) {
  const rec = record(host, status, text, processError)
  fs.writeFileSync(file, JSON.stringify(rec) + '\n', { flag: 'wx' })
  return rec
}
function assertFresh(files) {
  const taken = files.filter(f => fs.existsSync(f))
  if (taken.length) throw new Error('destination already exists: ' + taken.map(f => path.basename(f)).join(', '))
}

const RUN_TIMEOUT_MS = 10 * 60 * 1000
// --max-budget-usd stops a Claude Code run past this threshold, but the host can end a run above it, so a run starts
// only while the threshold and the costliest run so far both still fit under --max-cost; a total above it is reported.
const RUN_BUDGET_USD = 0.4
const mayRun = (cost, maxCost, costliest = 0) => cost + Math.max(RUN_BUDGET_USD, costliest) <= maxCost

// Loads over all attempts, so an error lowers the shown rate.
const cell = c => `${c.load}/${c.load + c.quiet + c.error}${c.error ? ` (${c.error} errors)` : ''}`

const OPTIONS = ['host', 'out', 'plugin-dir', 'runs', 'max-cost', 'model', 'only', 'arms']
function parseArgs(argv) {
  const a = {}
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i]
    if (k === '--help' || k === '-h') a.help = true
    else if (k.startsWith('--') && OPTIONS.includes(k.slice(2)) && i + 1 < argv.length) a[k.slice(2)] = argv[++i]
    else throw new Error(`unknown or incomplete argument: ${k}`)
  }
  if (a.help) return a
  if (!['claude', 'codex'].includes(a.host) || !a.out || (a.host === 'claude' && !a['plugin-dir']) ||
    (a.host === 'codex' && !a.arms)) throw new Error(USAGE)
  const supported = a.host === 'claude' ? ['claude-sonnet-5-6', 'claude-opus-5-6'] : ['gpt-6.2-sol']
  if (a.model !== undefined && !supported.includes(a.model)) throw new Error('unsupported main model')
  a.runs = a.runs === undefined ? (a.host === 'claude' ? 5 : 3) : Number(a.runs)
  if (!Number.isInteger(a.runs) || a.runs < 0) throw new Error('--runs must be a whole number')
  a.maxCost = a['max-cost'] === undefined ? 8 : Number(a['max-cost'])
  if (!Number.isFinite(a.maxCost) || a.maxCost < 0) throw new Error('--max-cost must be a non-negative number of dollars')
  return a
}

// The requests --only names, in its order; every request without it. An unknown id throws before any host runs.
function selectRequests(all, only) {
  const ids = only === undefined ? Object.keys(all) : only.split(',')
  const unknown = ids.filter(id => !Object.hasOwn(all, id))
  if (!ids.length || unknown.length) throw new Error(`--only names no request: ${unknown.join(',') || '(empty)'}`)
  return Object.fromEntries(ids.map(id => [id, all[id]]))
}

// Windows installs may expose a host only as a .cmd shim, which runs through the shell; arguments hold no quotes.
function resolveHost(host) {
  if (process.platform !== 'win32') return { cmd: host, shell: false }
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean)
  for (const ext of ['.exe', '.cmd'])
    for (const d of dirs)
      if (fs.existsSync(path.join(d, host + ext))) return { cmd: host + ext, shell: ext === '.cmd' }
  return { cmd: host, shell: false }
}
const quote = (args, shell) => shell ? args.map(s => /[\s&|<>^()]/.test(s) ? `"${s}"` : s) : args

function copyTree(from, to) {
  for (const name of fs.readdirSync(from)) {
    const s = path.join(from, name)
    if (fs.statSync(s).isDirectory()) copyTree(s, path.join(to, name))
    else {
      fs.mkdirSync(to, { recursive: true })
      fs.copyFileSync(s, path.join(to, name))
    }
  }
}

// Instruction files are stored under other names so they never load in sessions working in this repository.
function buildArm(root, arm) {
  const dir = path.join(root, arm)
  copyTree(path.join(HERE, 'fixture'), dir)
  fs.renameSync(path.join(dir, `agents-${arm.toLowerCase()}.md`), path.join(dir, 'AGENTS.md'))
  fs.rmSync(path.join(dir, `agents-${arm === 'A' ? 'b' : 'a'}.md`))
  fs.renameSync(path.join(dir, 'claude-import.md'), path.join(dir, 'CLAUDE.md'))
  // Inherited Git variables (GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE ...) would point git at another repository.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)))
  Object.assign(env, { GIT_AUTHOR_DATE: '2026-12-10T00:00:00Z', GIT_COMMITTER_DATE: '2026-12-10T00:00:00Z' })
  const git = args => {
    const r = spawnSync('git', ['-c', 'user.name=routing-check', '-c', 'user.email=routing-check@example.invalid',
      '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', '-c', 'core.fsmonitor=false', ...args],
      { cwd: dir, env, encoding: 'utf8' })
    if (r.status !== 0) throw new Error(`git ${args[0]} failed in arm ${arm}: ${r.stderr}`)
  }
  git(['init', '-q', '-b', 'main'])
  git(['add', '-A'])
  git(['commit', '-q', '-m', 'csvkit-lite with the csv-export change documents'])
  return dir
}

// Codex ran no startup delivery in an untrusted folder, so its arms live in fixed folders the owner trusted once. A folder
// found there is never reused or removed; each one this run makes goes into owned for cleanup.
function codexArms(dir, owned) {
  const root = path.resolve(dir)
  for (const arm of ['A', 'B']) {
    const p = path.join(root, arm)
    let found = true
    try { fs.lstatSync(p) } catch (e) { if (e.code !== 'ENOENT') throw e; found = false }
    if (found) throw new Error(`${p} exists; remove it after checking it is an earlier routing arm`)
  }
  fs.mkdirSync(root, { recursive: true })
  for (const arm of ['A', 'B']) {
    const p = path.join(root, arm)
    fs.mkdirSync(p)
    owned.push(p)
  }
  return root
}

const readTools = ['Skill', 'Read', 'Glob', 'Grep']
function hostArgs(host, a, dir) {
  if (host === 'claude')
    return ['-p', '--output-format', 'stream-json', '--verbose', '--model', a.model || 'claude-sonnet-5-6',
      '--setting-sources', 'project', '--plugin-dir', path.resolve(a['plugin-dir']), '--strict-mcp-config',
      '--no-session-persistence', '--max-turns', '6', '--max-budget-usd', String(RUN_BUDGET_USD),
      '--tools', readTools.join(','), '--allowedTools', ...readTools,
      '--disallowedTools', 'Bash', 'Edit', 'Write', 'NotebookEdit', 'WebFetch', 'WebSearch', 'Agent', 'Task', 'TodoWrite',
      'ToolSearch']
  return ['exec', '--sandbox', 'read-only', '--ephemeral', '--json',
    ...(a.model ? ['-m', a.model] : []), '-C', dir, '-']
}

// Returns the exit code: 0 when every run ended normally, 1 when any run errored or the cost stop ended the check.
function main(argv, runHost) {
  const a = parseArgs(argv)
  if (a.help) { console.log(USAGE); return 0 }
  const host = a.host
  const bin = resolveHost(host)
  const requests = selectRequests(JSON.parse(fs.readFileSync(path.join(HERE, 'requests.json'), 'utf8')), a.only)
  const out = path.resolve(a.out)
  const file = (arm, id, i) => path.join(out, `${host}-${arm}-${id}-${i}.jsonl`)
  const summaryFile = path.join(out, `${host}-summary.json`)
  assertFresh([summaryFile])
  for (let i = 1; i <= a.runs; i++)
    for (const id of Object.keys(requests)) assertFresh([file('A', id, i), file('B', id, i)])
  const owned = []
  let root
  try {
    root = host === 'codex' ? codexArms(a.arms, owned) : fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-routing-'))
    fs.mkdirSync(out, { recursive: true })
    // Cleanup removes the Codex arms, so records inside one would be lost; real paths see through links and case.
    const real = p => fs.realpathSync.native(p)
    const within = (p, d) => { const r = path.relative(d, p); return r === '' || !(r === '..' || r.startsWith('..' + path.sep) || path.isAbsolute(r)) }
    if (owned.some(d => within(real(out), real(d)))) throw new Error('--out must not be inside the Codex arm folders')
    const dirs = { A: buildArm(root, 'A'), B: buildArm(root, 'B') }
    const tally = {}
    let cost = 0
    let costliest = 0
    let stopped = false
    let errors = 0
    run: for (let i = 1; i <= a.runs; i++)
      for (const [id, r] of Object.entries(requests))
        for (const arm of ['A', 'B']) {
          if (host === 'claude' && !mayRun(cost, a.maxCost, costliest)) {
            console.log(`stopped: cost ${cost.toFixed(2)} plus one more run could pass ${a.maxCost}`)
            stopped = true
            break run
          }
          const p = runHost(bin.cmd, quote(hostArgs(host, a, dirs[arm]), bin.shell), { cwd: dirs[arm], input: r.prompt,
            encoding: 'utf8', shell: bin.shell, maxBuffer: 64 * 1024 * 1024, timeout: RUN_TIMEOUT_MS, killSignal: 'SIGKILL' })
          // Only stdout is classified and nothing of it is kept but the record.
          const { outcome, failure, cost: spent } = saveAttempt(file(arm, id, i), host, p.status, p.stdout || '', !!p.error)
          // Count every valid recorded cost, failed runs included; a Claude Code run without one cannot be limited.
          if (spent !== null) { cost += spent; costliest = Math.max(costliest, spent) }
          const t = ((tally[id] ||= { expect: r.expect, A: { load: 0, quiet: 0, error: 0 }, B: { load: 0, quiet: 0, error: 0 } })[arm])
          t[outcome]++
          console.log(`${i} ${arm} ${id} exit ${p.status} ${outcome}${failure ? ' ' + failure : ''}`)
          if (outcome === 'error') errors++
          if (host === 'claude' && (spent === null || failure === 'contradictory' || failure === 'unrecognized' || p.error)) {
            console.log('stopped: incomplete or conflicting Claude Code evidence, spend is unresolved')
            stopped = true
            break run
          }
        }
    if (host === 'claude' && cost > a.maxCost) console.log(`over: cost ${cost.toFixed(2)} passed ${a.maxCost}`)
    const summary = { host, runs: a.runs, cost: host === 'claude' ? Number(cost.toFixed(2)) : null, errors, stopped,
      requests: tally }
    fs.writeFileSync(summaryFile, JSON.stringify(summary, null, 2) + '\n', { flag: 'wx' })
    for (const [id, t] of Object.entries(tally))
      console.log(`${id.padEnd(12)} expect ${t.expect.padEnd(5)}  A ${cell(t.A)}  B ${cell(t.B)}`)
    return errors || stopped ? 1 : 0
  } finally {
    if (host === 'codex') for (const p of owned) fs.rmSync(p, { recursive: true, force: true })
    else if (root) fs.rmSync(root, { recursive: true, force: true })
  }
}

module.exports = { main, loaded, classify, record, saveAttempt, assertFresh, FAILURES, parseArgs, recordedCost, cell, selectRequests, buildArm, codexArms, mayRun, resolveHost, quote, hostArgs, RUN_TIMEOUT_MS, RUN_BUDGET_USD }
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2), spawnSync) } catch (e) { console.error(e.message); process.exitCode = 2 }
}
