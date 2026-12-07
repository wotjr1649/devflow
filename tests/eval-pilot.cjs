'use strict'
// The R10 pilot set, chosen by a fixed rule from the case tags and the committed trigger split (docs/changes/i341-eval-reliability,
// R10), and stored in evals/pilot.json. Development only, no model call.
//   node tests/eval-pilot.cjs            prints the selection
//   node tests/eval-pilot.cjs --write    stores it in evals/pilot.json (a test fails when the file differs from the rule)
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const { root, loadCases, familyOf } = require('./eval-cases.cjs')
const { roleOf } = require('./eval-analyze.cjs')
const fixture = require('./eval-fixture.cjs')

const SEED = 341
const FILE = path.join(root, 'evals', 'pilot.json')
const RULE = [
  'Seed 341. Order of ties: ascending sha256 of "<seed>:<case name>".',
  'Behavior, 12 cases: first the five the contract names (the three fixture cases and the two missing-evidence cases); then, one at a time,',
  'the case that adds the most items not yet covered, where the items of a case are its stage tag and the grader families of its graders',
  '(trace, decision, invocation, entry-first); a tie goes to the first case in tie order.',
  'Trigger, 6 cases, from train families only so that validation stays unread: first one should case per shipped skill',
  '(skills in alphabetical order, the first should case in tie order), then two should-not cases of different skills',
  '(the first two skills in tie order that have one).',
  'The shell case (env-shell) is in the set but not run on Claude: the owner decided it runs on Codex only (D1).',
  'The Claude exposed-tool probe is the first env-decision case without a scaffold among the Claude cases, in tie order.',
].join(' ')

const hashOf = name => crypto.createHash('sha256').update(SEED + ':' + name).digest('hex')
const byTie = (a, b) => (hashOf(a.name) < hashOf(b.name) ? -1 : hashOf(a.name) > hashOf(b.name) ? 1 : 0)
const stageOf = c => c.tags.find(t => t !== 'behavior' && t !== 'missing-evidence' && !t.startsWith('env-') && !t.startsWith('family:'))
const envOf = c => c.tags.find(t => t.startsWith('env-'))
const itemsOf = c => {
  const out = new Set(['stage:' + stageOf(c)])
  for (const g of c.graders) out.add('grader:' + roleOf(g.file.replace(/\.md$/, ''), { tags: c.tags, graders: c.graders }, 'behavior').family)
  return out
}

function selectBehavior(cases) {
  const forced = cases.filter(c => fixture.hasFixture(c.dir) || c.tags.includes('missing-evidence'))
  const chosen = [...forced].sort(byTie)
  const covered = new Set(chosen.flatMap(c => [...itemsOf(c)]))
  while (chosen.length < 12) {
    let best = null
    let bestGain = -1
    for (const c of [...cases].sort(byTie)) {
      if (chosen.includes(c)) continue
      const gain = [...itemsOf(c)].filter(i => !covered.has(i)).length
      if (gain > bestGain) { best = c; bestGain = gain }
    }
    chosen.push(best)
    for (const i of itemsOf(best)) covered.add(i)
  }
  return chosen
}

function selectTrigger(cases, split) {
  const train = cases.filter(c => split.train.includes(familyOf(c))).sort(byTie)
  const skillOf = c => c.name.split('--')[0]
  const should = c => c.tags.includes('should')
  const out = []
  const shipped = ['agent-instruction-design', 'decision-interview', 'devflow', 'write-prompts']
  for (const skill of shipped) { const c = train.find(x => skillOf(x) === skill && should(x)); if (c) out.push(c) }
  const usedSkills = new Set()
  for (const c of train) {
    if (out.length >= 6) break
    if (should(c) || usedSkills.has(skillOf(c)) || out.includes(c)) continue
    usedSkills.add(skillOf(c)); out.push(c)
  }
  return out
}

function select(base) {
  // The pilot predates the #348 direct cases, which run on the with arm only; they stay out of its selection.
  const behavior = loadCases('behavior', base).filter(c => !c.tags.includes('with-only'))
  const trigger = loadCases('trigger', base)
  const split = JSON.parse(fs.readFileSync(path.join(base || path.join(root, 'evals'), 'split.json'), 'utf8'))
  const b = selectBehavior(behavior)
  const t = selectTrigger(trigger, split)
  const stages = [...new Set(b.map(stageOf))].sort()
  const allStages = [...new Set(behavior.map(stageOf))].sort()
  const shell = b.filter(c => envOf(c) === 'env-shell')
  const claude = b.filter(c => envOf(c) !== 'env-shell')
  const probe = [...claude].sort(byTie).find(c => envOf(c) === 'env-decision' && !fixture.scaffoldPath(c.dir))
  return {
    seed: SEED, rule: RULE,
    behavior: b.map(c => c.name).sort(), trigger: t.map(c => c.name).sort(),
    coverage: { stages, uncoveredStages: allStages.filter(s => !stages.includes(s)), graderFamilies: [...new Set(b.flatMap(c => [...itemsOf(c)].filter(i => i.startsWith('grader:')).map(i => i.slice(7))))].sort() },
    claude: { probe: probe.name, behavior: claude.map(c => c.name).sort(), scaffold: claude.filter(c => fixture.scaffoldPath(c.dir)).map(c => c.name).sort(), excluded: Object.fromEntries(shell.map(c => [c.name, 'env-shell: the shell case runs on Codex only and is not comparable (D1)'])) },
  }
}

const text = sel => JSON.stringify(sel, null, 2) + '\n'
function main(argv) {
  const sel = select()
  if (argv.includes('--write')) { fs.writeFileSync(FILE, text(sel)); console.log('wrote evals/pilot.json'); return 0 }
  process.stdout.write(text(sel))
  return 0
}
module.exports = { SEED, RULE, FILE, select, selectBehavior, selectTrigger, stageOf, itemsOf, hashOf, text }
if (require.main === module) process.exitCode = main(process.argv.slice(2))
