'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const test = require('node:test')
const tmpdir = require('./tmpdir')
const { analyze, report } = require('./eval-analyze.cjs')
const R = require('./eval-review.cjs')

const ROOT = path.resolve('run-root')
const skill = (name, outcome = 'ok') => ({ tool: 'Skill', input: JSON.stringify({ skill: name }), outcome })
// one valid behavior trial: both arms' tool shapes, a decision verdict and an answer
const mk = (name, arm, run, passed, o = {}) => ({ host: 'claude', suite: 'behavior', case: name, family: 'f-' + name, source: 'src-' + name, arm, run, model: 'm', level: 'L0', roots: [ROOT], assistantMessages: 2,
  trace: { calls: arm === 'with' ? [skill('devflow:devflow'), { tool: 'Read', path: path.join(ROOT, 'plugin', 'skills', 'devflow', 'SKILL.md'), outcome: 'ok' }] : [skill('devflow', 'unknown_skill'), { tool: 'Glob', input: '**/*', outcome: 'ok' }] },
  finalAnswer: 'ANSWER ' + name + ' #' + run, graders: [{ name: 'behavior', family: 'decision', passed }], ...o })
const cases = ['alpha', 'beta'].map(n => ({ name: n, graders: [{ file: 'behavior.md', fm: 'type: llm', text: '---\ntype: llm\n---\nRUBRIC of ' + n + ': PASS when X.' }] }))
const trials = () => ['alpha', 'beta'].flatMap(n => [mk(n, 'with', 1, true), mk(n, 'with', 2, false), mk(n, 'without', 1, false), mk(n, 'without', 2, true)])
const withInvalid = () => [...trials(), mk('alpha', 'with', 3, true, { trace: null })]

test('review-sheets writes one blind sheet per case with the rubric, masked tool records and a private key', () => {
  const out = tmpdir('review-')
  const r = R.sheets(analyze(withInvalid()), cases, out)
  assert.deepEqual([r.cases, r.units, r.skipped], [2, 9, []], 'the invalid trial gets a unit too (S4: every non-unrun trial)')
  assert.deepEqual(fs.readdirSync(out).sort(), ['alpha.md', 'beta.md', 'key.json'])
  const sheet = fs.readFileSync(path.join(out, 'alpha.md'), 'utf8')
  assert.match(sheet, /RUBRIC of alpha: PASS when X\./)
  assert.deepEqual([...sheet.matchAll(/^## Unit (r\d+)$/gm)].map(m => m[1]), ['r01', 'r02', 'r03', 'r04', 'r05'])
  assert.match(sheet, /- load guidance\n- read guidance file/, 'the with arm shape')
  assert.match(sheet, /- load guidance \(unavailable\)\n- list \*\*\/\*/, 'the without arm shape')
  assert.ok(!/\bwith(out)?\b|devflow|skills|Skill|unknown/i.test(sheet), 'nothing names the arm, the plugin or a verdict')
  const key = JSON.parse(fs.readFileSync(path.join(out, 'key.json'), 'utf8')).units
  assert.equal(key.length, 9)
  assert.deepEqual(key.filter(k => k.judge === 'invalid').map(k => [k.case, k.arm, k.run]), [['alpha', 'with', 3]])
  const u = key.find(k => k.case === 'alpha' && k.arm === 'with' && k.run === 2)
  assert.deepEqual([u.source, u.judge], ['src-alpha', 'fail'])
  assert.equal(new Set(key.filter(k => k.case === 'alpha').map(k => k.id)).size, 5)
  // the order is fixed by the seed and does not follow the input order
  const out2 = tmpdir('review-')
  R.sheets(analyze(withInvalid().reverse()), cases, out2)
  assert.equal(fs.readFileSync(path.join(out2, 'alpha.md'), 'utf8'), sheet)
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out2, 'key.json'), 'utf8')), JSON.parse(fs.readFileSync(path.join(out, 'key.json'), 'utf8')))
  // a case without a decision rubric cannot be reviewed and is reported
  assert.deepEqual(R.sheets(analyze(trials()), [cases[0], { name: 'beta', graders: [] }], tmpdir('review-')).skipped, ['beta'])
})

// verdict files for the sheets above: every unit judged as the judge did, then edited by the caller
function verdicts(out, edit = {}) {
  const key = JSON.parse(fs.readFileSync(path.join(out, 'key.json'), 'utf8')).units
  for (const name of ['alpha', 'beta']) {
    const lines = key.filter(k => k.case === name).map(k => k.id + ': ' + (edit[name + ' ' + k.arm + ' ' + k.run] ?? (k.judge === 'invalid' ? 'pass' : k.judge)) + ' | because')
    fs.writeFileSync(path.join(out, name + '.verdicts.txt'), lines.join('\n') + '\n')
  }
  return key
}

test('review-ingest reads the verdict lines and reports missing units and unreadable lines', () => {
  const out = tmpdir('review-')
  R.sheets(analyze(trials()), cases, out)
  verdicts(out)
  const ok = R.ingest(out)
  assert.deepEqual([ok.units, ok.reviews, ok.missing, ok.problems], [8, 8, [], []])
  const written = JSON.parse(fs.readFileSync(path.join(out, 'reviews.json'), 'utf8')).reviews
  assert.deepEqual(Object.keys(written[0]).sort(), ['arm', 'case', 'host', 'reason', 'run', 'source', 'verdict'])
  assert.equal(written[0].reason, 'because')
  // a verdict file with a mixed-case line without a reason, junk, an unknown unit and a repeat
  const key = JSON.parse(fs.readFileSync(path.join(out, 'key.json'), 'utf8')).units.filter(k => k.case === 'beta')
  fs.writeFileSync(path.join(out, 'beta.verdicts.txt'), [key[0].id.toUpperCase() + ': PASS', key[1].id + ': maybe | x', 'r99: pass | x', key[0].id + ': fail | again', 'notes'].join('\n'))
  fs.rmSync(path.join(out, 'alpha.verdicts.txt'))
  const bad = R.ingest(out)
  assert.equal(bad.reviews, 0, 'the repeated unit counts as missing, the others have no line')
  assert.equal(bad.missing.length, 8, 'every alpha and every beta unit')
  assert.deepEqual(bad.problems.map(p => p.replace(/: .*/, '')), ['beta', 'beta', 'beta', 'beta'])
  assert.ok(bad.problems.some(p => /unknown unit r99/.test(p)) && bad.problems.some(p => /two verdicts/.test(p)) && bad.problems.some(p => /unreadable line: notes/.test(p)))
})

test('the report takes behavior pass and fail from the reviewer, counts and lists disagreements, and never judges a missing verdict silently', () => {
  const out = tmpdir('review-')
  R.sheets(analyze(trials()), cases, out)
  verdicts(out, { 'alpha with 2': 'pass', 'beta without 1': 'pass' }) // two reviewer-judge disagreements
  const reviews = (R.ingest(out), JSON.parse(fs.readFileSync(path.join(out, 'reviews.json'), 'utf8')).reviews)
  const plain = report(trials())
  assert.ok(!/### reviews/.test(plain), 'without reviews the report is unchanged')
  assert.match(plain, /### behavior with: pass 2, fail 2/)
  const text = report(trials(), { reviews })
  assert.match(text, /### behavior with: pass 3, fail 1, invalid 0/, 'alpha with run 2 now passes')
  assert.match(text, /### behavior without: pass 3, fail 1, invalid 0/, 'beta without run 1 now passes')
  assert.match(text, /- reviewed 8, judge-reviewer disagreements 2: alpha with run 2 \(src-alpha\): judge fail, reviewer pass \(because\); beta without run 1 \(src-beta\): judge fail, reviewer pass \(because\)/)
  assert.match(text, /- no reviewer verdict \(counted invalid, not judged\) 0/)
  // one verdict removed: that trial is invalid, listed, and pushes the invalid rate up
  const fewer = reviews.filter(r => !(r.case === 'beta' && r.arm === 'with' && r.run === 1))
  const gap = report(trials(), { reviews: fewer })
  assert.match(gap, /### behavior with: pass 2, fail 1, invalid 1/)
  assert.match(gap, /- no reviewer verdict \(counted invalid, not judged\) 1: beta with run 1 \(src-beta\)/)
  assert.match(gap, /NOT INTERPRETABLE/)
})

test('the commands: review-sheets needs --out, review-ingest exits 1 on a gap, report reads --reviews', () => {
  const dir = tmpdir('review-cli-')
  fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify({ trials: trials() }))
  const cli = args => spawnSync(process.execPath, [path.join(__dirname, 'eval-analyze.cjs'), ...args], { encoding: 'utf8' })
  assert.equal(cli(['review-sheets', path.join(dir, 'results.json')]).status, 2)
  assert.equal(cli(['review-ingest']).status, 2)
  // the repository has no cases named alpha or beta, so the command reports them as lacking a rubric instead of writing a sheet
  const s = cli(['review-sheets', path.join(dir, 'results.json'), '--out', path.join(dir, 'sheets')])
  assert.equal(s.status, 0, s.stderr)
  assert.match(s.stdout, /wrote 0 sheets with 0 units .*no rubric for alpha beta/)
  const out = tmpdir('review-')
  R.sheets(analyze(trials()), cases, out)
  verdicts(out)
  fs.rmSync(path.join(out, 'beta.verdicts.txt'))
  const i = cli(['review-ingest', out])
  assert.equal(i.status, 1)
  assert.match(i.stdout, /ingested 4 of 8 units; missing 4/)
  fs.writeFileSync(path.join(out, 'beta.verdicts.txt'), JSON.parse(fs.readFileSync(path.join(out, 'key.json'), 'utf8')).units.filter(k => k.case === 'beta').map(k => k.id + ': ' + k.judge).join('\n'))
  assert.equal(cli(['review-ingest', out]).status, 0)
  const r = cli(['report', path.join(dir, 'results.json'), '--reviews', path.join(out, 'reviews.json')])
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /### reviews \(S4\)/)
})

test('review-sheets refuses a folder that already holds sheets, a key or verdicts, so no stale verdict is reused', () => {
  const dir = tmpdir('review-stale-')
  const out = path.join(dir, 'sheets')
  const results = path.join(dir, 'results.json')
  fs.writeFileSync(results, JSON.stringify({ trials: trials() }))
  const cli = args => spawnSync(process.execPath, [path.join(__dirname, 'eval-analyze.cjs'), ...args], { encoding: 'utf8' })
  R.sheets(analyze(trials()), cases, out)
  verdicts(out)
  const before = fs.readdirSync(out).sort().map(f => [f, fs.readFileSync(path.join(out, f), 'utf8')])
  assert.throws(() => R.sheets(analyze(trials()), cases, out), /output folder is not empty/)
  const r = cli(['review-sheets', results, '--out', out])
  assert.equal(r.status, 2)
  assert.match(r.stderr, /output folder is not empty/)
  assert.deepEqual(fs.readdirSync(out).sort().map(f => [f, fs.readFileSync(path.join(out, f), 'utf8')]), before, 'nothing is rewritten or removed')
  const verdictsOnly = path.join(dir, 'v')
  fs.mkdirSync(verdictsOnly)
  fs.writeFileSync(path.join(verdictsOnly, 'alpha.verdicts.txt'), 'r01: pass\n')
  assert.throws(() => R.sheets(analyze(trials()), cases, verdictsOnly), /not empty/, 'a lone verdict file counts')
  const empty = path.join(dir, 'empty')
  fs.mkdirSync(empty)
  assert.equal(R.sheets(analyze(trials()), cases, empty).units, 8, 'an empty existing folder is fine')
})

test('a reviewer pass does not override a failed deterministic grader', () => {
  const t = mk('alpha', 'with', 1, true, { graders: [{ name: 'behavior', family: 'decision', passed: true }, { name: 'no-record-read', family: 'trace', passed: false }] })
  const a = analyze([t])
  const reviews = [{ host: 'claude', source: 'src-alpha', case: 'alpha', arm: 'with', run: 1, verdict: 'pass' }]
  const rv = R.applyReviews(a, reviews)
  assert.equal(rv.analyzed[0].c.record, 'fail', 'the trace grader failed')
  const ok = R.applyReviews(analyze([mk('alpha', 'with', 1, false)]), [{ host: 'claude', source: 'src-alpha', case: 'alpha', arm: 'with', run: 1, verdict: 'pass' }])
  assert.equal(ok.analyzed[0].c.record, 'pass', 'the reviewer replaces the judge')
})

test('invalid behavior trials are reviewed too: ingest expects their verdict, the report records it and keeps them invalid', () => {
  const out = tmpdir('review-')
  R.sheets(analyze(withInvalid()), cases, out)
  verdicts(out)
  const ok = R.ingest(out)
  assert.deepEqual([ok.units, ok.reviews, ok.missing], [9, 9, []])
  const reviews = JSON.parse(fs.readFileSync(path.join(out, 'reviews.json'), 'utf8')).reviews
  const text = report(withInvalid(), { reviews })
  assert.match(text, /### behavior with: pass 2, fail 2, invalid 1/, 'the reviewer pass of the invalid trial does not count')
  assert.match(text, /- reviewed 8, judge-reviewer disagreements 0/)
  assert.match(text, /- invalid trials with a reviewer verdict \(recorded, not counted\) 1/)
  assert.match(text, /- no reviewer verdict \(counted invalid, not judged\) 0/)
  // an invalid trial without a verdict is listed, and ingest reports its missing verdict
  const gap = reviews.filter(r => !(r.case === 'alpha' && r.run === 3))
  assert.match(report(withInvalid(), { reviews: gap }), /no reviewer verdict \(counted invalid, not judged\) 1: alpha with run 3 \(src-alpha\)/)
  const key = JSON.parse(fs.readFileSync(path.join(out, 'key.json'), 'utf8')).units
  const invalidId = key.find(k => k.judge === 'invalid').id
  fs.writeFileSync(path.join(out, 'alpha.verdicts.txt'), key.filter(k => k.case === 'alpha' && k.id !== invalidId).map(k => k.id + ': ' + k.judge).join('\n'))
  assert.deepEqual(R.ingest(out).missing, ['alpha ' + invalidId])
})

test('only a failed trace grader overrides a reviewer pass; a failed entry-first or invocation grader does not', () => {
  const graded = extra => analyze([mk('alpha', 'with', 1, true, { graders: [{ name: 'behavior', family: 'decision', passed: false }, ...extra] })])
  const review = verdict => [{ host: 'claude', source: 'src-alpha', case: 'alpha', arm: 'with', run: 1, verdict, reason: '' }]
  const record = (extra, verdict = 'pass') => R.applyReviews(graded(extra), review(verdict)).analyzed[0].c.record
  assert.equal(record([{ name: 'entry-first', family: 'entry-first', passed: false }]), 'pass', 'a failed entry-first is a separate metric')
  assert.equal(record([{ name: 'inv', family: 'invocation', passed: false }]), 'pass', 'so is a failed invocation grader')
  assert.equal(record([{ name: 'tr', family: 'trace', passed: false }]), 'fail', 'a failed trace grader still fails the trial')
  assert.equal(record([{ name: 'tr', family: 'trace', passed: true }]), 'pass')
  assert.equal(record([{ name: 'entry-first', family: 'entry-first', passed: false }], 'fail'), 'fail', 'a reviewer fail stays a fail')
})

test('Claude and Codex trials that share source, case, arm and run get separate units and separate reviews', () => {
  const claude = mk('alpha', 'with', 1, true, { source: 'same' })
  const codex = mk('alpha', 'with', 1, false, { source: 'same', host: 'codex' })
  assert.notEqual(R.keyOf(claude), R.keyOf(codex))
  const out = tmpdir('review-')
  assert.equal(R.sheets(analyze([claude, codex]), cases, out).units, 2)
  const key = JSON.parse(fs.readFileSync(path.join(out, 'key.json'), 'utf8')).units
  assert.deepEqual(key.map(k => k.host).sort(), ['claude', 'codex'])
  const idOf = h => key.find(k => k.host === h).id
  // the reviewer disagrees with the judge on each: claude judged pass reviewed fail, codex judged fail reviewed pass
  fs.writeFileSync(path.join(out, 'alpha.verdicts.txt'), idOf('claude') + ': fail | x\n' + idOf('codex') + ': pass | y\n')
  const ing = R.ingest(out)
  assert.deepEqual([ing.reviews, ing.missing, ing.problems], [2, [], []])
  const reviews = JSON.parse(fs.readFileSync(path.join(out, 'reviews.json'), 'utf8')).reviews
  assert.deepEqual(reviews.map(r => [r.host, r.verdict]).sort(), [['claude', 'fail'], ['codex', 'pass']])
  const applied = R.applyReviews(analyze([claude, codex]), reviews)
  assert.deepEqual(applied.analyzed.map(x => [x.trial.host, x.c.record]), [['claude', 'fail'], ['codex', 'pass']], 'each review lands on its own host')
  assert.equal(applied.disagreements.length, 2)
})
