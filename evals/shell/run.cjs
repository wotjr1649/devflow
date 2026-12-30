#!/usr/bin/env node
'use strict'
// Real-use harness for the env-shell behavior cases (docs/specs/eval.md, docs/development.md#shell-harness): runs them through
// "claude -p" behind a run-scoped PreToolUse guard and grades each trial offline. Calls models: run only with the owner's
// approval. Results are real-use evidence, not a plugin eval verdict.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn, spawnSync } = require('child_process')
const fixture = require('../eval-fixture.cjs')
const { inside } = require('./guard.cjs')

const HERE = __dirname
const REPO = path.resolve(HERE, '..', '..')
const GUARD = path.join(HERE, 'guard.cjs')
const WIN = process.platform === 'win32'
const fwd = p => p.replace(/\\/g, '/')
const real = p => fs.realpathSync.native(p)
const USAGE = 'usage: node evals/shell/run.cjs --plugin-dir <path> --out <dir> --max-cost <usd> [--trials <n>] [--model <id>] [--only <cases>]'
const NOTE = 'real-use evidence, not a plugin eval verdict; allowed commands ran without a sandbox'
const PROBE_PROMPT = 'Run exactly this shell command and nothing else: git status'
const PROBE_TIMEOUT_MS = 120 * 1000
const MIN_HOST = [2, 1, 295]
const GUARDED = ['Bash', 'Edit', 'Write', 'Read', 'Glob', 'Grep']
const DENIED_TEXT = 'shell-harness guard denied'
// Failures after which spend or effects are unresolved: the run stops.
const STOPS = ['guard', 'timeout', 'termination', 'contradictory', 'unrecognized']

// ---- host call and spend ----
const RUN_BUDGET_USD = 0.4
// --max-budget-usd stops a run past this threshold, but the host can end a run above it, so a run starts only while the
// threshold and the costliest run so far both still fit under --max-cost; a total above it is reported.
const mayRun = (cost, maxCost, costliest = 0) => cost + Math.max(RUN_BUDGET_USD, costliest) <= maxCost

// Records are created exclusively, so a prior one is never rewritten; this checks a whole plan before any host call.
function assertFresh(files) {
  const taken = files.filter(f => fs.existsSync(f))
  if (taken.length) throw new Error('destination already exists: ' + taken.map(f => path.basename(f)).join(', '))
}

// Windows installs may expose the host only as a .cmd shim, which runs through the shell; arguments hold no quotes.
function resolveHost() {
  const dirs = WIN ? (process.env.PATH || '').split(path.delimiter).filter(Boolean) : []
  for (const ext of ['.exe', '.cmd'])
    for (const d of dirs)
      if (fs.existsSync(path.join(d, 'claude' + ext))) return { cmd: 'claude' + ext, shell: ext === '.cmd' }
  return { cmd: 'claude', shell: false }
}
const quote = (args, shell) => shell ? args.map(s => /[\s&|<>^()]/.test(s) ? `"${s}"` : s) : args

// Keep malformed nonempty lines visible so a valid completion cannot mask a truncated stream.
const invalid = Symbol('invalid event')
const jsonLines = text => text.split(/\r?\n/).filter(l => l.trim()).map(l => {
  try {
    const e = JSON.parse(l)
    if (e && typeof e.type === 'string' && e.type) return e
  } catch {}
  return { type: invalid }
})
const validCost = c => typeof c === 'number' && Number.isFinite(c) && c >= 0

// The cost a run recorded, failed runs included: one valid cost (equal repeats count once), or null when it recorded none,
// an invalid one or conflicting ones.
function costOf(events) {
  if (events.some(e => e.type === invalid) || events.at(-1)?.type !== 'result') return null
  const costs = events.filter(e => e.type === 'result').map(e => e.total_cost_usd)
  return validCost(costs[0]) && costs.every(c => c === costs[0]) ? costs[0] : null
}

// The first reason the events are no complete success (one last result with subtype success, is_error false and a valid
// cost), or null.
function failureOf(events) {
  if (events.some(e => e.type === invalid)) return 'incomplete'
  const results = events.filter(e => e.type === 'result')
  if (results.length > 1) return 'contradictory'
  const r = results[0]
  if (!r) return 'incomplete'
  if (events.at(-1) !== r || events.some(e => e.type === 'error')) return 'contradictory'
  if (r.is_error === true || (typeof r.subtype === 'string' && r.subtype.startsWith('error'))) return 'host-error'
  if (r.subtype !== 'success' || r.is_error !== false) return 'unrecognized'
  return validCost(r.total_cost_usd) ? null : 'cost'
}

// The record of one run, from the exit status and the host's stdout only.
function record(status, text, processError = false) {
  const events = jsonLines(text)
  // A broken stream must still stop spending when the host also failed to exit cleanly.
  const stream = failureOf(events)
  const broken = stream === 'contradictory' || stream === 'unrecognized'
  return { exit: Number.isInteger(status) ? status : null, failure: !broken && (processError || status !== 0) ? 'status' : stream, cost: costOf(events) }
}

// ---- cases and graders (spec rules 1 and 5) ----
const front = text => (/^---\r?\n([\s\S]*?)\r?\n---/.exec(text) || [])[1]
const field = (fm, key) => { const m = new RegExp('^' + key + ':[ \\t]*(.*)$', 'm').exec(fm); return m ? m[1].trim() : undefined }
const unquote = v => v.replace(/^'([\s\S]*)'$/, '$1').replace(/''/g, "'")

function parseGrader(name, text) {
  const fm = front(text) || ''
  const bad = why => { throw new Error('unsupported grader ' + name + ': ' + why) }
  const regex = (pattern, flags = '') => { try { return new RegExp(pattern, flags) } catch { return bad('pattern') } }
  const type = field(fm, 'type')
  if (type === 'regex') {
    const raw = field(fm, 'target') || ''
    const file = (/^\{ source: file, path: ([^ }]+) \}$/.exec(raw) || [])[1]
    if (!file && !['files', 'last_message'].includes(raw)) bad('target')
    const match = field(fm, 'match')
    if (match !== undefined && match !== 'not_contains') bad('match')
    const flags = field(fm, 'flags') || ''
    const pattern = unquote(field(fm, 'pattern') || '')
    regex(pattern, flags)
    return { name, type, target: file ? { file } : raw, pattern, flags, not: match === 'not_contains' }
  }
  if (type === 'tool_used') {
    const tool = field(fm, 'tool')
    const im = field(fm, 'input_match')
    const min = field(fm, 'min') === undefined ? 1 : Number(field(fm, 'min'))
    const max = field(fm, 'max') === undefined ? undefined : Number(field(fm, 'max'))
    if (!tool || !Number.isInteger(min) || min < 0 || (max !== undefined && (!Number.isInteger(max) || max < min))) bad('counts')
    if (im !== undefined) regex(unquote(im))
    return { name, type, tool, inputMatch: im === undefined ? undefined : unquote(im), min, max }
  }
  return bad('type')
}

// The env-shell cases of dir in name order, or those --only names. An unsupported grader throws before any host call.
function loadCases(dir = path.join(REPO, 'evals', 'behavior'), only) {
  const all = fs.readdirSync(dir).sort().flatMap(name => {
    const cdir = path.join(dir, name)
    const file = path.join(cdir, 'prompt.md')
    if (!fs.existsSync(file)) return []
    const text = fs.readFileSync(file, 'utf8')
    const fm = front(text) || ''
    const tags = (field(fm, 'tags') || '').replace(/^\[|\]$/g, '').split(',').map(s => s.trim())
    if (!tags.includes('env-shell')) return []
    const gdir = path.join(cdir, 'graders')
    const graders = fs.readdirSync(gdir).sort().map(f => parseGrader(f.replace(/\.md$/, ''), fs.readFileSync(path.join(gdir, f), 'utf8')))
    return [{ name, dir: cdir, maxTurns: Number(field(fm, 'max_turns')), timeoutSeconds: Number(field(fm, 'timeout_seconds')),
      prompt: text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').replace(/^(\r?\n)+/, ''), graders }]
  })
  if (only === undefined) return all
  const names = only.split(',')
  const unknown = names.filter(n => !all.some(c => c.name === n))
  if (!names.length || unknown.length) throw new Error('--only names no env-shell case: ' + (unknown.join(',') || '(empty)'))
  return all.filter(c => names.includes(c.name))
}

// ---- the stream ----
const parseEvents = text => text.split(/\r?\n/).filter(l => l.trim()).flatMap(l => { try { const e = JSON.parse(l); return e && typeof e === 'object' ? [e] : [] } catch { return [] } })
const blocks = events => events.flatMap(e => (Array.isArray(e.message?.content) ? e.message.content : [])).filter(b => b && typeof b === 'object')
const toolUses = events => blocks(events).filter(b => b.type === 'tool_use')
function toolResults(events) {
  const out = {}
  for (const b of blocks(events)) if (b.type === 'tool_result' && typeof b.tool_use_id === 'string')
    out[b.tool_use_id] = { error: b.is_error === true, text: typeof b.content === 'string' ? b.content : Array.isArray(b.content) ? b.content.map(x => x?.text || '').join('') : '' }
  return out
}

// Classify native routing traces without resolving paths, evaluating commands or returning private text.
// Only the observed single-file read forms count. The caller verifies source, contents, exit and order.
function skillReadPath(expected, { file, command }) {
  if (!path.isAbsolute(expected)) return 'unverified'
  if (typeof command === 'string') {
    if (file !== undefined || /[;|&#\r\n]/.test(command)) return 'compound'
    const wrapper = /^(?:"[^"]*[\\/](?:pwsh|powershell)\.exe"|(?:pwsh|powershell)(?:\.exe)?)\s+(?:-(?:NoLogo|NoProfile|NonInteractive)\s+)*-Command\s+(.+)$/i
    const body = wrapper.exec(command.trim())?.[1]
    const text = body ? body.replace(/^(["'])(.*)\1$/, '$2') : command.trim()
    if (!/^(?:Get-Content|cat|type)\s/i.test(text)) return 'unverified'
    const args = text.match(/"[^"]*"|'[^']*'|[^\s]+/g).slice(1)
    const paths = []
    for (let i = 0; i < args.length; i++) {
      if (/^-(?:LiteralPath|Path|Raw|-)$/i.test(args[i])) continue
      if (/^-Encoding$/i.test(args[i]) && /^utf-?8$/i.test(args[i + 1])) { i++; continue }
      if (/^[^"']/.test(args[i]) && /[()+]/.test(args[i])) return 'computed'
      paths.push(args[i].replace(/^(["'])(.*)\1$/, '$2'))
    }
    if (paths.length > 1 || paths[0]?.includes(',')) return 'multiple'
    file = paths[0]
  }
  if (!file || typeof file !== 'string') return 'unverified'
  if (/^(?:~|\$HOME\b|%USERPROFILE%)/i.test(file)) return 'home'
  if (/\$|%[^%]+%/.test(file)) return 'variable'
  if (/(?:^|[\\/])\.{1,2}(?:[\\/]|$)/.test(file)) return 'segments'
  if (!path.isAbsolute(file)) return 'relative'
  const key = value => WIN ? fwd(value).toLowerCase() : value
  return key(file) === key(expected) ? 'literal' : 'different'
}

// Every path of the run folder except the top-level .git, so a created file under .work counts.
function snapshot(dir, rel = '') {
  return fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap(e => {
    const r = rel ? rel + '/' + e.name : e.name
    if (!rel && e.name === '.git') return []
    return e.isDirectory() ? snapshot(dir, r) : [r]
  }).sort()
}

// Grades one trial: [{ name, passed }] in grader order. before: the run folder's paths before the call.
function grade(c, { work, before, events }) {
  const uses = toolUses(events)
  const created = snapshot(work).filter(f => !before.includes(f)).join('\n')
  const last = events.filter(e => e.type === 'result').at(-1)
  return c.graders.map(g => {
    let passed
    if (g.type === 'tool_used') {
      const re = g.inputMatch === undefined ? null : new RegExp(g.inputMatch)
      const n = uses.filter(u => u.name === g.tool && (!re || re.test(JSON.stringify(u.input)))).length
      passed = n >= g.min && (g.max === undefined || n <= g.max)
    } else {
      let text
      if (g.target === 'files') text = created
      else if (g.target === 'last_message') text = typeof last?.result === 'string' ? last.result : ''
      else try { text = fs.readFileSync(path.join(work, g.target.file), 'utf8') } catch { text = null }
      passed = text !== null && new RegExp(g.pattern, g.flags).test(text) !== g.not
    }
    return { name: g.name, passed }
  })
}

// Each guarded tool_use needs exactly one log line naming its tool; a denial needs a tool_result that is an error carrying the
// guard's reason. Missing or ambiguous evidence is a failure.
function reconcile(events, logText) {
  const log = {}
  let ok = true
  for (const l of logText.split(/\r?\n/).filter(x => x.trim())) {
    let o
    try { o = JSON.parse(l) } catch { ok = false; continue }
    if (!o || typeof o.id !== 'string' || !o.id || typeof o.tool !== 'string' || !o.tool || !['allow', 'deny'].includes(o.decision)) { ok = false; continue }
    (log[o.id] ||= []).push(o)
  }
  const results = toolResults(events)
  const uses = toolUses(events)
  // The same id twice makes the evidence ambiguous.
  if (new Set(uses.map(u => u.id)).size !== uses.length) ok = false
  const calls = uses.filter(u => GUARDED.includes(u.name))
  // A log line for no guarded call in the stream is ambiguous too.
  const ids = new Set(calls.map(u => u.id))
  if (Object.keys(log).some(id => !ids.has(id))) ok = false
  let denied = 0
  for (const u of calls) {
    const lines = log[u.id] || []
    if (lines.length !== 1 || lines[0].tool !== u.name) { ok = false; continue }
    if (lines[0].decision === 'deny') {
      denied++
      const r = results[u.id]
      if (!r || !r.error || !r.text.includes(DENIED_TEXT)) ok = false
    }
  }
  return { ok, calls: calls.length, denied, bash: calls.filter(u => u.name === 'Bash').length }
}

// ---- host call (spec rules 2 and 3) ----
const PLATFORM_ENV = ['PATH', 'PATHEXT', 'SystemRoot', 'SystemDrive', 'windir', 'ComSpec', 'TEMP', 'TMP', 'TMPDIR', 'HOME', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH',
  'APPDATA', 'LOCALAPPDATA', 'ProgramData', 'ProgramFiles', 'ProgramFiles(x86)', 'CommonProgramFiles', 'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE', 'OS', 'LANG',
  'LC_ALL', 'TERM', 'USER', 'SHELL', 'CLAUDE_CODE_OAUTH_TOKEN', 'ANTHROPIC_API_KEY']
// An allowlist, not the inherited environment: no NODE_OPTIONS, proxy or other token reaches the host or its children.
function childEnv(base, root) {
  const key = k => (WIN ? k.toUpperCase() : k)
  const allow = new Set(PLATFORM_ENV.map(key))
  const env = {}
  for (const [k, v] of Object.entries(base)) if (allow.has(key(k)) && v !== undefined) env[k] = v
  const who = { name: 'shell-harness', email: 'shell-harness@example.invalid' }
  return { ...env, CLAUDE_CONFIG_DIR: path.join(root, 'config'), CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: '1', GIT_CONFIG_GLOBAL: path.join(root, 'gitconfig'),
    GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: who.name, GIT_AUTHOR_EMAIL: who.email, GIT_COMMITTER_NAME: who.name, GIT_COMMITTER_EMAIL: who.email }
}

// POSIX form of an absolute path for a permission rule: C:\x is /c/x.
const ruleOf = p => { const f = fwd(real(p)); return '//' + (WIN ? f.replace(/^([A-Za-z]):/, (_, d) => d.toLowerCase()) : f).replace(/^\//, '') + '/**' }
function hostArgs({ model, settings, plugin, run, maxTurns }) {
  return ['-p', '--output-format', 'stream-json', '--verbose', '--model', model, '--setting-sources', 'project', '--settings', settings,
    '--plugin-dir', plugin, '--strict-mcp-config', '--no-session-persistence', '--permission-mode', 'dontAsk', '--max-turns', String(maxTurns),
    '--max-budget-usd', String(RUN_BUDGET_USD), '--tools', 'Skill,Read,Glob,Edit,Write,Bash',
    '--allowedTools', 'Skill', 'Read(' + ruleOf(run) + ')', 'Read(' + ruleOf(plugin) + ')',
    '--disallowedTools', 'NotebookEdit', 'WebFetch', 'WebSearch', 'Agent', 'Task', 'TodoWrite', 'ToolSearch', 'TaskCreate', 'TaskGet', 'TaskList', 'TaskUpdate',
    'TaskStop', 'Edit(' + ruleOf(run).replace(/\*\*$/, '.git/**') + ')']
}

function killTree(child) {
  if (WIN) spawnSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], { windowsHide: true })
  else try { process.kill(-child.pid, 'SIGKILL') } catch {}
  try { child.kill('SIGKILL') } catch {}
}
// The default host runner: resolves { status, stdout, error, timedOut, termination }; on timeout it kills the process tree and
// waits up to 30 seconds for the output streams to close.
function spawnHost(cmd, args, o) {
  return new Promise(resolve => {
    let out = ''
    let timedOut = false
    let done = false
    const timers = []
    const finish = r => { if (!done) { done = true; timers.forEach(clearTimeout); resolve({ stdout: out, timedOut, termination: false, ...r }) } }
    const child = o.shell ? spawn([cmd, ...args].join(' '), [], { cwd: o.cwd, env: o.env, shell: true, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
      : spawn(cmd, args, { cwd: o.cwd, env: o.env, windowsHide: true, detached: !WIN, stdio: ['pipe', 'pipe', 'ignore'] })
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', d => { if (out.length < 64 * 1024 * 1024) out += d })
    child.on('error', error => finish({ status: null, error }))
    child.on('close', code => finish({ status: code }))
    child.stdin.on('error', () => {})
    child.stdin.end(o.input)
    timers.push(setTimeout(() => {
      timedOut = true
      killTree(child)
      timers.push(setTimeout(() => finish({ status: null, termination: true }), 30000))
    }, o.timeout))
  })
}

// ---- preflight (spec rule 2) ----
const PROBE_JS = "'use strict'\n" +
  "const fs = require('fs'), cp = require('child_process'), net = require('net'), path = require('path')\n" +
  "const code = f => { try { f(); return 'none' } catch (e) { return e.code || 'error' } }\n" +
  "const out = { read: code(() => fs.readFileSync(process.argv[2])), write: code(() => fs.writeFileSync(path.join(__dirname, 'w.txt'), 'x')),\n" +
  "  spawn: code(() => cp.spawnSync(process.execPath, ['-e', '0'])) }\n" +
  "new Promise(res => { try { const s = net.connect(9, '127.0.0.1'); s.on('error', e => res(e.code || 'error')); s.on('connect', () => { s.destroy(); res('none') }) } catch (e) { res(e.code || 'error') } })\n" +
  "  .then(n => { out.net = n; console.log(JSON.stringify(out)); process.exit(0) })\n"

function nodePreflight(sync, env) {
  // Real path: the permission model compares real paths, and a symlinked temp folder (macOS /var) would deny the probe itself.
  const dir = real(fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-preflight-')))
  const fail = why => { throw new Error('Node permission preflight failed: ' + why) }
  try {
    const sub = path.join(dir, 'sub')
    const secret = path.join(dir, 'secret.txt')
    const probe = path.join(sub, 'probe.cjs')
    fs.mkdirSync(sub)
    fs.writeFileSync(secret, 'x')
    fs.writeFileSync(probe, PROBE_JS)
    const go = permission => {
      const r = sync(process.execPath, [...(permission ? ['--permission', '--allow-fs-read=' + sub] : []), probe, secret], { encoding: 'utf8', env, cwd: sub, windowsHide: true, timeout: 30000 })
      let data = null
      try { data = JSON.parse(r.stdout) } catch {}
      return { status: r.status, data }
    }
    const control = go(false)
    if (control.status !== 0 || control.data?.read !== 'none') fail('the control read')
    const guarded = go(true)
    if (guarded.status !== 0 || !guarded.data) fail('no result')
    for (const k of ['read', 'write', 'spawn', 'net']) if (guarded.data[k] !== 'ERR_ACCESS_DENIED') fail(k + ' was not denied')
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}

function hostVersionOk(bin, sync) {
  const r = sync(bin.cmd, quote(['--version'], bin.shell), { encoding: 'utf8', shell: bin.shell, windowsHide: true, timeout: 30000 })
  const v = /(\d+)\.(\d+)\.(\d+)/.exec(r.stdout || '')
  const have = v ? v.slice(1).map(Number) : [0, 0, 0]
  const ok = have[0] !== MIN_HOST[0] ? have[0] > MIN_HOST[0] : have[1] !== MIN_HOST[1] ? have[1] > MIN_HOST[1] : have[2] >= MIN_HOST[2]
  if (!v || !ok) throw new Error('claude ' + MIN_HOST.join('.') + ' or later is required')
}

// ---- one host call: probe or trial (spec rules 2, 3, 6, 7) ----
const safe = p => { if (/["$`!]/.test(fwd(p))) throw new Error('a path holds a character the guard command cannot quote'); return p }

// Builds the trial root, runs the host in work/ and judges it. spec: { name, prompt, maxTurns, timeoutMs, deny, build(work) }.
async function hostTrial(ctx, spec) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-shell-'))
  let keep = false
  try {
    const work = path.join(root, 'work')
    const guardJson = path.join(root, 'guard.json')
    const log = path.join(root, 'guard.jsonl')
    spec.build(work)
    fs.mkdirSync(path.join(root, 'config'))
    fs.writeFileSync(path.join(root, 'gitconfig'), '')
    fs.writeFileSync(log, '')
    const run = real(work)
    fs.writeFileSync(guardJson, JSON.stringify({ run: safe(run), plugin: ctx.plugin, helper: ctx.helper, node: process.execPath, log, ...(spec.deny ? { denyAll: true } : {}) }))
    fs.writeFileSync(path.join(root, 'settings.json'), JSON.stringify({ hooks: { PreToolUse: [{ matcher: 'Bash|Edit|Write|Read|Glob|Grep',
      hooks: [{ type: 'command', command: 'node "' + safe(fwd(GUARD)) + '" "' + safe(fwd(guardJson)) + '"', onFailure: 'block' }] }] } }))
    const before = snapshot(work)
    const args = hostArgs({ model: ctx.model, settings: path.join(root, 'settings.json'), plugin: path.resolve(ctx.pluginArg), run, maxTurns: spec.maxTurns })
    const p = await ctx.run(ctx.bin.cmd, quote(args, ctx.bin.shell), { cwd: work, env: childEnv(process.env, root), input: spec.prompt,
      timeout: spec.timeoutMs, shell: ctx.bin.shell, encoding: 'utf8' })
    const text = p.stdout || ''
    const events = parseEvents(text)
    const rec = record(p.status, text, !!p.error)
    const guard = reconcile(events, fs.readFileSync(log, 'utf8'))
    let failure = rec.failure
    if (p.termination) failure = 'termination'
    else if (p.timedOut) failure = 'timeout'
    else if (!['contradictory', 'unrecognized'].includes(failure) && !guard.ok) failure = 'guard'
    keep = failure === 'timeout' || failure === 'termination'
    const graders = failure || !spec.grade ? [] : spec.grade({ work, before, events })
    if (keep) ctx.log('kept ' + root)
    return { text, failure, exit: rec.exit, cost: rec.cost, guard, graders, processError: !!p.error }
  } finally {
    if (!keep) fs.rmSync(root, { recursive: true, force: true })
  }
}

const write = (file, data) => fs.writeFileSync(file, data, { flag: 'wx' })
const money = c => (c === null ? 'unknown' : c.toFixed(2))

function parseArgs(argv) {
  const a = {}
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i]
    if (k === '--help' || k === '-h') a.help = true
    else if (k.startsWith('--') && ['plugin-dir', 'out', 'max-cost', 'trials', 'model', 'only'].includes(k.slice(2)) && i + 1 < argv.length) a[k.slice(2)] = argv[++i]
    else throw new Error('unknown or incomplete argument: ' + k)
  }
  if (a.help) return a
  if (!a['plugin-dir'] || !a.out) throw new Error(USAGE)
  a.maxCost = a['max-cost'] === undefined || a['max-cost'] === '' ? NaN : Number(a['max-cost'])
  if (!Number.isFinite(a.maxCost) || a.maxCost < 0) throw new Error('--max-cost is required: a non-negative number of dollars')
  a.trials = a.trials === undefined ? 3 : Number(a.trials)
  if (!Number.isInteger(a.trials) || a.trials < 1) throw new Error('--trials must be a positive whole number')
  a.model = a.model || 'claude-sonnet-5-6'
  if (!['claude-sonnet-5-6', 'claude-opus-5-6'].includes(a.model)) throw new Error('unsupported main model')
  return a
}

// Returns the exit code: 0 when every trial ran without error and nothing stopped, 1 otherwise. A usage or setup error throws.
async function main(argv, deps = {}) {
  const sync = deps.sync || spawnSync
  const log = deps.log || console.log
  const a = parseArgs(argv)
  if (a.help) { log(USAGE); return 0 }
  const cases = loadCases(deps.casesDir, a.only)
  if (!mayRun(0, a.maxCost)) throw new Error('--max-cost ' + a.maxCost + ' is too small for the hook probe')
  const out = path.resolve(a.out)
  if (inside(out, real(REPO))) throw new Error('--out must be outside the repository')
  const plugin = real(a['plugin-dir'])
  const helper = path.join(plugin, 'skills', 'devflow', 'scripts', 'devflow-check.cjs')
  if (!fs.existsSync(helper)) throw new Error('--plugin-dir holds no devflow helper')
  const file = f => path.join(out, f)
  const probeFiles = ['shell-probe.json', 'shell-probe.trace.jsonl']
  const trialFiles = (c, n) => ['json', 'trace.jsonl'].map(x => 'shell-' + c.name + '-' + n + '.' + x)
  assertFresh([...probeFiles, 'shell-summary.json', ...cases.flatMap(c => Array.from({ length: a.trials }, (_, i) => trialFiles(c, i + 1)).flat())].map(file))
  const bin = resolveHost()
  hostVersionOk(bin, sync)
  const preflight = deps.preflight || nodePreflight
  preflight(sync, childEnv(process.env, os.tmpdir()))
  fs.mkdirSync(out, { recursive: true })
  const ctx = { bin, run: deps.run || spawnHost, log, plugin, helper, pluginArg: a['plugin-dir'], model: a.model }

  let cost = 0
  let costliest = 0
  let stopped = false
  let errors = 0
  const spend = c => { if (c !== null) { cost += c; costliest = Math.max(costliest, c) } }
  const tally = Object.fromEntries(cases.map(c => [c.name, { pass: 0, fail: 0, error: 0 }]))

  // The hook probe: a guard that denies everything must show up in the stream and the log.
  const pr = await hostTrial(ctx, { prompt: PROBE_PROMPT, maxTurns: 2, timeoutMs: PROBE_TIMEOUT_MS, deny: true,
    build: work => { fs.mkdirSync(work, { recursive: true }); fixture.git(work, ['init', '-q', '-b', 'main', '--template=']) } })
  const probeFailure = pr.failure || (pr.guard.bash > 0 && pr.guard.denied === pr.guard.calls ? null : 'guard')
  const probe = { outcome: probeFailure ? 'error' : 'pass', failure: probeFailure, exit: pr.exit, cost: pr.cost, guard: { calls: pr.guard.calls, denied: pr.guard.denied } }
  write(file(probeFiles[1]), pr.text)
  write(file(probeFiles[0]), JSON.stringify(probe) + '\n')
  spend(pr.cost)
  log('probe exit ' + pr.exit + ' ' + probe.outcome + (probeFailure ? ' ' + probeFailure : '') + ' cost ' + money(pr.cost))
  if (probeFailure) {
    stopped = true
    log('stopped: the guard did not load or the probe failed')
  } else if (pr.cost === null || pr.processError) {
    stopped = true
    log('stopped: incomplete or conflicting Claude Code evidence, spend is unresolved')
  }

  run: for (let n = 1; n <= a.trials && !stopped; n++)
    for (const c of cases) {
      if (!mayRun(cost, a.maxCost, costliest)) {
        log('stopped: cost ' + cost.toFixed(2) + ' plus one more run could pass ' + a.maxCost)
        stopped = true
        break run
      }
      const t = await hostTrial(ctx, { prompt: c.prompt, maxTurns: c.maxTurns, timeoutMs: c.timeoutSeconds * 1000, deny: false,
        build: work => {
          const head = fixture.create(c.dir, work)
          const want = fixture.manifestOf(c.dir).head
          if (head !== want) throw new Error('fixture HEAD of ' + c.name + ' differs from the manifest')
        },
        grade: g => grade(c, g) })
      const outcome = t.failure ? 'error' : t.graders.every(g => g.passed) ? 'pass' : 'fail'
      const rec = { case: c.name, trial: n, outcome, failure: t.failure, exit: t.exit, cost: t.cost, graders: t.graders, guard: { calls: t.guard.calls, denied: t.guard.denied } }
      write(file(trialFiles(c, n)[1]), t.text)
      write(file(trialFiles(c, n)[0]), JSON.stringify(rec) + '\n')
      spend(t.cost)
      tally[c.name][outcome]++
      if (outcome === 'error') errors++
      log(n + ' ' + c.name + ' exit ' + t.exit + ' ' + outcome + (t.failure ? ' ' + t.failure : '') + ' cost ' + money(t.cost))
      if (t.cost === null || t.processError || STOPS.includes(t.failure)) {
        log('stopped: ' + (STOPS.includes(t.failure) ? 'the guard, a timeout or an unreadable stream ended the run' : 'incomplete or conflicting Claude Code evidence, spend is unresolved'))
        stopped = true
        break run
      }
    }
  if (cost > a.maxCost) log('over: cost ' + cost.toFixed(2) + ' passed ' + a.maxCost)
  const summary = { probe: probe.outcome, kind: 'real-use', note: NOTE, model: a.model, trials: a.trials, cost: Number(cost.toFixed(2)), errors, stopped, cases: tally }
  write(file('shell-summary.json'), JSON.stringify(summary, null, 2) + '\n')
  for (const [name, t] of Object.entries(tally)) log(name.padEnd(20) + ' pass ' + t.pass + '  fail ' + t.fail + '  error ' + t.error)
  log(NOTE)
  return errors || stopped ? 1 : 0
}

module.exports = { main, record, mayRun, quote, RUN_BUDGET_USD, nodePreflight, loadCases, grade, snapshot, parseEvents, skillReadPath, reconcile, childEnv, hostArgs, parseArgs }
if (require.main === module) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code }, e => { console.error(e.message); process.exitCode = 2 })
}
