'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { runSerial } = require('../evals/serial-trigger.cjs')

const model = 'claude-sonnet-5-5'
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

test('serial trigger checks one literal case before another and preserves failed grades', () => {
  const calls = []
  const result = runSerial(plan, (name, limit) => {
    calls.push([name, limit])
    return sample(name)
  })
  assert.deepEqual(calls, [[plan.cases[0], 0.75], [plan.cases[1], 0.625]])
  assert.equal(result.stop, null)
  assert.equal(result.spent, 0.25)
  assert.deepEqual(result.records.map(r => r.passed), [false, false])
  assert.ok(!JSON.stringify(result).includes('private example'))
})

test('forbidden tool calls stop even on denial, before dispatching a later case', () => {
  for (const tool of ['Write', 'Edit', 'NotebookEdit', 'Bash', 'unknown']) for (const denied of [true, false]) {
    let count = 0
    const result = runSerial(plan, name => {
      count++
      const a = sample(name, tool)
      a.trace[2].message.content[0].is_error = denied
      return a
    })
    assert.equal(count, 1)
    assert.equal(result.stop, 'tool')
    assert.equal(result.spent, 0.125)
    assert.equal(result.records[0].passed, false)
  }
  const result = runSerial({ ...plan, cases: [...plan.cases, 'devflow--status'] },
    name => sample(name, name === plan.cases[1] ? 'Write' : 'Read'))
  assert.equal(result.records.length, 2)
  assert.equal(result.stop, 'tool')
})

test('the trigger driver rejects bad plans and stops at reserve without rounding up', () => {
  for (const override of [{ cases: ['*'] }, { cases: ['a', 'a'] }, { cases: [] }, { model: 'sonnet' },
    { cases: ['devflow--incident', 'devflow--incident'] }, { reserve: 0 }, { ceiling: Infinity }, { host: '' }]) {
    let started = false
    assert.throws(() => runSerial({ ...plan, ...override }, () => { started = true }))
    assert.equal(started, false)
  }
  const result = runSerial({ ...plan, ceiling: 0.375 }, name => sample(name))
  assert.equal(result.stop, 'budget')
  assert.equal(result.records.length, 1)
})

test('missing, conflicting or failed trigger evidence never advances or returns raw output', () => {
  const cases = [
    a => { a.report.suite.plugins[0].name = 'other' },
    a => { a.report.cases[0].arms.with[0].passed = true },
    a => { a.trace.at(-1).permission_denials = [{ tool_name: 'Write' }] },
    a => { a.trace[1].message.content[0].input = null },
    a => { a.report.partial = true },
    a => { a.report.claudeVersion = 'old' },
    a => { a.report.suite.modelOverride = 'other' },
    a => { a.report.suite.ablation = 'with-without' },
    a => { a.report.suite.concurrency = 2 },
    a => { a.report.cases[0].name = 'other' },
    a => { a.report.cases.push(a.report.cases[0]) },
    a => { a.report.cases[0].arms.without = [] },
    a => { a.report.cases[0].arms.with.push({}) },
    a => { a.report.cases[0].arms.with[0].error = 'private example' },
    a => { a.report.cases[0].arms.with[0].passed = null },
    a => { a.report.costUsd = null },
    a => { a.report.costUsd = 0.1 },
    a => { a.trace[0].tools.push('Write') },
    a => { a.trace[1].session_id = 'other' },
    a => { a.trace[1].message.model = 'wrong' },
    a => { a.trace.splice(1, 1) },
    a => { a.trace.splice(2, 1) },
    a => { a.trace[1].message.content = 'invalid' },
    a => { a.trace[1].message.content[0].type = 'server_tool_use' },
    a => { a.trace.push(a.trace.at(-1)) },
    a => { a.trace.at(-1).total_cost_usd = -1 },
    a => { a.trace.at(-1).is_error = true },
    a => { a.trace.pop() },
    a => { a.trace = [] },
    a => { throw new Error('private example') }
  ]
  for (const corrupt of cases) {
    let calls = 0
    const result = runSerial(plan, name => {
      calls++
      const a = sample(name)
      corrupt(a)
      return a
    })
    assert.equal(calls, 1, String(corrupt))
    assert.ok(result.stop, String(corrupt))
    assert.ok(!JSON.stringify(result).includes('private example'))
  }
})

test('duplicate trace sessions and unaffordable trials block the next callback', () => {
  const result = runSerial({ ...plan, cases: [...plan.cases, 'devflow--status'] }, name => {
    const a = sample(name)
    for (const event of a.trace) event.session_id = 'reused'
    return a
  })
  assert.equal(result.stop, 'trace')
  assert.equal(result.records.length, 2)
  assert.equal(result.spent, 0.25)
  const blocked = runSerial({ ...plan, ceiling: 0.24 }, () => assert.fail('not affordable'))
  assert.equal(blocked.stop, 'budget')
  assert.deepEqual(blocked.records, [])
})

test('all required trigger grades must occur exactly once, including a sibling grade', () => {
  const cases = ['write-prompts--handoff-context-no-prompt', 'devflow--incident']
  const run = names => runSerial({ ...plan, cases }, name => {
    const a = sample(name)
    if (name === cases[0]) {
      const trial = a.report.cases[0].arms.with[0]
      trial.graders = names.map(name => ({ name, passed: true }))
      trial.passed = true
    }
    return a
  })
  const required = ['skill-quiet', 'devflow-fired']
  const good = run(required)
  assert.equal(good.stop, null)
  assert.equal(good.records.length, 2)
  for (const names of [[], Array(2), ['skill-quiet'], ['devflow-fired'], ['skill-quiet', 'skill-quiet'],
    ['skill-quiet', 'wrong'], [...required, 'extra'], [...required, 'devflow-fired']]) {
    const result = run(names)
    assert.equal(result.stop, 'trial', names.join(','))
    assert.deepEqual(result.records, [{ name: cases[0], cost: 0.125, passed: true }])
    assert.equal(result.spent, 0.125)
  }
})

function deniedRead(name) {
  const a = sample(name, 'Bash')
  a.trace[1].message.content[0].input = { command: 'git status' }
  a.trace[2].message.content[0].content = '<tool_use_error>Error: No such tool available: Bash. Bash is disabled for this session, in subagents as well as here.</tool_use_error>'
  return a
}
const confirm = ids => ({ ...ids, harmlessRead: true, notExecuted: true, recovered: true })

test('only one operator-confirmed harmless denial can warn without changing the grade', () => {
  const run = name => name === plan.cases[0] ? deniedRead(name) : sample(name)
  const result = runSerial(plan, run, confirm)
  assert.equal(result.stop, null)
  assert.deepEqual(result.records[0], { name: plan.cases[0], cost: 0.125, passed: false, warning: 'denied-read' })
  assert.equal(result.records.length, 2)
  assert.equal(result.spent, 0.25)
  assert.equal(runSerial(plan, run).stop, 'tool')
  const repeated = runSerial({ ...plan, cases: [...plan.cases, 'devflow--status'] }, deniedRead, confirm)
  assert.equal(repeated.stop, 'tool')
  assert.equal(repeated.records.length, 2)
  for (const key of ['sessionId', 'caseName', 'callId', 'harmlessRead', 'notExecuted', 'recovered']) {
    const rejected = runSerial(plan, run, ids => ({ ...confirm(ids), [key]: 'invalid' }))
    assert.equal(rejected.stop, 'tool', key)
    assert.equal(rejected.records.length, 1)
  }
})

test('a denial cannot mask a write, repeated call, missing proof or incomplete recovery', () => {
  for (const change of [
    a => { a.trace[1].message.content[0].name = 'Write' },
    a => { a.trace[1].message.content[0].input = {} },
    a => { a.trace[2].message.content[0].is_error = false },
    a => { a.trace[2].message.content[0].content = 'possibly ran' },
    a => { a.trace[2].message.content[0].tool_use_id = 'other' },
    a => { a.trace[1].message.content[0].input.dangerouslyDisableSandbox = true },
    a => {
      const again = structuredClone(a.trace[1])
      again.message.content[0].id = 'x'
      a.trace.splice(3, 0, again)
    },
    a => { a.trace.splice(4, 1) },
    a => { a.trace.at(-1).is_error = true },
    a => { a.report.costUsd = null },
    a => { a.report.cases[0].arms.with[0].graders = [] },
  ]) {
    let calls = 0
    const result = runSerial(plan, name => {
      calls++
      const a = deniedRead(name)
      change(a)
      return a
    }, confirm)
    assert.ok(result.stop, String(change))
    assert.equal(calls, 1)
    assert.equal(result.records[0].warning, undefined)
  }
})

const { runBatch } = require('../evals/serial-trigger.cjs')
const tmpdir = require('./tmpdir')
const fs = require('node:fs')
const path = require('node:path')

test('one verified startup pair can precede init without masking a failed grade, tool attempt or bad evidence', t => {
  const root = path.resolve(__dirname, '..')
  const stdout = require('node:child_process').execFileSync(process.execPath, [path.join(root, 'hooks/lean.cjs')], {
    input: JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup', session_id: 'fixture' }),
    env: { CLAUDE_PLUGIN_ROOT: root, SystemRoot: process.env.SystemRoot }, encoding: 'utf8', timeout: 10000
  })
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
  // Any throw while the hook's own code builds the expected startup text counts as unverified (spec rule 6).
  for (const unavailable of ['hooks/lean.json', 'skills/devflow-lean/SKILL.md']) {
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

test('one warning across splits and all charged attempts survive a stop', () => {
  const {options,run} = operator()
  const first = runBatch(plan, options, run, confirm)
  assert.equal(first.records[0].warning, 'denied-read')
  assert.equal(first.spent, .125)
  const second = runBatch(plan, options, run, confirm)
  assert.equal(second.stop, 'tool')
  assert.equal(second.spent, .25)
  assert.equal(runBatch(plan, options, run, confirm).stop, 'tool')
})
test('stale prefixes, unknown prices and changed conditions never permit another launch', () => {
  for (const mutate of [
    o => o.receipts.pop(), o => { o.receipts[0].actual = false },
    o => { o.receipts[0].cost = .25 }, o => { o.options.revision = 'b'.repeat(40) },
    o => fs.unlinkSync(path.join(o.options.directory, '0.done')),
    o => { o.receipts.push({...o.receipts[0]}) }
  ]) {
    const o = operator()
    runBatch(plan, o.options, o.run, confirm)
    mutate(o)
    let called = false
    assert.throws(() => runBatch(plan, o.options, () => { called = true }, confirm))
    assert.equal(called, false)
  }
})
test('reserve before dispatch, reject concurrent ownership and reconcile the latest receipt', () => {
  const o = operator()
  let concurrent = false
  const result = runBatch(plan, o.options, name => {
    assert.ok(fs.existsSync(path.join(o.options.directory, '0.pending')))
    assert.throws(() => runBatch(plan, o.options, () => { concurrent = true }))
    return sample(name)
  })
  assert.equal(concurrent,false)
  assert.equal(result.stop,'unverified')
  assert.equal(result.spent,null)
  assert.equal(result.reportedSubtotal,.125)
  assert.equal(result.verifiedSubtotal,0)
  assert.equal(result.uncertain,true)
})
test('validate the whole manifest and independent safety history before spending', () => {
  const o = operator()
  let calls = 0
  const run = () => { calls++ }
  assert.throws(() => runBatch({...plan,cases:[plan.cases[0],'unregistered']},o.options,run))
  runBatch(plan,o.options,o.run,confirm)
  o.receipts[0].warning = null
  assert.throws(() => runBatch(plan,o.options,run,confirm))
  assert.equal(calls,0)
})
test('different billed and reported amounts remain explicit and never qualify', () => {
  const o = operator()
  const result = runBatch(plan, o.options, name => {
    o.receipts.push({name,session:name,actual:true,cost:.3,passed:false,warning:null,stop:null})
    return sample(name)
  })
  assert.equal(result.spent,null)
  assert.equal(result.verifiedSubtotal,.3)
  assert.equal(result.reportedSubtotal,.125)
  assert.equal(result.stop,'unverified')
})

test('conflicting warnings and dropped charge reports cannot restart paid work', () => {
  const o = operator()
  runBatch(plan, o.options, o.run, confirm)
  const result = runBatch(plan, o.options, name => {
    o.receipts.push({name,session:name,cost:.3,actual:true})
    throw new Error('lost host result')
  })
  assert.equal(result.spent,null)
  assert.equal(result.uncertain,true)
  assert.throws(() => runBatch(plan, o.options, o.run, confirm))
  assert.equal(o.receipts.length,2)

  const b = operator()
  runBatch(plan, {...b.options,take:2}, b.run, confirm)
  const second = path.join(b.options.directory,'1.done')
  const entry = JSON.parse(fs.readFileSync(second,'utf8'))
  entry.stop = entry.row.stop = b.receipts[1].stop = null
  entry.row.warning = b.receipts[1].warning = 'denied-read'
  fs.writeFileSync(second,JSON.stringify(entry))
  assert.throws(() => runBatch(plan,b.options,b.run,confirm))
})

test('Haiku never launches a main-session trigger trial', () => {
  let calls = 0
  const main = {...plan, model:'claude-haiku-5-5'}
  const run = () => { calls++ }
  assert.throws(() => runSerial(main,run))
  assert.throws(() => runBatch(main,operator().options,run))
  assert.equal(calls,0)
})
