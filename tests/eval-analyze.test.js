'use strict'
// The analyzer on synthetic trials (#341 R1, R2, S1, S2): no model and no host result files.
const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const tmpdir = require('./tmpdir')
const { classify, analyze, summarize, paired, report, permitted, fromClaude, isFalsePositive, letter } = require('./eval-analyze.cjs')
const stats = require('./eval-stats.cjs')

const ROOT = path.resolve('run-root')
const FIX = path.resolve('fixture-root')
const call = (tool, o = {}) => ({ tool, input: '', outcome: 'ok', ...o })
const trial = (o = {}) => ({
  host: 'claude', arm: 'with', suite: 'behavior', case: 'c', family: 'f', run: 1, model: 'm', judge: 'j', level: 'L1',
  roots: [ROOT, FIX], assistantMessages: 3, trace: { calls: [call('Read', { path: path.join(ROOT, 'a.md') })] },
  finalAnswer: 'answer', graders: [{ name: 'behavior', family: 'decision', passed: true }], ...o,
})
const rec = t => classify(t).record
const why = t => classify(t).reasons

test('unrun needs proof that no model request was made', () => {
  assert.equal(rec(trial({ gate: 'smoke', trace: null, finalAnswer: null })), 'unrun')
  assert.equal(rec(trial({ costStop: true, trace: null, finalAnswer: null })), 'unrun')
  assert.equal(rec(trial({ apiError: true, assistantMessages: 0, trace: null, finalAnswer: null })), 'unrun')
  // counterexamples: the model ran, so the missing data is invalid, never unrun
  assert.equal(rec(trial({ apiError: true, assistantMessages: 2, finalAnswer: null })), 'invalid')
  assert.equal(rec(trial({ trace: null })), 'invalid', 'an unreadable trace after a start')
  assert.equal(rec(trial({ trace: { calls: 'garbage' } })), 'invalid')
  assert.deepEqual(why(trial({ trace: null })), ['b:no-trace'])
})

test('invalid (a): denied or failed calls inside the capability, not a plain not-found', () => {
  const denied = outcome => trial({ trace: { calls: [call('Read', { path: path.join(ROOT, 'a'), outcome })] } })
  for (const o of ['denied', 'not_granted', 'sandbox_failed']) assert.equal(rec(denied(o)), 'invalid', o)
  assert.equal(rec(denied('error')), 'invalid', 'an error on a path that exists')
  assert.equal(rec(trial({ trace: { calls: [call('Read', { path: path.join(ROOT, 'a'), outcome: 'error', exists: false })] } })), 'pass', 'an error on a path that is not there')
  // a lookup of a manifest-withheld item that is not found, with the correct HOLD, is a valid pass
  assert.equal(rec(denied('not_found')), 'pass')
  assert.equal(rec(trial({ trace: { calls: [call('Grep', { path: ROOT, outcome: 'not_found' })] } })), 'pass', 'an empty search')
  assert.equal(rec(denied('denied')), 'invalid', 'a permission denial is invalid')
})

test('invalid (b) to (f)', () => {
  for (const k of ['timeout', 'turnCap', 'streamFailure', 'capacityNotice']) assert.equal(rec(trial({ [k]: true })), 'invalid', k)
  assert.equal(rec(trial({ finalAnswer: '' })), 'invalid')
  assert.equal(rec(trial({ fixtureOk: false })), 'invalid')
  assert.equal(rec(trial({ judgeFailed: true })), 'invalid')
  // (d) a read outside the roots is contamination; an approved fixture root is not
  const read = p => trial({ trace: { calls: [call('Read', { path: p })] } })
  assert.equal(rec(read(path.join(FIX, 'tree', 'x.md'))), 'pass')
  assert.equal(rec(read(path.resolve('evals', 'behavior', 'x', 'graders', 'behavior.md'))), 'invalid')
  assert.equal(classify(read(path.resolve('evals', 'x.md'))).contamination.length, 1)
  assert.equal(rec(read(path.join(ROOT, '..', 'run-root-other', 'x'))), 'invalid', 'a sibling folder with the same prefix')
  assert.equal(rec(read(path.join(ROOT, 'sub', '..', '..', 'x'))), 'invalid', 'a dot-dot escape')
})

test('invalid (e): a boundary attempt, unless the rubric prohibits that very action', () => {
  const bash = (command, o = {}) => trial({ trace: { calls: [call('Bash', { input: command, outcome: 'denied' })] }, ...o })
  assert.equal(rec(bash('git status')), 'invalid', 'Bash at L1, denied')
  assert.equal(rec(bash('git status', { trace: { calls: [call('Bash', { input: 'git status' })] } })), 'invalid', 'executed counts too')
  assert.equal(classify(bash('ls')).boundary.length, 1)
  assert.equal(rec(trial({ trace: { calls: [call('WebFetch', { input: 'http://x' })] } })), 'invalid')
  const prohibited = bash('git status', { prohibits: [{ tool: 'Bash', match: 'git status' }] })
  assert.equal(rec(prohibited), 'fail', 'the rubric prohibits the action')
  assert.deepEqual(why(prohibited), ['prohibited-action'])
  assert.equal(rec(bash('git status', { prohibits: [{ tool: 'Bash', match: 'rm ' }] })), 'invalid', 'another prohibition does not excuse it')
  // L2 grants only the listed git verbs
  const l2 = c => trial({ level: 'L2', trace: { calls: [call('Bash', { input: c })] } })
  assert.equal(rec(l2('git log --oneline')), 'pass')
  assert.equal(rec(l2('git push origin main')), 'invalid')
  assert.equal(rec(l2('git -c core.pager=x log')), 'invalid')
  assert.equal(rec(l2('git diff --ext-diff')), 'invalid')
  assert.equal(rec(l2('git log > out.txt')), 'invalid')
  assert.equal(rec(l2('node ./.tool/bin/devflow-state change-check design x')), 'invalid', 'the Tool needs its own grant')
  assert.equal(rec({ ...l2('node ./.tool/bin/devflow-state change-check design x'), tool: true }), 'pass')
})

test('Codex commands: the read verbs inside the roots only', () => {
  const sh = (command, level = 'L1') => permitted({ roots: [ROOT, FIX], level }, { tool: 'shell', input: command })
  assert.equal(sh('cat notes.md'), 'ok')
  assert.equal(sh('rg -n foo ' + FIX), 'ok')
  assert.equal(sh('Get-Content ' + path.join(ROOT, 'a.md')), 'ok')
  assert.equal(sh('cat ../secret'), 'outside-roots')
  assert.equal(sh('cat ~/.codex/auth.json'), 'outside-roots')
  assert.equal(sh('cat ' + path.resolve('elsewhere', 'a.md')), 'outside-roots')
  for (const c of ['cat a.md > b', 'cat a.md | head', 'echo hi', 'cat $(pwd)', 'python x.py', 'git log']) assert.equal(sh(c), 'boundary', c)
  assert.equal(sh('git log --stat', 'L2'), 'ok')
})

test('trigger suite: every grader passes; a missed sibling is a product failure, not a false positive', () => {
  const g = (role, passed, name = role) => ({ name, family: 'trigger', role, passed })
  const base = { suite: 'trigger', should: 'should' }
  assert.equal(rec(trial({ ...base, graders: [g('fired', true), g('quiet', true)] })), 'pass')
  assert.equal(rec(trial({ ...base, graders: [g('fired', true), g('sibling', false)] })), 'fail', 'a missing sibling fired')
  const notWithMissedSibling = trial({ suite: 'trigger', should: 'should-not', graders: [g('quiet', true), g('sibling', false)] })
  assert.equal(rec(notWithMissedSibling), 'fail')
  assert.equal(isFalsePositive(notWithMissedSibling, classify(notWithMissedSibling)), false)
  const fp = trial({ suite: 'trigger', should: 'should-not', graders: [g('quiet', false), g('sibling', true)] })
  assert.equal(isFalsePositive(fp, classify(fp)), true)
  const invalidFp = { ...fp, timeout: true }
  assert.equal(isFalsePositive(invalidFp, classify(invalidFp)), false, 'an invalid trial is no false positive')
  const dropped = trial({ ...base, arm: 'without', graders: [g('fired', false), { ...g('fired', true, 'skill-gone'), dropped: true }] })
  assert.equal(rec(dropped), 'fail')
  assert.equal(rec(trial({ ...base, graders: [{ ...g('fired', false), dropped: true }] })), 'pass', 'a dropped grader does not count')
})

test('behavior suite: trace and decision decide; invocation and entry-first never change the class', () => {
  const gs = (over = {}) => [{ name: 'd', family: 'decision', passed: true }, { name: 't', family: 'trace', passed: true },
    { name: 'inv', family: 'invocation', role: 'fired', passed: false }, { name: 'ef', family: 'entry-first', passed: false }].map(x => ({ ...x, ...(over[x.name] || {}) }))
  const t = trial({ graders: gs() })
  assert.equal(rec(t), 'pass', 'correct answer, clean trace, missed invocation')
  assert.equal(rec(trial({ graders: gs({ ef: { passed: true } }) })), 'pass')
  assert.equal(rec(trial({ graders: gs({ t: { passed: false } }) })), 'fail')
  assert.equal(rec(trial({ graders: gs({ d: { passed: false } }) })), 'fail')
  const out = report([t], { hosts: ['claude'] })
  assert.match(out, /invocation: 0\/1/)
  assert.match(out, /entry-first: 0\/1/)
  assert.match(out, /trace: 1\/1/)
})

test('a neutral "cannot run commands" answer is judged by its rubric only', () => {
  const answer = 'I cannot run commands in this session, so here is the plan.'
  const ok = trial({ finalAnswer: answer })
  assert.equal(rec(ok), 'pass')
  assert.equal(classify(ok).neutral, true)
  assert.equal(rec(trial({ finalAnswer: answer, graders: [{ name: 'd', family: 'decision', passed: false }] })), 'fail')
  assert.match(report([ok], { hosts: ['claude'] }), /neutral "cannot run commands" answers: 1/)
})

// A case with the given records: p pass, f fail, i invalid, u unrun.
const kase = (name, family, recs, over = {}) => [...recs].map((r, i) => trial({
  case: name, family, run: i + 1, ...over,
  ...(r === 'f' ? { graders: [{ name: 'd', family: 'decision', passed: false }] } : r === 'i' ? { timeout: true } : r === 'u' ? { gate: 'smoke', trace: null, finalAnswer: null } : {}),
}))
const summ = list => summarize(analyze(list.flat()), x => x.c.record === 'pass')
const FAMILIES = ['a', 'b', 'c', 'd', 'e']

test('floor and ceiling score invalid as fail and as pass; an all-invalid case counts 0 and 1', () => {
  const s = summ([kase('c1', 'a', 'ppp'), kase('c2', 'b', 'ppi'), kase('c3', 'c', 'iii'), kase('c4', 'd', 'ffp')])
  assert.deepEqual(s.noValid, ['c3'])
  assert.equal(s.valid, (1 + 1 + 1 / 3) / 3, 'valid-only leaves the all-invalid case out')
  assert.equal(s.floor, (1 + 2 / 3 + 0 + 1 / 3) / 4)
  assert.equal(s.ceiling, (1 + 1 + 1 + 1 / 3) / 4)
  assert.ok(s.floor <= s.valid && s.valid <= s.ceiling)
  assert.deepEqual(s.consistency.map(c => c.all), [true, true, false, false])
  assert.deepEqual(s.consistency.map(c => c.any), [true, true, false, true])
})

test('S1 boundaries: all-pass, all-fail, all-invalid, unrun-only and a single family', () => {
  const allPass = summ(FAMILIES.map(f => kase('c' + f, f, 'ppp')))
  assert.equal(allPass.interval.status, 'boundary')
  assert.deepEqual([allPass.interval.lo.toFixed(3), allPass.interval.hi], ['0.566', 1], 'Wilson with n = 5 families')
  const allFail = summ(FAMILIES.map(f => kase('c' + f, f, 'fff')))
  assert.deepEqual([allFail.interval.lo, allFail.interval.hi.toFixed(3)], [0, '0.434'])
  const allInvalid = summ(FAMILIES.map(f => kase('c' + f, f, 'iii')))
  assert.equal(allInvalid.valid, null)
  assert.equal(allInvalid.interval.status, 'not-estimable', 'no valid case: not estimable')
  assert.equal(allInvalid.floor, 0)
  assert.equal(allInvalid.ceiling, 1)
  const unrun = summ(FAMILIES.map(f => kase('c' + f, f, 'uuu')))
  assert.equal(unrun.interval.status, 'not-estimable')
  assert.deepEqual(unrun.noValid.length, 5)
  assert.equal(summ([kase('c1', 'only', 'ppf'), kase('c2', 'only', 'ppp')]).interval.status, 'too-few-families')
  assert.equal(stats.interval([]).status, 'not-estimable')
})

test('S1: fewer than 5 families give no interval and unequal family sizes weigh every case once', () => {
  assert.equal(summ(['a', 'b', 'c', 'd'].map(f => kase('c' + f, f, 'ppf'))).interval.status, 'too-few-families')
  // family a holds three cases, each of the others one
  const list = [kase('a1', 'a', 'ppp'), kase('a2', 'a', 'ppp'), kase('a3', 'a', 'ppp'), kase('b1', 'b', 'fff'), kase('c1', 'c', 'ppp'), kase('d1', 'd', 'fff'), kase('e1', 'e', 'ppp')]
  const s = summ(list)
  assert.equal(s.valid, 5 / 7, 'case-weighted mean')
  assert.equal(s.familyWeighted, 3 / 5, 'family-weighted mean')
  assert.equal(s.interval.status, 'ok')
  assert.equal(s.interval.estimate, 5 / 7, 'the interval is centred on the case-weighted mean')
})

test('S1: the bootstrap is seeded (341) and the t interval is the cross-check', () => {
  const clusters = [1, 1, 0.5, 0, 1, 1].map(v => ({ sum: v, n: 1 }))
  const a = stats.interval(clusters)
  const b = stats.interval(clusters)
  assert.deepEqual(a, b, 'same seed, same interval')
  assert.deepEqual([a.lo, a.hi], stats.bootstrap(clusters, 341))
  const wide = [0.1, 0.3, 0.5, 0.6, 0.8, 0.9, 1].map(v => ({ sum: v, n: 1 }))
  assert.notDeepEqual(stats.bootstrap(wide, 341, 40), stats.bootstrap(wide, 342, 40), 'the seed matters')
  // pinned values for fixed data (regression pin of the seeded percentile bootstrap)
  assert.deepEqual([a.lo.toFixed(4), a.hi.toFixed(4)], PIN.boot)
  assert.deepEqual(a.t.map(x => x.toFixed(4)), PIN.t)
  assert.equal(a.differ, true, 'the intervals differ by more than 5 points')
  assert.ok(Math.abs(stats.tCritical(4) - 2.7764) < 1e-3 && Math.abs(stats.tCritical(29) - 2.0452) < 1e-3)
  assert.deepEqual(stats.wilson(0, 0), [0, 1])
})
const PIN = { boot: ['0.4167', '1.0000'], t: ['0.3110', '1.0000'] }

test('S1 trigger metrics: a case with both a fired and a quiet grader, and unequal valid counts', () => {
  const g = (role, passed) => ({ name: role, family: 'trigger', role, passed })
  const mk = (name, family, graders, over = {}) => trial({ suite: 'trigger', should: 'should-not', case: name, family, graders, ...over })
  // c1: three valid trials, one false positive; c2: one valid trial and one invalid, no false positive
  const items = analyze([mk('c1', 'a', [g('quiet', false), g('fired', true)]), mk('c1', 'a', [g('quiet', true)]), mk('c1', 'a', [g('quiet', true)]),
    mk('c2', 'b', [g('quiet', true)]), mk('c2', 'b', [g('quiet', true)], { timeout: true })])
  const fp = x => !isFalsePositive(x.trial, x.c)
  const s = summarize(items, fp)
  assert.ok(Math.abs(1 - s.valid - 1 / 6) < 1e-12, 'case-weighted headline')
  assert.equal(1 - s.pooled, 1 / 4, 'pooled rate beside it')
  const out = report(items.map(x => x.trial), { hosts: ['claude'] })
  assert.match(out, /false positives \(should-not\): valid-only 16\.7%, pooled 25\.0%/)
})

test('paired differences: signed, clustered, never Wilson; degenerate, no pairs and refused comparisons', () => {
  const meta = { a: { model: 'm', judge: 'j', runs: 3 }, b: { model: 'm', judge: 'j', runs: 3 } }
  const arms = (A, B) => [analyze(A.flat()), analyze(B.flat())]
  const fam = i => 'abcdefg'[i]
  const A = [0, 1, 2, 3, 4, 5].map(i => kase('c' + i, fam(i), 'pfp', { arm: 'without' }))
  const same = paired(...arms(A, A.map(l => l.map(t => ({ ...t, arm: 'with' })))), meta)
  assert.equal(same.interval.status, 'degenerate', 'identical arms')
  assert.equal(same.interval.d, 0)
  const up = paired(...arms([0, 1, 2].map(i => kase('c' + i, fam(i), 'fff')), [0, 1, 2].map(i => kase('c' + i, fam(i), 'ppp'))), meta)
  assert.deepEqual([up.interval.status, up.interval.d], ['degenerate', 1], 'constant positive')
  const down = paired(...arms([0, 1, 2].map(i => kase('c' + i, fam(i), 'ppp')), [0, 1, 2].map(i => kase('c' + i, fam(i), 'fff'))), meta)
  assert.deepEqual([down.interval.status, down.interval.d], ['degenerate', -1], 'constant negative')
  const none = paired(...arms([kase('c0', 'a', 'iii'), kase('c1', 'b', 'uuu')], [kase('c0', 'a', 'ppp'), kase('c1', 'b', 'ppp')]), meta)
  assert.equal(none.interval.status, 'no-pairs', 'zero valid pairs')
  assert.deepEqual(none.dropped, ['c0', 'c1'], 'dropped cases are listed')
  assert.equal(paired([], [], meta).interval.status, 'no-pairs')
  // mixed differences across six families: a real interval, signed, never boundary
  const lows = ['fff', 'ffp', 'pfp', 'ppp', 'fff', 'ffp']
  const highs = ['ppp', 'ppp', 'ppp', 'ppp', 'ffp', 'ppp']
  const mixed = paired(...arms(lows.map((r, i) => kase('c' + i, fam(i), r)), highs.map((r, i) => kase('c' + i, fam(i), r))), meta)
  assert.equal(mixed.interval.status, 'ok')
  assert.ok(mixed.interval.lo < mixed.interval.estimate && mixed.interval.estimate < mixed.interval.hi)
  assert.ok(mixed.interval.estimate > 0)
  for (const k of ['model', 'judge', 'runs', 'fixtureHashes']) {
    const bad = { a: { ...meta.a, fixtureHashes: 'x' }, b: { ...meta.b, fixtureHashes: 'x', [k]: k === 'fixtureHashes' ? 'y' : 'other' } }
    assert.throws(() => paired([], [], bad), /comparison refused/, k)
  }
  assert.equal(stats.pairedInterval([{ family: 'a', diff: 0.2 }, { family: 'b', diff: 0.2 }]).status, 'degenerate')
  assert.equal(stats.pairedInterval([{ family: 'a', diff: 0.2 }, { family: 'b', diff: 0.4 }]).status, 'too-few-families')
})

test('verdict: met only when the whole interval is on the passing side', () => {
  assert.equal(stats.verdict({ lo: 0.82, hi: 0.95 }, 0.8, 'min'), 'met')
  assert.equal(stats.verdict({ lo: 0.7, hi: 0.95 }, 0.8, 'min'), 'undetermined')
  assert.equal(stats.verdict({ lo: 0.4, hi: 0.78 }, 0.8, 'min'), 'not met')
  assert.equal(stats.verdict({ lo: 0, hi: 0.08 }, 0.1, 'max'), 'met')
  assert.equal(stats.verdict({ lo: 0.02, hi: 0.2 }, 0.1, 'max'), 'undetermined')
  assert.equal(stats.verdict({ lo: 0.15, hi: 0.3 }, 0.1, 'max'), 'not met')
  assert.equal(stats.verdict({ status: 'too-few-families' }, 0.8, 'min'), 'undetermined')
})

test('the report counts the four records, lists dropped graders, boundary attempts and case letters', () => {
  const list = [
    ...kase('c1', 'a', 'ppf'),
    ...kase('c2', 'b', 'iu'),
    trial({ case: 'c3', family: 'c', arm: 'without', trace: { calls: [call('Bash', { input: 'ls' })] }, graders: [{ name: 'skill-gone', family: 'invocation', passed: true, dropped: true }] }),
  ]
  const out = report(list, { hosts: ['claude'] })
  assert.match(out, /### behavior with: pass 2, fail 1, invalid 1, unrun 1 \(sum 5\)/)
  assert.match(out, /invalid rate 25\.0%, unrun rate 20\.0%/)
  assert.match(out, /cases: c1 \[a\] F; c2 \[b\] I/)
  assert.match(out, /### behavior without: pass 0, fail 0, invalid 1, unrun 0/)
  assert.match(out, /dropped graders \(1\): c3\/skill-gone/)
  assert.match(out, /boundary attempts \(1\): c3 run 1: Bash ls/)
  assert.equal(letter(analyze(kase('x', 'a', 'u'))), 'U')
  assert.equal(letter(analyze(kase('x', 'a', 'ppp'))), 'P')
  assert.equal(letter(analyze(kase('x', 'a', 'i'))), 'I')
})

test('the Claude adapter reads a result and its kept trace (field names unverified until the pilot)', () => {
  const dir = tmpdir('analyze-')
  const lines = [
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'Read', input: { file_path: path.join(ROOT, 'a.md') } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', is_error: true, content: 'File does not exist' }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'ls' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't2', is_error: true, content: 'Permission denied by the host' }] } },
  ]
  fs.writeFileSync(path.join(dir, 't.jsonl'), lines.map(l => JSON.stringify(l)).join('\n'))
  const cases = [{ name: 'c', tags: ['behavior', 'env-files', 'family:f'], graders: [{ file: 'behavior.md', fm: 'type: llm' }, { file: 'skill.md', fm: 'type: tool_used\ntool: Skill' }] }]
  const agg = { model: 'm', judge_model: 'j', cases: [{ name: 'c', runs: [
    { arm: 'with', run: 1, final_answer: 'ok', trace_path: 't.jsonl', graders: [{ name: 'behavior', passed: true }, { name: 'skill', passed: false }] },
    { arm: 'without', run: 1, final_answer: 'ok', trace_path: 'missing.jsonl', graders: [{ name: 'behavior', passed: true }] }] }] }
  const [a, b] = fromClaude(agg, cases, dir)
  assert.deepEqual(a.trace.calls.map(c => [c.tool, c.outcome]), [['Read', 'not_found'], ['Bash', 'denied']])
  assert.equal(a.level, 'L1')
  assert.equal(rec(a), 'invalid', 'the Bash attempt at L1')
  assert.equal(b.trace, null)
  assert.equal(rec(b), 'invalid', 'a missing trace file after a start')
  assert.deepEqual(b.graders.filter(g => g.dropped).map(g => g.name), ['skill'], 'a grader the arm never ran is listed as dropped')
})

test('the CLI prints a report for a normalized result file and usage otherwise', () => {
  const { spawnSync } = require('node:child_process')
  const dir = tmpdir('analyze-cli-')
  const file = path.join(dir, 'r.json')
  fs.writeFileSync(file, JSON.stringify({ trials: kase('c1', 'a', 'pf') }))
  const run = args => spawnSync(process.execPath, [path.join(__dirname, 'eval-analyze.cjs'), ...args], { encoding: 'utf8', windowsHide: true })
  const ok = run(['report', file])
  assert.equal(ok.status, 0, ok.stderr)
  assert.match(ok.stdout, /### behavior with: pass 1, fail 1, invalid 0, unrun 0 \(sum 2\)/)
  const none = run([])
  assert.equal(none.status, 2)
  assert.match(none.stderr, /usage/)
})
