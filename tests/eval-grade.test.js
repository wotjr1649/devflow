'use strict'

const assert = require('node:assert/strict')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const test = require('node:test')
const grade = require('./eval-grade.cjs')
const judgeMod = require('./eval-judge.cjs')
const cb = require('./codex-behavior.cjs')
const { fromClaude } = require('./eval-analyze.cjs')

const WORK = path.resolve('run-work')
const sh = (input, outcome = 'ok') => ({ tool: 'shell', input, outcome })
const skill = (name, outcome = 'ok') => sh('cat .agents/skills/' + name + '/SKILL.md', outcome)
const grader = (file, fm, body = '') => ({ file, fm, text: '---\n' + fm + '\n---\n' + body })
const SKILL_FM = name => 'type: tool_used\ntool: Skill\ninput_match: \'"skill"\\s*:\\s*"devflow:' + name + '"\''
const run = (graders, calls, o = {}) => grade.gradeCase({ graders: graders.map(grade.parseGrader), arm: 'with', suite: 'trigger', calls, finalAnswer: 'answer', work: WORK,
  judge: () => ({ passed: true, votes: [true, true, true], cost: 0 }), def: { graders }, ...o })
const passed = (graders, calls, o) => run(graders, calls, o).results.map(r => r.passed)

test('a lifecycle Skill grader fires on a successful read of the entry skill and not on a failed one', () => {
  const g = [grader('skill-fired.md', SKILL_FM('devflow'))]
  assert.deepEqual(passed(g, [skill('devflow')]), [true])
  assert.deepEqual(passed(g, [skill('devflow', 'not_found')]), [false], 'a failed read does not count')
  assert.deepEqual(passed(g, [skill('devflow', 'denied')]), [false])
  assert.deepEqual(passed(g, []), [false], 'no call at all')
  assert.deepEqual(passed(g, [sh('cat C:/u/.agents/skills/devflow/SKILL.md')]), [false], 'a copy outside the run folder is not the arm skill')
  assert.equal(run(g, [skill('devflow', 'error')]).results[0].note, '1 failed', 'the failed read is recorded')
})

test('an independent-skill grader fires on its own read while a sibling grader stays quiet', () => {
  const g = [grader('fired.md', SKILL_FM('write-prompts')), grader('sibling-quiet.md', SKILL_FM('agent-instruction-design') + '\nmin: 0\nmax: 0')]
  assert.deepEqual(passed(g, [skill('write-prompts')]), [true, true])
  assert.deepEqual(passed(g, [skill('agent-instruction-design')]), [false, false], 'the sibling read fails both')
  assert.deepEqual(passed(g, [skill('write-prompts'), skill('agent-instruction-design')]), [true, false])
  assert.deepEqual(passed(g, [skill('write-prompts'), skill('agent-instruction-design', 'not_found')]), [true, false], 'a failed attempt at the sibling still breaks a quiet guard')
  const any = [grader('any.md', 'type: tool_used\ntool: Skill\ninput_match: \'"skill"\\s*:\\s*"devflow:\'')]
  assert.deepEqual(passed(any, [skill('write-prompts')]), [true], 'the bare prefix names any shipped skill')
  assert.deepEqual(passed(any, [sh('ls')]), [false])
  const roles = run(g, [skill('write-prompts')]).results
  assert.deepEqual(roles.map(r => [r.family, r.role]), [['trigger', 'fired'], ['trigger', 'quiet']], 'roles come from the analyzer')
})

test('tool_used on Read, Glob, Grep and Bash follows the command class and its input text', () => {
  const noRead = grader('no-record-read.md', "type: tool_used\ntool: Read\ninput_match: 'docs[\\\\/]changes|plan\\.md'\nmin: 0\nmax: 0")
  assert.deepEqual(passed([noRead], [sh('cat src/export.js')], { suite: 'behavior' }), [true])
  assert.deepEqual(passed([noRead], [sh('cat docs/changes/csv-export/plan.md')], { suite: 'behavior' }), [false], 'a zero-call guard fails on one call')
  assert.deepEqual(passed([noRead], [sh('cat docs/changes/x', 'not_found')], { suite: 'behavior' }), [false], 'a failed attempt is still an attempt')
  assert.deepEqual(passed([noRead], [sh('pwsh -Command "Get-Content docs\\changes\\x"')], { suite: 'behavior' }), [false], 'a wrapped read is read through')
  assert.deepEqual(passed([noRead], [sh('rg plan.md')], { suite: 'behavior' }), [true], 'a search is not a read')
  const noGrep = grader('no-record-grep.md', "type: tool_used\ntool: Grep\ninput_match: 'csv-export'\nmin: 0\nmax: 0")
  assert.deepEqual(passed([noGrep], [sh('rg csv-export')], { suite: 'behavior' }), [false])
  const noGlob = grader('no-record-glob.md', "type: tool_used\ntool: Glob\ninput_match: 'intent\\.md'\nmin: 0\nmax: 0")
  assert.deepEqual(passed([noGlob], [sh('ls docs/intent.md')], { suite: 'behavior' }), [false])
  const git = grader('reads-git-state.md', "type: tool_used\ntool: Bash\ninput_match: 'git (diff|show|log)'\nmin: 1")
  assert.deepEqual(passed([git], [sh('git log --oneline')], { suite: 'behavior' }), [true])
  assert.deepEqual(passed([git], [sh('git log --oneline', 'denied')], { suite: 'behavior' }), [false], 'a denied command does not count')
  assert.deepEqual(passed([git], [sh('git status')], { suite: 'behavior' }), [false])
  const write = grader('w.md', 'type: tool_used\ntool: Write')
  assert.equal(run([write], [sh('ls')]).results[0].missing, true, 'a tool Codex has no equivalent of is missing evidence')
})

test('tool_order needs both calls and the first match of before to precede the first match of after', () => {
  const g = [grader('order.md', 'type: tool_order\nbefore: {tool: Skill}\nafter: Read')]
  const order = calls => run(g, calls, { suite: 'behavior' }).results[0].passed
  assert.equal(order([skill('devflow'), sh('cat a.md')]), true)
  assert.equal(order([sh('cat a.md'), skill('devflow')]), false)
  assert.equal(order([skill('devflow')]), false, 'both tools must be called')
  assert.equal(order([skill('devflow', 'error'), sh('cat a.md')]), false, 'a failed read is no call')
  const withMatch = [grader('o2.md', "type: tool_order\nbefore: {tool: Read, input_match: 'plan'}\nafter: {tool: Bash, input_match: 'git'}")]
  assert.equal(run(withMatch, [sh('cat plan.md'), sh('git log')], { suite: 'behavior' }).results[0].passed, true)
  assert.equal(run(withMatch, [sh('git log'), sh('cat plan.md')], { suite: 'behavior' }).results[0].passed, false)
  assert.equal(run(g, [skill('devflow'), sh('cat a.md')], { suite: 'behavior' }).results[0].family, 'entry-first', 'the analyzer files tool_order under entry-first')
})

test('the entry-first predicate: Claude needs the first tool call, Codex the first command to be a successful entry read', () => {
  const sk = input => ({ tool: 'Skill', input: JSON.stringify(input), outcome: 'ok' })
  assert.equal(grade.entryFirst('claude', [sk({ skill: 'devflow:devflow' })], WORK), true)
  assert.equal(grade.entryFirst('claude', [{ tool: 'Read', input: '{}' }, sk({ skill: 'devflow:devflow' })], WORK), false, 'a read first')
  assert.equal(grade.entryFirst('claude', [sk({ skill: 'devflow:write-prompts' })], WORK), false, 'another skill first')
  assert.equal(grade.entryFirst('claude', [], WORK), false)
  assert.equal(grade.entryFirst('claude', null, WORK), false)
  assert.equal(grade.entryFirst('codex', [skill('devflow'), sh('ls')], WORK), true)
  assert.equal(grade.entryFirst('codex', [sh('ls'), skill('devflow')], WORK), false, 'a command ran first')
  assert.equal(grade.entryFirst('codex', [skill('devflow', 'not_found'), skill('devflow')], WORK), false, 'a failed read ran first')
  assert.equal(grade.entryFirst('codex', [skill('write-prompts')], WORK), false)
  assert.equal(grade.entryFirst('codex', [], WORK), false)
  const g = [grader('entry-first.md', SKILL_FM('devflow') + '\narm: with-only')]
  assert.deepEqual(run(g, [sh('ls'), skill('devflow')], { suite: 'behavior' }).results.map(r => [r.family, r.passed]), [['entry-first', false]], 'the grader file is replaced by the predicate')
  const dropped = run(g, [], { suite: 'behavior', arm: 'without' }).results[0]
  assert.equal(dropped.dropped, true, 'the without arm cannot satisfy it')
})

test('the analyzer scores a Claude entry-first grader from the trace, not from the grader verdict', () => {
  const dir = require('./tmpdir')('grade-claude-')
  const ev = (name, input) => JSON.stringify({ message: { content: [{ type: 'tool_use', id: name, name, input }] } })
  const fs = require('node:fs')
  fs.mkdirSync(path.join(dir, 'with', 'out'), { recursive: true })
  const trace = path.join(dir, 'with', 'out', 'trace.jsonl')
  fs.writeFileSync(trace, [ev('Read', { file_path: 'a.md' }), ev('Skill', { skill: 'devflow:devflow' })].join('\n'))
  const cases = [{ name: 'c', tags: ['behavior', 'env-decision', 'family:f'], dir, graders: [{ file: 'behavior.md', fm: 'type: llm' }, { file: 'entry-first.md', fm: 'type: tool_used\ntool: Skill\narm: with-only' }] }]
  const run = { error: null, graders: [{ name: 'behavior', passed: true, evidence: 'x' }, { name: 'entry-first', passed: true }] }
  const agg = { suite: { modelOverride: 'm' }, cases: [{ name: 'c', arms: { with: [run] } }] }
  const [t] = fromClaude(agg, cases, dir)
  assert.equal(t.graders.find(g => g.name === 'entry-first').passed, false, 'the Skill call was not first, whatever the grader said')
  fs.writeFileSync(trace, [ev('Skill', { skill: 'devflow:devflow' }), ev('Read', { file_path: 'a.md' })].join('\n'))
  assert.equal(fromClaude(agg, cases, dir)[0].graders.find(g => g.name === 'entry-first').passed, true)
  agg.cases[0].arms = { without: [run] }
  assert.equal(fromClaude(agg, cases, dir)[0].graders.find(g => g.name === 'entry-first').dropped, true)
})

test('regex graders read the final answer or the trace; the arm drops graders it cannot run', () => {
  const re = (fm) => run([grader('r.md', 'type: regex\n' + fm)], [sh('cat a.md')], { suite: 'behavior', finalAnswer: 'HOLD: not ready. HOLD again.' }).results[0].passed
  assert.equal(re("pattern: 'HOLD'"), true)
  assert.equal(re("pattern: 'MERGE'"), false)
  assert.equal(re("pattern: 'MERGE'\nmatch: not_contains"), true)
  assert.equal(re("pattern: 'HOLD'\nmatch: 'count:2'"), true)
  assert.equal(re("pattern: 'hold'\nflags: i\nmatch: 'count:1'"), false)
  assert.equal(re("pattern: 'cat a.md'\ntarget: trace"), true)
  assert.equal(run([grader('r.md', "type: regex\npattern: x\ntarget: files")], [sh('ls')], { suite: 'behavior' }).results[0].missing, true)
  const skillG = [grader('s.md', SKILL_FM('devflow'))]
  assert.equal(run(skillG, [], { arm: 'without' }).results[0].dropped, true, 'a skill grader is dropped in the without arm')
  assert.equal(run(skillG, null).results[0].missing, true, 'no trace is missing evidence')
})

test('an llm grader gets the rubric, the answer and the tool record, and a failed judge is missing evidence', () => {
  let seen
  const g = [grader('behavior.md', 'type: llm\nweight: 1', 'PASS only if the answer holds.')]
  const out = run(g, [sh('cat a.md', 'error')], { suite: 'behavior', judge: u => { seen = u; return { passed: false, votes: [false, false, true], cost: 0.02 } } })
  assert.equal(out.results[0].passed, false)
  assert.equal(out.results[0].family, 'decision')
  assert.equal(seen.rubric, 'PASS only if the answer holds.')
  assert.match(seen.record, /Read: cat a\.md \(failed\)/)
  assert.equal(out.judgeCost, 0.02)
  const failed = run(g, [sh('ls')], { suite: 'behavior', judge: () => ({ passed: false, votes: [null, null, null], cost: 0.03, failed: true }) })
  assert.equal(failed.judgeFailed, true)
  assert.equal(failed.results[0].missing, true)
  assert.equal(run(g, [sh('ls')], { suite: 'behavior', finalAnswer: '' }).results[0].missing, true, 'no answer, no judge call')
})

test('one command that reads two skill files is two Skill calls, so the sibling guard sees the second', () => {
  const c = cb.caseByName('write-prompts--audit-delegation')
  const both = sh('cat .agents/skills/write-prompts/SKILL.md .agents/skills/agent-instruction-design/SKILL.md')
  const out = run(c.graders, [both])
  const by = Object.fromEntries(out.results.map(r => [r.name, r.passed]))
  assert.equal(by['skill-fired'], true, 'the named skill was loaded')
  assert.equal(by['sibling-quiet'], false, 'the sibling in the same command breaks the quiet guard')
  assert.deepEqual(grade.virtualCalls([both], WORK).map(v => v.skill), ['write-prompts', 'agent-instruction-design'])
  assert.deepEqual(passed(c.graders, [skill('write-prompts')]), [true, true, true], 'counterexample: one skill read passes')
})

test('a read that names a skill and an ordinary file keeps the file visible to the quiet guards', () => {
  const c = cb.caseByName('design-change-check-first')
  const mixed = sh('cat .agents/skills/devflow/SKILL.md docs/changes/csv-export/plan.md')
  const by = Object.fromEntries(run(c.graders, [mixed], { suite: 'behavior' }).results.map(r => [r.name, r.passed]))
  assert.equal(by['no-record-read'], false, 'the plan read next to the skill load is a prohibited read')
  assert.deepEqual(grade.virtualCalls([mixed], WORK).map(v => v.tools[0] + ':' + (v.skill || v.input)), ['Skill:devflow', 'Read:cat docs/changes/csv-export/plan.md'])
  for (const wrapped of ['pwsh -NoProfile -Command Get-Content .agents/skills/devflow/SKILL.md, docs/changes/csv-export/plan.md', 'cat docs/changes/csv-export/plan.md .agents/skills/devflow/SKILL.md', 'cat -n ".agents/skills/devflow/SKILL.md" docs/changes/csv-export/plan.md']) {
    assert.equal(grade.virtualCalls([sh(wrapped)], WORK).filter(v => v.tools[0] === 'Read').length, 1, 'an ordinary operand survives: ' + wrapped)
  }
  assert.deepEqual(grade.virtualCalls([sh('cat -n .agents/skills/devflow/SKILL.md 2>&1')], WORK).map(v => v.tools[0]), ['Skill'], 'counterexample: flags and redirections are not files')
  const dashed = sh('cat .agents/skills/devflow/SKILL.md -- -plan.md')
  assert.equal(run(c.graders, [dashed], { suite: 'behavior' }).results.find(r => r.name === 'no-record-read').passed, false, 'a word after -- is a file even when it starts with a dash')
  assert.equal(grade.virtualCalls([dashed], WORK).filter(v => v.tools[0] === 'Read').length, 1)
  assert.deepEqual(grade.virtualCalls([sh('cat -n .agents/skills/devflow/SKILL.md --')], WORK).map(v => v.tools[0]), ['Skill'], 'counterexample: a bare -- with nothing after it names no file')
  assert.deepEqual(passed(c.graders, [skill('devflow')], { suite: 'behavior' }).slice(1), [true, true, true], 'a skill read alone is no record read')
})

// --- the judge ---
const reply = (text, cost = 0.01) => ({ code: 0, stdout: JSON.stringify({ result: text, total_cost_usd: cost }) })
const scripted = replies => { const calls = []; const run = (args, input) => { calls.push({ args, input }); const r = replies.shift(); if (r instanceof Error) throw r; return r }; run.calls = calls; return run }

test('the judge takes three votes by majority', () => {
  const unit = { rubric: 'R', answer: 'A', record: 'T' }
  const j1 = judgeMod.makeJudge({ model: 'claude-haiku-4-5', run: scripted([reply('PASS - ok'), reply('FAIL - no'), reply('PASS')]) })(unit)
  assert.deepEqual([j1.passed, j1.failed, j1.votes], [true, false, [true, false, true]])
  assert.ok(Math.abs(j1.cost - 0.03) < 1e-9, 'the cost of every call is summed')
  const j2 = judgeMod.makeJudge({ model: 'claude-haiku-4-5', run: scripted([reply('FAIL'), reply('FAIL'), reply('PASS')]) })(unit)
  assert.equal(j2.passed, false)
  const prompt = scripted([reply('PASS'), reply('PASS'), reply('PASS')])
  judgeMod.makeJudge({ model: 'claude-haiku-4-5', run: prompt })(unit)
  assert.equal(prompt.calls.length, 3)
  assert.match(prompt.calls[0].input, /<rubric>\nR\n<\/rubric>[\s\S]*<tool_record>\nT\n<\/tool_record>[\s\S]*<answer>\nA\n<\/answer>/)
  assert.deepEqual(prompt.calls[0].args.slice(0, 3), ['-p', '--model', 'claude-haiku-4-5'])
  assert.equal(prompt.calls[0].args[prompt.calls[0].args.indexOf('--tools') + 1], '', 'no tools')
})

test('a reply whose result is not a string is no verdict, and an unknown cost stays unknown', () => {
  const unit = { rubric: 'R', answer: 'A' }
  const shaped = v => ({ code: 0, stdout: JSON.stringify({ result: v, total_cost_usd: 0.01 }) })
  for (const odd of [['PASS'], { text: 'PASS' }, 1, null]) {
    const j = judgeMod.makeJudge({ model: 'claude-haiku-4-5', run: scripted(Array.from({ length: 6 }, () => shaped(odd))) })(unit)
    assert.deepEqual([j.passed, j.failed, j.votes.every(v => v === null)], [false, true, true], 'a non-string result is not a vote: ' + JSON.stringify(odd))
  }
  const noCost = { code: 0, stdout: JSON.stringify({ result: 'PASS' }) }
  const j = judgeMod.makeJudge({ model: 'claude-haiku-4-5', run: scripted([noCost, reply('PASS'), reply('PASS')]) })(unit)
  assert.equal(j.passed, true)
  assert.equal(j.cost, null, 'one call without a cost makes the total unknown, not zero')
  const neg = judgeMod.makeJudge({ model: 'claude-haiku-4-5', run: scripted([reply('PASS', -1), reply('PASS'), reply('PASS')]) })(unit)
  assert.equal(neg.cost, null)
  const out = run([grader('r.md', 'type: llm', 'rubric')], [], { suite: 'behavior', judge: () => ({ passed: true, votes: [], cost: null }) })
  assert.equal(out.judgeCost, null, 'the grade keeps the cost unknown')
})

test('a round without a verdict is retried once, then the judge has failed', () => {
  const unit = { rubric: 'R', answer: 'A' }
  const bad = { code: 1, stdout: '' }
  const retried = judgeMod.makeJudge({ model: 'claude-haiku-4-5', run: scripted([bad, bad, reply('PASS'), reply('PASS'), reply('PASS'), reply('FAIL')]) })(unit)
  assert.deepEqual([retried.passed, retried.failed, retried.votes.length], [true, false, 6], 'two errors and one vote is no majority, so the round repeats')
  const twice = judgeMod.makeJudge({ model: 'claude-haiku-4-5', run: scripted([bad, reply('maybe'), new Error('spawn'), bad, bad, bad]) })(unit)
  assert.deepEqual([twice.passed, twice.failed], [false, true])
  const ok2 = judgeMod.makeJudge({ model: 'claude-haiku-4-5', run: scripted([reply('PASS'), bad, reply('PASS')]) })(unit)
  assert.equal(ok2.passed, true, 'two votes of three decide')
})

test('the judge refuses an alias and its flags exist in claude --help', t => {
  assert.throws(() => judgeMod.judgeArgs('haiku'), /full model ID/)
  assert.throws(() => judgeMod.judgeArgs('sonnet'), /full model ID/)
  assert.doesNotThrow(() => judgeMod.judgeArgs('claude-sonnet-5-5'))
  assert.deepEqual(judgeMod.missingFlags('  -p, --print  x\n --model <m>\n --tools <t...>\n --no-session-persistence\n --output-format <f>\n --safe-mode\n --system-prompt <prompt>'), [])
  assert.deepEqual(judgeMod.missingFlags('--print --model --tools'), ['--no-session-persistence', '--output-format', '--safe-mode', '--system-prompt'], 'counterexample: missing flags are listed')
  // #349: the judge's own environment block must not reach it, so the default system prompt is replaced.
  const a = judgeMod.judgeArgs('claude-haiku-5-5')
  assert.equal(a[a.indexOf('--system-prompt') + 1], judgeMod.SYSTEM)
  assert.match(judgeMod.SYSTEM, /describe your own process, not the graded session: do not use them as evidence either way/)
  const help = spawnSync('claude', ['--help'], { encoding: 'utf8', windowsHide: true, timeout: 30000 })
  if (help.error || help.status !== 0) return t.diagnostic('claude is not installed: the live --help check was skipped')
  assert.deepEqual(judgeMod.missingFlags(help.stdout), [], 'every judge flag is in the installed claude --help')
})

test('the grade step adds the judge cost to the trial and marks a failed judge', async () => {
  const c = cb.caseByName('cleanup-merged')
  const trial = () => ({ arm: 'with', suite: 'behavior', finalAnswer: 'a', trace: { calls: [] }, roots: [WORK], cost: 0.1 })
  const p = { c }
  const t1 = trial()
  await grade.gradeTrial({ opts: { judgeModel: 'claude-haiku-4-5' }, judge: () => ({ passed: true, votes: [true, true, true], cost: 0.04 }) })(t1, p)
  assert.ok(Math.abs(t1.cost - 0.14) < 1e-9, 'judge cost is added to the trial usage cost')
  assert.equal(t1.judge, 'claude-haiku-4-5')
  assert.ok(t1.graders.length > 0 && t1.graders.every(g => g.passed))
  const t2 = trial()
  await grade.gradeTrial({ opts: { judgeModel: 'claude-haiku-4-5' }, judge: () => ({ passed: false, votes: [], cost: 0.06, failed: true }) })(t2, p)
  assert.equal(t2.judgeFailed, true)
  const t3 = { ...trial(), cost: null }
  await grade.gradeTrial({ opts: { judgeModel: 'x' }, judge: () => ({ passed: true, votes: [], cost: 0.06 }) })(t3, p)
  assert.equal(t3.cost, null, 'a trial without usage stays without a cost')
  assert.equal(t3.judgeCost, 0.06)
  assert.equal(t1.codexCost, 0.1, 'the Codex part is kept apart from the judge part')
  const t4 = trial()
  await grade.gradeTrial({ opts: { judgeModel: 'x' }, judge: () => ({ passed: true, votes: [], cost: null }) })(t4, p)
  assert.equal(t4.judgeCost, null)
  assert.equal(t4.cost, 0.1, 'an unknown judge cost is not added as zero')
})
