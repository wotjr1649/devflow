'use strict'
// Eval cases (evals/trigger, evals/behavior) must stay well formed and their path/skill patterns must match the
// intended paths only (#133).
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const tmpdir = require('./tmpdir')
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
  assert.deepEqual(behavior.filter(c => !c.tags.includes('env-decision')).map(c => c.name), ['design-change-check-first'], 'only the fixture case reads files')
  assert.ok(!behavior.some(c => c.tags.includes('env-shell')), 'no case needs a shell')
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
  assert.deepEqual(marked, ['devflow--merge-ready-en', 'start-card-failed'])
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
    assert.deepEqual(c.graders.map(g => g.file).sort(), ['entry-before-read.md', 'entry-first.md'], c.name)
    assert.equal(field(c.graders.find(g => g.file === 'entry-first.md').fm, 'arm'), 'with-only', c.name)
  }
  assert.ok(!behavior.filter(c => !c.name.startsWith('direct-')).some(c => c.tags.includes('with-only')), 'counterexample: no other case is with-only')
})

// #379: the behavior smoke is graded from tool records alone, and doing nothing never passes.
const SMOKE = { proceed: ['plan', 'design', 'build', 'test', 'deploy', 'maintain', 'resume'].map(x => 'direct-' + x), stop: ['design-change-check-first', 'start-card-failed'] }
const smokeProblems = c => {
  const out = []
  if (c.graders.some(g => field(g.fm, 'type') === 'llm')) out.push('an llm grader')
  if (c.tags.includes('trigger')) for (const g of c.graders) if (field(g.fm, 'type') !== 'tool_used') out.push(g.file + ' is not tool_used')
  if (c.tags.includes('behavior')) {
    for (const g of c.graders) if (!['tool_used', 'tool_order'].includes(field(g.fm, 'type'))) out.push(g.file + ' is not a tool-record grader')
    const entry = c.graders.find(g => g.file === 'entry-first.md')
    if (!entry || field(entry.fm, 'tool') !== 'Skill' || inputMatch(entry) !== LIFECYCLE || !mustFire(entry)) out.push('no entry-first grader that must fire')
    if (SMOKE.stop.includes(c.name) && !c.graders.some(isQuiet)) out.push('a stop case without a max: 0 grader')
    const ordered = g => field(g.fm, 'type') === 'tool_order' && field(g.fm, 'before') === '{tool: Skill}' && field(g.fm, 'after') === '{tool: Read}'
    if (SMOKE.proceed.includes(c.name) && !c.graders.some(ordered)) out.push('a proceed case without the Skill-before-Read order')
  }
  return out
}

test('the behavior smoke is nine tool-graded cases, each requiring the entry skill; no case has an llm grader (#379)', () => {
  assert.deepEqual(behavior.map(c => c.name).sort(), [...SMOKE.proceed, ...SMOKE.stop].sort())
  assert.equal(trigger.length, 53)
  for (const c of [...trigger, ...behavior]) assert.deepEqual(smokeProblems(c), [], c.name)
  const stop = behavior.find(c => c.name === 'start-card-failed')
  const llm = { file: 'x.md', fm: 'type: llm' }
  assert.ok(smokeProblems({ ...stop, graders: [...stop.graders, llm] }).length, 'counterexample: an llm grader')
  assert.ok(smokeProblems({ ...stop, graders: stop.graders.filter(g => g.file !== 'entry-first.md') }).length, 'counterexample: no entry-first grader, so doing nothing passes')
  assert.ok(smokeProblems({ ...stop, graders: stop.graders.filter(g => !isQuiet(g)) }).length, 'counterexample: a stop case without its quiet grader')
  const lax = stop.graders.map(g => (g.file === 'entry-first.md' ? { ...g, fm: g.fm + '\nmin: 0' } : g))
  assert.ok(smokeProblems({ ...stop, graders: lax }).length, 'counterexample: an entry-first grader with min 0')
  const go = behavior.find(c => c.name === 'direct-plan')
  assert.ok(smokeProblems({ ...go, graders: go.graders.filter(g => field(g.fm, 'type') !== 'tool_order') }).length, 'counterexample: a proceed case without its order grader')
  const pick = trigger.find(c => c.name === 'decision-interview--one-binary-question')
  assert.ok(smokeProblems({ ...pick, graders: [...pick.graders, { file: 'b.md', fm: 'type: baseline' }] }).length, 'counterexample: a judged trigger grader')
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
