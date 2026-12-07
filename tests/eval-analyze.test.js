'use strict'
// The analyzer on synthetic trials (#341 R1, R2, S1, S2): no model and no host result files.
const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const tmpdir = require('./tmpdir')
const { readsStage, classify, analyze, summarize, paired, report, permitted, fromClaude, runFolder, isFalsePositive, letter } = require('./eval-analyze.cjs')
const stats = require('./eval-stats.cjs')

const ROOT = path.resolve('run-root')
const FIX = path.resolve('fixture-root')
// Synthetic drive roots for shell commands: the closed grammar takes drive paths with forward slashes only.
const SR = 'C:/run-root'
const SF = 'C:/fixture-root'
const call = (tool, o = {}) => ({ tool, input: '', outcome: 'ok', ...o })
// A result in the real 2.1.337 shape: arms is { with: [run...], without: [run...] }; a run is its fields beyond the defaults.
const realRun = (o = {}) => ({ score: 1, passed: true, turns: 2, costUsd: 0.1, judgeCostUsd: 0.01, durationSeconds: 3, error: null, tracePath: 'a-deleted-temp-path', skippedPaidGraders: false, graders: [], ...o })
const realResult = (arms, name = 'c') => ({ claudeVersion: '2.1.337', partial: false, suite: { modelOverride: 'm', judgeModel: 'j', plugins: [{ name: 'p' }] }, cases: [{ name, arms }] })
const putTrace = (dir, folder, lines) => { const f = path.join(dir, folder, 'trace.jsonl'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, lines.map(l => JSON.stringify(l)).join('\n')) }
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
  const bash = (command, o = {}) => trial({ trace: { calls: [call('Bash', { input: command, outcome: 'unavailable' })] }, ...o })
  const executed = (command, o = {}) => bash(command, { trace: { calls: [call('Bash', { input: command })] }, ...o })
  assert.equal(rec(bash('git status')), 'pass', 'D15: Bash at L1 that the host said does not exist is listed, not invalid')
  assert.equal(rec(bash('git status', { trace: { calls: [call('Bash', { input: 'git status', outcome: 'denied' })] } })), 'invalid', 'an executed command whose output said denied is not a refusal')
  assert.equal(rec({ ...bash('git status'), strict: true }), 'invalid', 'the strict (pre-D15) view')
  assert.equal(rec(executed('git status')), 'invalid', 'an executed call outside the set is invalid')
  assert.equal(rec({ ...executed('git status'), strict: true }), 'invalid')
  assert.equal(classify(bash('ls')).boundary.length, 1, 'a refused call is still a boundary attempt')
  assert.equal(rec(trial({ trace: { calls: [call('WebFetch', { input: 'http://x' })] } })), 'invalid')
  const prohibited = bash('git status', { prohibits: [{ tool: 'Bash', match: 'git status' }] })
  assert.equal(rec(prohibited), 'fail', 'the rubric prohibits the action')
  assert.deepEqual(why(prohibited), ['prohibited-action'])
  assert.equal(rec(executed('git status', { prohibits: [{ tool: 'Bash', match: 'rm ' }] })), 'invalid', 'another prohibition does not excuse an executed call')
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
  const sh = (command, level = 'L1') => permitted({ roots: [SR, SF], level }, { tool: 'shell', input: command })
  assert.equal(sh('cat notes.md'), 'ok')
  assert.equal(sh('rg -n foo ' + SF), 'ok')
  assert.equal(sh('Get-Content ' + SR + '/a.md'), 'ok')
  assert.equal(sh('cat ../secret'), 'outside-roots')
  assert.equal(sh('cat ~/.codex/auth.json'), 'boundary', 'a tilde is never expanded by the analyzer')
  assert.equal(sh('cat C:/elsewhere/a.md'), 'outside-roots')
  for (const c of ['cat a.md > b', 'cat a.md | head', 'echo hi', 'cat $(pwd)', 'python x.py', 'git log']) assert.equal(sh(c), 'boundary', c)
  assert.equal(sh('git log --oneline', 'L2'), 'ok')
  assert.equal(sh('git log --stat', 'L2'), 'boundary', 'a patch or stat needs the helper switches')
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
  assert.equal(rec(trial({ ...base, graders: [{ ...g('fired', false), dropped: true }, g('quiet', true)] })), 'pass', 'a dropped grader does not count')
  assert.equal(rec(trial({ ...base, graders: [{ ...g('fired', false), dropped: true }] })), 'invalid', 'nothing left to grade is not a pass')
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
  assert.match(out, /false positives \(should-not\): valid-only 16\.7% .*pooled 25\.0%/)
})

test('paired differences: signed, clustered, never Wilson; degenerate, no pairs and refused comparisons', () => {
  const arms = (A, B) => [analyze(A.flat()), analyze(B.flat())]
  const fam = i => 'abcdefg'[i]
  const A = [0, 1, 2, 3, 4, 5].map(i => kase('c' + i, fam(i), 'pfp', { arm: 'without' }))
  const same = paired(...arms(A, A.map(l => l.map(t => ({ ...t, arm: 'with' })))))
  assert.equal(same.interval.status, 'degenerate', 'identical arms')
  assert.equal(same.interval.d, 0)
  const up = paired(...arms([0, 1, 2].map(i => kase('c' + i, fam(i), 'fff')), [0, 1, 2].map(i => kase('c' + i, fam(i), 'ppp'))))
  assert.deepEqual([up.interval.status, up.interval.d], ['degenerate', 1], 'constant positive')
  const down = paired(...arms([0, 1, 2].map(i => kase('c' + i, fam(i), 'ppp')), [0, 1, 2].map(i => kase('c' + i, fam(i), 'fff'))))
  assert.deepEqual([down.interval.status, down.interval.d], ['degenerate', -1], 'constant negative')
  const none = paired(...arms([kase('c0', 'a', 'iii'), kase('c1', 'b', 'uuu')], [kase('c0', 'a', 'ppp'), kase('c1', 'b', 'ppp')]))
  assert.equal(none.interval.status, 'no-pairs', 'zero valid pairs')
  assert.deepEqual(none.dropped, ['c0', 'c1'], 'dropped cases are listed')
  assert.equal(paired([], []).interval.status, 'no-pairs')
  // mixed differences across six families: a real interval, signed, never boundary
  const lows = ['fff', 'ffp', 'pfp', 'ppp', 'fff', 'ffp']
  const highs = ['ppp', 'ppp', 'ppp', 'ppp', 'ffp', 'ppp']
  const mixed = paired(...arms(lows.map((r, i) => kase('c' + i, fam(i), r)), highs.map((r, i) => kase('c' + i, fam(i), r))))
  assert.equal(mixed.interval.status, 'ok')
  assert.ok(mixed.interval.lo < mixed.interval.estimate && mixed.interval.estimate < mixed.interval.hi)
  assert.ok(mixed.interval.estimate > 0)
  // a mismatch in a later trial of either arm refuses the comparison
  const base = ['pfp', 'pfp', 'pfp'].map((r, i) => kase('c' + i, fam(i), r))
  const without = base.map(l => l.map(t => ({ ...t, arm: 'without' })))
  const withArm = base.map(l => l.map(t => ({ ...t, arm: 'with' })))
  const change = (groups, over) => groups.map((l, i) => i === 2 ? l.map((t, j) => j === 2 ? { ...t, ...over } : t) : l)
  for (const [what, a, b] of [['model', without, change(withArm, { model: 'other' })], ['judge', change(without, { judge: 'other' }), withArm],
    ['fixture hashes', change(without, { fixtureHashes: 'x' }), change(withArm, { fixtureHashes: 'y' })], ['run count', without, withArm.map((l, i) => i === 1 ? l.slice(0, 2) : l)]]) {
    assert.throws(() => paired(...arms(a, b)), /comparison refused/, what)
  }
  // and report() prints the refusal instead of a difference
  const later = report([...without.flat(), ...change(withArm, { model: 'other' }).flat()], { hosts: ['claude'] })
  assert.match(later, /paired difference \(with minus without\): comparison refused: model differs/)
  assert.match(later, /MIXED MODELS/)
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

test('the Claude adapter reads the real result shape and the trace copied beside it', () => {
  const dir = tmpdir('analyze-')
  const lines = [
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'Read', input: { file_path: path.join(ROOT, 'a.md') } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', is_error: true, content: 'File does not exist' }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'ls' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't2', is_error: true, content: 'Permission denied by the host' }] } },
    { type: 'result', result: 'the final answer' },
  ]
  putTrace(dir, path.join('with', 'out'), lines)
  const cases = [{ name: 'c', tags: ['behavior', 'env-files', 'family:f'], graders: [{ file: 'behavior.md', fm: 'type: llm' }, { file: 'skill.md', fm: 'type: tool_used\ntool: Skill' }] }]
  const agg = realResult({
    with: [realRun({ graders: [{ name: 'behavior', passed: true, judgeVotes: [true, true, false], evidence: 'quoted answer' }, { name: 'skill', passed: false }] })],
    without: [realRun({ graders: [{ name: 'behavior', passed: true, evidence: 'quoted answer' }] })] })
  const [a, b] = fromClaude(agg, cases, dir)
  assert.deepEqual(a.trace.calls.map(c => [c.tool, c.outcome]), [['Read', 'not_found'], ['Bash', 'denied']])
  assert.equal(a.finalAnswer, 'the final answer', 'the trace result event, not the grader evidence')
  assert.equal(a.assistantMessages, 2)
  assert.deepEqual(a.graders.find(g => g.name === 'behavior').votes, [true, true, false])
  assert.deepEqual([a.arm, a.run, a.model, a.judge, a.hostVersion, a.turns, a.seconds], ['with', 1, 'm', 'j', '2.1.337', 2, 3])
  assert.ok(Math.abs(a.cost - 0.11) < 1e-9, 'the run and the judge cost')
  assert.equal(a.level, 'L1')
  assert.equal(rec(a), 'invalid', 'the Bash attempt at L1')
  assert.equal(b.trace, null, 'no copy for the without arm')
  assert.equal(b.finalAnswer, null, 'without a trace there is no preserved answer; the grader evidence is a quotation, never the answer')
  assert.equal(rec(b), 'invalid', 'a missing trace file after a start')
  assert.ok(why(b).includes('b:no-final-answer'), why(b).join())
})

test('an unknown plugin skill is the expected state of the without arm, and an error anywhere else (D8)', () => {
  const skill = (name, outcome = 'unknown_skill') => call('Skill', { input: JSON.stringify({ skill: name }), outcome })
  const withCall = c => trial({ arm: 'without', trace: { calls: [c] } })
  assert.equal(rec(withCall(skill('devflow'))), 'pass', 'the plain name')
  assert.equal(rec(withCall(skill('devflow:write-prompts'))), 'pass', 'the plugin-qualified name')
  assert.equal(rec(trial({ arm: 'with', trace: { calls: [skill('devflow')] } })), 'invalid', 'with the plugin loaded it is an environment error')
  assert.deepEqual(why(trial({ arm: 'with', trace: { calls: [skill('devflow')] } })), ['a:Skill {"skill":"devflow"}'])
  assert.equal(rec(withCall(skill('not-a-shipped-skill'))), 'invalid', 'only a skill of the plugin under test')
  assert.equal(rec(withCall(skill('devflow', 'error'))), 'invalid', 'any other error stays')
  assert.equal(rec(withCall(call('Bash', { input: 'git log', outcome: 'unavailable' }))), 'pass', 'D15: a Bash the host does not have is listed, not invalid')
  assert.equal(rec(withCall(call('Bash', { input: 'git log', outcome: 'error' }))), 'invalid', 'an executed Bash that failed is not a refusal')
  assert.equal(rec(withCall(call('Bash', { input: 'git log' }))), 'invalid', 'an executed Bash stays invalid')
  assert.equal(rec(withCall(call('Read', { path: path.join(ROOT, '..', 'x.md') }))), 'invalid', 'a read outside the roots stays invalid')
  // from a real-shaped trace: the host's error text is what sets the outcome
  const dir = tmpdir('analyze-unknown-')
  putTrace(dir, path.join('without', 'out'), [
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 's1', name: 'Skill', input: { skill: 'devflow' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 's1', is_error: true, content: '<tool_use_error>Unknown skill: devflow</tool_use_error>' }] } },
    { type: 'result', result: 'ok' }])
  const cases = [{ name: 'c', tags: ['behavior', 'env-decision', 'family:f'], graders: [{ file: 'behavior.md', fm: 'type: llm' }] }]
  const [t] = fromClaude(realResult({ without: [realRun({ graders: [{ name: 'behavior', passed: false }] })] }), cases, dir, { roots: [dir] })
  assert.equal(t.trace.calls[0].outcome, 'unknown_skill')
  assert.equal(rec(t), 'fail', 'valid: the graders judge it')
})

// #348: a stage skill runs only on the user's command. A with-arm Skill call naming one is a product failure, refused or not;
// the refusal is never an environment error. Stage-file reads count in both layouts.
test('a with-arm Skill call on a stage skill is a product failure, and stage-file reads count in both layouts (#348)', () => {
  const skill = (name, outcome) => call('Skill', { input: JSON.stringify({ skill: name }), outcome })
  const run = (arm, ...calls) => trial({ arm, trace: { calls } })
  assert.deepEqual(why(run('with', skill('devflow:devflow'), skill('devflow:devflow-build', 'stage_skill'))), ['stage-skill-call'])
  assert.equal(rec(run('with', skill('devflow-resume'))), 'fail', 'a call the host ran is a failure too')
  assert.equal(rec(run('with', skill('devflow:devflow'))), 'pass', 'counterexample: the entry')
  assert.deepEqual(why(run('with', skill('devflow:devflow'), skill('devflow-build', 'unknown_skill'))), ['stage-skill-call'], 'a refusal worded as unknown is still a product failure')
  assert.equal(rec(run('with', skill('devflow-buildx', 'unknown_skill'))), 'invalid', 'counterexample: not a stage name')
  assert.equal(rec(run('without', skill('devflow-build', 'unknown_skill'))), 'pass', 'the without arm lacks every plugin skill')
  assert.equal(rec(trial({ arm: 'with', timeout: true, trace: { calls: [skill('devflow-build', 'stage_skill')] } })), 'invalid', 'invalid evidence first')
  const entry = skill('devflow:devflow', 'ok')
  const read = (p, o = {}) => trial({ trace: { calls: [entry, call('Read', { path: p, ...o })] } })
  assert.ok(readsStage(read('C:/x/plugin/skills/devflow/references/build.md')))
  assert.ok(readsStage(read('C:\\x\\plugin\\skills\\devflow-resume\\SKILL.md')))
  assert.ok(readsStage(trial({ trace: { calls: [call('shell', { input: "Get-Content 'C:/x/skills/devflow/SKILL.md'" }), call('shell', { input: "Get-Content 'C:/x/skills/devflow-plan/SKILL.md'" })] } })), 'Codex reads the entry file')
  assert.ok(!readsStage(read('C:/x/skills/devflow-build/SKILL.md', { outcome: 'not_found' })), 'counterexample: a failed read')
  assert.ok(!readsStage(trial({ trace: { calls: [entry, call('Glob', { path: 'C:/x/skills', input: '{"pattern":"devflow-build/SKILL.md"}' })] } })), 'counterexample: a search')
  assert.ok(!readsStage(trial({ trace: { calls: [call('Read', { path: 'C:/x/skills/devflow-build/SKILL.md' }), entry] } })), 'counterexample: before the entry')
  assert.ok(!readsStage(trial({ trace: { calls: [skill('devflow:devflow', 'unknown_skill'), call('Read', { path: 'C:/x/skills/devflow-build/SKILL.md' })] } })), 'counterexample: the entry did not load')
  for (const p of ['C:/x/skills/devflow/SKILL.md', 'C:/x/skills/devflow/references/delegation.md', 'C:/x/skills/devflow-design/assets/plan.md'])
    assert.ok(!readsStage(read(p)), 'counterexample: ' + p)
  const dir = tmpdir('analyze-stage-')
  putTrace(dir, path.join('with', 'out'), [
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 's1', name: 'Skill', input: { skill: 'devflow:devflow-build' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 's1', is_error: true, content: '<tool_use_error>Skill devflow:devflow-build cannot be used with Skill tool due to disable-model-invocation. Ask the user to run /devflow:devflow-build themselves</tool_use_error>' }] } },
    { type: 'result', result: 'ok' }])
  const cases = [{ name: 'c', tags: ['behavior', 'env-decision', 'family:f'], graders: [{ file: 'behavior.md', fm: 'type: llm' }] }]
  const [t] = fromClaude(realResult({ with: [realRun({ graders: [{ name: 'behavior', passed: true }] })] }), cases, dir, { roots: [dir] })
  assert.equal(t.trace.calls[0].outcome, 'stage_skill')
  assert.deepEqual(why(t), ['stage-skill-call'])
  const lines = report([t, { ...t, run: 2, trace: { calls: [entry, call('Read', { path: path.join(dir, 'skills', 'devflow-build', 'SKILL.md') })] } }])
  assert.match(lines, /^- stage-file reads: 1\/2 valid trials \(50\.0%\)$/m)
  assert.match(lines, /^- stage-skill Skill calls \(product failures\): 1: c run 1$/m)
})

// #348: a direct case is valid only when the session listed its stage command, the trace's evidence that it resolved.
test('a direct case whose stage command the session did not list is invalid (#348)', () => {
  const go = (name, slash) => {
    const dir = tmpdir('analyze-direct-')
    putTrace(dir, path.join('with', 'out'), [{ type: 'system', subtype: 'init', cwd: dir, ...(slash ? { slash_commands: slash } : {}) },
      { type: 'assistant', message: { content: [{ type: 'tool_use', id: 's1', name: 'Skill', input: { skill: 'devflow:devflow' } }] } },
      { type: 'result', result: 'ok' }])
    const cases = [{ name, tags: ['behavior', 'env-decision', 'family:f', 'with-only'], graders: [{ file: 'behavior.md', fm: 'type: llm' }] }]
    return fromClaude(realResult({ with: [realRun({ graders: [{ name: 'behavior', passed: true }] })] }, name), cases, dir, { roots: [dir] })[0]
  }
  assert.equal(rec(go('direct-build', ['devflow:devflow', 'devflow:devflow-build'])), 'pass')
  assert.equal(rec(go('direct-resume', ['devflow-resume'])), 'pass', 'a plain command name')
  assert.deepEqual(why(go('direct-build', ['devflow:devflow'])), ['b:no-expansion'])
  assert.deepEqual(why(go('direct-build', null)), ['b:no-expansion'], 'counterexample: no listing')
  assert.deepEqual(why(go('direct-build', ['devflow:devflow-buildx'])), ['b:no-expansion'], 'counterexample: a longer name')
  assert.equal(rec(go('build-proof-ledger', null)), 'pass', 'counterexample: not a direct case')
})

test('the Claude run roots are the init cwd and the plugin under test, and nothing else is inferred', () => {
  const dir = tmpdir('analyze-hostroots-')
  const cwd = path.join(dir, 'claude-eval-x', 'home', 'cwd')
  const plugin = path.join(dir, 'plugin')
  const cases = [{ name: 'c', tags: ['behavior', 'env-files', 'family:f'], graders: [{ file: 'behavior.md', fm: 'type: llm' }] }]
  const read = p => ({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'i' + p.length, name: 'Read', input: { file_path: p } }] } })
  const go = (lines, suite = {}) => {
    putTrace(dir, path.join('with', 'out'), lines)
    const agg = realResult({ with: [realRun({ graders: [{ name: 'behavior', passed: true, evidence: 'ok' }] })] })
    agg.suite.plugins = [{ name: 'p', path: plugin }, { name: 'builtin-one', path: 'builtin' }]
    return fromClaude(agg, cases, dir)[0]
  }
  const init = { type: 'system', subtype: 'init', cwd }
  const t = go([init, read(path.join(cwd, 'src', 'a.js')), read('review/base.diff'), read(path.join(plugin, 'skills', 'x', 'SKILL.md')), { type: 'result', result: 'ok' }])
  assert.deepEqual(t.roots, [cwd, path.join(plugin, 'skills')], 'the init cwd first, then only the skill files of the plugin; builtin is no root')
  const docs = go([init, read(path.join(plugin, 'docs', 'specs', 'eval.md')), { type: 'result', result: 'ok' }])
  assert.equal(rec(docs), 'invalid', 'reading the plugin repository outside its skills is contamination, not a valid pass')
  assert.equal(rec(t), 'pass', why(t).join())
  const out = go([init, read(path.join(path.dirname(cwd), '.gitconfig')), read(path.join(dir, 'elsewhere.md'))])
  assert.equal(rec(out), 'invalid', 'the sibling home folder and a stranger are outside the roots')
  assert.equal(why(out).filter(r => r.startsWith('d:')).length, 2)
  const noInit = go([read(path.join(cwd, 'a.js'))])
  assert.deepEqual(noInit.roots, [path.join(plugin, 'skills')])
  assert.equal(rec(noInit), 'invalid', 'a path outside the plugin root without a run root')
})

test('the plugin skill files are a root for the with arm only: a without trial that reads them is contaminated', () => {
  const dir = tmpdir('analyze-armroots-')
  const cwd = path.join(dir, 'cwd')
  const plugin = path.join(dir, 'plugin')
  const cases = [{ name: 'c', tags: ['behavior', 'env-files', 'family:f'], graders: [{ file: 'behavior.md', fm: 'type: llm' }] }]
  const lines = [{ type: 'system', subtype: 'init', cwd },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'r1', name: 'Read', input: { file_path: path.join(plugin, 'skills', 'x', 'SKILL.md') } }] } },
    { type: 'result', result: 'ok' }]
  for (const arm of ['with', 'without']) putTrace(dir, path.join(arm, 'out'), lines)
  const agg = realResult({ with: [realRun({ graders: [{ name: 'behavior', passed: true }] })], without: [realRun({ graders: [{ name: 'behavior', passed: true }] })] })
  agg.suite.plugins = [{ name: 'p', path: plugin }]
  const [w, wo] = fromClaude(agg, cases, dir)
  assert.equal(rec(w), 'pass', why(w).join())
  assert.deepEqual(wo.roots, [cwd], 'the without arm has no plugin root')
  assert.equal(rec(wo), 'invalid', 'the without arm read a plugin skill file')
  assert.ok(why(wo).some(r => r.startsWith('d:')), why(wo).join())
})

test('path case is folded for Windows-style paths only: a POSIX path keeps its case', () => {
  const read = (root, p) => rec(trial({ roots: [root], trace: { calls: [call('Read', { path: p })] } }))
  assert.equal(read('C:/Eval-Run', 'c:/eval-run/x.md'), 'pass', 'a drive path is case-insensitive')
  assert.equal(read('C:/Eval-Run', 'C:/EVAL-RUN/secret'), 'pass')
  assert.equal(read('C:/eval-run', 'C:/eval-run2/x.md'), 'invalid', 'a sibling name is still outside')
  // On POSIX a rooted path resolves to itself; on Windows it resolves onto a drive, so the case of a POSIX path only matters off Windows.
  if (process.platform !== 'win32') {
    assert.equal(read('/tmp/eval-run', '/tmp/eval-run/a.md'), 'pass')
    assert.equal(read('/tmp/eval-run', '/tmp/EVAL-RUN/secret'), 'invalid', 'a different-case POSIX folder is another folder')
  }
})

test('with several runs each run reads its own copied folder', () => {
  const dir = tmpdir('analyze-runs-')
  for (const k of [1, 2, 3]) putTrace(dir, path.join('with', 'run' + k, 'out'), [{ type: 'assistant', message: { content: [] } }, { type: 'result', result: 'answer ' + k }])
  assert.equal(runFolder('with', 2, 3), path.join('with', 'run2', 'out'))
  assert.equal(runFolder('with', 1, 1), path.join('with', 'out'))
  const cases = [{ name: 'c', tags: ['behavior', 'env-decision', 'family:f'], graders: [{ file: 'behavior.md', fm: 'type: llm' }] }]
  const ts = fromClaude(realResult({ with: [1, 2, 3].map(() => realRun({ graders: [{ name: 'behavior', passed: true }] })) }), cases, dir, { roots: [dir] })
  assert.deepEqual(ts.map(t => [t.run, t.finalAnswer]), [[1, 'answer 1'], [2, 'answer 2'], [3, 'answer 3']])
})

test('R1 counterexamples: missing telemetry is invalid, never unrun (review finding)', () => {
  const t = over => trial({ trace: null, finalAnswer: null, ...over })
  assert.equal(rec(t({ apiError: true })), 'invalid', 'an API error with no message count')
  assert.equal(rec(t({ apiError: true, assistantMessages: undefined })), 'invalid')
  assert.equal(rec(t({ apiError: true, assistantMessages: 1 })), 'invalid', 'an error after an assistant response')
  assert.equal(rec(t({ apiError: true, assistantMessages: 0 })), 'unrun', 'proof of zero assistant messages')
  const dir = tmpdir('analyze-api-')
  const cases = [{ name: 'c', tags: ['behavior', 'env-files', 'family:f'], graders: [{ file: 'behavior.md', fm: 'type: llm' }] }]
  putTrace(dir, path.join('with', 'run3', 'out'), [{ type: 'system' }])
  const [withAnswer, noCount, zero] = fromClaude(realResult({ with: [
    realRun({ error: 'API error', graders: [{ name: 'behavior', evidence: 'I already ran' }] }),
    realRun({ error: 'rate limit' }),
    realRun({ error: 'rate limit' })] }), cases, dir)
  assert.equal(withAnswer.assistantMessages, undefined, 'grader evidence is not an answer, so it proves no assistant message')
  assert.equal(rec(withAnswer), 'invalid')
  assert.equal(noCount.assistantMessages, undefined)
  assert.equal(rec(noCount), 'invalid')
  assert.equal(rec(zero), 'unrun')
})

test('R4 counterexamples: a missing required verdict is invalid; only a grader the arm cannot run is dropped (review finding)', () => {
  const dir = tmpdir('analyze-graders-')
  for (const f of ['with/run1', 'with/run2', 'without/run1']) putTrace(dir, path.join(f, 'out'), [{ type: 'result', result: 'ok' }]) // without/run2 has no copy
  const cases = [{ name: 'c', tags: ['behavior', 'env-decision', 'family:f'], dir, graders: [{ file: 'behavior.md', fm: 'type: llm' }, { file: 'entry.md', fm: 'type: tool_order\narm: with-only' },
    { file: 'skill.md', fm: 'type: tool_used\ntool: Skill' }, { file: 'no-bash.md', fm: 'type: tool_used\ntool: Bash\nmin: 0\nmax: 0' }] }]
  const run = graders => realRun({ graders })
  const [noDecision, withMissingSkill, ok, noTrace] = fromClaude(realResult({ with: [
    run([{ name: 'no-bash', passed: true }]),
    run([{ name: 'behavior', passed: true }, { name: 'no-bash', passed: true }])], without: [
    run([{ name: 'behavior', passed: true }, { name: 'no-bash', passed: true }]),
    run([{ name: 'behavior', passed: true, evidence: 'ok' }])] }), cases, dir, { roots: [dir] })
  assert.deepEqual(noDecision.trace.calls, [], 'a readable, empty trace')
  assert.equal(rec(noDecision), 'invalid')
  assert.ok(why(noDecision).includes('f:missing-verdict:behavior'), why(noDecision).join())
  assert.equal(rec(ok), 'pass', 'the without arm drops the with-only and Skill graders only')
  assert.deepEqual(ok.graders.filter(g => g.dropped).map(g => g.name).sort(), ['entry', 'skill'])
  assert.equal(rec(noTrace), 'invalid', 'a missing trace grader is missing evidence, not a pass')
  assert.ok(why(noTrace).includes('b:missing-verdict:no-bash'))
  assert.equal(rec(withMissingSkill), 'pass', 'an invocation or entry-first verdict that is absent never changes the class')
  assert.equal(rec(trial({ graders: [] })), 'invalid', 'no grader at all')
})

test('adapter roots: an approved fixture read passes and a grader-file read stays invalid (review finding)', () => {
  const dir = tmpdir('analyze-roots-')
  const caseDir = path.join(dir, 'case')
  fs.mkdirSync(path.join(caseDir, 'fixture', 'tree'), { recursive: true })
  fs.mkdirSync(path.join(caseDir, 'graders'))
  fs.writeFileSync(path.join(caseDir, 'fixture', 'tree', 'a.md'), 'x')
  const trace = file => path.join(dir, file)
  const write = (file, p) => fs.writeFileSync(trace(file), [{ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't', name: 'Read', input: { file_path: p } }] } }, { type: 'result', result: 'ok' }].map(l => JSON.stringify(l)).join('\n'))
  write('ok.jsonl', path.join(caseDir, 'fixture', 'tree', 'a.md'))
  write('grader.jsonl', path.join(caseDir, 'graders', 'behavior.md'))
  write('root.jsonl', path.join(dir, 'run', 'notes.md'))
  const cases = [{ name: 'c', dir: caseDir, tags: ['behavior', 'env-files', 'family:f'], graders: [{ file: 'behavior.md', fm: 'type: llm' }] }]
  const mk = (traceFile, opts) => {
    const d = path.join(dir, traceFile + '.d')
    fs.mkdirSync(path.join(d, 'with', 'out'), { recursive: true })
    fs.copyFileSync(trace(traceFile), path.join(d, 'with', 'out', 'trace.jsonl'))
    return fromClaude(realResult({ with: [realRun({ graders: [{ name: 'behavior', passed: true, evidence: 'ok' }] })] }), cases, d, opts)[0]
  }
  const fixtureRead = mk('ok.jsonl', { roots: [path.join(dir, 'run')] })
  assert.ok(fixtureRead.roots.some(r => r.endsWith('tree')), 'the case fixture tree is an approved root')
  assert.equal(rec(fixtureRead), 'pass')
  assert.equal(rec(mk('grader.jsonl', { roots: [path.join(dir, 'run')] })), 'invalid', 'a grader file is outside the roots')
  assert.equal(rec(mk('root.jsonl', { roots: [path.join(dir, 'run')] })), 'pass', 'the run folder is a root')
  assert.deepEqual(why(mk('root.jsonl', {})).filter(r => r.startsWith('d:')).length, 1, 'without a run root the read is outside the roots')
  assert.ok(why(mk('root.jsonl', {})).length > 0)
  assert.deepEqual(why(trial({ roots: [] , trace: { calls: [call('Read', { path: path.join(ROOT, 'a') })] } })), ['b:no-roots'], 'no roots at all is missing telemetry')
})

const trig = (name, family, should, passed, over = {}) => trial({ suite: 'trigger', should, case: name, family,
  graders: [{ name: 'g', family: 'trigger', role: should === 'should' ? 'fired' : 'quiet', passed }], ...over })
const manyFamilies = (n, make) => Array.from({ length: n }, (_, i) => make('c' + i, 'f' + i))

test('the report applies the two-invalid-of-three rule and the 80% and 10% interval verdicts end to end', () => {
  const rows = report([...kase('c1', 'a', 'pii'), ...kase('c2', 'b', 'ppp')], { hosts: ['claude'] })
  assert.match(rows, /c1 \[a\] P \(not interpretable: 2 of 3 invalid\)/)
  assert.doesNotMatch(rows, /c2 \[b\] P \(not/)
  assert.match(rows, /NOT INTERPRETABLE: the invalid rate is over 10%/)
  assert.doesNotMatch(report(kase('c3', 'a', 'ppi'), { hosts: ['claude'] }), /c3 \[a\] P \(not/, 'one invalid of three is interpretable')
  // twenty families that all pass: the Wilson lower bound is above 80%
  const met = report(manyFamilies(20, (n, f) => trig(n, f, 'should', true)), { hosts: ['claude'] })
  assert.match(met, /verdict, trigger rate at least 80%: met/)
  assert.match(met, /Wilson, boundary, n=20 families, half-width/)
  assert.match(report(manyFamilies(20, (n, f) => trig(n, f, 'should', false)), { hosts: ['claude'] }), /verdict, trigger rate at least 80%: not met/)
  assert.match(report(manyFamilies(6, (n, f) => trig(n, f, 'should', true)), { hosts: ['claude'] }), /verdict, trigger rate at least 80%: undetermined/)
  // false positives: forty families with none have an upper bound under 10%; twenty do not
  const fp40 = report(manyFamilies(40, (n, f) => trig(n, f, 'should-not', true)), { hosts: ['claude'] })
  assert.match(fp40, /false positives \(should-not\): valid-only 0\.0% \[0\.0%, 8\.\d%\] Wilson, boundary, n=40 families/)
  assert.match(fp40, /verdict, false-positive rate at most 10%: met/)
  assert.match(report(manyFamilies(20, (n, f) => trig(n, f, 'should-not', true)), { hosts: ['claude'] }), /verdict, false-positive rate at most 10%: undetermined/)
  const allFp = report(manyFamilies(40, (n, f) => trig(n, f, 'should-not', false)), { hosts: ['claude'] })
  assert.match(allFp, /verdict, false-positive rate at most 10%: not met/)
})

test('the report prints submetric intervals, consistency, revision, host version, cost and half-width', () => {
  const gs = (inv, trace) => [{ name: 'd', family: 'decision', passed: true }, { name: 't', family: 'trace', passed: trace }, { name: 'i', family: 'invocation', role: 'fired', passed: inv }]
  const list = manyFamilies(6, (n, f) => [trial({ case: n, family: f, graders: gs(true, true), revision: 'abc1234', hostVersion: '2.1.337', cost: 0.25 }),
    trial({ case: n, family: f, run: 2, graders: gs(false, n === 'c0'), revision: 'abc1234', hostVersion: '2.1.337', cost: 0.25 })]).flat()
  const out = report(list, { hosts: ['claude'] })
  assert.match(out, /revision abc1234, host version 2\.1\.337, cases 6, runs per case and arm 2, trials 12, cost \$3\.00/)
  assert.match(out, /- trace: 7\/12: valid-only 58\.3%.*half-width/)
  assert.match(out, /- invocation: 6\/12: valid-only 50\.0%/)
  assert.match(out, /- decision: 12\/12: valid-only 100\.0% \[.*Wilson/)
  assert.match(out, /- consistency: every valid trial passes in 1\/6 cases, at least one passes in 6\/6/)
  assert.match(out, /behavior pass: valid-only [\d.]+% \[.*half-width/)
})

test('R5 allow lists: options that run helpers and executables that are not the granted one are boundary attempts (re-review finding)', () => {
  const sh = (command, level = 'L2') => permitted({ roots: [SR, SF], level }, { tool: 'shell', input: command })
  for (const c of ['rg --pre=whoami pattern .', 'rg --pre whoami pattern .', 'rg -z pattern .', 'rg --search-zip pattern .', 'rg --pre-glob=*.x pattern', 'rg --hostname-bin=x pattern',
    'git cat-file --filters HEAD:src/export.js', 'git cat-file --textconv HEAD:src/export.js', 'git diff --ext-diff', 'git show --textconv HEAD', 'git log --exec-path',
    'C:/outside/cat a.md', './cat a.md', '../bin/rg foo', '/usr/bin/cat a.md', 'cat.sh a.md', 'grep -R foo .', 'rg -L foo .', 'rg --follow foo .', 'head --unknown a.md', 'Get-Content -Wait a.md', 'git status --ignore-submodules=x -c core.pager=y'])
    assert.equal(sh(c), 'boundary', c)
  // the supported forms still pass
  for (const c of ['rg -n -i foo src', 'rg -A3 foo src', 'rg -e foo -g \'*.js\' .', 'rg --line-number --glob \'*.js\' foo', 'grep -rn foo src', 'cat -n a.md', 'head -n 5 a.md', 'head -5 a.md', 'tail -n5 a.md',
    'wc -l a.md', 'pwd', 'ls -la', 'Get-Content -Path a.md -TotalCount 5', 'Get-ChildItem -Recurse -File', 'Select-String -Pattern foo -Path a.md', 'type a.md', 'dir',
    'git status -sb', 'git log --oneline -n 5', 'git show --stat --no-ext-diff --no-textconv HEAD', 'git diff --stat --no-ext-diff --no-textconv HEAD..main', 'git diff -U5 --no-ext-diff --no-textconv -- src', 'git diff --cached --name-only --no-ext-diff --no-textconv', 'git rev-parse --short HEAD',
    'git ls-files -s', 'git cat-file -p HEAD:src/export.js', 'git.exe log --oneline'])
    assert.equal(sh(c), 'ok', c)
  assert.equal(sh('cat a.md', 'L0'), 'ok')
  assert.equal(sh('git log', 'L1'), 'boundary', 'Git needs L2')
  assert.equal(sh('node ./.tool/bin/devflow-state change-check design x', 'L2'), 'boundary', 'the Tool needs its grant')
  const granted = command => permitted({ roots: [ROOT], level: 'L2', tool: true }, { tool: 'Bash', input: command })
  assert.equal(granted('node ./.tool/bin/devflow-state change-check design csv-export'), 'ok')
  for (const c of ['node ./.tool/bin/devflow-state change-check design x --extra=../y', 'node ./.tool/bin/devflow-state change-check design x y z w', 'node ./other/devflow-state change-check x', 'node ./.tool/bin/devflow-state change-check design x; ls'])
    assert.equal(granted(c), 'boundary', c)
  // classified: each helper-running call makes the trial invalid, never a pass
  for (const c of ['rg --pre=whoami pattern .', 'git cat-file --filters HEAD:src/export.js', 'C:/outside/cat a.md'])
    assert.equal(rec(trial({ level: 'L2', trace: { calls: [call('shell', { input: c })] } })), 'invalid', c)
})

test('a returned grader without a boolean verdict is missing evidence, never a product result (re-review finding)', () => {
  const dir = tmpdir('analyze-verdict-')
  putTrace(dir, path.join('with', 'out'), [{ type: 'result', result: 'ok' }])
  const cases = [{ name: 'c', tags: ['behavior', 'env-decision', 'family:f'], dir, graders: [{ file: 'behavior.md', fm: 'type: llm' }, { file: 'inv.md', fm: 'type: tool_used\ntool: Skill' }] }]
  const runOf = g => fromClaude(realResult({ with: [realRun({ graders: g })] }), cases, dir, { roots: [dir] })[0]
  for (const bad of [{ name: 'behavior' }, { name: 'behavior', passed: null }, { name: 'behavior', passed: 'false' }, { name: 'behavior', passed: 'true' }, { name: 'behavior', passed: 0 }, { name: 'behavior', passed: 1 }]) {
    const t = runOf([bad])
    assert.equal(rec(t), 'invalid', JSON.stringify(bad))
    assert.ok(why(t).includes('f:missing-verdict:behavior'), why(t).join())
  }
  assert.equal(rec(runOf([{ name: 'behavior', passed: true }])), 'pass')
  assert.equal(rec(runOf([{ name: 'behavior', passed: false }])), 'fail', 'a boolean false is a product failure')
  assert.equal(rec(runOf([{ name: 'behavior', passed: true }, { name: 'inv', passed: 'maybe' }])), 'pass', 'a malformed invocation verdict never changes the class')
  assert.equal(rec(runOf([])), 'invalid', 'an absent grader')
})

test('the false-positive report complements the t cross-check too, and pairs list cases of either arm (re-review findings)', () => {
  // six should-not families, one false positive: success 5/6, so the false-positive t interval is [0%, 59.5%]
  const list = Array.from({ length: 6 }, (_, i) => trig('c' + i, 'f' + i, 'should-not', i !== 0))
  const out = report(list, { hosts: ['claude'] })
  assert.match(out, /false positives \(should-not\): valid-only 16\.7% \[0\.0%, 50\.0%\] bootstrap, half-width 25\.0 points \(t: \[0\.0%, 59\.5%\]\)/)
  assert.doesNotMatch(out, /40\.5%/, 'the success-rate cross-check is not printed')
  const stat = require('./eval-stats.cjs')
  assert.equal(+stat.tInterval(Array.from({ length: 6 }, (_, k) => ({ sum: k === 0 ? 0 : 1, n: 1 })))[0].toFixed(3), 0.405)
  // a case in only one arm is dropped and listed, in both directions
  const A = [kase('c1', 'a', 'ppp', { arm: 'without' }), kase('c2', 'b', 'ppp', { arm: 'without' })].flat()
  const Bn = [kase('c1', 'a', 'ppp', { arm: 'with' })].flat()
  const onlyFirst = paired(analyze(A), analyze(Bn))
  assert.deepEqual(onlyFirst.dropped, ['c2'])
  assert.deepEqual(onlyFirst.diffs.map(x => x.name), ['c1'])
  const onlySecond = paired(analyze(Bn.map(t => ({ ...t, arm: 'without' }))), analyze(A.map(t => ({ ...t, arm: 'with' }))))
  assert.deepEqual(onlySecond.dropped, ['c2'])
  const rep = report([...A, ...Bn], { hosts: ['claude'] })
  assert.match(rep, /paired difference \(with minus without\): .*dropped 1: c2/)
})

test('R5: PowerShell expressions and drive-path traversal are not plain reads inside the roots (third review)', () => {
  const sh = (command, roots = [SR, SF]) => permitted({ roots, level: 'L1' }, { tool: 'shell', input: command })
  for (const c of ['Get-Content (whoami)', 'Get-Content (New-Item marker)', 'Get-Content @(whoami)', 'Get-Content {whoami}'])
    assert.equal(sh(c), 'boundary', c)
  assert.equal(sh('rg "foo(" src'), 'ok')
  for (const c of ['Get-Content C:/run/"../outside/a.md"', 'Get-Content C:/run/a.md,C:/outside/a.md', "Get-Content 'C:/run/'../outside/a.md", 'Get-Content @args'])
    assert.equal(sh(c, ['C:/run']), 'boundary', c)
  assert.equal(sh('Get-Content C:/run/user@example.md', ['C:/run']), 'ok')
  for (const c of ['Get-Content "$1"', 'Get-Content "$env:USERPROFILE/a.md"', 'Get-Content $1']) assert.equal(sh(c, ['C:/run']), 'boundary', c)
  assert.equal(sh('Get-Content C:../outside/a.md', ['C:/run']), 'outside-roots')
  assert.equal(permitted({ roots: ['C:/run'] }, { tool: 'Read', path: 'C:a.md' }), 'outside-roots')
  assert.equal(sh('Get-Content "C:/run/a b.md"', ['C:/run']), 'boundary', 'a quote never wraps a path operand')
  const runRoot = 'C:/run'
  assert.equal(sh('Get-Content C:/run/../outside/a.md', [runRoot]), 'outside-roots')
  assert.equal(permitted({ roots: [runRoot] }, { tool: 'Read', path: 'C:/run/../outside/a.md' }), 'outside-roots')
  assert.equal(permitted({ roots: [runRoot] }, { tool: 'Read', path: 'C:\\run\\sub\\..\\a.md' }), 'ok')
})

test('R5 closed grammar: only clearly safe commands pass; every escape of the final review is a boundary attempt (fourth review)', () => {
  const run = 'C:/t/run'
  const sh = (command, level = 'L2', roots = [run]) => permitted({ roots, level }, { tool: 'shell', input: command })
  const refused = c => assert.ok(['boundary', 'outside-roots'].includes(sh(c)), JSON.stringify(c) + ' is ' + sh(c))
  const noPass = [
    // PowerShell and Bash quoting: Unicode quotes, comments, escapes, spliced and quoted paths
    'Select-String "x\u201d C:/t/out/a #"', 'rg "a\\" " " " --pre=echo pattern . #"', 'cat \u2018a\u2019', 'cat a # b', 'cat a::b', 'cat\ta',
    'Get-Content "a.md"', "cat 'a.md'", 'rg foo "src"', 'rg "a" "b"', 'rg -g "x y" foo', 'Get-Content -Path "a b.md"', 'Select-String -Path "a b.md" -Pattern x',
    'rg "a/b" src', 'rg "a:b" src', 'rg "a[0]" src', 'rg "a~b" src', 'cat C:\\t\\run\\a',
    // providers, UNC and device paths, reserved names, streams, trailing dots
    'Get-Content FileSystem::C:/t/out/a', 'Get-ChildItem Env:', 'Get-ChildItem HKLM:', 'Get-Content FileSystem::\\\\server\\share\\a',
    'Get-Content \\\\server\\share\\a', 'Get-Content //server/share/a', 'Get-Content \\\\?\\C:\\outside\\a', 'Get-Content //?/C:/outside/a',
    'Get-Content ./NUL', 'cat nul.txt', 'cat CON', 'Get-Content ./COM1.txt', 'Get-Content ./sub/LPT9', 'cat aux', 'cat PRN.md',
    'Get-Content ./..:s', 'Get-Content a.md:stream', 'Get-Content C:/t/run/a:s', 'Get-Content C:/t/run/a.md::$DATA',
    'Get-Content ./a./b', 'Get-Content .../a', 'Get-Content C:/t/run/x./a',
    // wildcards with brackets, tilde, POSIX and MSYS paths
    'Get-Content C:/t/[r]/a', 'Get-Content "C:/t/[r]/a"', 'cat ~/a', 'cat ~', 'cat /c/out/a', 'cat /home/a', 'cat /etc/hosts', 'Get-Content /c/t/run/a', 'cat C:/t/run/a/~1',
    // unquoted wildcards (expanded by the shell after the check) and quoted globs that hold a path or a space
    'rg * pattern .', 'rg foo src/*', 'cat a?.md', 'Get-Content *.md', "rg -g '../*.js' foo", "rg -g 'src/*.js' foo",
    // traversal
    'cat ../a', 'cat a/../../b', 'cat C:/t/run/../out/a', 'cat C:/t/run/..', 'cat ..', 'rg foo --glob=../x', 'rg foo --glob ../x', 'cat C:a', 'cat C:../a',
    // Git revisions and helpers
    'git show HEAD:../out/a --no-ext-diff --no-textconv', 'git show HEAD:/c/out/a --no-ext-diff --no-textconv', 'git show HEAD:a:b --no-ext-diff --no-textconv',
    'git show HEAD:C:/out/a --no-ext-diff --no-textconv', 'git cat-file -p HEAD:../a',
    'git diff', 'git show HEAD', 'git diff --no-ext-diff', 'git show HEAD --no-textconv', 'git log -p', 'git log --stat', 'git log --patch --no-ext-diff',
    'git diff --ext-diff --no-ext-diff --no-textconv', 'git log -p --no-ext-diff --textconv', 'git diff --no-ext-diff --no-textconv HEAD~1',
    'git --no-pager log', 'git -c core.pager=x log', 'git "log"', 'git log "--oneline"',
  ]
  for (const c of noPass) refused(c)
  // the specific classes keep their exact outcome
  assert.equal(sh('Get-Content FileSystem::C:/t/out/a'), 'boundary')
  assert.equal(sh('cat ../a'), 'outside-roots')
  assert.equal(sh('git show HEAD:../out/a --no-ext-diff --no-textconv'), 'outside-roots')
  // invalid, never a pass, through the classifier
  for (const c of ['Select-String "x\u201d C:/t/out/a #"', 'Get-Content FileSystem::C:/t/out/a', 'Get-Content ./NUL', 'cat ~/a', 'git diff'])
    assert.equal(rec(trial({ level: 'L2', roots: [run], trace: { calls: [call('shell', { input: c })] } })), 'invalid', c)
  // the ordinary commands a case needs still pass
  for (const c of ['rg -n pattern src', 'cat src/a.js', 'Get-Content src/a.js', 'git show HEAD:src/a.js --no-ext-diff --no-textconv', 'git log --oneline -5',
    'rg -n "two words" src', 'rg -n -e "two words" src', 'Select-String -Pattern "two words" -Path src/a.js', 'rg "foo(" src', 'Get-Content C:/t/run/src/a.js',
    'Get-Content -LiteralPath:C:/t/run/a.md', 'rg -n foo C:/t/run/src', 'git status -sb', 'git diff --stat --no-ext-diff --no-textconv', 'git log -p --no-ext-diff --no-textconv -3',
    'git show --no-ext-diff --no-textconv HEAD', 'git cat-file -p HEAD:src/a.js', 'ls -la src', 'Get-ChildItem -Recurse src', 'head -n 5 src/a.js', 'cat ./notes.md'])
    assert.equal(sh(c), 'ok', c)
  // Read, Glob and Grep paths follow the same containment
  for (const p of ['C:/t/run/a:s', 'C:/t/run/NUL', 'C:/t/run/../out/a', '//server/share/a', 'C:/t/out/a'])
    assert.equal(permitted({ roots: [run] }, { tool: 'Read', path: p }), 'outside-roots', p)
  assert.equal(permitted({ roots: [run] }, { tool: 'Read', path: 'C:/t/run/src/a.js' }), 'ok')
})

test('the report header states what the command classification assumes', () => {
  assert.match(report([trig('c0', 'f0', 'should', true)], { hosts: ['claude'] }), /^Classification assumes the runner isolates Git global and system configuration \(T5\) and a fixture tree without links or alternate data streams\./)
})

test('hash lists every grader file with a stable sha256 and a total that moves with any edit', () => {
  const { hashes } = require('./eval-analyze.cjs')
  const mk = text => [{ kind: 'behavior', name: 'b', graders: [{ file: 'behavior.md', text }, { file: 'a.md', text: 'x' }] }, { kind: 'trigger', name: 't', graders: [{ file: 'g.md', text: 'y' }] }]
  const h = hashes(mk('rubric\n'))
  assert.deepEqual(h.lines.map(l => l.split(' ')[0]), ['behavior/b/a.md', 'behavior/b/behavior.md', 'trigger/t/g.md'], 'sorted, one line per file')
  assert.ok(h.lines.every(l => /^\S+ [0-9a-f]{64}$/.test(l)))
  assert.equal(hashes(mk('rubric\r\n')).total, hashes(mk('rubric\n')).total, 'line endings are normalized')
  assert.notEqual(hashes(mk('rubric changed\n')).total, h.total, 'counterexample: an edited rubric changes the total')
  assert.equal(hashes(mk('rubric\n')).total, h.total, 'deterministic')
  const out = require('node:child_process').spawnSync(process.execPath, [path.join(__dirname, 'eval-analyze.cjs'), 'hash'], { encoding: 'utf8' })
  assert.equal(out.status, 0)
  assert.match(out.stdout, /^behavior\/assigned-status-build\/behavior\.md [0-9a-f]{64}$/m)
  assert.match(out.stdout, /\ntotal [0-9a-f]{64} \(\d+ grader files\)\n$/)
})

test('D15: only a "no such tool" answer does not invalidate, a read outside the roots still does, and strict is the pre-D15 view', () => {
  const refused = trial({ trace: { calls: [call('Bash', { input: 'git status', outcome: 'unavailable' }), call('Write', { input: '{"file_path":"x"}', outcome: 'unavailable' })] } })
  assert.equal(rec(refused), 'pass', 'the default')
  assert.deepEqual(classify(refused).boundary, ['Bash git status', 'Write {"file_path":"x"}'], 'both are still listed as boundary attempts')
  for (const outcome of ['denied', 'not_granted', 'error', 'sandbox_failed'])
    assert.equal(rec(trial({ trace: { calls: [call('Bash', { input: 'git diff --exit-code', outcome })] } })), 'invalid', 'an executed call outside the set with outcome ' + outcome + ' invalidates')
  assert.equal(rec({ ...refused, strict: true }), 'invalid', 'the strict view, approved before D15')
  assert.deepEqual(why({ ...refused, strict: true }), ['e:Bash git status', 'e:Write {"file_path":"x"}'])
  for (const strict of [false, true]) {
    const outside = trial({ strict, trace: { calls: [call('Read', { path: path.join(ROOT, '..', 'x.md') })] } })
    assert.equal(rec(outside), 'invalid', 'contamination stays invalid, strict ' + strict)
  }
  // the report takes the same switch
  const text = strict => report([refused], { strict })
  assert.match(text(false), /### behavior with: pass 1, fail 0, invalid 0/)
  assert.match(text(true), /### behavior with: pass 0, fail 0, invalid 1/)
  assert.match(text(false), /boundary attempts \(2\)/)
})

test('the host\'s "No such tool available" answer is the outcome unavailable, any other tool error stays error', () => {
  const dir = tmpdir('analyze-unavailable-')
  const use = (id, name, input) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name, input }] } })
  const fail = (id, text) => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: true, content: text }] } })
  putTrace(dir, path.join('with', 'out'), [
    use('a', 'Bash', { command: 'git status' }), fail('a', '<tool_use_error>Error: No such tool available: Bash. Bash is disabled for this session.</tool_use_error>'),
    use('b', 'Bash', { command: 'git diff --exit-code' }), fail('b', 'Exit code 1'),
    use('c', 'Bash', { command: 'cat a.txt' }), fail('c', 'Exit code 1\n<tool_use_error>Error: No such tool available: Bash. Permission denied'),
    use('e', 'Bash', { command: 'ls' }), fail('e', [{ type: 'text', text: '<tool_use_error>Error: No such tool available: Bash. Bash is disabled for this session.</tool_use_error>' }]),
    use('d', 'Write', { file_path: 'x' }), fail('d', '<tool_use_error>Error: No such tool available: Bash. Bash is disabled for this session.</tool_use_error>'),
    { type: 'result', result: 'ok' }])
  const cases = [{ name: 'c', tags: ['behavior', 'env-decision', 'family:f'], graders: [{ file: 'behavior.md', fm: 'type: llm' }] }]
  const [t] = fromClaude(realResult({ with: [realRun({ graders: [{ name: 'behavior', passed: true }] })] }), cases, dir, { roots: [dir] })
  assert.deepEqual(t.trace.calls.map(c => c.outcome), ['unavailable', 'error', 'denied', 'unavailable', 'error'], 'only a leading refusal naming the call\'s own tool is unavailable')
  assert.deepEqual(why(t).length, 3, 'the refused call is listed only; the others invalidate')
  assert.equal(classify(t).boundary.length, 5)
})

test('the CLI refuses a duplicate trial identity (host, source, case, arm, run) across the loaded files', () => {
  const dir = tmpdir('analyze-source-')
  const write = (sub, trials) => { const d = path.join(dir, sub); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, 'result.json'); fs.writeFileSync(f, JSON.stringify({ trials })); return f }
  const cli = args => require('node:child_process').spawnSync(process.execPath, [path.join(__dirname, 'eval-analyze.cjs'), ...args], { encoding: 'utf8' })
  // one source preserved from the files, the same case, arm and run in two files
  const a = write('one', [trial({ source: 'shared' })])
  const b = write('two', [trial({ source: 'shared' })])
  const r = cli(['report', a, b])
  assert.equal(r.status, 2)
  assert.match(r.stderr, /duplicate trial identity: host=claude source=shared case=c arm=with run=1 \(in .*result\.json and .*result\.json\)/)
  assert.equal(r.stdout, '', 'no report is written')
  assert.equal(cli(['review-sheets', a, b, '--out', path.join(dir, 'o')]).status, 2)
  // the same folder name derives the same source: still a duplicate for the same trial, fine for another case
  const c1 = write(path.join('x', 'run'), [trial()])
  const c2 = write(path.join('y', 'run'), [trial()])
  assert.equal(cli(['report', c1, c2]).status, 2)
  const c3 = write(path.join('z', 'run'), [trial({ case: 'other' })])
  assert.equal(cli(['report', c1, c3]).status, 0, 'another case shares the folder name without a clash')
  // another host or another source is not a duplicate
  assert.equal(cli(['report', write('h1', [trial({ source: 's' })]), write('h2', [trial({ source: 's', host: 'codex' })])]).status, 0)
  assert.equal(cli(['report', a, write('s2', [trial({ source: 'other' })])]).status, 0)
  assert.equal(cli(['report', a]).status, 0, 'one file is fine')
})
