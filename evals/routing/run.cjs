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
  --max-cost <usd>     stop before a Claude Code run once the recorded cost passes this (default 8)
  --model <id>         model for Claude Code (default claude-sonnet-5-5); for Codex, overrides the configured model`

const jsonLines = text => text.split(/\r?\n/).flatMap(l => { try { return [JSON.parse(l)] } catch { return [] } })

// A load is a Skill call for devflow:devflow (Claude Code) or a command that reads skills/devflow/SKILL.md (Codex).
function loaded(host, text) {
  const events = jsonLines(text)
  if (host === 'claude')
    return events.some(e => (e.message?.content || []).some(b =>
      b && b.type === 'tool_use' && b.name === 'Skill' && b.input?.skill === 'devflow:devflow'))
  return events.some(e => e.item?.type === 'command_execution' &&
    /skills[\\/]+devflow[\\/]+SKILL\.md/.test(e.item.command || ''))
}

function parseArgs(argv) {
  const a = {}
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i]
    if (k === '--help' || k === '-h') a.help = true
    else if (k.startsWith('--') && i + 1 < argv.length) a[k.slice(2)] = argv[++i]
    else throw new Error(`unknown argument: ${k}`)
  }
  return a
}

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
  const env = { ...process.env, GIT_AUTHOR_DATE: '2026-12-10T00:00:00Z', GIT_COMMITTER_DATE: '2026-12-10T00:00:00Z' }
  const git = args => {
    const r = spawnSync('git', ['-c', 'user.name=routing-check', '-c', 'user.email=routing-check@example.invalid',
      '-c', 'commit.gpgsign=false', ...args], { cwd: dir, env, encoding: 'utf8' })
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
      '--no-session-persistence', '--max-turns', '6', '--max-budget-usd', '0.4',
      '--allowedTools', 'Skill', 'Read', 'Glob', 'Grep',
      '--disallowedTools', 'Bash', 'Edit', 'Write', 'NotebookEdit', 'WebFetch', 'WebSearch', 'Agent', 'Task', 'TodoWrite',
      'ToolSearch']
  return ['exec', '--sandbox', 'read-only', '--ephemeral', '--disable', 'hooks', '--json',
    ...(a.model ? ['-m', a.model] : []), '-C', dir, '-']
}

function main() {
  const a = parseArgs(process.argv.slice(2))
  if (a.help) return console.log(USAGE)
  const host = a.host
  if (!['claude', 'codex'].includes(host) || !a.out || (host === 'claude' && !a['plugin-dir']))
    throw new Error(USAGE)
  const runs = Number(a.runs || (host === 'claude' ? 5 : 3))
  const maxCost = Number(a['max-cost'] || 8)
  const requests = JSON.parse(fs.readFileSync(path.join(HERE, 'requests.json'), 'utf8'))
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-routing-'))
  const dirs = { A: buildArm(root, 'A'), B: buildArm(root, 'B') }
  const out = path.resolve(a.out)
  fs.mkdirSync(out, { recursive: true })
  const tally = {}
  let cost = 0
  run: for (let i = 1; i <= runs; i++)
    for (const [id, r] of Object.entries(requests))
      for (const arm of ['A', 'B']) {
        if (host === 'claude' && cost > maxCost) { console.log(`stopped: cost ${cost.toFixed(2)} passed ${maxCost}`); break run }
        const p = spawnSync(host, hostArgs(host, a, dirs[arm]), { cwd: dirs[arm], input: r.prompt, encoding: 'utf8',
          maxBuffer: 64 * 1024 * 1024 })
        const text = (p.stdout || '') + (p.stderr || '')
        fs.writeFileSync(path.join(out, `${host}-${arm}-${id}-${i}.jsonl`), text)
        const result = jsonLines(text).filter(e => e.type === 'result').pop()
        if (result && typeof result.total_cost_usd === 'number') cost += result.total_cost_usd
        const t = ((tally[id] ||= { expect: r.expect, A: [0, 0], B: [0, 0] })[arm])
        t[1]++
        if (p.status === 0 && loaded(host, text)) t[0]++
        console.log(`${i} ${arm} ${id} exit ${p.status} ${loaded(host, text) ? 'load' : 'quiet'}`)
      }
  const summary = { host, runs, cost: host === 'claude' ? Number(cost.toFixed(2)) : null, requests: tally }
  fs.writeFileSync(path.join(out, `${host}-summary.json`), JSON.stringify(summary, null, 2) + '\n')
  for (const [id, t] of Object.entries(tally))
    console.log(`${id.padEnd(12)} expect ${t.expect.padEnd(5)}  A ${t.A[0]}/${t.A[1]}  B ${t.B[0]}/${t.B[1]}`)
  fs.rmSync(root, { recursive: true, force: true })
}

module.exports = { loaded }
if (require.main === module) {
  try { main() } catch (e) { console.error(e.message); process.exit(2) }
}
