'use strict'
// Stays in the default gate: it reads hooks/core.json, which the trigger driver takes as the expected startup text. The
// other serial trigger cases are in evals/tests/serial-trigger.test.js.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { runSerial, runBatch } = require('../evals/serial-trigger.cjs')
const { plan, sample, operator } = require('../evals/tests/serial-trigger-support.cjs')

test('one verified startup pair can precede init without masking a failed grade, tool attempt or bad evidence', t => {
  const root = path.resolve(__dirname, '..')
  const stdout = fs.readFileSync(path.join(root, 'hooks/core.json'), 'utf8')
  assert.ok(stdout)
  const current = { ...plan, host: '2.1.347' }
  const withHook = (name, tool, progress = false) => {
    const a = sample(name, tool)
    a.report.claudeVersion = a.trace[0].claude_code_version = current.host
    const hook = { type: 'system', session_id: name, hook_id: 'one', hook_event: 'SessionStart',
      hook_name: 'SessionStart:startup', written_at: '2026-12-15T00:00:00.000Z' }
    const output = { ...hook, output: stdout, stdout, stderr: '' }
    a.trace.unshift({ ...hook, subtype: 'hook_started', uuid: '00000000-0000-4000-8000-000000000001' },
      { ...output, subtype: 'hook_response', uuid: '00000000-0000-4000-8000-000000000002', exit_code: 0, outcome: 'success' })
    if (progress) a.trace.splice(1, 0, { ...output, subtype: 'hook_progress', uuid: '00000000-0000-4000-8000-000000000003' })
    return a
  }
  const good = runSerial(current, name => withHook(name, 'Read', name === current.cases[1]))
  assert.equal(good.stop, null)
  assert.deepEqual(good.records.map(row => row.passed), [false, false])
  assert.equal(good.spent, 0.25)
  for (const progress of [false, true])
    assert.equal(runSerial(current, name => withHook(name, 'Write', progress)).stop, 'tool')
  for (const change of [
    { subtype: 'permission_denied' }, { hook_id: 'different' }, { session_id: 'other' },
    { tool_name: 'Write' }, { exit_code: 1 }, { stderr: 'failed' }, { stdout: 'other' }, { output: '' },
    { uuid: '00000000-0000-4000-8000-000000000002' }, { written_at: '2026-12-15T00:00:01.000Z' }
  ]) {
    const result = runSerial(current, name => {
      const trial = withHook(name, 'Read', true)
      Object.assign(trial.trace[1], change)
      return trial
    })
    assert.equal(result.stop, 'configuration')
    assert.equal(result.records.length, 1)
  }
  for (const mismatch of [false, true]) {
    const { options, receipts } = operator()
    const paid = runBatch(current, options, name => {
      const trial = withHook(name)
      if (mismatch) trial.trace[0].session_id = 'wrong'
      receipts.push({ name, session: trial.trace[0].session_id, actual: true, cost: 0.125, passed: false,
        warning: null, stop: mismatch ? 'configuration' : null })
      return trial
    })
    assert.equal(paid.reportedSubtotal, 0.125)
    assert.equal(paid.verifiedSubtotal, mismatch ? 0 : 0.125)
    assert.equal(paid.spent, mismatch ? null : 0.125)
    assert.equal(paid.stop, mismatch ? 'unverified' : null)
  }
  // An unreadable delivery file counts as unverified (spec rule 6).
  for (const unavailable of ['hooks/core.json']) {
    const read = fs.readFileSync
    const blocked = t.mock.method(fs, 'readFileSync', (file, ...args) => {
      if (file === path.join(root, unavailable)) throw Error('unavailable')
      return read(file, ...args)
    })
    const { options } = operator()
    const unreadable = runBatch(current, options, name => withHook(name))
    blocked.mock.restore()
    assert.equal(unreadable.reportedSubtotal, 0.125, unavailable)
    assert.equal(unreadable.verifiedSubtotal, 0, unavailable)
    assert.equal(unreadable.spent, null, unavailable)
    assert.equal(unreadable.stop, 'unverified', unavailable)
  }
  for (const corrupt of [
    t => t.shift(), t => t.splice(1, 1), t => t.splice(2, 1), t => t.unshift(...t.slice(0, 2)),
    t => t.splice(1, 0, t[3]), t => t.push(t[1]), t => { t[0].type = 'assistant' },
    t => { t[0].hook_id = '' }, t => { t[1].hook_id = 'other' }, t => { t[1].session_id = 'other' },
    t => { t[0].session_id = 'other' }, t => { t[0].hook_event = 'PreToolUse' },
    t => { t[0].uuid = null }, t => { t[1].uuid = t[0].uuid }, t => { t[1].uuid = 'invalid' },
    t => { t[0].uuid = 'aaaaaaaa-0000-4000-8000-000000000001'; t[1].uuid = t[0].uuid.toUpperCase() },
    t => { t[0].written_at = {} }, t => { t[1].written_at = 'invalid' }, t => { delete t[1].written_at },
    t => { t[0].written_at = '2026-12-15T00:00:01.000Z' },
    t => { t[1].hook_name = 'SessionStart:compact' }, t => { t[1].subtype = 'permission_denied' },
    t => { t[0].exit_code = 1 }, t => { t[0].outcome = 'failed' }, t => { t[1].tool_name = 'Write' },
    t => { t[1].is_error = true }, t => { t[1].exit_code = 1 }, t => { t[1].outcome = 'failed' },
    t => { t[1].stderr = 'error' }, t => { t[1].output = '' }, t => { t[1].output = t[1].stdout = '{}' },
    t => { t[0].message = t[3].message }, t => { t[2].tools.push('Write') }, t => { t.at(-1).total_cost_usd = 0 }
  ]) {
    let calls = 0
    const result = runSerial(current, name => {
      calls++
      const a = withHook(name)
      corrupt(a.trace)
      return a
    })
    assert.ok(result.stop, String(corrupt))
    assert.equal(calls, 1)
    assert.equal(result.spent, 0.125)
  }
})
