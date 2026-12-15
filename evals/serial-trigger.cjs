'use strict'
// The operator supplies one synchronous, already authorized launch and its decoded report and trace.
// No host startup, path resolution, retries or raw result logging here.
const fs = require('node:fs')
const path = require('node:path')
const tools = ['Glob', 'Grep', 'Read', 'Skill']
const money = value => Number.isFinite(value) && value >= 0
const single = items => Array.isArray(items) && items.length === 1 ? items[0] : null
const models = ['claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-opus-5-5']

function traceProblem(trace, model, host, cost, sessions, denial) {
  const init = trace?.[0]
  if (!Array.isArray(trace) || init?.type !== 'system' || init.subtype !== 'init' ||
      typeof init.session_id !== 'string' || !init.session_id || init.model !== model ||
      init.claude_code_version !== host || !Array.isArray(init.tools) || init.tools.length !== tools.length ||
      !tools.every(t => init.tools.includes(t))) return 'configuration'
  if (sessions.has(init.session_id)) return 'trace'
  sessions.add(init.session_id)
  const calls = new Set()
  const pending = new Set()
  let assistant = false
  for (const event of trace.slice(1, -1)) {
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

function runSerial({ cases, model, host, ceiling, reserve }, runOne, reviewDeniedRead) {
  const known = new Set(fs.readdirSync(path.join(__dirname, 'trigger')))
  if (!Array.isArray(cases) || !cases.length || new Set(cases).size !== cases.length ||
      !cases.every(name => known.has(name) && /^[a-z0-9-]+$/.test(name)) ||
      !models.includes(model) || typeof host !== 'string' || !host.trim() ||
      !money(ceiling) || !money(reserve) || !reserve || typeof runOne !== 'function' ||
      (reviewDeniedRead !== undefined && typeof reviewDeniedRead !== 'function')) {
    throw new Error('Invalid trigger plan')
  }
  const records = []
  const sessions = new Set()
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

module.exports = { runSerial }
