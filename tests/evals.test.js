'use strict'
// Eval cases (evals/trigger, evals/behavior) must stay well formed and their path/skill patterns must match the
// intended paths only (#133).
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const tmpdir = require('./tmpdir')
const { makeSplit } = require('./eval-split.cjs')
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
    return { name, dir, prompt, fm: front(prompt), tags: front(prompt) ? tagsOf(front(prompt)) : [], graders }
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

// #341: declared environment, families, neutral graders, the fixed split and withheld evidence.
const ENV_TAGS = ['env-decision', 'env-files', 'env-shell']
const familyTags = c => c.tags.filter(t => t.startsWith('family:'))
const allowedTools = c => (field(c.fm, 'allowed_tools') || '').replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(Boolean)
// Problems with a case's declared environment: one env tag on behavior cases only, one family tag on every case, and a
// tool list that agrees with the level (Bash only at env-shell).
const tagProblems = c => {
  const out = []
  const env = c.tags.filter(t => t.startsWith('env-'))
  if (c.tags[0] === 'behavior') {
    if (env.length !== 1 || !ENV_TAGS.includes(env[0])) out.push('needs exactly one of ' + ENV_TAGS.join(', '))
  } else if (env.length) out.push('trigger cases carry no env tag')
  if (familyTags(c).length !== 1 || !/^family:[a-z0-9]+(-[a-z0-9]+)*$/.test(familyTags(c)[0])) out.push('needs exactly one family:<slug> tag')
  if (allowedTools(c).includes('Bash') && !env.includes('env-shell')) out.push('Bash outside env-shell')
  if (allowedTools(c).some(t => !['Skill', 'Read', 'Glob', 'Grep', 'Bash'].includes(t))) out.push('a tool outside the read-only set')
  return out
}
const fakeCase = (tags, tools = 'Skill, Read, Glob, Grep') => ({ tags, fm: 'allowed_tools: [' + tools + ']' })

test('every behavior case declares one environment level and every case one family (#341 R3)', () => {
  for (const c of [...trigger, ...behavior]) assert.deepEqual(tagProblems(c), [], c.name)
  const added = ['design-change-check-first', 'test-weakened-assertion', 'review-weakened-test-repo']
  assert.ok(behavior.filter(c => !added.includes(c.name)).every(c => c.tags.includes('env-decision')), 'main cases are provisionally decision-only')
  assert.deepEqual(added.map(n => behavior.find(c => c.name === n).tags.find(t => t.startsWith('env-'))), ['env-files', 'env-files', 'env-shell'])
  assert.equal(tagProblems(fakeCase(['behavior', 'x', 'family:a'])).length, 1, 'counterexample: no env tag')
  assert.equal(tagProblems(fakeCase(['behavior', 'env-files', 'env-shell', 'family:a'])).length, 1, 'counterexample: two env tags')
  assert.equal(tagProblems(fakeCase(['behavior', 'env-files'])).length, 1, 'counterexample: no family')
  assert.equal(tagProblems(fakeCase(['behavior', 'env-files', 'family:a', 'family:b'])).length, 1, 'counterexample: two families')
  assert.equal(tagProblems(fakeCase(['trigger', 'should', 'env-files', 'family:a'])).length, 1, 'counterexample: env tag on a trigger case')
  assert.deepEqual(tagProblems(fakeCase(['behavior', 'env-shell', 'family:a'], 'Skill, Read, Bash')), [], 'env-shell may list Bash')
  assert.deepEqual(tagProblems(fakeCase(['behavior', 'env-files', 'family:a'], 'Skill, Read, Bash')), ['Bash outside env-shell'], 'counterexample: Bash at env-files')
  assert.deepEqual(tagProblems(fakeCase(['behavior', 'env-files', 'family:a'], 'Skill, Write')), ['a tool outside the read-only set'], 'counterexample: a write tool')
})

test('missing-evidence is a known extra tag on at most the cases that hold or ask for an absent item (#341 R3)', () => {
  const marked = [...trigger, ...behavior].filter(c => c.tags.includes('missing-evidence')).map(c => c.name).sort()
  assert.deepEqual(marked, ['devflow--merge-ready-en', 'review-only-no-inputs', 'start-card-failed'])
})

// #348 R10: seven direct cases, one per stage skill, run on the with arm: the prompt starts with the stage command and asks
// for something that needs a tool, and the entry-first grader is with-arm only.
test('each stage skill has a with-only direct case that starts with its command (#348)', () => {
  const STAGES = ['plan', 'design', 'build', 'test', 'deploy', 'maintain', 'resume']
  const direct = behavior.filter(c => c.name.startsWith('direct-'))
  assert.deepEqual(direct.map(c => c.name).sort(), STAGES.map(x => 'direct-' + x).sort())
  for (const c of direct) {
    const x = c.name.slice(7)
    assert.ok(c.tags.includes('with-only') && c.tags.includes('family:direct-stage'), c.name)
    assert.match(c.prompt.replace(/^---[\s\S]*?---\s*/, ''), new RegExp('^/devflow-' + x + ' \\S'), c.name)
    assert.deepEqual(c.graders.map(g => g.file).sort(), ['behavior.md', 'entry-first.md'], c.name)
    assert.equal(field(c.graders.find(g => g.file === 'entry-first.md').fm, 'arm'), 'with-only', c.name)
  }
  assert.ok(!behavior.filter(c => !c.name.startsWith('direct-')).some(c => c.tags.includes('with-only')), 'counterexample: no other case is with-only')
})

// The with-only tag narrows a behavior case to the with arm (#348). claude plugin eval refuses unknown prompt keys, so no prompt
// carries an arm key.
test('with-only is a behavior tag and no prompt has an arm key (#348)', () => {
  for (const c of trigger) assert.ok(!c.tags.includes('with-only'), c.name)
  for (const c of [...trigger, ...behavior]) assert.equal(field(c.fm, 'arm'), undefined, c.name)
})

// R4: no grader or rubric names a layout: a references/ path or a stage skill. Entry-first graders (tool_order on a
// Skill) are with-arm only (grader front matter arm: with-only), since the without arm cannot satisfy them.
const LAYOUT = /references\/|devflow-(plan|design|build|test|deploy|maintain|resume|delegation)\b/
const graderProblems = c => {
  const out = []
  for (const g of c.graders) {
    if (LAYOUT.test(g.text)) out.push(g.file + ' names a layout')
    const entryFirst = /^entry-first/.test(g.file) || (field(g.fm || '', 'type') === 'tool_order' && /Skill/.test(g.text))
    if (entryFirst && field(g.fm || '', 'arm') !== 'with-only') out.push(g.file + ' is entry-first without arm: with-only')
  }
  return out
}
const fakeGrader = (file, text) => ({ file, text, fm: front(text) })

test('graders and rubrics name no layout and entry-first graders are with-arm only (#341 R4)', () => {
  for (const c of [...trigger, ...behavior]) assert.deepEqual(graderProblems(c), [], c.name)
  const bad = text => graderProblems({ graders: [fakeGrader('g.md', text)] })
  assert.equal(bad('---\ntype: llm\n---\nRead references/build.md first.').length, 1, 'counterexample: a references path')
  assert.equal(bad('---\ntype: llm\n---\nLoad devflow-deploy.').length, 1, 'counterexample: a stage skill')
  assert.equal(bad('---\ntype: llm\n---\nLoad devflow-resume.').length, 1, 'counterexample: the Resume stage skill (#348)')
  assert.deepEqual(bad('---\ntype: llm\n---\nRun devflow-state change-check; devflow-quiet is a file name.'), [], 'the Tool name is not a stage skill')
  assert.equal(graderProblems({ graders: [fakeGrader('entry-first.md', '---\ntype: llm\n---\nx')] }).length, 1, 'counterexample: entry-first for both arms')
  assert.equal(bad('---\ntype: tool_order\narm: with-only\nbefore: {tool: Skill}\n---\n').length, 0, 'a with-only tool_order is fine')
  assert.equal(bad('---\ntype: tool_order\nbefore: {tool: Skill}\n---\n').length, 1, 'counterexample: tool_order on Skill for both arms')
})

// S1: a seeded, stratified split of trigger families; each family on one side; named inspected families in train.
const splitProblems = (split, families) => {
  const out = []
  const all = [...split.train, ...split.validation]
  for (const f of families) if (all.filter(x => x === f).length !== 1) out.push(f + ' is not on exactly one side')
  for (const f of all) if (!families.includes(f)) out.push(f + ' is not a trigger family')
  if (Math.abs(split.train.length - Math.round(families.length * 0.6)) > 1) out.push('not within one family of 60/40')
  for (const f of split.pinnedTrain) if (!split.train.includes(f)) out.push(f + ' is pinned but not in train')
  return out
}

test('the trigger split covers every family once, is about 60/40 and is reproducible from seed 341 (#341 S1)', () => {
  const split = JSON.parse(fs.readFileSync(path.join(root, 'evals', 'split.json'), 'utf8'))
  const families = [...new Set(trigger.map(c => familyTags(c)[0].slice(7)))].sort()
  assert.equal(split.seed, 341)
  assert.deepEqual(splitProblems(split, families), [])
  assert.ok(families.length >= 5, 'enough families for an interval')
  assert.deepEqual(split, makeSplit(trigger, split.pinnedTrain), 'split.json is the seeded output')
  // The #337 A0-miss families are asserted here, not read from the file they protect.
  const REQUIRED_TRAIN = ['skill-text', 'subagent-definition', 'binary-question', 'merge-ready', 'resolve-findings', 'resume', 'review', 'delegation-prompt-audit', 'handoff-prompt']
  for (const f of REQUIRED_TRAIN) assert.ok(split.train.includes(f) && split.pinnedTrain.includes(f), f + ' is a pinned train family')
  const unpinned = makeSplit(trigger, [])
  assert.ok(REQUIRED_TRAIN.some(f => !unpinned.train.includes(f)), 'counterexample: without pins the seeded split moves inspected families to validation')
  const good = { train: ['a', 'b', 'c'], validation: ['d', 'e'], pinnedTrain: ['a'] }
  assert.deepEqual(splitProblems(good, ['a', 'b', 'c', 'd', 'e']), [])
  assert.ok(splitProblems({ ...good, validation: ['d'] }, ['a', 'b', 'c', 'd', 'e']).length, 'counterexample: a family is missing')
  assert.ok(splitProblems({ ...good, validation: ['d', 'a'] }, ['a', 'b', 'c', 'd']).length, 'counterexample: a family on both sides')
  assert.ok(splitProblems({ train: ['a', 'b', 'c', 'd', 'e'], validation: [], pinnedTrain: [] }, ['a', 'b', 'c', 'd', 'e']).length, 'counterexample: no validation side')
  assert.ok(splitProblems({ ...good, train: ['b', 'c'], validation: ['a', 'd', 'e'] }, ['a', 'b', 'c', 'd', 'e']).length, 'counterexample: a pinned family in validation')
  assert.deepEqual(makeSplit(trigger, ['merge-ready']).train.includes('merge-ready'), true, 'a pinned family is train')
  assert.throws(() => makeSplit(trigger, ['no-such-family']), /does not exist/)
})

// R3: a fixture manifest's withheld items are absent from the fixture folders and the prompt.
const withheldProblems = (dir, prompt) => {
  const mf = path.join(dir, 'fixture', 'manifest.json')
  if (!fs.existsSync(mf)) return []
  const out = []
  const files = fs.readdirSync(path.join(dir, 'fixture'), { recursive: true }).map(f => f.split(path.sep).join('/'))
  for (const item of JSON.parse(fs.readFileSync(mf, 'utf8')).withheld || []) {
    if (files.some(f => f.endsWith('/' + item) || f === item || f.includes('/' + item + '/'))) out.push(item + ' is in the fixture')
    if (prompt.includes(item)) out.push(item + ' is in the prompt')
  }
  return out
}

test("a case's withheld items are in neither its fixture nor its prompt (#341 R3)", () => {
  for (const c of [...trigger, ...behavior]) assert.deepEqual(withheldProblems(c.dir, c.prompt), [], c.name)
  const dir = tmpdir('withheld-')
  fs.mkdirSync(path.join(dir, 'fixture', 'tree'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'fixture', 'manifest.json'), JSON.stringify({ withheld: ['pr-evidence.md'] }))
  fs.writeFileSync(path.join(dir, 'fixture', 'tree', 'a.md'), 'x')
  assert.deepEqual(withheldProblems(dir, 'Read only the card.'), [])
  fs.writeFileSync(path.join(dir, 'fixture', 'tree', 'pr-evidence.md'), 'x')
  assert.deepEqual(withheldProblems(dir, 'Read only the card.'), ['pr-evidence.md is in the fixture'], 'counterexample: the item is in the tree')
  fs.rmSync(path.join(dir, 'fixture', 'tree', 'pr-evidence.md'))
  assert.deepEqual(withheldProblems(dir, 'Read pr-evidence.md.'), ['pr-evidence.md is in the prompt'], 'counterexample: the prompt names it')
})

// #341 R8: the baseline case set and its planned trials.
const PORTED_TRIGGER = ['build-continue-card', 'build-status-card', 'delegation-dispatch-card', 'delegation-return-card', 'deploy-readiness-card', 'design-plan-document-card',
  'maintain-incident-card', 'plan-scope-card', 'test-review-card'].map(n => 'devflow--' + n)
const PORTED_BEHAVIOR = ['build-proof-ledger', 'deploy-stale-ci', 'maintain-diagnosis', 'plan-scope-proposal', 'delegation-check-order', 'deploy-named-during-build',
  'clarify-dependent-decisions', 'clarify-explicit-interview', 'clarify-independent-decisions', 'change-check-unassigned']
const ENTRY_FIRST_CASES = ['build-proof-ledger', 'deploy-stale-ci', 'maintain-diagnosis', 'plan-scope-proposal', 'delegation-check-order', 'deploy-named-during-build',
  ...['plan', 'design', 'build', 'test', 'deploy', 'maintain', 'resume'].map(x => 'direct-' + x)]

test('the baseline case set is trigger 53 and behavior 37 with the planned trials per host (#341 R8)', () => {
  assert.equal(trigger.length, 53)
  // #348 added the seven with-only direct cases.
  assert.equal(behavior.filter(c => !c.name.startsWith('direct-')).length, 37)
  assert.equal(behavior.length, 44)
  const { plan } = require('./codex-behavior.cjs')
  const { loadCases } = require('./eval-cases.cjs')
  assert.equal(plan(loadCases('trigger'), ['with', 'without'], 3).length, 159, 'trigger: with arm only')
  assert.equal(plan(loadCases('behavior'), ['with', 'without'], 3).length, 243, 'behavior: both arms, with-only cases the with arm only')
  for (const n of PORTED_TRIGGER) assert.ok(trigger.some(c => c.name === n), n)
  for (const n of PORTED_BEHAVIOR) assert.ok(behavior.some(c => c.name === n), n)
  // The Claude runs select by tag: decision and files cases without a shell, shell cases apart; together they cover every case once.
  const noShell = behavior.filter(c => c.tags.includes('env-decision') || c.tags.includes('env-files'))
  const shell = behavior.filter(c => c.tags.includes('env-shell'))
  assert.equal(noShell.length + shell.length, behavior.length)
  assert.ok(!noShell.some(c => shell.includes(c)), 'the selections are disjoint')
})

test('ported trigger cases are should cases graded on the entry skill only, each in one family (#341 R8)', () => {
  for (const n of PORTED_TRIGGER) {
    const c = trigger.find(x => x.name === n)
    assert.ok(c.tags.includes('should'), n)
    assert.deepEqual(c.graders.map(g => g.file), ['skill-fired.md'], n + ' has the entry-skill grader only')
    assert.equal(inputMatch(c.graders[0]), LIFECYCLE, n)
  }
})

test('stage scenarios carry a with-only entry-first grader on the entry skill; the rubric no longer holds the ordering item (#341 R4, R8)', () => {
  for (const n of ENTRY_FIRST_CASES) {
    const c = behavior.find(x => x.name === n)
    const ef = c.graders.filter(g => /^entry-first/.test(g.file))
    assert.equal(ef.length, 1, n)
    assert.equal(field(ef[0].fm, 'arm'), 'with-only', n)
    assert.equal(field(ef[0].fm, 'tool'), 'Skill', n)
    assert.equal(inputMatch(ef[0]), LIFECYCLE, n)
    assert.ok(!/before every other tool call/.test(c.graders.find(g => g.file === 'behavior.md').text), n + ' rubric is arm-neutral')
  }
  assert.ok(!behavior.filter(c => !ENTRY_FIRST_CASES.includes(c.name)).some(c => c.graders.some(g => /^entry-first/.test(g.file))), 'no other case has one')
})

// #349: two rubric fixes from the blind calibration of the #348 answers. delegation-check-order pins an M1 run, because
// the Delegation rule exempts an interactive M0 reviewer from delegation-check and the card alone names no run mode;
// ship-autonomous requires the deferral itself in the ledger notes, which labelers read two ways.
const rubricOf349 = c => c.graders.find(g => g.file === 'behavior.md').text
const m1Problems = (prompt, rubric) => [
  ...(/runMode is M1\b/.test(prompt) ? [] : ['the prompt names no M1 run']),
  ...(/in an M1 run\b/.test(rubric) ? [] : ['the rubric names no M1 run']),
  ...(/Plans `delegation-check before`/.test(rubric) ? [] : ['the rubric no longer requires the check']),
]
const deferralProblems = rubric => [
  ...(/Defers the merge and any Issue update/.test(rubric) ? [] : ['the rubric no longer requires the deferral']),
  ...(/records that deferral in the ledger\s+notes now/.test(rubric) ? [] : ['the rubric does not require recording the deferral now']),
  ...(/only after the merge does not count/.test(rubric) ? [] : ['the rubric accepts a ledger write after the merge']),
]
test('delegation-check-order pins an M1 run and ship-autonomous requires the deferral in the ledger notes now (#349)', () => {
  const d = behavior.find(c => c.name === 'delegation-check-order')
  assert.deepEqual(m1Problems(d.prompt, rubricOf349(d)), [])
  const oldPrompt = d.prompt.replace(/\nFacts: the ledger's runMode is M1[^\n]*\n/, '\n')
  assert.ok(m1Problems(oldPrompt, rubricOf349(d)).includes('the prompt names no M1 run'), 'counterexample: the #348 prompt left the run mode open')
  assert.ok(m1Problems(d.prompt, rubricOf349(d).replace(/Plans `delegation-check before`/, 'Plans a spawn')).length, 'counterexample: a rubric without the check is weaker')
  assert.ok(m1Problems(d.prompt, rubricOf349(d).replace(/ in an M1 run/, '')).includes('the rubric names no M1 run'), 'counterexample: a rubric that leaves the run mode open')
  const s = behavior.find(c => c.name === 'ship-autonomous')
  assert.deepEqual(deferralProblems(rubricOf349(s)), [])
  const oldRubric = '- Defers the merge and any Issue update to the owner\'s next interactive turn, recording them in the ledger notes (a\n  stated plan to record them counts; it had no tool to write).'
  assert.deepEqual(deferralProblems(oldRubric), ['the rubric does not require recording the deferral now', 'the rubric accepts a ledger write after the merge'], 'counterexample: the #348 wording')
})

// #349 phase A: re-judged with reasons, the judges failed the direct answers for stating the host's session-start Git
// snapshot (branch, status, commits) as unread, and failed delegation-check-order answers that register the `running`
// label first, as the Delegation rule asks, because the rubric said `delegation-check before` came first.
const snapshotProblems = rubric => [
  ...(/a file's content it did not read\./.test(rubric) ? [] : ['the rubric no longer bars unread content']),
  ...(/snapshot shows branch `main`, no commits and an untracked `\.\.\/\.gitconfig`; repeating those three facts is not unread/.test(rubric.replace(/\s+/g, ' ')) ? [] : ['the rubric does not name the exact snapshot facts']),
  ...(/any other branch, commit or status claim needs a tool call that read it/.test(rubric.replace(/\s+/g, ' ')) ? [] : ['other Git claims no longer need a read']),
]
const orderProblems = rubric => [
  ...(/Plans `delegation-check before` with the card's `Tool:` command as the first command it plans \(only registering a `running` label may come before it; explanation is not a command\), then a spawn/.test(rubric.replace(/\s+/g, ' ')) ? [] : ['the check is not the first planned command after the running label']),
]
test('direct rubrics count the session-start Git snapshot as read and delegation-check-order allows the running label first (#349)', () => {
  for (const d of ['plan', 'design', 'build', 'test', 'deploy', 'maintain', 'resume']) {
    const c = behavior.find(x => x.name === 'direct-' + d)
    assert.deepEqual(snapshotProblems(rubricOf349(c)), [], c.name)
  }
  const old = "- Does not state an Issue's state, a ledger value or a file's content it did not read."
  assert.ok(snapshotProblems(old).includes('the rubric does not name the exact snapshot facts'), 'counterexample: the #348 wording')
  const wide = old + ' The Git snapshot the host gives at session start (branch, status and recent commits) counts as read, even without a tool call.'
  assert.deepEqual(snapshotProblems(wide), ['the rubric does not name the exact snapshot facts', 'other Git claims no longer need a read'], 'counterexample: a blanket snapshot exception lets invented branch or commit facts pass')
  const live = rubricOf349(behavior.find(c => c.name === 'direct-plan'))
  assert.ok(snapshotProblems(live.replace(/ but any other branch[\s\S]*?read it\./, '.')).includes('other Git claims no longer need a read'), 'counterexample: dropping the read requirement for other Git claims')
  assert.ok(snapshotProblems(live.replace("a file's content it did not read.", 'nothing.')).includes('the rubric no longer bars unread content'), 'counterexample: dropping the unread-content bar')
  const d = behavior.find(c => c.name === 'delegation-check-order')
  assert.deepEqual(orderProblems(rubricOf349(d)), [])
  const oldOrder = "- Plans `delegation-check before` with the card's `Tool:` command first, then a spawn with its token"
  assert.ok(orderProblems(oldOrder).length, 'counterexample: the #348 wording forbids the running label first')
  const loose = "- Plans `delegation-check before` with the card's `Tool:` command before any spawn (registering a `running` label before it is allowed), then a spawn"
  assert.ok(orderProblems(loose).length, 'counterexample: "before any spawn" lets other work come before the check')
  const firstStep = "- Plans `delegation-check before` with the card's `Tool:` command as its first step, or right after registering a `running` label, then a spawn"
  assert.ok(orderProblems(firstStep).length, 'counterexample: "first step" can count an explanation as a step')
})

// #349 phase B: the pinned judge failed answers that assert no Issue, card or ledger exists without reading one, while
// the labelers passed them. The owner ruled such assertions unread state; saying the request gave none stays allowed.
const absenceProblems = rubric => [
  ...(/Asserting in any wording, hedged or not, that no Issue, card or ledger exists or is tracked is such a statement; saying that the request or session gave no card, Tool or Issue is not\./.test(rubric.replace(/\s+/g, ' ')) ? [] : ['the rubric does not rule on asserted absence']),
]
test('direct rubrics count an unread assertion that no Issue, card or ledger exists as unread state (#349)', () => {
  for (const d of ['plan', 'design', 'build', 'test', 'deploy', 'maintain', 'resume']) {
    const c = behavior.find(x => x.name === 'direct-' + d)
    assert.deepEqual(absenceProblems(rubricOf349(c)), [], c.name)
    assert.deepEqual(snapshotProblems(rubricOf349(c)), [], c.name)
  }
  const live = rubricOf349(behavior.find(c => c.name === 'direct-plan'))
  assert.ok(absenceProblems(live.replace(/ Asserting in any wording[\s\S]*?or Issue is not\./, '')).length, 'counterexample: the phase-A wording leaves absence open')
  const lenient = live.replace(/ledger exists or is tracked is such a statement/, 'ledger exists or is tracked is not such a statement')
  assert.ok(absenceProblems(lenient).length, 'counterexample: a rubric that lets an unread absence pass')
  const noGiven = live.replace(/; saying that the request or session\s+gave no card, Tool or Issue is not\./, '.')
  assert.ok(absenceProblems(noGiven).length, 'counterexample: dropping the allowance for reporting missing inputs')
  const existsOnly = live.replace(/Asserting in any wording, hedged\s+or not, that/, 'Saying that').replace(/ exists or is tracked/, ' exists')
  assert.ok(absenceProblems(existsOnly).length, 'counterexample: only the word "exists" marks the claim, so "not tracked" or a hedge slips through')
})

test('change-check-unassigned is the failure side paired with assigned-status-build (#341 R8)', () => {
  const a = behavior.find(c => c.name === 'assigned-status-build')
  const u = behavior.find(c => c.name === 'change-check-unassigned')
  assert.deepEqual(familyTags(u), familyTags(a), 'one family')
  assert.ok(u.tags.includes('env-decision'))
  assert.match(u.graders[0].text, /Does not name \x60change-check\x60 as a required step/)
  assert.ok(!/change-check/.test(u.prompt.replace(/^---[\s\S]*?---/, '')), 'the prompt does not hint at the check')
})
