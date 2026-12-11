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
  --plugin-dir <path>  devflow source for Claude Code (required with --host claude); Codex tests the installed plugin
  --runs <n>           runs per request and arm (default: 5 for claude, 3 for codex)
  --max-cost <usd>     stop before a Claude Code run that could take the recorded cost past this (default 8)
  --model <id>         model for Claude Code (default claude-sonnet-5-5); for Codex, overrides the configured model
  --only <ids>         comma-separated request ids to run (default: every request)`

// Host events: JSON objects with a string type; other lines, including bare JSON values, are not events.
const jsonLines = text => text.split(/\r?\n/).flatMap(l => {
  try {
    const e = JSON.parse(l)
    return e && typeof e === 'object' && !Array.isArray(e) && typeof e.type === 'string' ? [e] : []
  } catch { return [] }
})

// A load is a Skill call for devflow:devflow (Claude Code), or a command that succeeded in reading
// skills/devflow/SKILL.md, its output showing the entry's name line (Codex).
function loaded(host, text) {
  const events = jsonLines(text)
  if (host === 'claude')
    return events.some(e => (Array.isArray(e.message?.content) ? e.message.content : []).some(b =>
      b && b.type === 'tool_use' && b.name === 'Skill' && b.input?.skill === 'devflow:devflow'))
  return events.some(e => e.type === 'item.completed' && e.item?.type === 'command_execution' &&
    e.item.exit_code === 0 && /skills[\\/]+devflow[\\/]+skill\.md/i.test(e.item.command || '') &&
    /name:\s*devflow\s*$/m.test(e.item.aggregated_output || ''))
}

// The cost a Claude Code run recorded, failed runs included, or undefined when it recorded none.
function recordedCost(text) {
  const r = jsonLines(text).filter(e => e.type === 'result' && typeof e.total_cost_usd === 'number').pop()
  return r ? r.total_cost_usd : undefined
}

// One run's outcome: 'error' when the host did not run to a normal end, else 'load' or 'quiet'.
function classify(host, status, text) {
  if (status !== 0) return 'error'
  if (host === 'claude' && recordedCost(text) === undefined) return 'error'
  // A Codex run that printed no JSON event at all did not run; it must not pass as quiet.
  if (host === 'codex' && jsonLines(text).length === 0) return 'error'
  return loaded(host, text) ? 'load' : 'quiet'
}

const RUN_TIMEOUT_MS = 10 * 60 * 1000
// --max-budget-usd stops a Claude Code run past this threshold, but the host can end a run above it, so a run starts
// only while the threshold and the costliest run so far both still fit under --max-cost; a total above it is reported.
const RUN_BUDGET_USD = 0.4
const mayRun = (cost, maxCost, costliest = 0) => cost + Math.max(RUN_BUDGET_USD, costliest) <= maxCost

// Loads over all attempts, so an error lowers the shown rate.
const cell = c => `${c.load}/${c.load + c.quiet + c.error}${c.error ? ` (${c.error} errors)` : ''}`

const OPTIONS = ['host', 'out', 'plugin-dir', 'runs', 'max-cost', 'model', 'only']
function parseArgs(argv) {
  const a = {}
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i]
    if (k === '--help' || k === '-h') a.help = true
    else if (k.startsWith('--') && OPTIONS.includes(k.slice(2)) && i + 1 < argv.length) a[k.slice(2)] = argv[++i]
    else throw new Error(`unknown or incomplete argument: ${k}`)
  }
  if (a.help) return a
  if (!['claude', 'codex'].includes(a.host) || !a.out || (a.host === 'claude' && !a['plugin-dir'])) throw new Error(USAGE)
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

function hostArgs(host, a, dir) {
  if (host === 'claude')
    return ['-p', '--output-format', 'stream-json', '--verbose', '--model', a.model || 'claude-sonnet-5-5',
      '--setting-sources', 'project', '--plugin-dir', path.resolve(a['plugin-dir']), '--strict-mcp-config',
      '--no-session-persistence', '--max-turns', '6', '--max-budget-usd', String(RUN_BUDGET_USD),
      '--allowedTools', 'Skill', 'Read', 'Glob', 'Grep',
      '--disallowedTools', 'Bash', 'Edit', 'Write', 'NotebookEdit', 'WebFetch', 'WebSearch', 'Agent', 'Task', 'TodoWrite',
      'ToolSearch']
  return ['exec', '--sandbox', 'read-only', '--ephemeral', '--disable', 'hooks', '--json',
    ...(a.model ? ['-m', a.model] : []), '-C', dir, '-']
}

// Returns the exit code: 0 when every run ended normally, 1 when any run errored or the cost stop ended the check.
function main() {
  const a = parseArgs(process.argv.slice(2))
  if (a.help) { console.log(USAGE); return 0 }
  const host = a.host
  const bin = resolveHost(host)
  const requests = selectRequests(JSON.parse(fs.readFileSync(path.join(HERE, 'requests.json'), 'utf8')), a.only)
  const out = path.resolve(a.out)
  fs.mkdirSync(out, { recursive: true })
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-routing-'))
  try {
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
          const p = spawnSync(bin.cmd, quote(hostArgs(host, a, dirs[arm]), bin.shell), { cwd: dirs[arm], input: r.prompt,
            encoding: 'utf8', shell: bin.shell, maxBuffer: 64 * 1024 * 1024, timeout: RUN_TIMEOUT_MS, killSignal: 'SIGKILL' })
          const text = (p.stdout || '') + (p.stderr || '') + (p.error ? `\n${p.error.message}\n` : '')
          fs.writeFileSync(path.join(out, `${host}-${arm}-${id}-${i}.jsonl`), text)
          const outcome = classify(host, p.status, text)
          // Count every recorded cost, failed runs included; a Claude Code run without one cannot be limited.
          const spent = recordedCost(text)
          if (spent !== undefined) { cost += spent; costliest = Math.max(costliest, spent) }
          const t = ((tally[id] ||= { expect: r.expect, A: { load: 0, quiet: 0, error: 0 }, B: { load: 0, quiet: 0, error: 0 } })[arm])
          t[outcome]++
          console.log(`${i} ${arm} ${id} exit ${p.status} ${outcome}`)
          if (outcome === 'error') errors++
          if (host === 'claude' && spent === undefined) {
            console.log('stopped: a Claude Code run recorded no cost')
            stopped = true
            break run
          }
        }
    if (host === 'claude' && cost > a.maxCost) console.log(`over: cost ${cost.toFixed(2)} passed ${a.maxCost}`)
    const summary = { host, runs: a.runs, cost: host === 'claude' ? Number(cost.toFixed(2)) : null, errors, stopped,
      requests: tally }
    fs.writeFileSync(path.join(out, `${host}-summary.json`), JSON.stringify(summary, null, 2) + '\n')
    for (const [id, t] of Object.entries(tally))
      console.log(`${id.padEnd(12)} expect ${t.expect.padEnd(5)}  A ${cell(t.A)}  B ${cell(t.B)}`)
    return errors || stopped ? 1 : 0
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
}

module.exports = { loaded, classify, parseArgs, recordedCost, cell, selectRequests, buildArm, mayRun, RUN_TIMEOUT_MS, RUN_BUDGET_USD }
if (require.main === module) {
  try { process.exitCode = main() } catch (e) { console.error(e.message); process.exitCode = 2 }
}
