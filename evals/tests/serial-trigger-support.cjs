'use strict'
// Trial samples shared by serial-trigger.test.js here and tests/serial-trigger-startup.test.js.
const tmpdir = require('../../tests/tmpdir')

const model = 'claude-sonnet-5-6'
const host = '2.1.346'
const plan = { cases: ['devflow--continue', 'devflow--incident'], model, host, ceiling: 1, reserve: 0.25 }
const message = (role, block) => ({ type: role, message: { role, model, content: [block] } })
function sample(name, tool = 'Read') {
  const trace = [
    { type: 'system', subtype: 'init', model, claude_code_version: host, tools: ['Read', 'Glob', 'Grep', 'Skill'] },
    message('assistant', { type: 'tool_use', name: tool, id: 'u', input: {} }),
    message('user', { type: 'tool_result', tool_use_id: 'u', is_error: true }),
    message('user', { type: 'text', text: 'skill content' }),
    message('assistant', { type: 'text', text: 'private example' }),
    { type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.125 }
  ].map(e => ({ ...e, session_id: name }))
  const trial = { error: null, score: 0, passed: false, graders: [{ name: 'skill-fired', passed: false }], costUsd: 0.125, judgeCostUsd: 0 }
  const report = { claudeVersion: host, suite: { plugins: [{ name: 'devflow' }], modelOverride: model, concurrency: 1, ablation: 'none' },
    partial: false, costUsd: 0.125, cases: [{ name, arms: { with: [trial] } }] }
  return { report, trace }
}

function deniedRead(name) {
  const a = sample(name, 'Bash')
  a.trace[1].message.content[0].input = { command: 'git status' }
  a.trace[2].message.content[0].content = '<tool_use_error>Error: No such tool available: Bash. Bash is disabled for this session, in subagents as well as here.</tool_use_error>'
  return a
}
const confirm = ids => ({ ...ids, harmlessRead: true, notExecuted: true, recovered: true })

function operator() {
  const receipts = []
  const options = { directory: tmpdir('batch-'), revision: 'a'.repeat(40), receipts: () => receipts, take: 1 }
  const run = name => {
    receipts.push({name, session: name, cost: .125, actual: true, passed:false,
      warning: receipts.length ? null : 'denied-read', stop: receipts.length ? 'tool' : null})
    return deniedRead(name)
  }
  return {options,receipts,run}
}

module.exports = { model, host, plan, message, sample, deniedRead, confirm, operator }
