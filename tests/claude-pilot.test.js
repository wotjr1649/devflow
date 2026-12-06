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
  assert.deepEqual([o.base, o.seedReserve, o.reviewReserve, o.ceiling], ['0164860', 0.5, 0.25, 30])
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

test('the ledger uses the seed, then 1.5 times the largest cost, keeps review reserves, and stops on excess or unknown cost', () => {
  const inv2 = { kind: 'behavior', arms: ['with', 'without'] }
  const inv1 = { kind: 'trigger', arms: ['with'] }
  const l = new cp.Ledger({ ceiling: 10, seed: 0.5, review: 0.25 })
  assert.equal(l.reserve, 0.5)
  assert.equal(l.maxCost(inv1), 9.5, 'ceiling minus the reserve of the trial after the first')
  assert.equal(l.maxCost(inv2), 9, 'two reviews and one more reserve')
  assert.equal(l.check(inv2).ok, true)
  l.launch(inv2); l.settle([0.1, 0.2])
  assert.equal(l.reviewOutstanding, 0.5, 'the review reserve stays outstanding after the trial settles')
  assert.ok(Math.abs(l.reserve - 0.3) < 1e-9)
  assert.ok(Math.abs(l.spent - 0.3) < 1e-9)
  assert.equal(l.stopped, null)
  l.launch(inv2); l.settle([0.31, 0.1])
  assert.equal(l.stopped, 'trial above its reserve', 'a trial above its reserve stops the run')
  assert.ok(Math.abs(l.excess - 0.01) < 1e-9)
  assert.deepEqual(l.check(inv1), { ok: false, reason: 'trial above its reserve' })
  const u = new cp.Ledger({ ceiling: 10, seed: 0.5, review: 0.25 })
  u.launch(inv1); u.settle([null])
  assert.equal(u.stopped, 'cost unknown')
  const n = new cp.Ledger({ ceiling: 10, seed: 0.5, review: 0.25 }); n.launch(inv1); n.settle([NaN])
  assert.equal(n.stopped, 'cost unknown')
  const tight = new cp.Ledger({ ceiling: 2, seed: 0.5, review: 0.25 })
  tight.reviewOutstanding = 1.2
  assert.deepEqual(tight.check(inv2), { ok: false, reason: 'cost ceiling' }, '1.2 outstanding plus 0.5 reviews plus 1.0 reserves is over 2')
  assert.equal(tight.check(inv1).ok, true)
  const r = new cp.Ledger({ ceiling: 10, seed: 0.5, review: 0.25 }); r.launch(inv2); r.settle([0.1, 0.1]); r.settleReview(0.2)
  assert.ok(Math.abs(r.reviewOutstanding - 0.25) < 1e-9 && Math.abs(r.spent - 0.4) < 1e-9, 'a settled review swaps its reserve for its cost')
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
    for (const arm of arms) {
      const kept = path.join(tmp, 'claude-eval-' + String(++n).padStart(4, '0'))
      fs.mkdirSync(path.join(kept, 'out'), { recursive: true })
      fs.writeFileSync(path.join(kept, 'out', 'trace.jsonl'), initLine(o.tools || R5) + '\n{"type":"result"}\n')
      const cost = typeof o.cost === 'function' ? o.cost(n) : o.cost ?? 0.1
      cases[0].arms[arm] = [{ score: 1, passed: true, turns: 3, costUsd: cost, ...(o.noJudgeCost ? {} : { judgeCostUsd: 0.01 }), durationSeconds: 5, error: null, tracePath: path.join(kept, 'out', 'trace.jsonl') }]
    }
    fs.writeFileSync(jsonPath, JSON.stringify({ claudeVersion: '2.1.337', partial: false, costUsd: 1, suite: { modelOverride: o.model || MODEL, judgeModel: o.judge || JUDGE, plugins: Array.from({ length: o.plugins ?? 1 }, () => ({ name: 'devflow' })) }, cases }))
    return { status: 0 }
  }
  run.calls = []
  return run
}
const setup = (extra = []) => { const o = cp.parseArgs([...BASE, '--out', tmpdir('pilot-out-'), '--already-spent-usd', '0', ...extra]); o.head = 'abc1234def'; return o }
const list = n => cp.plan().pilot.slice(0, n)

test('a run keeps each trace and out/ in artifacts, removes the kept folder after the check, and sums the cost', () => {
  const tmp = tmpdir('pilot-tmp-')
  const o = setup()
  const run = fakeClaude(tmp)
  const { summary } = cp.runInvocations(list(7), o, { run, tmp })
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
  assert.equal(summary.reviewReservesOutstandingUsd, 0.5, 'one behavior case, two reviews, still outstanding')
  assert.match(summary.invocations[0].command, /^claude plugin eval /)
})

test('spend before the run counts against the same ceiling, and the probe spend is added for the pilot', () => {
  assert.equal(cp.parseArgs(BASE).alreadySpent, 0.11, 'the earlier probe, about 0.11, is the default')
  assert.throws(() => cp.parseArgs([...BASE, '--already-spent-usd', '-1']), /0 or more/)
  const tmp = tmpdir('pilot-tmp-')
  const run = fakeClaude(tmp)
  const tight = setup()
  tight.ceiling = 1; tight.alreadySpent = 0.6
  const { summary } = cp.runInvocations(list(3), tight, { run, tmp })
  assert.equal(run.calls.length, 0, '0.6 spent plus a 0.5 reserve is over 1')
  assert.equal(summary.stopped, 'cost ceiling')
  const prior = setup(['--already-spent-usd', '0.11'])
  const t2 = tmpdir('pilot-tmp-')
  const ok = cp.runInvocations(list(1), prior, { run: fakeClaude(t2), tmp: t2 })
  assert.ok(Math.abs(ok.summary.spentUsd - (0.11 + 0.11)) < 1e-9)
  assert.equal(ok.summary.alreadySpentUsd, 0.11)
})

test('a copy that does not verify keeps the kept folder and marks the trial invalid', () => {
  const tmp = tmpdir('pilot-tmp-')
  const o = setup()
  const corrupt = (a, b) => { fs.cpSync(a, b, { recursive: true }); fs.appendFileSync(path.join(b, 'trace.jsonl'), 'x') }
  const { summary } = cp.runInvocations(list(1), o, { run: fakeClaude(tmp), tmp, copy: corrupt })
  assert.equal(summary.trials[0].valid, false)
  assert.match(summary.trials[0].problems[0], /trace copy not verified/)
  assert.equal(fs.readdirSync(tmp).length, 1, 'the kept folder stays')
})

test('exposed tools beyond R5 mark the trials invalid and stop the run before the next launch', () => {
  const tmp = tmpdir('pilot-tmp-')
  const o = setup()
  const run = fakeClaude(tmp, { tools: [...R5, 'Task', 'TaskStop', 'ToolSearch'] })
  const { summary } = cp.runInvocations(list(5), o, { run, tmp })
  assert.equal(run.calls.length, 1)
  assert.equal(summary.trials[0].valid, false)
  assert.match(summary.trials[0].problems[0], /exposed tools differ from R5: exposed beyond R5: Task TaskStop ToolSearch/)
  assert.equal(summary.stopped, 'exposed tools differ from R5')
  assert.deepEqual(summary.unrun.map(u => u.id), list(5).slice(1).map(i => i.id), 'the rest is unrun, with the reason')
  assert.ok(summary.unrun.every(u => u.reason === 'exposed tools differ from R5'))
})

test('a wrong model, judge or plugin count, a partial or failed launch and a missing result each stop the run', () => {
  const stops = [
    { model: 'claude-opus-5-5' }, { judge: 'claude-haiku-4-5' }, { plugins: 2 }, { exit: 2 }, { exit: null },
  ]
  for (const o2 of stops) {
    const tmp = tmpdir('pilot-tmp-')
    const run = fakeClaude(tmp, o2)
    const { summary } = cp.runInvocations(list(3), setup(), { run, tmp })
    assert.equal(run.calls.length, 1, JSON.stringify(o2))
    assert.match(summary.stopped, /^invocation problem/, JSON.stringify(o2))
    assert.equal(summary.unrun.length, 2)
  }
})

test('the S5 stop: the cost ceiling, a trial above its reserve and an unknown cost leave the rest unrun', () => {
  const tmp = tmpdir('pilot-tmp-')
  const small = setup()
  small.ceiling = 0.7
  const run = fakeClaude(tmp)
  const { summary } = cp.runInvocations(list(6), small, { run, tmp })
  assert.equal(run.calls.length, 5, 'the sixth would need 0.55 spent plus a 0.165 reserve, over 0.7')
  assert.equal(summary.stopped, 'cost ceiling')
  assert.equal(summary.unrun.length, 6 - run.calls.length)
  assert.ok(run.calls.every(a => Number(a[a.indexOf('--max-cost-usd') + 1]) > 0), 'every launch had a positive host ceiling')
  const dear = fakeClaude(tmpdir('pilot-tmp-'), { cost: 3 })
  const r2 = cp.runInvocations(list(3), setup(), { run: dear, tmp: undefined })
  assert.equal(dear.calls.length, 1)
  assert.equal(r2.summary.stopped, 'trial above its reserve')
  assert.ok(r2.summary.excessUsd > 2)
  const nocost = fakeClaude(tmpdir('pilot-tmp-'), { cost: NaN })
  assert.equal(cp.runInvocations(list(3), setup(), { run: nocost }).summary.stopped, 'cost unknown')
  // a judge cost that is absent is unknown for a case with an llm grader, and zero for a case without one
  const behaviorInv = cp.plan().pilot.find(i => i.kind === 'behavior')
  const t3 = tmpdir('pilot-tmp-')
  const r3 = cp.runInvocations([behaviorInv], setup(), { run: fakeClaude(t3, { noJudgeCost: true }), tmp: t3 })
  assert.equal(r3.summary.stopped, 'cost unknown')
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

test('the pilot refuses to start without a passing probe for this commit and disallow list', () => {
  const o = setup()
  assert.match(cp.probeProblem(o), /run with --probe first/)
  const write = p => fs.writeFileSync(path.join(o.out, 'probe.json'), JSON.stringify(p))
  write({ ok: false, head: o.head, disallow: cp.DISALLOW }); assert.match(cp.probeProblem(o), /differ from R5/)
  write({ ok: true, head: 'other', disallow: cp.DISALLOW }); assert.match(cp.probeProblem(o), /not at abc1234def/)
  write({ ok: true, head: o.head, disallow: ['Agent'] }); assert.match(cp.probeProblem(o), /another disallow list/)
  write({ ok: true, head: o.head, disallow: cp.DISALLOW }); assert.equal(cp.probeProblem(o), '')
})

test('the probe runs the probe case on both arms, writes probe.json and passes only when both tool lists match R5', () => {
  const p = cp.plan()
  const good = tmpdir('pilot-tmp-')
  const o = setup()
  const r = cp.runProbe(o, p, { run: fakeClaude(good), tmp: good })
  assert.equal(r.ok, true, r.lines.join('\n'))
  assert.equal(r.summary.trials.length, 2)
  const written = JSON.parse(fs.readFileSync(path.join(o.out, 'probe.json'), 'utf8'))
  assert.deepEqual([written.ok, written.head, written.case], [true, o.head, p.probe.case])
  assert.equal(cp.probeProblem(o), '', 'the pilot may start')
  const badTmp = tmpdir('pilot-tmp-')
  const o2 = setup()
  const bad = cp.runProbe(o2, p, { run: fakeClaude(badTmp, { tools: [...R5, 'Task', 'ToolSearch'] }), tmp: badTmp })
  assert.equal(bad.ok, false)
  assert.match(bad.lines.join('\n'), /exposed beyond R5: Task ToolSearch/)
  assert.match(cp.probeProblem(o2), /differ from R5/, 'a failed probe keeps the pilot from starting')
})

test('the dry run prints the 17 commands, two with --scaffold, and the estimate, and launches nothing', () => {
  const r = spawnSync(process.execPath, [path.join(__dirname, 'claude-pilot.cjs'), '--dry-run', '--model', MODEL, '--judge-model', JUDGE, '--ceiling-usd', '30'], { encoding: 'utf8', windowsHide: true, timeout: 120000 })
  assert.equal(r.status, 0, r.stderr)
  const cmds = r.stdout.split('\n').filter(l => l.startsWith('claude plugin eval '))
  assert.equal(cmds.length, 17)
  assert.equal(cmds.filter(c => / --scaffold( |$)/.test(c)).length, 2)
  assert.ok(cmds.every(c => c.includes('--disallow-tools Agent Task TodoWrite TaskCreate TaskGet TaskList TaskUpdate TaskStop ToolSearch') && c.includes('--no-publish') && c.includes('--keep-temp')))
  assert.match(r.stdout, /"invocations":17,"trials":28,"probeTrials":2,"seedReservesUsd":14,"reviewReservesUsd":5.5,"ceilingUsd":30/)
  const probe = spawnSync(process.execPath, [path.join(__dirname, 'claude-pilot.cjs'), '--dry-run', '--probe', '--model', MODEL, '--judge-model', JUDGE, '--ceiling-usd', '30'], { encoding: 'utf8', windowsHide: true, timeout: 120000 })
  assert.equal(probe.stdout.split('\n').filter(l => l.startsWith('claude plugin eval ')).length, 1, 'the probe is one case')
  assert.ok(!/ --scaffold/.test(probe.stdout))
  const noCeiling = spawnSync(process.execPath, [path.join(__dirname, 'claude-pilot.cjs'), '--dry-run', '--model', MODEL, '--judge-model', JUDGE], { encoding: 'utf8', windowsHide: true })
  assert.equal(noCeiling.status, 2)
})
