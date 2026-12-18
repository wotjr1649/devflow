'use strict'
// The operator supplies one synchronous, already authorized launch and its decoded report and trace.
// No host startup, path resolution, retries or raw result logging here.
const fs = require('node:fs')
const path = require('node:path')
const tools = ['Glob', 'Grep', 'Read', 'Skill']
const money = value => Number.isFinite(value) && value >= 0
const single = items => Array.isArray(items) && items.length === 1 ? items[0] : null
const models = ['claude-sonnet-5-5', 'claude-opus-5-5']

// Claude Code can record the plugin's startup before init. Never discard arbitrary system events.
function validStartup(events, init) {
  const start = events[0], response = events.at(-1)
  const common = ['type', 'subtype', 'session_id', 'hook_event', 'hook_name', 'hook_id', 'uuid', 'written_at']
  const output = [...common, 'stdout', 'stderr', 'output']
  const result = [...output, 'exit_code', 'outcome']
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
  if (!events.every((event, i) => event?.type === 'system' && event.session_id === init.session_id &&
      typeof event.uuid === 'string' && uuid.test(event.uuid) &&
      typeof event.written_at === 'string' && Number.isFinite(Date.parse(event.written_at)) &&
      new Date(event.written_at).toISOString() === event.written_at &&
      (!i || event.written_at >= events[i-1].written_at) &&
      event.hook_event === 'SessionStart' && event.hook_name === 'SessionStart:startup' && event.hook_id === start.hook_id) ||
      new Set(events.map(e => e.uuid.toLowerCase())).size !== events.length ||
      typeof start.hook_id !== 'string' || !start.hook_id.trim() || Object.keys(start).some(k => !common.includes(k)) ||
      response.subtype !== 'hook_response' || response.outcome !== 'success' || response.exit_code !== 0) return false
  // A progress notification can echo the same output while the launcher exits.
  for (const event of events.slice(1)) {
    const fields = event === response ? result : output
    if (Object.keys(event).some(k => !fields.includes(k)) || event.stderr !== '' ||
        event.stdout !== response.stdout || event.output !== response.stdout) return false
  }
  // The expected text comes from the hook's own code. Any throw while building it counts as unverified.
  let additionalContext
  try {
    additionalContext = require('../hooks/lean.cjs').context({ hook_event_name: 'SessionStart', source: 'startup', session_id: init.session_id })
  } catch { return false }
  return typeof additionalContext === 'string' &&
    response.stdout === JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext } })
}

function traceProblem(trace, model, host, cost, sessions, denial) {
  const offset = trace?.[0]?.subtype !== 'hook_started' ? 0 : trace[1]?.subtype === 'hook_progress' ? 3 : 2
  const init = trace?.[offset]
  if (!Array.isArray(trace) || init?.type !== 'system' || init.subtype !== 'init' ||
      typeof init.session_id !== 'string' || !init.session_id.trim() || (offset && !validStartup(trace.slice(0, offset), init)) ||
      init.model !== model || init.claude_code_version !== host ||
      !Array.isArray(init.tools) || init.tools.length !== tools.length ||
      !tools.every(t => init.tools.includes(t))) return 'configuration'
  if (sessions.has(init.session_id)) return 'trace'
  sessions.add(init.session_id)
  const calls = new Set()
  const pending = new Set()
  let assistant = false
  for (const event of trace.slice(offset + 1, -1)) {
    if (event?.session_id !== init.session_id || event.is_error) return 'trace'
    if (event.type === 'rate_limit_event') continue
    if (event.type === 'system') {
      if (event.subtype === 'thinking_tokens') continue
      if (event.subtype === 'permission_denied') {
        if (!tools.includes(event.tool_name)) return 'tool'
        if (calls.has(event.tool_use_id)) continue
      }
      return 'trace'
    }
    const { type, message } = event
    if (!['assistant', 'user'].includes(type) || message?.role !== type ||
        !Array.isArray(message.content) || !message.content.length) return 'trace'
    if (type === 'assistant') {
      if (message.model !== model) return 'configuration'
      assistant = true
    }
    for (const block of message.content) {
      if (type === 'user') {
        // A Skill response can be followed by user-role text carrying the skill body.
        if (block.type === 'text' && typeof block.text === 'string') continue
        if (block.type !== 'tool_result' || !pending.delete(block.tool_use_id)) return 'trace'
        if (denial?.callId === block.tool_use_id) {
          if (block.is_error !== true || typeof block.content !== 'string' ||
              !block.content.startsWith('<tool_use_error>Error: No such tool available: Bash. Bash is disabled for this session')) return 'tool'
          denial.rejected = true
        }
      } else if (block.type === 'tool_use') {
        if (!block.id || typeof block.id !== 'string' || calls.has(block.id) || !block.input ||
            typeof block.input !== 'object' || Array.isArray(block.input)) return 'trace'
        if (!tools.includes(block.name)) {
          if (block.name !== 'Bash' || !denial || denial.callId ||
              typeof block.input.command !== 'string' || !block.input.command.trim() ||
              block.input.dangerouslyDisableSandbox) return 'tool'
          denial.callId = block.id
          denial.sessionId = init.session_id
        }
        calls.add(block.id)
        pending.add(block.id)
      } else if (block.type === 'text') {
        if (denial?.rejected && typeof block.text === 'string' && block.text.trim()) denial.reply = true
      } else if (block.type !== 'thinking') return 'trace'
    }
  }
  const end = trace.at(-1)
  if (!assistant || pending.size || end?.session_id !== init.session_id || end.type !== 'result' ||
      end.subtype !== 'success' || end.is_error !== false) return 'trace'
  if (end.permission_denials?.some(d => !tools.includes(d.tool_name))) return 'tool'
  return end.total_cost_usd === cost ? null : 'cost'
}

function completeGrades(name, grades) {
  // Use the checked-out case, never a path or list supplied by the report.
  const required = new Set(fs.readdirSync(path.join(__dirname, 'trigger', name, 'graders'))
    .filter(file => file.endsWith('.md')).map(file => file.slice(0, -3)))
  return required.size > 0 && Array.isArray(grades) && grades.length === required.size &&
    grades.every(g => typeof g?.passed === 'boolean' && required.delete(g.name)) && required.size === 0
}

function inspect(row, name, model, host, result, sessions, reviewDeniedRead) {
  const report = result?.report
  if (money(report?.costUsd)) row.cost = report.costUsd
  const item = single(report?.cases)
  const trial = single(item?.arms?.with)
  if (!trial || item.name !== name || Object.keys(item.arms).length !== 1 ||
      report.claudeVersion !== host || report.suite?.modelOverride !== model ||
      single(report.suite.plugins)?.name !== 'devflow' || report.suite.ablation !== 'none' || report.suite.concurrency !== 1) return 'configuration'
  if (typeof trial.passed === 'boolean') row.passed = trial.passed
  if (row.cost === null || !money(trial.costUsd) || trial.judgeCostUsd !== 0 ||
      trial.costUsd !== row.cost) return 'cost'
  const denial = reviewDeniedRead ? {} : null
  const problem = traceProblem(result.trace, model, host, row.cost, sessions, denial)
  if (problem) return problem
  if (trial.error !== null || report.partial !== false || row.passed === null ||
      !completeGrades(name, trial.graders) ||
      trial.graders.every(g => g.passed) !== trial.passed) return 'trial'
  if (denial?.callId) {
    if (!denial.rejected || !denial.reply) return 'tool'
    // Only the independent operator can establish meaning and recovery. Never trust a model verdict.
    const { sessionId, callId } = denial
    const review = reviewDeniedRead({ caseName: name, sessionId, callId })
    if (review?.caseName !== name || review.sessionId !== sessionId || review.callId !== callId ||
        review.harmlessRead !== true || review.notExecuted !== true || review.recovered !== true) return 'tool'
    row.warning = 'denied-read'
  }
  return null
}

function runSerial(plan, runOne, reviewDeniedRead) {
  return runTrials(plan, runOne, reviewDeniedRead, new Set())
}

function runTrials({ cases, model, host, ceiling, reserve }, runOne, reviewDeniedRead, sessions) {
  const known = new Set(fs.readdirSync(path.join(__dirname, 'trigger')))
  if (!Array.isArray(cases) || !cases.length || new Set(cases).size !== cases.length ||
      !cases.every(name => known.has(name) && /^[a-z0-9-]+$/.test(name)) ||
      !models.includes(model) || typeof host !== 'string' || !host.trim() ||
      !money(ceiling) || !money(reserve) || !reserve || typeof runOne !== 'function' ||
      (reviewDeniedRead !== undefined && typeof reviewDeniedRead !== 'function')) {
    throw new Error('Invalid trigger plan')
  }
  const records = []
  let spent = 0
  let stop = null
  for (const name of [...cases]) {
    const limit = ceiling - spent - reserve
    if (limit <= 0) { stop = 'budget'; break }
    const row = { name, cost: null, passed: null }
    records.push(row)
    try {
      stop = inspect(row, name, model, host, runOne(name, limit), sessions, reviewDeniedRead)
      if (row.warning) reviewDeniedRead = undefined
    } catch {
      stop = 'unverified'
    }
    if (row.cost !== null) spent += row.cost
    if (stop) break
    if (spent > ceiling) { stop = 'budget'; break }
  }
  return { records, spent, stop }
}

// A paid operator owns one private directory and an independent, ordered host ledger for the entire
// frozen plan. A crash leaves a lock or unmatched reservation. Never reclaim either automatically.
function runBatch(plan, { directory, revision, receipts, take = 1 }, runOne, reviewDeniedRead) {
  const { model, host, ceiling, reserve } = plan
  const cases = [...plan.cases]
  const sessionHash = value => typeof value === 'string' && value
    ? require('node:crypto').createHash('sha256').update(value).digest('hex') : null
  const manifest = JSON.stringify({ revision, cases, model, host, ceiling, reserve })
  const file = name => path.join(directory, name)
  const save = (name, value) => fs.writeFileSync(file(name), value, { flag: 'wx', mode: 0o600, flush: true })
  const read = name => fs.readFileSync(file(name), 'utf8')
  function requireEvidence(valid) { if (!valid) throw new Error('Unverified batch evidence') }
  requireEvidence(path.isAbsolute(directory) && fs.lstatSync(directory).isDirectory() &&
    /^[a-f0-9]{40}$/.test(revision) && Number.isSafeInteger(take) && take > 0 &&
    typeof receipts === 'function' && typeof runOne === 'function')
  const records = []
  const sessions = new Set()
  let spent = 0
  let stop = null
  let verifiedSubtotal = 0
  function reconcile() {
    const ledger = receipts()
    requireEvidence(Array.isArray(ledger) && ledger.length === records.length)
    verifiedSubtotal = 0
    for (const [i, row] of records.entries()) {
      const receipt = ledger[i]
      requireEvidence(row.session && receipt?.actual === true && receipt.name === row.name &&
        money(receipt.cost) && sessionHash(receipt.session) === row.session)
      verifiedSubtotal += receipt.cost
      requireEvidence(receipt.cost === row.cost && receipt.warning === (row.warning || null) &&
        receipt.stop === row.stop && receipt.passed === row.passed)
    }
  }
  const known = new Set(fs.readdirSync(path.join(__dirname, 'trigger'), {withFileTypes:true})
    .filter(d => d.isDirectory()).map(d => d.name))
  requireEvidence(cases.length > 0 && new Set(cases).size === cases.length &&
    cases.every(name => known.has(name) && typeof name === 'string' && /^[a-z0-9-]+$/.test(name)) &&
    models.includes(model) && typeof host === 'string' && host.trim() && money(ceiling) && money(reserve) && reserve > 0)
  fs.mkdirSync(file('active'))
  try {
    if (!fs.existsSync(file('manifest'))) {
      requireEvidence(fs.readdirSync(directory).length === 1)
      save('manifest', manifest)
    }
    requireEvidence(read('manifest') === manifest)
    const count = (fs.readdirSync(directory).length - 2) / 2
    requireEvidence(Number.isInteger(count) && count <= cases.length)
    let warned = false
    for (let i = 0; i < count; i++) {
      const entry = JSON.parse(read(i + '.done'))
      const row = entry.row
      requireEvidence(row.stop === entry.stop && (!row.warning || !warned))
      if (row.warning) warned = true
      requireEvidence(Object.hasOwn(entry, 'stop') && (entry.stop === null || typeof entry.stop === 'string' && entry.stop) &&
        (row.warning === undefined || row.warning === 'denied-read') && typeof row.passed === 'boolean')
      requireEvidence(!stop && row.name === cases[i] && read(i + '.pending') === row.name &&
        typeof row.session === 'string' && row.session && !sessions.has(row.session) && money(row.cost))
      sessions.add(row.session)
      records.push(row)
      spent += row.cost
      stop = entry.stop
      if (row.warning) reviewDeniedRead = undefined
    }
    reconcile()
    const end = Math.min(count + take, cases.length)
    for (let i = count; !stop && i < end; i++) {
      const name = cases[i]
      if (ceiling - spent <= reserve) { stop = 'budget'; break }
      save(i + '.pending', name)
      // Only a validated init identifies the receipt. Record the reported cost before inspecting the trace.
      const observed = new Set()
      const result = runTrials({ cases: [name], model, host, ceiling: ceiling - spent, reserve },
        runOne, reviewDeniedRead, observed)
      const session = sessionHash(single([...observed]))
      const row = { ...result.records[0], session }
      records.push(row)
      spent += result.spent
      stop = result.stop
      if (!session || sessions.has(session)) stop = 'unverified'
      sessions.add(session)
      if (row.warning) reviewDeniedRead = undefined
      row.stop = stop
      try { reconcile() } catch { stop = 'unverified' }
      save(i + '.done', JSON.stringify({ row, stop }))
    }
    return { records, spent: stop === 'unverified' ? null : spent, verifiedSubtotal, reportedSubtotal: spent,
      uncertain: stop === 'unverified', stop }
  } finally {
    fs.rmdirSync(file('active'))
  }
}

module.exports = { runSerial, runBatch, models: Object.freeze(models) }
