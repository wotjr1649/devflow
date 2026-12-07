'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const test = require('node:test')
const tmpdir = require('./tmpdir')
const cp = require('./claude-pilot.cjs')
const fixture = require('./eval-fixture.cjs')

const MODEL = 'claude-sonnet-5-5'
const JUDGE = 'claude-haiku-5-5'
const BASE = ['--model', MODEL, '--judge-model', JUDGE, '--ceiling-usd', '30', '--expect-head', 'abc1234']
const R5 = ['Glob', 'Grep', 'Read', 'Skill']

test('the runner needs full model IDs, the approved ceiling and an expected head, and refuses an unknown option', () => {
  assert.throws(() => cp.parseArgs(['--model', 'sonnet', '--judge-model', JUDGE, '--ceiling-usd', '30', '--expect-head', 'a']), /full model ID/)
  assert.throws(() => cp.parseArgs(['--model', MODEL, '--judge-model', 'haiku', '--ceiling-usd', '30', '--expect-head', 'a']), /full model ID/)
  assert.throws(() => cp.parseArgs(['--model', MODEL, '--judge-model', JUDGE, '--expect-head', 'a']), /--ceiling-usd is required/)
  assert.throws(() => cp.parseArgs(['--model', MODEL, '--judge-model', JUDGE, '--ceiling-usd', 'Infinity', '--expect-head', 'a']), /finite/)
  assert.throws(() => cp.parseArgs(['--model', MODEL, '--judge-model', JUDGE, '--ceiling-usd', '30']), /--expect-head/)
  assert.doesNotThrow(() => cp.parseArgs(['--model', MODEL, '--judge-model', JUDGE, '--ceiling-usd', '30', '--dry-run']), 'a dry run needs no head')
  assert.throws(() => cp.parseArgs([...BASE, '--frobnicate']), /unknown option/)
  const o = cp.parseArgs(BASE)
  assert.deepEqual([o.base, o.ceiling], ['0164860', 30])
})

test('the plan has 17 invocations and 28 trials; only cases with a case.yaml scaffold get --scaffold; the shell case is absent', () => {
  const p = cp.plan()
  assert.equal(p.pilot.length, 17)
  assert.equal(cp.trials(p.pilot), 28, '6 trigger trials with one arm and 11 behavior cases with two')
  assert.equal(cp.trials([p.probe]), 2)
  assert.ok(!p.pilot.some(i => i.case === 'review-weakened-test-repo'))
  const scaffolded = p.pilot.filter(i => i.scaffold).map(i => i.case).sort()
  assert.deepEqual(scaffolded, ['design-change-check-first', 'test-weakened-assertion'])
  for (const i of p.pilot) assert.equal(i.scaffold, !!fixture.scaffoldPath(path.join(__dirname, '..', 'evals', 'behavior', i.case)) && i.kind === 'behavior')
  assert.deepEqual(p.pilot.filter(i => i.kind === 'trigger').map(i => i.arms), Array(6).fill(['with']))
  assert.deepEqual(p.pilot.find(i => i.kind === 'behavior').arms, ['with', 'without'])
  assert.equal(p.probe.scaffold, false)
})

test('a behavior case tagged with-only runs the with arm alone with --ablation none (#348)', () => {
  assert.deepEqual(cp.armsOf('behavior', '---\nallowed_tools: [Skill]\ntags: [behavior, with-only]\n---\nx'), ['with'])
  assert.deepEqual(cp.armsOf('behavior', '---\nallowed_tools: [Skill]\n---\nx'), ['with', 'without'])
  assert.deepEqual(cp.armsOf('trigger', '---\nallowed_tools: [Skill]\n---\nx'), ['with'])
  assert.deepEqual(cp.armsOf('behavior', '---\ntags: [behavior, with-only-ish]\n---\nx'), ['with', 'without'], 'counterexample: only the exact tag narrows')
  const o = cp.parseArgs(BASE)
  const args = cp.evalArgs({ kind: 'behavior', case: 'c', arms: ['with'] }, o, 1, 'r.json', 'd')
  assert.equal(args[args.indexOf('--ablation') + 1], 'none')
  const both = cp.evalArgs({ kind: 'behavior', case: 'c', arms: ['with', 'without'] }, o, 1, 'r.json', 'd')
  assert.equal(both[both.indexOf('--ablation') + 1], 'with-without')
})

test('--cases keeps the named baseline invocations in baseline order, once each, and refuses unknown, empty or non-baseline use (#342)', () => {
  const all = cp.plan().baseline
  const o = cp.parseArgs([...BASE, '--baseline', '--cases', [all[5].case, all[0].case, all[0].case].join(',')])
  assert.deepEqual(cp.select(all, o.cases).map(i => i.id), [all[0].id, all[5].id])
  assert.equal(cp.select(all, undefined), all, 'without --cases the list is unchanged')
  assert.throws(() => cp.select(all, [all[0].case, 'no-such-case']), /unknown case for --cases: no-such-case/)
  assert.throws(() => cp.parseArgs([...BASE, '--baseline', '--cases', ' , ']), /at least one case name/)
  assert.throws(() => cp.parseArgs([...BASE, '--cases', all[0].case]), /pass --baseline/)
  assert.throws(() => cp.parseArgs([...BASE, '--probe', '--cases', all[0].case]), /pass --baseline/)
  // An unknown name stops before preflight and before any command is printed or launched.
  const r = spawnSync(process.execPath, [path.join(__dirname, 'claude-pilot.cjs'), ...BASE, '--baseline', '--dry-run', '--cases', 'no-such-case'],
    { encoding: 'utf8', timeout: 60000, windowsHide: true })
  assert.equal(r.status, 2, r.stderr)
  assert.match(r.stderr, /unknown case for --cases: no-such-case/)
  assert.equal(r.stdout, '')
})

test('the commands carry the R5 tool removal, pinned models, no publish, kept temp, and the target before the list options', () => {
  const o = cp.parseArgs(BASE)
  o.target = 'TARGET'
  const p = cp.plan()
  const trig = cp.evalArgs(p.pilot[0], o, 12.5, 'r.json', 'outdir')
  assert.deepEqual(trig.slice(0, 5), ['plugin', 'eval', 'TARGET', '--case', p.pilot[0].case])
  assert.equal(trig[trig.indexOf('--ablation') + 1], 'none')
  assert.equal(trig[trig.indexOf('--runs') + 1], '1')
  assert.equal(trig[trig.indexOf('--model') + 1], MODEL)
  assert.equal(trig[trig.indexOf('--judge-model') + 1], JUDGE)
  assert.equal(trig[trig.indexOf('--max-cost-usd') + 1], '12.5')
  for (const flag of ['--no-publish', '--keep-temp']) assert.ok(trig.includes(flag), flag)
  assert.ok(!trig.includes('--scaffold') && !trig.includes('--allow-tools') && !trig.includes('--trust-plugin'))
  const list = trig.slice(trig.indexOf('--disallow-tools') + 1, trig.indexOf('--max-cost-usd'))
  assert.deepEqual(list, cp.DISALLOW)
  for (const t of ['Agent', 'Task', 'TodoWrite', 'TaskCreate', 'TaskGet', 'TaskList', 'TaskUpdate', 'TaskStop', 'ToolSearch']) assert.ok(list.includes(t), 'R5 or the probe: ' + t)
  assert.deepEqual(trig.slice(-2), ['--json', 'r.json'], '--json takes the last place')
  const beh = cp.evalArgs(p.pilot.find(i => i.scaffold), { ...o, trust: true }, 1, 'r.json', 'd')
  assert.equal(beh[beh.indexOf('--ablation') + 1], 'with-without')
  assert.ok(beh.includes('--scaffold') && beh.includes('--trust-plugin'))
  assert.equal(cp.quote("a b'c"), "'a b''c'")
  assert.equal(cp.quote('--ablation'), '--ablation')
})

const initLine = tools => JSON.stringify({ type: 'system', subtype: 'init', tools, mcp_servers: [] })
test('the init tool list must equal the case allowed tools; extra, missing, absent and MCP are all mismatches', () => {
  assert.deepEqual(cp.expectedTools('cleanup-merged'), R5)
  assert.equal(cp.toolCheck(initLine(['Read', 'Glob', 'Grep', 'Skill']), R5).ok, true)
  const probe = cp.toolCheck(initLine(['Read', 'Glob', 'Grep', 'Skill', 'Task', 'TaskStop', 'ToolSearch']), R5)
  assert.equal(probe.ok, false, 'the 2.1.337 probe exposure is a mismatch')
  assert.match(probe.problems[0], /exposed beyond R5: Task TaskStop ToolSearch/)
  assert.match(cp.toolCheck(initLine(['Read', 'Glob', 'Grep']), R5).problems[0], /missing from the session: Skill/)
  assert.match(cp.toolCheck('{"type":"assistant"}\n', R5).problems[0], /no init event/)
  assert.match(cp.toolCheck(JSON.stringify({ type: 'system', subtype: 'init', tools: R5, mcp_servers: [{ name: 'x' }] }), R5).problems[0], /MCP servers present: x/)
  assert.deepEqual(cp.initOf(JSON.stringify({ type: 'system', subtype: 'init', tools: [{ name: 'Read' }, 'Grep'] })).tools, ['Grep', 'Read'])
  assert.equal(cp.initOf(JSON.stringify({ type: 'system', subtype: 'init', tools: 'Read' })), null)
})

test('a copy is hash-verified before the kept folder is removed, and only a claude-eval folder under the temp folder is removable', () => {
  const tmp = tmpdir('pilot-tmp-')
  const kept = path.join(tmp, 'claude-eval-abc123')
  fs.mkdirSync(path.join(kept, 'out', 'sub'), { recursive: true })
  fs.writeFileSync(path.join(kept, 'out', 'trace.jsonl'), initLine(R5) + '\n')
  fs.writeFileSync(path.join(kept, 'out', 'sub', 'x.txt'), 'x')
  const dest = path.join(tmpdir('pilot-dest-'), 'out')
  assert.deepEqual(cp.copyVerify(path.join(kept, 'out'), dest), { ok: true, problems: [] })
  assert.equal(fs.readFileSync(path.join(dest, 'sub', 'x.txt'), 'utf8'), 'x')
  const bad = path.join(tmpdir('pilot-dest-'), 'out')
  const v = cp.copyVerify(path.join(kept, 'out'), bad, (a, b) => { fs.cpSync(a, b, { recursive: true }); fs.appendFileSync(path.join(b, 'trace.jsonl'), 'tampered') })
  assert.equal(v.ok, false)
  assert.match(v.problems[0], /hash differs: trace\.jsonl/)
  const empty = path.join(tmp, 'no-trace'); fs.mkdirSync(empty)
  assert.equal(cp.copyVerify(empty, path.join(tmp, 'd2')).ok, false, 'no trace is not a copy')
  assert.equal(cp.removableTemp(kept, tmp), true)
  const other = path.join(tmp, 'something-else'); fs.mkdirSync(other)
  assert.equal(cp.removableTemp(other, tmp), false)
  const nested = path.join(kept, 'out'); assert.equal(cp.removableTemp(nested, tmp), false, 'only the top of the kept folder')
  assert.equal(cp.removableTemp(kept, tmpdir('pilot-elsewhere-')), false, 'not under the temp folder')
})

// A stand-in for claude plugin eval: writes the result JSON and the kept folders the real one writes (2.1.337 result shape).
function fakeClaude(tmp, o = {}) {
  let n = 0
  const run = (args) => {
    const name = args[args.indexOf('--case') + 1]
    const jsonPath = args[args.indexOf('--json') + 1]
    const arms = args[args.indexOf('--ablation') + 1] === 'none' ? ['with'] : ['with', 'without']
    run.calls.push(args)
    if (o.exit !== undefined) return { status: o.exit }
    const cases = [{ name, arms: {} }]
    const nRuns = Number(args[args.indexOf('--runs') + 1])
    for (const arm of arms) {
      cases[0].arms[arm] = []
      for (let k = 0; k < nRuns; k++) {
        const kept = path.join(tmp, 'claude-eval-' + String(++n).padStart(4, '0'))
        fs.mkdirSync(path.join(kept, 'out'), { recursive: true })
        fs.writeFileSync(path.join(kept, 'out', 'trace.jsonl'), initLine(o.tools || R5) + '\n{"type":"result","result":"answer ' + n + '"}\n')
        const cost = typeof o.cost === 'function' ? o.cost(n) : o.cost ?? 0.1
        cases[0].arms[arm].push({ score: 1, passed: true, turns: 3, ...(o.noCost ? {} : { costUsd: cost }), ...(o.noJudgeCost ? {} : { judgeCostUsd: 0.01 }), durationSeconds: 5, error: null, tracePath: path.join(kept, 'out', 'trace.jsonl') })
      }
    }
    fs.writeFileSync(jsonPath, JSON.stringify({ claudeVersion: '2.1.337', partial: false, costUsd: 1, suite: { modelOverride: o.model || MODEL, judgeModel: o.judge || JUDGE, plugins: Array.from({ length: o.plugins ?? 1 }, () => ({ name: 'devflow' })) }, cases }))
    return { status: 0 }
  }
  run.calls = []
  return run
}
const setup = (extra = []) => { const o = cp.parseArgs([...BASE, '--out', tmpdir('pilot-out-'), ...extra]); o.head = 'abc1234def'; return o }
const list = n => cp.plan().pilot.slice(0, n)

test('a run keeps each trace and out/ in artifacts, removes the kept folder after the check, and sums the cost', () => {
  const tmp = tmpdir('pilot-tmp-')
  const o = setup()
  const run = fakeClaude(tmp)
  const summary = cp.runInvocations(list(7), o, { run, tmp })
  assert.equal(run.calls.length, 7)
  assert.equal(summary.trials.length, 8, '6 trigger trials and one behavior case with two arms')
  assert.ok(summary.trials.every(t => t.valid && t.toolCheck.ok), JSON.stringify(summary.trials.filter(t => !t.valid)))
  assert.ok(Math.abs(summary.spentUsd - 8 * 0.11) < 1e-9)
  for (const t of summary.trials) {
    assert.ok(fs.existsSync(path.join(o.out, t.trace)), 'the copy exists: ' + t.trace)
    assert.ok(!path.isAbsolute(t.trace) && !/Users|AppData/.test(t.trace), 'no machine path in a record')
  }
  assert.deepEqual(fs.readdirSync(tmp), [], 'every kept folder is gone')
  assert.ok(fs.existsSync(path.join(o.out, 'summary.json')))
  assert.equal(summary.stopped, null)
  assert.equal(summary.unrun.length, 0)
  assert.ok(Math.abs(summary.invocations[0].costUsd - 0.11) < 1e-9)
  for (const i of summary.invocations) assert.ok(i.command.includes('--max-cost-usd'), 'every command carries the cost limit')
  assert.match(summary.invocations[0].command, /^claude plugin eval /)
})

test('with --runs 3 each run is copied to its own folder that fromClaude reads, and the temp folders go', () => {
  const tmp = tmpdir('pilot-tmp-')
  const o = setup(['--runs', '3'])
  const run = fakeClaude(tmp)
  const inv = cp.plan().pilot.find(i => i.kind === 'behavior' && !i.scaffold)
  const summary = cp.runInvocations([inv], o, { run, tmp })
  assert.equal(run.calls[0][run.calls[0].indexOf('--runs') + 1], '3')
  assert.equal(summary.trials.length, 6)
  assert.ok(summary.trials.every(t => t.valid), JSON.stringify(summary.trials.filter(t => !t.valid)))
  assert.equal(new Set(summary.trials.map(t => t.trace)).size, 6, 'six distinct copies')
  assert.deepEqual(summary.trials.filter(t => t.arm === 'with').map(t => t.trace), [1, 2, 3].map(k => inv.id + '/with/run' + k + '/out/trace.jsonl'))
  assert.deepEqual(fs.readdirSync(tmp), [])
  assert.throws(() => cp.parseArgs([...BASE, '--runs', '1.5']), /whole number/)
})

test('a copy that does not verify keeps the kept folder and marks the trial invalid', () => {
  const tmp = tmpdir('pilot-tmp-')
  const o = setup()
  const corrupt = (a, b) => { fs.cpSync(a, b, { recursive: true }); fs.appendFileSync(path.join(b, 'trace.jsonl'), 'x') }
  const summary = cp.runInvocations(list(1), o, { run: fakeClaude(tmp), tmp, copy: corrupt })
  assert.equal(summary.trials[0].valid, false)
  assert.match(summary.trials[0].problems[0], /trace copy not verified/)
  assert.equal(fs.readdirSync(tmp).length, 1, 'the kept folder stays')
})

test('exposed tools beyond R5 mark the trials invalid and stop the run before the next launch', () => {
  const tmp = tmpdir('pilot-tmp-')
  const o = setup()
  const run = fakeClaude(tmp, { tools: [...R5, 'Task', 'TaskStop', 'ToolSearch'] })
  const summary = cp.runInvocations(list(5), o, { run, tmp })
  assert.equal(run.calls.length, 1)
  assert.equal(summary.trials[0].valid, false)
  assert.match(summary.trials[0].problems[0], /exposed tools differ from R5: exposed beyond R5: Task TaskStop ToolSearch/)
  assert.match(summary.stopped, /^a trial is invalid: exposed tools differ from R5/)
  assert.deepEqual(summary.unrun, list(5).slice(1).map(i => i.id), 'the rest is unrun')
})

test('a wrong model, judge or plugin count, a failed launch and a missing result each stop the run', () => {
  const stops = [
    { model: 'claude-opus-5-5' }, { judge: 'claude-haiku-4-5' }, { plugins: 2 }, { exit: 2 }, { exit: null },
  ]
  for (const o2 of stops) {
    const tmp = tmpdir('pilot-tmp-')
    const run = fakeClaude(tmp, o2)
    const summary = cp.runInvocations(list(3), setup(), { run, tmp })
    assert.equal(run.calls.length, 1, JSON.stringify(o2))
    assert.match(summary.stopped, /^invocation problem/, JSON.stringify(o2))
    assert.equal(summary.unrun.length, 2)
  }
})

test('--max-cost-usd is what is left of the ceiling, and a spent ceiling leaves the rest unrun', () => {
  const tmp = tmpdir('pilot-tmp-')
  const o = setup()
  o.ceiling = 0.25
  o.reserve = 0.15
  const run = fakeClaude(tmp, { cost: 0.13 })
  const summary = cp.runInvocations(list(4), o, { run, tmp })
  const limits = run.calls.map(a => Number(a[a.indexOf('--max-cost-usd') + 1]))
  assert.ok(Math.abs(limits[0] - 0.1) < 1e-9, 'the ceiling minus the reserve')
  assert.equal(limits.length, 1, 'after the first run cost 0.14, 0.11 is left: less than the reserve')
  assert.equal(summary.stopped, 'cost ceiling')
  assert.equal(summary.unrun.length, 3)
})

test('a missing or non-finite run cost is unknown, never zero: it is recorded and stops the later launches', () => {
  for (const [label, o] of [['missing', { noCost: true }], ['not finite', { cost: null }]]) {
    const tmp = tmpdir('pilot-tmp-')
    const run = fakeClaude(tmp, o.cost === null ? { cost: () => 'NaN' } : o)
    const summary = cp.runInvocations(list(3), setup(), { run, tmp })
    assert.equal(run.calls.length, 1, label + ': no second paid launch')
    assert.equal(summary.costUnknown, true, label)
    assert.equal(summary.invocations[0].costUnknown, true, label)
    assert.match(summary.stopped, /^invocation problem: .*cost unknown/, label)
    assert.equal(summary.unrun.length, 2, label)
    assert.ok(summary.trials.every(t => t.cost === null && !t.valid), label + ': the trial cost is null, not 0')
  }
  const tmp = tmpdir('pilot-tmp-')
  assert.equal(cp.runInvocations(list(1), setup(), { run: fakeClaude(tmp, { noJudgeCost: true }), tmp }).costUnknown, undefined, 'a run with no judge cost reports its own cost')
})

test('a launched invocation with no readable result has an unknown cost: it is flagged and stops the later launches', () => {
  for (const exit of [0, 1, 2]) {
    const tmp = tmpdir('pilot-tmp-')
    const run = fakeClaude(tmp, { exit })
    const summary = cp.runInvocations(list(3), setup(), { run, tmp })
    assert.equal(run.calls.length, 1, 'exit ' + exit + ': no second paid launch')
    assert.equal(summary.costUnknown, true, 'exit ' + exit)
    assert.equal(summary.invocations[0].costUnknown, true)
    assert.match(summary.stopped, /^invocation problem: no readable result/)
    assert.equal(summary.unrun.length, 2)
  }
})

test('the probe runs one case on both arms and reports the tool list of each; a mismatch stops it', () => {
  const p = cp.plan()
  const good = tmpdir('pilot-tmp-')
  const o = { ...setup(), probe: true }
  const s = cp.runInvocations([p.probe], o, { run: fakeClaude(good), tmp: good })
  assert.deepEqual(s.trials.map(t => [t.arm, t.valid, t.toolCheck.tools]), [['with', true, R5], ['without', true, R5]])
  assert.ok(fs.existsSync(path.join(o.out, 'probe-summary.json')))
  const bad = tmpdir('pilot-tmp-')
  const b = cp.runInvocations([p.probe], { ...setup(), probe: true }, { run: fakeClaude(bad, { tools: [...R5, 'Task', 'ToolSearch'] }), tmp: bad })
  assert.equal(b.trials.some(t => t.valid), false)
  assert.match(b.trials[0].problems[0], /exposed beyond R5: Task ToolSearch/)
})

test('the checks before any model call: bash, a clean worktree, the expected head, the base diff, smoke and plugin copies', () => {
  const git = (over = {}) => args => {
    const key = args.join(' ')
    if (over[key] !== undefined) return over[key]
    if (key === 'rev-parse HEAD') return { code: 0, out: 'abc1234def' }
    if (key.startsWith('status')) return { code: 0, out: '' }
    return { code: 0, out: '' }
  }
  const good = { bashProblem: () => '', smoke: () => [{ name: 'x', ok: true, problems: [] }], pluginCopies: () => [], git: git() }
  const o = cp.parseArgs(BASE)
  assert.deepEqual(cp.preflight(o, good).problems, [])
  assert.match(cp.preflight(o, { ...good, bashProblem: () => 'bash does not resolve' }).problems[0], /bash does not resolve/)
  assert.deepEqual(cp.preflight(o, { ...good, git: git({ 'status --porcelain': { code: 0, out: ' M a' } }) }).problems, ['the worktree is not clean'])
  assert.match(cp.preflight({ ...o, expectHead: 'zzz' }, good).problems[0], /HEAD is abc1234def, expected zzz/)
  assert.deepEqual(cp.preflight(o, { ...good, git: git({ 'diff --quiet 0164860 -- skills hooks bin': { code: 1, out: '' } }) }).problems, ['skills, hooks or bin differ from 0164860'])
  assert.match(cp.preflight(o, { ...good, git: git({ 'cat-file -e 0164860^{commit}': { code: 128, out: '' } }) }).problems[0], /is not a commit here/)
  assert.match(cp.preflight(o, { ...good, smoke: () => [{ name: 'design-change-check-first', ok: false, problems: ['changed x'] }] }).problems[0], /fixture smoke failed for design-change-check-first: changed x/)
  assert.match(cp.preflight(o, { ...good, pluginCopies: () => ['a/plugin.json'] }).problems[0], /plugin copy lies below the target/)
  const dir = tmpdir('pilot-target-')
  fs.mkdirSync(path.join(dir, '.work', 'x', '.claude-plugin'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.work', 'x', '.claude-plugin', 'plugin.json'), '{}')
  assert.equal(cp.pluginCopiesBelow(dir).length, 1)
  assert.equal(cp.pluginCopiesBelow(tmpdir('pilot-clean-')).length, 0)
})

test('the dry run prints the 17 commands one per line, two with --scaffold, and launches nothing', () => {
  const r = spawnSync(process.execPath, [path.join(__dirname, 'claude-pilot.cjs'), '--dry-run', '--model', MODEL, '--judge-model', JUDGE, '--ceiling-usd', '30'], { encoding: 'utf8', windowsHide: true, timeout: 120000 })
  assert.equal(r.status, 0, r.stderr)
  const cmds = r.stdout.split('\n').filter(l => l.startsWith('claude plugin eval '))
  assert.equal(cmds.length, 17)
  assert.equal(cmds.filter(c => / --scaffold( |$)/.test(c)).length, 2)
  assert.ok(cmds.every(c => c.includes('--disallow-tools Agent Task TodoWrite TaskCreate TaskGet TaskList TaskUpdate TaskStop ToolSearch') && c.includes('--no-publish') && c.includes('--keep-temp')))
  assert.match(r.stdout, /# 17 invocations, 28 trials/)
  const probe = spawnSync(process.execPath, [path.join(__dirname, 'claude-pilot.cjs'), '--dry-run', '--probe', '--model', MODEL, '--judge-model', JUDGE, '--ceiling-usd', '30'], { encoding: 'utf8', windowsHide: true, timeout: 120000 })
  assert.equal(probe.stdout.split('\n').filter(l => l.startsWith('claude plugin eval ')).length, 1, 'the probe is one case')
  assert.ok(!/ --scaffold/.test(probe.stdout))
  const noCeiling = spawnSync(process.execPath, [path.join(__dirname, 'claude-pilot.cjs'), '--dry-run', '--model', MODEL, '--judge-model', JUDGE], { encoding: 'utf8', windowsHide: true })
  assert.equal(noCeiling.status, 2)
})

test('the reserve stays out of the host limit, so the last trial started cannot carry the total past the ceiling (S5)', () => {
  const tmp = tmpdir('pilot-tmp-')
  const o = setup(['--ceiling-usd', '0.25', '--reserve-usd', '0.15'])
  const run = fakeClaude(tmp, { cost: 0.13 })
  const summary = cp.runInvocations(list(3), o, { run, tmp })
  assert.equal(run.calls.length, 1, 'a second launch would have needed 0.14 + 0.15 more than the ceiling allows')
  assert.ok(summary.spentUsd <= 0.25)
  assert.equal(run.calls[0][run.calls[0].indexOf('--max-cost-usd') + 1], '0.1', 'the host limit is the ceiling minus the reserve')
  assert.equal(summary.stopped, 'cost ceiling')
  const t2 = tmpdir('pilot-tmp-')
  const big = cp.runInvocations(list(3), setup(['--reserve-usd', '0.1']), { run: fakeClaude(t2, { cost: 0.2 }), tmp: t2 })
  assert.match(big.stopped, /more than its reserve/, 'a trial above its reserve stops the run')
  assert.equal(big.invocations.length, 1)
})

test('the baseline list is every trigger case and every behavior case except the shell case (D1), both arms for behavior', () => {
  const { loadCases } = require('./eval-cases.cjs')
  const b = cp.plan().baseline
  const trig = b.filter(i => i.kind === 'trigger'), beh = b.filter(i => i.kind === 'behavior')
  assert.equal(trig.length, loadCases('trigger').length)
  const shell = loadCases('behavior').filter(c => (c.tags || []).includes('env-shell')).map(c => c.name)
  assert.ok(shell.length >= 1, 'the shell case exists')
  assert.equal(beh.length, loadCases('behavior').length - shell.length)
  // A with-only case (#348) runs the with arm alone.
  const withOnly = loadCases('behavior').filter(c => (c.tags || []).includes('with-only')).map(c => c.name)
  assert.equal(withOnly.length, 7)
  assert.ok(beh.every(i => !shell.includes(i.case) && i.arms.length === (withOnly.includes(i.case) ? 1 : 2)))
  assert.ok(trig.every(i => i.arms.length === 1))
})
