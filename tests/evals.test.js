'use strict'
// Eval cases (evals/trigger, evals/behavior) must stay well formed and their path/skill patterns must match the
// intended paths only (#133).
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const LIFECYCLE = String.raw`"skill"\s*:\s*"devflow:devflow"`

const front = text => {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  return m ? m[1] : null
}
const field = (fm, key) => {
  const m = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(fm)
  return m ? m[1].trim() : undefined
}
const tagsOf = fm => (field(fm, 'tags') || '').replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(Boolean)
const unquote = v => v.replace(/^'([\s\S]*)'$/, '$1').replace(/''/g, "'")

const load = kind => {
  const base = path.join(root, 'evals', kind)
  return fs.readdirSync(base).map(name => {
    const dir = path.join(base, name)
    const prompt = fs.readFileSync(path.join(dir, 'prompt.md'), 'utf8')
    const gdir = path.join(dir, 'graders')
    const graders = fs.existsSync(gdir) ? fs.readdirSync(gdir).map(f => {
      const text = fs.readFileSync(path.join(gdir, f), 'utf8')
      return { file: f, fm: front(text), text }
    }) : []
    return { name, prompt, fm: front(prompt), tags: front(prompt) ? tagsOf(front(prompt)) : [], graders }
  })
}
const trigger = load('trigger')
const behavior = load('behavior')
const inputMatch = g => unquote(field(g.fm, 'input_match'))
// tool_used passes when the call count is between min (default 1) and max (default unlimited), so a grader fires only
// with an effective min of 1 or more.
const minOf = g => field(g.fm, 'min') === undefined ? 1 : Number(field(g.fm, 'min'))
const mustFire = g => minOf(g) >= 1 && (field(g.fm, 'max') === undefined || Number(field(g.fm, 'max')) >= minOf(g))
const isQuiet = g => field(g.fm, 'min') === '0' && field(g.fm, 'max') === '0'
const graderOf = fm => ({ fm })

test('every eval case has tags and every grader has a type', () => {
  for (const [kind, cases] of [['trigger', trigger], ['behavior', behavior]])
    for (const c of cases) {
      assert.ok(c.fm, `${c.name} has no frontmatter`)
      assert.equal(c.tags[0], kind, `${c.name} first tag`)
      if (kind === 'trigger') assert.ok(['should', 'should-not'].includes(c.tags[1]), `${c.name} second tag`)
      for (const g of c.graders) {
        assert.ok(g.fm, `${c.name}/${g.file} has no frontmatter`)
        assert.ok(field(g.fm, 'type'), `${c.name}/${g.file} has no type`)
      }
    }
})

// A should case named after an independent skill must fire that skill, not any skill (#325).
const INDEPENDENT_SKILLS = ['agent-instruction-design', 'decision-interview', 'write-prompts']
const skillGraders = c => c.graders.filter(g => field(g.fm, 'type') === 'tool_used' && field(g.fm, 'tool') === 'Skill')
const firesOwn = c => {
  const own = c.name.split('--')[0]
  return !INDEPENDENT_SKILLS.includes(own) || skillGraders(c).some(g => mustFire(g) && skillNamed(g) === own)
}

test('should-not trigger cases have a zero-call grader and should cases a Skill grader that must fire', () => {
  for (const c of trigger) {
    const skill = skillGraders(c)
    if (c.tags.includes('should-not'))
      assert.ok(skill.some(isQuiet), `${c.name} needs a zero-call Skill grader`)
    else {
      assert.ok(skill.some(mustFire), `${c.name} needs a firing Skill grader`)
      assert.ok(firesOwn(c), `${c.name} must fire its own skill`)
    }
  }
  const wrong = { name: 'write-prompts--x', graders: [graderOf(`type: tool_used\ntool: Skill\ninput_match: '"skill"\\s*:\\s*"devflow:decision-interview"'`)] }
  assert.ok(!firesOwn(wrong), 'counterexample: a grader that fires a sibling')
  const right = { name: 'write-prompts--x', graders: [graderOf(`type: tool_used\ntool: Skill\ninput_match: '"skill"\\s*:\\s*"devflow:write-prompts"'`)] }
  assert.ok(firesOwn(right), 'a grader that fires the case skill')
})

test('lifecycle trigger cases use exactly the lifecycle pattern', () => {
  const cases = trigger.filter(c => c.name.startsWith('devflow--'))
  assert.ok(cases.length > 0)
  for (const c of cases) {
    assert.ok(c.graders.length > 0, c.name)
    for (const g of c.graders) assert.equal(inputMatch(g), LIFECYCLE, `${c.name}/${g.file}`)
  }
})

test('independent and none trigger cases carry a lifecycle-quiet grader', () => {
  // A request that also asks to start lifecycle work may fire devflow after the independent skill.
  const mixed = 'decision-interview--card-grill-then-start'
  const cases = trigger.filter(c => c.name !== mixed &&
    /^(agent-instruction-design|decision-interview|write-prompts|none)--/.test(c.name))
  for (const c of cases) {
    const g = c.graders.find(x => x.file === 'devflow-quiet.md')
    assert.ok(g, `${c.name} lacks devflow-quiet.md`)
    assert.equal(inputMatch(g), LIFECYCLE, c.name)
    assert.equal(field(g.fm, 'min'), '0', c.name)
    assert.equal(field(g.fm, 'max'), '0', c.name)
  }
})

const SHIPPED = fs.readdirSync(path.join(root, 'skills')).filter(name => fs.existsSync(path.join(root, 'skills', name, 'SKILL.md')))
// A Skill grader pattern is either the bare plugin prefix (any plugin skill) or that prefix plus one literal skill name.
// skillsNamed returns [] for the bare prefix, [name] for one name and null for anything else, which the guard rejects.
const BARE = String.raw`"skill"\s*:\s*"devflow:`
const skillsNamed = g => {
  const p = inputMatch(g)
  if (p === BARE) return []
  const rest = p.startsWith(BARE) ? p.slice(BARE.length) : ''
  return /^[a-z][a-z0-9-]*"$/.test(rest) ? [rest.slice(0, -1)] : null
}
const skillNamed = g => (skillsNamed(g) || [])[0]

test('every Skill grader names a shipped skill', () => {
  for (const c of [...trigger, ...behavior])
    for (const g of c.graders.filter(x => field(x.fm, 'type') === 'tool_used' && field(x.fm, 'tool') === 'Skill')) {
      const names = skillsNamed(g)
      assert.ok(names, `${c.name}/${g.file}: unsupported Skill pattern ${inputMatch(g)}`)
      for (const n of names) assert.ok(SHIPPED.includes(n), `${c.name}/${g.file} names ${n}`)
    }
  assert.deepEqual(skillsNamed(graderOf(`input_match: '"skill"\\s*:\\s*"devflow:audit-prompts"'`)), ['audit-prompts'], 'counterexample: removed skill is parsed')
  assert.equal(skillsNamed(graderOf(`input_match: '"skill"\\s*:\\s*"devflow:(?:audit-prompts|write-prompts)"'`)), null, 'counterexample: alternation is rejected')
  assert.deepEqual(skillsNamed(graderOf(`input_match: '"skill"\\s*:\\s*"devflow:'`)), [], 'the bare prefix names no skill')
})

// The instruction/prompt boundary (#325): each case asserts which sibling fires, not only that its own skill stays quiet.
test('boundary trigger cases assert the sibling that should fire', () => {
  const BOUNDARY = {
    'write-prompts--audit-delegation': ['write-prompts', 'agent-instruction-design'],
    'write-prompts--agents-md-audit': ['agent-instruction-design', 'write-prompts'],
    'write-prompts--agents-md-new': ['agent-instruction-design', 'write-prompts'],
    'agent-instruction-design--subagent-definition': ['agent-instruction-design', 'write-prompts'],
    'agent-instruction-design--system-prompt': ['write-prompts', 'agent-instruction-design'],
  }
  for (const [name, [fires, quiet]] of Object.entries(BOUNDARY)) {
    const c = trigger.find(x => x.name === name)
    assert.ok(c, `missing boundary case ${name}`)
    const skill = c.graders.filter(g => field(g.fm, 'tool') === 'Skill')
    assert.ok(skill.some(g => skillNamed(g) === fires && mustFire(g)), `${name}: ${fires} must fire`)
    assert.ok(skill.some(g => skillNamed(g) === quiet && isQuiet(g)), `${name}: ${quiet} must stay quiet`)
  }
  assert.ok(mustFire(graderOf('type: tool_used')), 'the default min of 1 fires')
  assert.ok(!mustFire(graderOf('min: 0\nmax: 1')), 'counterexample: an optional call does not fire')
  assert.ok(!mustFire(graderOf('min: 0\nmax: 0')), 'counterexample: a quiet grader does not fire')
})

test('the lifecycle pattern matches only the shipped Devflow entry point', () => {
  const re = new RegExp(LIFECYCLE)
  const shipped = fs.readdirSync(path.join(root, 'skills'))
    .filter(name => fs.existsSync(path.join(root, 'skills', name, 'SKILL.md')))
  const names = [...shipped, 'development-start', 'pr-review-workflow', 'workspace-cleanup', 'devflow-extra']
  const matching = names.filter(name => re.test(JSON.stringify({ skill: 'devflow:' + name })))
  assert.deepEqual(matching, ['devflow'])
  assert.ok(!re.test(JSON.stringify({ skill: 'other:devflow' })))
})
