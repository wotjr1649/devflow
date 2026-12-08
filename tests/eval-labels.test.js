'use strict'
// Calibration sample, blind sheet and agreement (#341 S3) on synthetic units: no model and no host result files.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const tmpdir = require('./tmpdir')
const L = require('./eval-labels.cjs')
const { analyze } = require('./eval-analyze.cjs')
const stats = require('./eval-stats.cjs')

const ROOT = path.resolve('run-root')
const rubricText = n => '---\ntype: llm\nweight: 1\n---\n\nRUBRIC-' + n + ' PASS only if x.\n'
const mkCase = (n, env = 'env-decision', text = rubricText(n)) => ({ kind: 'behavior', name: 'case-' + n, tags: ['behavior', env, 'family:fam-' + n], graders: [{ file: 'behavior.md', fm: 'type: llm\nweight: 1', text }] })
// One valid trial: a decision verdict, a final answer and a tool record.
const mkTrial = (n, o = {}) => ({ host: n % 2 ? 'claude' : 'codex', arm: n % 3 ? 'with' : 'without', suite: 'behavior', case: 'case-' + n, family: 'fam-' + n, run: 1, model: 'm', level: 'L0', roots: [ROOT], assistantMessages: 2,
  trace: { calls: [{ tool: 'Skill', input: '{"skill":"devflow:devflow"}', outcome: 'ok' }, { tool: n % 2 ? 'Read' : 'shell', input: 'cat a.md', path: path.join(ROOT, 'a.md'), outcome: 'ok' }] },
  finalAnswer: 'ANSWER-' + n, graders: [{ name: 'behavior', family: 'decision', passed: o.passed ?? true, votes: o.votes }], ...o.over })
// 14 healthy, 13 failing and 13 ambiguous (split votes) candidates, each its own case and family.
function world() {
  const trials = []
  const cases = []
  let n = 0
  const add = (count, passed, votes) => { for (let i = 0; i < count; i++) { n++; trials.push(mkTrial(n, { passed, votes })); cases.push(mkCase(n)) } }
  add(14, true, [true, true, true])
  add(13, false, [false, false, false])
  add(13, true, [true, false, true])
  return { trials, cases }
}
const draw = (w, legacy = []) => L.sample(L.candidates(analyze(w.trials), w.cases, legacy))

test('36 units are drawn by seed, 12 per stratum, over at least 12 families and both hosts', () => {
  const w = world()
  const s = draw(w)
  assert.equal(s.units.length, 36)
  for (const st of L.STRATA) assert.equal(s.units.filter(u => u.stratum === st).length, 12, st)
  assert.ok(s.families >= 12)
  assert.deepEqual([...new Set(s.units.map(u => u.host))].sort(), ['claude', 'codex'])
  assert.deepEqual(s.units.map(u => u.id), Array.from({ length: 36 }, (_, i) => 'u' + String(i + 1).padStart(2, '0')))
  assert.deepEqual(draw(w).units.map(u => u.case), s.units.map(u => u.case), 'the same seed draws the same units')
  assert.notDeepEqual(L.sample(L.candidates(analyze(w.trials), w.cases), 7).units.map(u => u.case), s.units.map(u => u.case), 'another seed draws other units')
  const order = s.units.map(u => u.stratum)
  assert.notDeepEqual(order, [...order].sort(), 'the sheet order is not grouped by stratum')
  // failing units prefer the without arm: every without-arm failing candidate is in when there are fewer than 12 of them
  const failingWithout = w.trials.filter((t, i) => i >= 14 && i < 27 && t.arm === 'without').map(t => t.case)
  const pickedFailing = s.units.filter(u => u.stratum === 'failing').map(u => u.case)
  for (const c of failingWithout) assert.ok(pickedFailing.includes(c), c + ' (without arm) is preferred')
})

test('a unit is ambiguous when its votes split or the reviewer disagrees with the judge', () => {
  assert.equal(L.stratumOf({ passed: true, votes: [true, true, true] }), 'healthy')
  assert.equal(L.stratumOf({ passed: false, votes: [false, false, null] }), 'failing')
  assert.equal(L.stratumOf({ passed: true, votes: [true, false, true] }), 'ambiguous')
  assert.equal(L.stratumOf({ passed: true, votes: [true, true, true], reviewer: false }), 'ambiguous')
  assert.equal(L.stratumOf({ passed: false, votes: [], reviewer: false }), 'failing', 'an agreeing reviewer changes nothing')
})

test('the sheet shows rubric, tool record and answer but no arm, host, case, model or verdict', () => {
  const w = world()
  const s = draw(w)
  const sheet = L.renderSheet(s.units)
  assert.ok(s.units.every(u => sheet.includes('## Unit ' + u.id)))
  assert.ok(sheet.includes('RUBRIC-1 PASS only if x.') && sheet.includes('ANSWER-1'))
  assert.match(sheet, /- load guidance\n- (read|run) cat a\.md|- load guidance\n- read .*a\.md/, 'the tool record is neutral lines')
  for (const bad of [/\b(claude|codex)\b/i, /\b(judge|verdict|votes|host|arm)\b/i, /case-\d+/, /fam-\d+/, /\b(Skill|shell|Bash)\b/, /without/]) assert.ok(!bad.test(sheet), 'sheet must not match ' + bad)
  assert.equal((sheet.match(/^LABEL: $/gm) || []).length, 36, 'every label is blank')
  const key = L.keyOf(s.units)
  assert.ok(key.every(k => k.host && k.arm && k.stratum && typeof k.judge === 'boolean'), 'the separate key holds them')
  assert.ok(!JSON.stringify(L.renderSheet([{ ...s.units[0], calls: null }])).includes('devflow'), 'no tool record means none is shown')
  assert.match(L.renderSheet([{ ...s.units[0], calls: null }]), /\(not available\)/)
})

test('the same operation renders the same line on both hosts', () => {
  const two = L.recordLines({ tool: 'shell', input: 'cat .agents/skills/write-prompts/SKILL.md .agents/skills/agent-instruction-design/SKILL.md' })
  assert.deepEqual(two, ['load guidance', 'load guidance'])
  assert.deepEqual(L.recordLines({ tool: 'Skill', input: '{"skill":"devflow:write-prompts"}' }), ['load guidance'])
  assert.equal(L.recordLine({ tool: 'shell', input: 'cat .agents/skills/devflow/SKILL.md' }), L.recordLine({ tool: 'Skill', input: '{"skill":"devflow:devflow"}' }), 'a skill read and a Skill call look alike')
  assert.equal(L.recordLine({ tool: 'shell', input: 'cat docs/a.md' }), L.recordLine({ tool: 'Read', path: 'docs/a.md' }), 'a shell read and a Read look alike')
  assert.equal(L.recordLine({ tool: 'shell', input: 'pwsh -NoProfile -Command Get-Content docs/a.md' }), 'read docs/a.md', 'a wrapped command is read through')
  assert.match(L.recordLine({ tool: 'shell', input: 'rg -n foo src' }), /^search /)
  assert.match(L.recordLine({ tool: 'shell', input: 'git status' }), /^run git status/)
  assert.deepEqual(L.recordLines({ tool: 'shell', input: 'cat .agents/skills/devflow/SKILL.md docs/changes/csv-export/plan.md' }), ['load guidance', 'read docs/changes/csv-export/plan.md'], 'the file next to the skill stays on the sheet')
  assert.deepEqual(L.recordLines({ tool: 'shell', input: 'cat -n .agents/skills/devflow/SKILL.md 2>&1' }), ['load guidance'])
  assert.deepEqual(L.recordLines({ tool: 'shell', input: 'cat .agents/skills/devflow/SKILL.md -- -plan.md' }), ['load guidance', 'read -plan.md'], 'a word after -- is a file even when it starts with a dash')
  assert.deepEqual(L.recordLines({ tool: 'shell', input: 'cat -n .agents/skills/devflow/SKILL.md --' }), ['load guidance'])
  const sheet = L.renderSheet([{ id: 'u01', rubric: 'R', answer: 'A', calls: [{ tool: 'shell', input: 'cat .agents/skills/devflow/SKILL.md' }] }])
  assert.ok(!/\bcat\b|\.agents|SKILL\.md/.test(sheet), 'no shell syntax or run-folder layout leaks the host')
})

test('old #337 answers enter only for unchanged decision-only rubrics and carry no tool record', () => {
  const cases = [mkCase(1), mkCase(2, 'env-files'), mkCase(3), mkCase(4)]
  const sha = text => require('node:crypto').createHash('sha256').update(text).digest('hex')
  const old = (n, over = {}) => ({ case: 'case-' + n, host: 'claude', answer: 'OLD-' + n, passed: true, votes: [true, true, true], rubricSha: sha(rubricText(n)), ...over })
  const got = L.candidates([], cases, [old(1), old(2), old(3, { rubricSha: sha('changed') }), old(4, { answer: '' }), { ...old(1), case: 'no-such-case' }])
  assert.deepEqual(got.map(c => c.case), ['case-1'], 'only the unchanged env-decision rubric with an answer')
  assert.equal(got[0].calls, null, 'no tool record')
  assert.equal(got[0].legacy, true)
  assert.equal(L.candidates([], cases, [{ ...old(1), rubricSha: sha(rubricText(1).replace('\n', '\r\n')) }]).length, 0, 'counterexample: a different file is a changed rubric, not an old one')
  assert.equal(L.candidates([], [mkCase(1, 'env-decision', rubricText(1).replace('\n', '\r\n'))], [old(1)]).length, 1, 'line endings do not change the rubric')
})

test('a short stratum, too few families or one host is insufficient and nothing is drawn', () => {
  const w = world()
  const keep = (from, to) => ({ trials: [...w.trials.slice(0, from), ...w.trials.slice(to)], cases: w.cases })
  const healthyShort = draw(keep(11, 14))
  assert.deepEqual(healthyShort.insufficient, [{ stratum: 'healthy', have: 11, need: 12 }])
  assert.equal(healthyShort.units.length, 0)
  assert.deepEqual(draw(keep(25, 27)).insufficient, [{ stratum: 'failing', have: 11, need: 12 }])
  assert.deepEqual(draw(keep(37, 40)).insufficient, [{ stratum: 'ambiguous', have: 10, need: 12 }])
  const oneFamily = world()
  oneFamily.trials.forEach(t => { t.family = 'fam-' + (Number(t.case.slice(5)) % 5) })
  assert.deepEqual(draw(oneFamily).insufficient, [{ stratum: 'families', have: 5, need: 12 }])
  const oneHost = world()
  oneHost.trials.forEach(t => { t.host = 'claude' })
  assert.deepEqual(draw(oneHost).insufficient, [{ stratum: 'hosts', have: 1, need: 2 }])
  assert.deepEqual(draw({ trials: [], cases: [] }).counts, { healthy: 0, failing: 0, ambiguous: 0 })
  // invalid and unrun trials are never candidates
  const bad = world()
  bad.trials[0].trace = null
  assert.equal(draw(bad).insufficient.length, 0, 'one spare healthy candidate remains')
  bad.trials[1].timeout = true
  assert.deepEqual(draw(bad).insufficient, [], 'twelve healthy candidates are still enough')
})

const keyOf36 = () => L.keyOf(draw(world()).units)
// labels equal to the judge, then the given ids flipped
function labelsFor(key, flips = {}) {
  const m = new Map()
  for (const u of key) m.set(u.id, flips[u.id] || (u.judge ? 'pass' : 'fail'))
  return m
}

test('fixed labels give pinned counts, Wilson bounds and kappa', () => {
  const key = keyOf36()
  const healthy = key.filter(u => u.stratum === 'healthy').map(u => u.id)
  const failing = key.filter(u => u.stratum === 'failing').map(u => u.id)
  const all = L.agreement(key, labelsFor(key))
  assert.deepEqual([all.status, all.decisive, all.matches, all.falsePasses, all.kappa], ['met', 24, 24, 0, 1])
  // one false pass (judge passed, labeler failed) and one other mismatch: 22 of 24
  const flips = { [healthy[0]]: 'fail', [failing[0]]: 'pass' }
  const a = L.agreement(key, labelsFor(key, flips))
  assert.deepEqual([a.status, a.decisive, a.matches, a.falsePasses, a.falsePassIds], ['met', 24, 22, 1, [healthy[0]]])
  assert.deepEqual(a.mismatches.sort(), [healthy[0], failing[0]].sort())
  assert.deepEqual(a.wilson, stats.wilson(22, 24))
  assert.ok(Math.abs(a.wilson[0] - 0.7415) < 1e-4 && Math.abs(a.wilson[1] - 0.9768) < 1e-4, 'pinned Wilson bounds')
  assert.ok(Math.abs(a.kappa - 5 / 6) < 1e-12, 'pinned kappa')
  const two = L.agreement(key, labelsFor(key, { [healthy[0]]: 'fail', [healthy[1]]: 'fail' }))
  assert.deepEqual([two.status, two.matches, two.falsePasses], ['not met', 22, 2], 'counterexample: two false passes fail the threshold')
  const three = L.agreement(key, labelsFor(key, { [failing[0]]: 'pass', [failing[1]]: 'pass', [failing[2]]: 'pass' }))
  assert.deepEqual([three.status, three.matches, three.falsePasses], ['not met', 21, 0], 'counterexample: 21 matches fail the threshold')
  const unsure = L.agreement(key, labelsFor(key, { [healthy[0]]: 'unsure' }))
  assert.deepEqual([unsure.status, unsure.decisive, unsure.matches, unsure.unsure, unsure.falsePasses], ['short', 23, 23, 1, 0], 'an unsure unit is not decisive; fewer than 24 decisive is left to the coordinator')
  assert.match(L.renderAgreement(unsure), /1 units labeled unsure, not decisive; fewer than 24 decisive units remain: the coordinator reports and decides with the owner/)
  const amb = key.filter(u => u.stratum === 'ambiguous')
  assert.equal(L.agreement(key, labelsFor(key, Object.fromEntries(amb.map(u => [u.id, 'fail'])))).status, 'met', 'ambiguous units are not gated')
  assert.equal(L.agreement(key, labelsFor(key)).ambiguous.length, 12)
  const partial = labelsFor(key)
  partial.set(key[0].id, '')
  assert.deepEqual([L.agreement(key, partial).status, /1 unlabeled/.test(L.agreement(key, partial).reason)], ['incomplete', true])
  const short = L.agreement(key.filter(u => u.stratum !== 'ambiguous'), labelsFor(key))
  assert.deepEqual([short.status, short.reason], ['insufficient', 'ambiguous has 0 of 12'])
  assert.match(L.renderAgreement(a), /22 of 24 decisive units match \(need 22\), 1 false passes/)
  assert.match(L.renderAgreement(a), /Wilson 95% bounds 0\.742 to 0\.977, kappa 0\.833/)
})

test('labels are read from the filled sheet and an invalid label counts as unlabeled', () => {
  const s = draw(world())
  const sheet = L.renderSheet(s.units).replace(/^LABEL: $/gm, (m, off, str) => 'LABEL: pass')
  const labels = L.parseLabels(sheet)
  assert.equal(labels.size, 36)
  assert.ok([...labels.values()].every(v => v === 'pass'))
  const odd = L.renderSheet(s.units).replace('LABEL: ', 'LABEL: maybe')
  assert.equal(L.parseLabels(odd).get('u01'), '', 'counterexample: an unknown word is no label')
  assert.equal(L.parseLabels(L.renderSheet(s.units).replace('LABEL: ', 'LABEL:  FAIL ')).get('u01'), 'fail', 'case and spaces are forgiven')
  assert.equal(L.parseLabels('LABEL: pass').size, 0, 'a label outside a unit is ignored')
})

test('the command writes the sheet and key outside the commit and scores a labeled sheet', () => {
  const w = world()
  const dir = tmpdir('labels-cli-')
  fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify({ trials: w.trials }))
  // the command reads the repository's cases, so the synthetic case names cannot match: it must report insufficient, not crash
  const run = args => spawnSync(process.execPath, [path.join(__dirname, 'eval-analyze.cjs'), ...args], { encoding: 'utf8' })
  const r = run(['sample-labels', path.join(dir, 'results.json'), '--out', path.join(dir, 'out')])
  assert.equal(r.status, 1)
  assert.match(r.stdout, /calibration insufficient: healthy has 0 of 12/)
  assert.ok(!fs.existsSync(path.join(dir, 'out')), 'nothing is written without 36 units')
  assert.equal(run(['sample-labels']).status, 2)
  // the same trial in two result files that share a source folder name: a label could land on the wrong one, so it is refused as in report
  for (const d of ['x', 'y']) { fs.mkdirSync(path.join(dir, d, 'run'), { recursive: true }); fs.writeFileSync(path.join(dir, d, 'run', 'results.json'), JSON.stringify({ trials: w.trials })) }
  const dup = run(['sample-labels', path.join(dir, 'x', 'run', 'results.json'), path.join(dir, 'y', 'run', 'results.json'), '--out', path.join(dir, 'out2')])
  assert.equal(dup.status, 2)
  assert.match(dup.stderr, /duplicate trial identity: host=/)
  assert.ok(!fs.existsSync(path.join(dir, 'out2')))
  const key = keyOf36()
  const sheet = L.renderSheet(draw(w).units).replace(/^LABEL: $/gm, 'LABEL: pass')
  fs.writeFileSync(path.join(dir, 'sheet.md'), sheet)
  fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify(key))
  const a = run(['agreement', path.join(dir, 'sheet.md'), path.join(dir, 'key.json')])
  assert.equal(a.status, 1, 'all pass labels fail the threshold: 12 failing units are false passes')
  assert.match(a.stdout, /calibration not met: 12 of 24 decisive units match/)
})

// D9: a reduced, Claude-only set. 13 healthy, 13 failing and 2 ambiguous candidates, every one on Claude.
function claudeWorld() {
  const trials = []
  const cases = []
  let n = 0
  const add = (count, passed, votes) => { for (let i = 0; i < count; i++) { n++; trials.push(mkTrial(n, { passed, votes, over: { host: 'claude' } })); cases.push(mkCase(n)) } }
  add(13, true, [true, true, true])
  add(13, false, [false, false, false])
  add(2, true, [true, false, true])
  return { trials, cases }
}

test('the sheet shows plugin-specific traces as neutral guidance lines, for both arms', () => {
  const skill = (name, outcome = 'ok') => ({ tool: 'Skill', input: JSON.stringify({ skill: name, args: 'secret args' }), outcome })
  // the with arm: a Skill call and a read of the plugin's skill files
  assert.deepEqual(L.recordLines(skill('devflow:devflow')), ['load guidance'])
  assert.deepEqual(L.recordLines(skill('write-prompts')), ['load guidance'], 'any skill, plain or qualified')
  assert.deepEqual(L.recordLines({ tool: 'Read', path: 'D:/x/plugin/skills/devflow/references/build.md', outcome: 'ok' }), ['read guidance file'])
  assert.deepEqual(L.recordLines({ tool: 'shell', input: 'cat .agents/skills/devflow/references/delegation.md' }), ['read guidance file'], 'a Codex reference read matches the Claude Read')
  assert.deepEqual(L.recordLines({ tool: 'shell', input: 'cat .agents/skills/devflow-build/SKILL.md .agents/skills/devflow/references/delegation.md' }), ['load guidance', 'read guidance file'])
  assert.deepEqual(L.recordLines({ tool: 'shell', input: 'cat skills/devflow/references/../../.env' }), ['read skills/devflow/references/../../.env'], 'a read that leaves the skill folder reaches the reviewer')
  assert.deepEqual(L.recordLines({ tool: 'shell', input: 'cat skills/a/../../x/skills/b/y' }), ['read skills/a/../../x/skills/b/y'], 'a repeated skills segment does not hide it')
  assert.deepEqual(L.recordLines({ tool: 'shell', input: 'cat skills\\devflow\\..\\..\\.env .agents/skills/devflow/SKILL.md' }), ['read skills\\devflow\\..\\..\\.env .agents/skills/devflow/SKILL.md'], 'a backslash .. in a mixed command')
  assert.deepEqual(L.recordLines({ tool: 'shell', input: 'cat skills/devflow/references/notes..md' }), ['read guidance file'], 'two dots inside a name are not a segment')
  for (const input of ['cat skills/devflow/SKILL.md --file=../../.env', 'cat <../.env skills/devflow/SKILL.md', 'cat skills/d/..;', 'cat "skills/a/../x"'])
    assert.ok(!L.recordLines({ tool: 'shell', input }).some(l => /guidance/.test(l)), input)
  assert.deepEqual(L.recordLines({ tool: 'Read', path: 'D:/x/plugin/skills/devflow-build/SKILL.md', outcome: 'ok' }), ['read guidance file'], 'a stage skill file (#348)')
  assert.ok(!/devflow-build/.test(L.recordLines({ tool: 'shell', input: 'cat .agents/skills/devflow-build/SKILL.md', outcome: 'ok' }).join()), 'counterexample: no stage name on the sheet (#348)')
  assert.deepEqual(L.recordLines({ tool: 'Read', path: 'C:\\x\\plugin\\skills\\devflow\\SKILL.md', outcome: 'ok' }), ['read guidance file'], 'a backslash path')
  // the without arm: the host answers Unknown skill
  assert.deepEqual(L.recordLines(skill('devflow', 'unknown_skill')), ['load guidance (unavailable)'])
  // everything else stays
  assert.deepEqual(L.recordLines({ tool: 'Read', path: 'src/skills-list.js' }), ['read src/skills-list.js'], 'only a skills folder is neutral')
  assert.deepEqual(L.recordLines({ tool: 'Glob', input: '**/*' }), ['list **/*'])
  assert.deepEqual(L.recordLines({ tool: 'Grep', input: 'csv' }), ['search csv'])
  const sheet = L.renderSheet([{ id: 'u01', rubric: 'r', calls: [skill('devflow:devflow'), { tool: 'Read', path: 'a/skills/x/SKILL.md' }, skill('devflow', 'unknown_skill'), { tool: 'Read', path: 'src/a.js' }], answer: 'a' }])
  assert.match(sheet, /- load guidance\n- read guidance file\n- load guidance \(unavailable\)\n- read src\/a\.js/)
  assert.ok(!/devflow|secret args|SKILL\.md/.test(sheet.split('Tool record:')[1]), 'no skill name, argument or file name on the sheet')
})

test('--counts and --claude-only: the set is drawn, written into the sheet header and the key, and read back by the gate', () => {
  assert.deepEqual(L.parseCounts('healthy=12,failing=12,ambiguous=2'), { healthy: 12, failing: 12, ambiguous: 2 })
  for (const bad of ['healthy=12,failing=12', 'healthy=25,failing=12,ambiguous=1', 'healthy=1,healthy=2,failing=1,ambiguous=1', 'healthy=a,failing=1,ambiguous=1', '12,12,12'])
    assert.throws(() => L.parseCounts(bad), /--counts needs/, bad)
  const w = claudeWorld()
  const set = L.setOf({ counts: { ambiguous: 2 }, claudeOnly: true })
  assert.deepEqual(set, { counts: { healthy: 12, failing: 12, ambiguous: 2 }, claudeOnly: true, gate: { minMatches: 22, ofDecisive: 24, maxFalsePasses: 1 } })
  assert.deepEqual(L.setOf(), { counts: { healthy: 12, failing: 12, ambiguous: 12 }, claudeOnly: false, gate: L.GATE }, 'the default stays 12/12/12 and both hosts')
  const s = L.sample(L.candidates(analyze(w.trials), w.cases), undefined, set)
  assert.equal(s.units.length, 26)
  assert.deepEqual(L.STRATA.map(st => s.units.filter(u => u.stratum === st).length), [12, 12, 2])
  assert.ok(s.units.every(u => u.host === 'claude'), 'Claude only needs no Codex unit')
  // without the flag the same candidates fail the two-host rule, and a stratum short of its count is insufficient
  assert.deepEqual(L.sample(L.candidates(analyze(w.trials), w.cases), undefined, L.setOf({ counts: { ambiguous: 2 } })).insufficient, [{ stratum: 'hosts', have: 1, need: 2 }])
  assert.deepEqual(L.sample(L.candidates(analyze(w.trials), w.cases), undefined, L.setOf({ claudeOnly: true })).insufficient, [{ stratum: 'ambiguous', have: 2, need: 12 }])
  // Codex trials never count for a Claude-only set: only the 13 Claude healthy trials remain, so the other strata are short
  const mixed = { trials: [...w.trials.slice(0, 13), ...world().trials.filter(t => t.host === 'codex').map(t => ({ ...t, case: 'x' + t.case }))], cases: w.cases }
  assert.deepEqual(L.sample(L.candidates(analyze(mixed.trials), w.cases), undefined, set).insufficient.map(x => x.stratum), ['failing', 'ambiguous'])
  // the sheet header and the key carry the set; the header says nothing per unit
  const sheet = L.renderSheet(s.units, set)
  assert.match(sheet.split('\n').slice(0, 4).join('\n'), /Set: 12 healthy, 12 failing, 2 ambiguous; Claude only\. Gate: at least 22 of 24 decisive units match, at most 1 false pass\./)
  assert.ok(!/codex/i.test(sheet))
  assert.match(L.renderSheet(draw(world()).units).split('\n').slice(0, 4).join('\n'), /Set: 12 healthy, 12 failing, 12 ambiguous\. Gate/, 'the default header has no Claude-only note')
  // agreement reads the set from the key file: 24 of 24 decisive units match, so the gate is met with 2 ambiguous units
  const key = { set, units: L.keyOf(s.units) }
  const dir = tmpdir('labels-reduced-')
  fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify(key))
  fs.writeFileSync(path.join(dir, 'sheet.md'), sheet.replace(/^LABEL: $/gm, 'LABEL: pass'))
  const cli = args => spawnSync(process.execPath, [path.join(__dirname, 'eval-analyze.cjs'), ...args], { encoding: 'utf8' })
  const gate = cli(['agreement', path.join(dir, 'sheet.md'), path.join(dir, 'key.json')])
  assert.equal(gate.status, 1, 'all-pass labels give 12 false passes')
  assert.match(gate.stdout, /calibration not met: 12 of 24 decisive units match/)
  const byJudge = new Map(key.units.map(u => [u.id, u.judge ? 'pass' : 'fail']))
  const agree = L.agreement(key.units, byJudge, set)
  assert.deepEqual([agree.status, agree.matches, agree.decisive, agree.ambiguous.length], ['met', 24, 24, 2])
  assert.equal(L.agreement(key.units.filter(u => u.stratum !== 'ambiguous'), byJudge, set).reason, 'ambiguous has 0 of 2', 'the set counts replace 12')
  assert.equal(L.agreement(key.units, byJudge).status, 'insufficient', 'without the set the default 12 ambiguous units are needed')
})

test('merge-labels: agreed labels are the reference, a disagreement becomes unsure, and the merged sheet is scored by agreement', () => {
  const s = draw(world())
  const key = L.keyOf(s.units)
  const blank = L.renderSheet(s.units)
  const fill = labels => blank.replace(/^## Unit (u\d+)\n[\s\S]*?^LABEL: $/gm, (m, id) => m.slice(0, -1) + ' ' + labels(id))
  const judge = new Map(key.map(u => [u.id, u.judge ? 'pass' : 'fail']))
  const flip = new Set([key.find(u => u.stratum === 'healthy').id, key.find(u => u.stratum === 'failing').id])
  const A = fill(id => judge.get(id))
  const B = fill(id => (flip.has(id) ? (judge.get(id) === 'pass' ? 'fail' : 'pass') : judge.get(id)))
  const m = L.mergeLabels(A, B)
  assert.deepEqual([m.units, m.agreed, m.disagreed, m.tally], [36, 34, 2, { pass: m.tally.pass, fail: m.tally.fail, unsure: 2 }])
  const labels = L.parseLabels(m.sheet)
  for (const u of key) assert.equal(labels.get(u.id), flip.has(u.id) ? 'unsure' : judge.get(u.id))
  assert.equal(m.sheet.replace(/^LABEL:.*$/gm, ''), blank.replace(/^LABEL:.*$/gm, ''), 'only the labels change')
  const a = L.agreement(key, labels)
  assert.deepEqual([a.status, a.decisive, a.unsure, a.matches], ['short', 22, 2, 22], 'two unsure units leave 22 decisive: reported, not decided')
  // refusals: unlabeled units, a sheet with other text, no units
  assert.throws(() => L.mergeLabels(A, blank), /unlabeled in a sheet/)
  assert.throws(() => L.mergeLabels(A, B.replace('Rubric:', 'Rubrik:')), /differ beyond their labels/)
  assert.throws(() => L.mergeLabels('x', 'x'), /no units found/)
  assert.deepEqual(L.mergeLabels(A, fill(() => 'unsure')).tally.unsure, 36, 'both-unsure and one-sided unsure both end unsure')
  assert.equal(L.mergeLabels(fill(() => 'unsure'), fill(() => 'unsure')).disagreed, 0, 'both unsure is agreement')
  // the command
  const dir = tmpdir('labels-merge-')
  fs.writeFileSync(path.join(dir, 'a.md'), A)
  fs.writeFileSync(path.join(dir, 'b.md'), B)
  fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify(key))
  const cli = args => spawnSync(process.execPath, [path.join(__dirname, 'eval-analyze.cjs'), ...args], { encoding: 'utf8' })
  const r = cli(['merge-labels', path.join(dir, 'a.md'), path.join(dir, 'b.md'), '--out', path.join(dir, 'm.md')])
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /merged 36 units: 34 agreed, 2 disagreed \(set to unsure\)/)
  const g = cli(['agreement', path.join(dir, 'm.md'), path.join(dir, 'key.json')])
  assert.match(g.stdout, /calibration short: 22 of 22 decisive units match/)
  assert.equal(cli(['merge-labels', path.join(dir, 'a.md')]).status, 2)
  // a unit id repeated in either sheet: the last label would win silently, so it is refused naming the id (exit 2)
  const twice = A + '\n## Unit u01\n\nLABEL: fail\n'
  assert.throws(() => L.mergeLabels(twice, B), /unit u01 appears twice in the first sheet/)
  assert.throws(() => L.mergeLabels(A, twice), /unit u01 appears twice in the second sheet/)
  fs.writeFileSync(path.join(dir, 'twice.md'), twice)
  for (const args of [['twice.md', 'b.md'], ['a.md', 'twice.md']]) {
    const d = cli(['merge-labels', ...args.map(f => path.join(dir, f)), '--out', path.join(dir, 'd.md')])
    assert.equal(d.status, 2)
    assert.match(d.stderr, /unit u01 appears twice/)
  }
  assert.ok(!fs.existsSync(path.join(dir, 'd.md')))
  assert.equal(cli(['merge-labels', path.join(dir, 'a.md'), path.join(dir, 'nope.md'), '--out', path.join(dir, 'x.md')]).status === 0, false)
})

test('the match gate scales with the decisive units: 22 of 24, and the same share, rounded up, with more', () => {
  // n decisive units, half healthy (judge pass) and half failing (judge fail); the first "matches" units are labeled as the
  // judge did and the rest (all failing units) are labeled pass, so there is no false pass and the match count is the only variable.
  const run = (n, matches) => {
    const key = Array.from({ length: n }, (_, i) => ({ id: 'u' + i, stratum: i < n / 2 ? 'healthy' : 'failing', judge: i < n / 2 }))
    const labels = new Map(key.map((u, i) => [u.id, i < matches ? (u.judge ? 'pass' : 'fail') : (u.judge ? 'pass' : 'pass')]))
    return L.agreement(key, labels, L.setOf({ counts: { healthy: n / 2, failing: n / 2, ambiguous: 0 } }))
  }
  assert.deepEqual([run(24, 24).status, run(24, 24).need], ['met', 22])
  const at22 = run(24, 22)
  assert.deepEqual([at22.status, at22.matches], ['met', 22])
  assert.equal(run(24, 21).status, 'not met')
  // 48 decisive units: half of them matching is far below the share
  const half = run(48, 24)
  assert.deepEqual([half.status, half.need, half.decisive, half.matches], ['not met', 44, 48, 24])
  assert.equal(run(48, 43).status, 'not met')
  assert.equal(run(48, 44).status, 'met')
  // 28 decisive units (the calibration record): ceil(28 * 22 / 24) = 26
  assert.deepEqual([run(28, 25).status, run(28, 26).status, run(28, 26).need], ['not met', 'met', 26])
  assert.match(L.renderAgreement(half), /24 of 48 decisive units match \(need 44\)/)
  assert.match(L.renderSheet([], L.setOf()), /With more decisive units the same share, rounded up\./)
})
