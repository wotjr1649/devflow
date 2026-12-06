'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const test = require('node:test')
const pilot = require('./eval-pilot.cjs')
const fixture = require('./eval-fixture.cjs')
const { loadCases, familyOf } = require('./eval-cases.cjs')

const sel = pilot.select()
const behavior = loadCases('behavior')
const trigger = loadCases('trigger')
const split = JSON.parse(fs.readFileSync(require('node:path').join(__dirname, '..', 'evals', 'split.json'), 'utf8'))
const byName = (list, n) => list.find(c => c.name === n)

test('the committed pilot file is exactly what the rule selects', () => {
  assert.equal(fs.readFileSync(pilot.FILE, 'utf8'), pilot.text(sel), 'regenerate with: node tests/eval-pilot.cjs --write')
  assert.deepEqual(pilot.select(), sel, 'the rule is deterministic')
})

test('12 behavior cases include the three fixture cases and the two missing-evidence cases and cover every grader family', () => {
  assert.equal(sel.behavior.length, 12)
  assert.equal(new Set(sel.behavior).size, 12)
  for (const c of behavior) {
    if (fixture.hasFixture(c.dir) || c.tags.includes('missing-evidence')) assert.ok(sel.behavior.includes(c.name), c.name + ' is named by the contract')
  }
  assert.equal(behavior.filter(c => fixture.hasFixture(c.dir)).length, 3)
  assert.equal(behavior.filter(c => c.tags.includes('missing-evidence')).length, 2)
  const families = new Set(behavior.flatMap(c => [...pilot.itemsOf(c)].filter(i => i.startsWith('grader:'))))
  assert.deepEqual(new Set(sel.coverage.graderFamilies.map(f => 'grader:' + f)), families, 'every grader family the cases use is in the set')
  // 5 forced cases cover 3 stages, so 7 slots cannot reach all 12 stages: the gap is recorded, not hidden
  assert.equal(sel.coverage.stages.length + sel.coverage.uncoveredStages.length, 12)
  assert.ok(sel.coverage.stages.length >= 10, 'at least ten stage kinds: ' + sel.coverage.stages.join())
})

test('6 trigger cases come from train families only, cover the four shipped skills and include should-not cases of two skills', () => {
  assert.equal(sel.trigger.length, 6)
  const cases = sel.trigger.map(n => byName(trigger, n))
  assert.ok(cases.every(c => split.train.includes(familyOf(c))), 'validation stays unread')
  assert.equal(new Set(cases.map(c => familyOf(c))).size, 6, 'six families')
  const skills = cases.map(c => c.name.split('--')[0])
  for (const s of ['agent-instruction-design', 'decision-interview', 'devflow', 'write-prompts']) assert.ok(skills.includes(s), s)
  const neg = cases.filter(c => c.tags.includes('should-not'))
  assert.equal(neg.length, 2)
  assert.equal(new Set(neg.map(c => c.name.split('--')[0])).size, 2, 'of different skills')
})

test('the shell case is in the set but not on Claude, and the scaffold list is the cases with a case.yaml scaffold', () => {
  assert.ok(sel.behavior.includes('review-weakened-test-repo'))
  assert.deepEqual(Object.keys(sel.claude.excluded), ['review-weakened-test-repo'])
  assert.ok(!sel.claude.behavior.includes('review-weakened-test-repo'))
  assert.equal(sel.claude.behavior.length, 11)
  assert.deepEqual(sel.claude.scaffold, sel.claude.behavior.filter(n => fixture.scaffoldPath(byName(behavior, n).dir)).sort())
  assert.deepEqual(sel.claude.scaffold, ['design-change-check-first', 'test-weakened-assertion'])
  const probe = byName(behavior, sel.claude.probe)
  assert.ok(probe.tags.includes('env-decision') && !fixture.scaffoldPath(probe.dir) && sel.claude.behavior.includes(probe.name))
})

// The rule itself, on a synthetic set: forced cases first, then the case that adds the most uncovered items, ties by hash.
const fake = (name, tags, graders = ['behavior.md']) => ({ name, dir: 'no-such-dir/' + name, tags, graders: graders.map(file => ({ file, fm: file.startsWith('entry') ? 'type: tool_used\ntool: Skill' : 'type: llm', text: '' })) })
test('the selection rule picks forced cases, then the largest gain, and does not depend on the input order', () => {
  const stages = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n']
  const cases = stages.map((s, i) => fake('case-' + s, ['behavior', 'env-decision', 'family:' + s, s], i === 3 ? ['behavior.md', 'entry-first-skill.md'] : ['behavior.md']))
  cases.push(fake('dup-a', ['behavior', 'env-decision', 'family:dup', 'a']))
  cases[2].tags.push('missing-evidence')
  cases[0].tags.push('missing-evidence')
  const picked = pilot.selectBehavior(cases).map(c => c.name)
  assert.equal(picked.length, 12)
  assert.ok(picked.includes('case-c'), 'the missing-evidence case is forced')
  assert.ok(picked.includes('case-d'), 'the case adding the entry-first family and a stage is picked')
  assert.ok(!picked.includes('dup-a'), 'a duplicate of a covered stage adds nothing while new stages remain')
  assert.deepEqual(pilot.selectBehavior([...cases].reverse()).map(c => c.name).sort(), [...picked].sort(), 'input order does not matter')
  assert.notEqual(pilot.hashOf('case-a'), pilot.hashOf('case-b'))
})
