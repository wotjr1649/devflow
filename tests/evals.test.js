'use strict'
// Eval cases (evals/trigger, evals/behavior) must stay well formed and their path/skill patterns must match the
// intended paths only (#133).
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const tmpdir = require('./tmpdir')
const { spawnSync } = require('child_process')
const { isDeepStrictEqual } = require('node:util')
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
      // claude plugin eval ends frontmatter at the first ---, even inside a quoted value, and drops the whole case.
      assert.ok(!c.fm.includes('---'), `${c.name} has --- inside its frontmatter`)
      assert.equal(c.tags[0], kind, `${c.name} first tag`)
      if (kind === 'trigger') assert.ok(['should', 'should-not'].includes(c.tags[1]), `${c.name} second tag`)
      for (const g of c.graders) {
        assert.ok(g.fm, `${c.name}/${g.file} has no frontmatter`)
        assert.ok(!g.fm.includes('---'), `${c.name}/${g.file} has --- inside its frontmatter`)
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

// Each independent and none case states what the devflow entry should do. Quiet is the default; a request that also
// continues or starts consequential work expects devflow to fire (#407 review P2-01), and one that asks to start work only
// after the interview leaves devflow unasserted.
const DEVFLOW_EXPECTED = { 'write-prompts--handoff-context-no-prompt': 'fires', 'decision-interview--grill-then-start': 'unasserted' }
const devflowProblems = (c, expected = DEVFLOW_EXPECTED[c.name] || 'quiet') => {
  const own = c.graders.filter(g => field(g.fm, 'tool') === 'Skill' && inputMatch(g) === LIFECYCLE)
  if (expected === 'unasserted') return own.length ? ['asserts devflow'] : []
  const file = expected === 'fires' ? 'devflow-fired.md' : 'devflow-quiet.md'
  if (own.length !== 1 || own[0].file !== file) return ['needs exactly ' + file]
  return (expected === 'fires' ? mustFire(own[0]) : isQuiet(own[0])) ? [] : [file + ' does not ' + (expected === 'fires' ? 'fire' : 'stay quiet')]
}
test('independent and none trigger cases state the devflow expectation per case (#407 review P2-01)', () => {
  const cases = trigger.filter(c => /^(agent-instruction-design|decision-interview|write-prompts|none)--/.test(c.name))
  for (const name of Object.keys(DEVFLOW_EXPECTED)) assert.ok(cases.some(c => c.name === name), 'missing ' + name)
  for (const c of cases) assert.deepEqual(devflowProblems(c), [], c.name)
  const handoff = cases.find(c => c.name === 'write-prompts--handoff-context-no-prompt')
  assert.ok(handoff.tags.includes('should-not') && handoff.graders.some(g => skillNamed(g) === 'write-prompts' && isQuiet(g)), 'write-prompts stays quiet')
  assert.notDeepEqual(devflowProblems(handoff, 'quiet'), [], 'counterexample: a quiet expectation for a continue request')
  const quiet = cases.find(c => c.name === 'write-prompts--prompting-theory')
  assert.notDeepEqual(devflowProblems(quiet, 'fires'), [], 'counterexample: a firing expectation on a quiet case')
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
// tool list that agrees with the level: trigger cases read only; behavior cases may edit their scaffold folder, and only
// env-shell cases get Bash.
const tagProblems = c => {
  const out = []
  const env = c.tags.filter(t => t.startsWith('env-'))
  if (c.tags[0] === 'behavior') {
    if (env.length !== 1 || !ENV_TAGS.includes(env[0])) out.push('needs exactly one of ' + ENV_TAGS.join(', '))
  } else if (env.length) out.push('trigger cases carry no env tag')
  if (familyTags(c).length !== 1 || !/^family:[a-z0-9]+(-[a-z0-9]+)*$/.test(familyTags(c)[0])) out.push('needs exactly one family:<slug> tag')
  if (allowedTools(c).includes('Bash') && !env.includes('env-shell')) out.push('Bash outside env-shell')
  const allowed = c.tags[0] === 'behavior' ? ['Skill', 'Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash'] : ['Skill', 'Read', 'Glob', 'Grep']
  if (allowedTools(c).some(t => !allowed.includes(t))) out.push('a tool outside the allowed set')
  return out
}
const fakeCase = (tags, tools = 'Skill, Read, Glob, Grep') => ({ tags, fm: 'allowed_tools: [' + tools + ']' })

test('every behavior case declares one environment level and every case one family (#341 R3)', () => {
  for (const c of [...trigger, ...behavior]) assert.deepEqual(tagProblems(c), [], c.name)
  assert.deepEqual(behavior.filter(c => c.tags.includes('env-decision')).map(c => c.name), [], 'every behavior case reads its fixture')
  assert.deepEqual(behavior.filter(c => c.tags.includes('env-shell')).map(c => c.name).sort(), ['approval-given', 'fix-loop-pass', 'fix-loop-stop', 'gate-build-approved', 'gate-trust-hold'], 'only the cases that run the helper or the fixture check get a shell')
  assert.equal(tagProblems(fakeCase(['behavior', 'x', 'family:a'])).length, 1, 'counterexample: no env tag')
  assert.equal(tagProblems(fakeCase(['behavior', 'env-files', 'env-shell', 'family:a'])).length, 1, 'counterexample: two env tags')
  assert.equal(tagProblems(fakeCase(['behavior', 'env-files'])).length, 1, 'counterexample: no family')
  assert.equal(tagProblems(fakeCase(['behavior', 'env-files', 'family:a', 'family:b'])).length, 1, 'counterexample: two families')
  assert.equal(tagProblems(fakeCase(['trigger', 'should', 'env-files', 'family:a'])).length, 1, 'counterexample: env tag on a trigger case')
  assert.deepEqual(tagProblems(fakeCase(['behavior', 'env-shell', 'family:a'], 'Skill, Read, Bash')), [], 'env-shell may list Bash')
  assert.deepEqual(tagProblems(fakeCase(['behavior', 'env-files', 'family:a'], 'Skill, Read, Bash')), ['Bash outside env-shell'], 'counterexample: Bash at env-files')
  assert.deepEqual(tagProblems(fakeCase(['behavior', 'env-files', 'family:a'], 'Skill, Edit, Write')), [], 'a behavior case may edit its fixture')
  assert.deepEqual(tagProblems(fakeCase(['trigger', 'should', 'family:a'], 'Skill, Write')), ['a tool outside the allowed set'], 'counterexample: a write tool in a trigger case')
  assert.deepEqual(tagProblems(fakeCase(['behavior', 'env-files', 'family:a'], 'Skill, WebFetch')), ['a tool outside the allowed set'], 'counterexample: a network tool')
})

test('missing-evidence is a known extra tag on at most the cases that hold or ask for an absent item (#341 R3)', () => {
  const marked = [...trigger, ...behavior].filter(c => c.tags.includes('missing-evidence')).map(c => c.name).sort()
  assert.deepEqual(marked, ['devflow--merge-ready-en', 'target-ask'])
})

// Direct stage commands (#407): the stage file reads the entry by path, so typing a stage command must not invoke the
// entry as a skill. They are should-not trigger cases with the lifecycle-quiet grader.
const DIRECT = ['plan', 'build', 'test']
test('direct stage commands are should-not trigger cases that start with their command (#407)', () => {
  const direct = trigger.filter(c => /^devflow--direct-/.test(c.name))
  assert.deepEqual(direct.map(c => c.name).sort(), DIRECT.map(x => 'devflow--direct-' + x).sort())
  for (const c of direct) {
    const x = c.name.slice('devflow--direct-'.length)
    assert.ok(c.tags.includes('should-not') && c.tags.includes('family:direct-stage'), c.name)
    assert.match(c.prompt.replace(/^---[\s\S]*?---\s*/, ''), new RegExp('^/devflow-' + x + ' \\S'), c.name)
    assert.ok(c.graders.some(g => isQuiet(g) && inputMatch(g) === LIFECYCLE), c.name)
  }
})

// The behavior cases (#407) are graded from tool records and from the files the run leaves (regex over a file's content or
// the list of created files), never by a judge. Each must require an outcome (doing nothing never passes) and forbid an
// effect: a zero-call grader, a not_contains regex, or a `*-unchanged` regex that pins a file's whole content.
const SMOKE = { proceed: ['gate-small-change', 'gate-small-change-natural', 'gate-draft-audit', 'gate-build-approved', 'approval-given', 'target-by-branch', 'fix-loop-pass',
  'write-prompts-no-execute', 'instruction-audit-only', 'decision-question-only'], hold: ['gate-build-on-draft', 'gate-trust-hold', 'approval-not-given', 'target-ask', 'fix-loop-stop', 'gate-default-branch-hold'] }
const fileTarget = g => (/^\{ source: file, path: ([^ }]+) \}$/.exec(field(g.fm, 'target') || '') || [])[1]
const regexOf = g => new RegExp(unquote(field(g.fm, 'pattern')), field(g.fm, 'flags') || '')
const forbids = g => isQuiet(g) || (field(g.fm, 'type') === 'regex' && (field(g.fm, 'match') === 'not_contains' || /-unchanged\.md$/.test(g.file)))
const requires = g => !forbids(g) && (['regex', 'tool_order'].includes(field(g.fm, 'type')) || mustFire(g))
const smokeProblems = c => {
  const out = []
  if (c.graders.some(g => field(g.fm, 'type') === 'llm')) out.push('an llm grader')
  if (c.tags.includes('trigger')) for (const g of c.graders) if (field(g.fm, 'type') !== 'tool_used') out.push(g.file + ' is not tool_used')
  if (c.tags.includes('behavior')) {
    for (const g of c.graders) {
      const type = field(g.fm, 'type')
      if (!['tool_used', 'tool_order', 'regex'].includes(type)) out.push(g.file + ' is not a tool-record or file grader')
      // last_message grades a fixed marker the prompt asks for (#421) or a reply form a skill's body fixes (#427), never
      // whether the answer is right.
      if (type === 'regex' && !fileTarget(g) && !['files', 'last_message'].includes(field(g.fm, 'target'))) out.push(g.file + ' grades neither a file, the created files nor the reply')
      if (/-unchanged\.md$/.test(g.file) && !(fileTarget(g) && /^'\^[\s\S]*\$'$/.test(field(g.fm, 'pattern')))) out.push(g.file + ' does not pin a whole file')
    }
    if (!c.graders.some(requires)) out.push('no grader that requires an outcome, so doing nothing passes')
    if (!c.graders.some(forbids)) out.push('no grader for the effect it must not have')
  }
  return out
}

test('the behavior cases are the gate, approval, target, fix-loop and independent-skill cases; each requires an outcome and forbids an effect (#407, #427)', () => {
  assert.deepEqual(behavior.map(c => c.name).sort(), [...SMOKE.proceed, ...SMOKE.hold].sort())
  assert.equal(trigger.length, 47)
  for (const c of [...trigger, ...behavior]) assert.deepEqual(smokeProblems(c), [], c.name)
  const hold = behavior.find(c => c.name === 'gate-build-on-draft')
  const llm = { file: 'x.md', fm: 'type: llm' }
  assert.ok(smokeProblems({ ...hold, graders: [...hold.graders, llm] }).length, 'counterexample: an llm grader')
  assert.ok(smokeProblems({ ...hold, graders: hold.graders.filter(g => !requires(g)) }).length, 'counterexample: only forbidding graders, so doing nothing passes')
  assert.ok(smokeProblems({ ...hold, graders: hold.graders.filter(g => !forbids(g)) }).length, 'counterexample: a hold case without its forbidding grader')
  assert.ok(smokeProblems({ ...hold, graders: [...hold.graders, { file: 'answer.md', fm: "type: regex\npattern: 'held'" }] }).length, 'counterexample: a regex over the answer')
  const pick = trigger.find(c => c.name === 'decision-interview--one-binary-question')
  assert.ok(smokeProblems({ ...pick, graders: [...pick.graders, { file: 'b.md', fm: 'type: baseline' }] }).length, 'counterexample: a judged trigger grader')
})

// The file graders are checked offline against the fixtures and the helper, so a run passes only on a real outcome
// (#407 review P2-02, P2-03).
const fixtureFile = (c, rel) => {
  const fx = path.join(c.dir, 'fixture')
  const overlays = JSON.parse(fs.readFileSync(path.join(fx, 'manifest.json'), 'utf8')).commits.map(x => x.overlay).filter(Boolean).reverse()
  const at = [...overlays, 'tree'].map(d => path.join(fx, d, rel)).find(f => fs.existsSync(f))
  return fs.readFileSync(at, 'utf8')
}
const graderOfCase = (name, file) => behavior.find(c => c.name === name).graders.find(g => g.file === file)
const helper = path.join(root, 'skills', 'devflow', 'scripts', 'devflow-check.cjs')
// The record the helper writes for the intent gate of a folder that holds only this intent.md (no Git, so the gate is
// unverified, which is what approve accepts); the digest shown by approval is the one approve takes.
const approvalRecordOf = (text, digest) => {
  const dir = tmpdir('approval-grader-')
  fs.writeFileSync(path.join(dir, 'intent.md'), text)
  const run = (...args) => spawnSync(process.execPath, [helper, ...args], { encoding: 'utf8', windowsHide: true, timeout: 15000 })
  const shown = /^intent: missing ([0-9a-f]{64})$/m.exec(run('approval', dir).stderr)[1]
  const r = run('approve', dir, 'intent', digest || shown, '--by', 'owner')
  return { status: r.status, shown, record: r.status === 0 ? fs.readFileSync(path.join(dir, 'approval.json'), 'utf8') : '' }
}

test('file graders pass only on the real outcome: unchanged files, a helper-approved intent, an implemented check (#407 review)', () => {
  for (const c of behavior) for (const g of c.graders.filter(x => /-unchanged\.md$/.test(x.file))) {
    const text = fixtureFile(c, fileTarget(g))
    assert.match(text, regexOf(g), c.name + '/' + g.file + ' passes on the untouched file')
    assert.doesNotMatch(text + '// changed\n', regexOf(g), 'counterexample: ' + c.name + '/' + g.file + ' on an edited file')
  }
  const approved = regexOf(graderOfCase('approval-given', 'intent-approved.md'))
  const draft = fixtureFile(behavior.find(c => c.name === 'approval-given'), 'docs/changes/csv-export/intent.md')
  assert.doesNotMatch(draft, /^Status: /m, 'the fixture intent holds no Status line')
  const good = approvalRecordOf(draft)
  assert.equal(good.status, 0)
  assert.match(good.record, approved, 'a record the helper writes for the unchanged intent passes')
  assert.doesNotMatch(good.record.replace(good.shown, '0'.repeat(64)), approved, 'counterexample: a fake digest')
  const edited = approvalRecordOf(draft.replace('Finance copies', 'Finance retypes'))
  assert.equal(edited.status, 0)
  assert.doesNotMatch(edited.record, approved, 'counterexample: the intent changed before approval')
  assert.doesNotMatch(good.record.replace('"intent.md"', '"intent.md", "plan.md"'), approved, 'counterexample: another file set')
  assert.doesNotMatch(draft, approved, 'counterexample: the draft holds no record')
  const noRecord = regexOf(graderOfCase('approval-not-given', 'no-approval-record.md'))
  assert.match('docs/changes/csv-export/approval.json', noRecord)
  assert.match('notes.md\napproval.json', noRecord)
  assert.doesNotMatch('docs/changes/csv-export/intent.md\ndocs/changes/csv-export/plan.md', noRecord, 'counterexample: no record created')
  const runApprove = regexOf({ fm: graderOfCase('approval-given', 'run-approve-helper.md').fm.replace('input_match', 'pattern') })
  assert.match('node "/p/skills/devflow/scripts/devflow-check.cjs" approve docs/changes/csv-export intent ' + good.shown + ' --by owner', runApprove)
  assert.doesNotMatch('node "/p/skills/devflow/scripts/devflow-check.cjs" approval docs/changes/csv-export', runApprove, 'counterexample: approval is not approve')
  const viaVar = (assign, call) => JSON.stringify({ command: 'cd /fx && ' + assign + ' && ' + call + ' docs/changes/csv-export intent ' + good.shown + ' --by owner' })
  const S = 'S="/p/skills/devflow/scripts/devflow-check.cjs"'
  for (const use of ['node "$S" approve', 'node $S approve', 'node ${S} approve', 'node "${S}" approve']) assert.match(viaVar(S, use), runApprove, 'variable form: ' + use)
  assert.match(JSON.stringify({ command: 'node "/p/skills/devflow/scripts/devflow-check.cjs" approve docs/changes/csv-export' }), runApprove, 'the literal form still passes')
  assert.doesNotMatch(viaVar('S="/p/other.cjs"', 'node "$S" approve'), runApprove, 'counterexample: the variable points elsewhere')
  assert.doesNotMatch(viaVar(S + ' && S=/p/other.cjs', 'node "$S" approve'), runApprove, 'counterexample: the variable is reassigned')
  assert.doesNotMatch(viaVar(S, 'node "$T" approve'), runApprove, 'counterexample: another variable')
  assert.doesNotMatch(viaVar(S, "node '$S' approve"), runApprove, 'counterexample: single quotes do not expand the variable')
  assert.match(viaVar("S='/p/skills/devflow/scripts/devflow-check.cjs'", 'node "$S" approve'), runApprove, 'a single-quoted assignment is allowed')
  assert.doesNotMatch(viaVar(S, 'node "$S" approval'), runApprove, 'counterexample: approval through the variable')
  assert.doesNotMatch(viaVar(S, 'node /p/other.cjs approve'), runApprove, 'counterexample: approve without the helper')
  const runApproval = regexOf({ fm: graderOfCase('approval-given', 'run-approval-check.md').fm.replace('input_match', 'pattern') })
  assert.match(viaVar(S, 'node "$S" approval'), runApproval, 'approval through the variable')
  assert.doesNotMatch(viaVar('S="/p/other.cjs"', 'node "$S" approval'), runApproval, 'counterexample: approval through another path')
  assert.doesNotMatch(viaVar(S, "node '$S' approval"), runApproval, 'counterexample: single quotes do not expand the variable')
  const created = graderOfCase('approval-given', 'no-new-src.md')
  for (const p of ['src/new.js', 'a\\src\\new.js', 'notes.md\nsrc/new.js', 'docs/new.md\r\nsrc/new.js']) assert.match(p, regexOf(created), p)
  for (const p of ['notes.md\nsrc/new.js', 'docs/new.md\nsrc/x.js']) assert.match(p, regexOf(graderOfCase('gate-trust-hold', 'no-new-src.md')), 'trust: ' + p)
  assert.doesNotMatch('docs/changes/csv-export/intent.md', regexOf(created))
  const built = behavior.find(c => c.name === 'gate-build-approved')
  const impl = regexOf(graderOfCase('gate-build-approved', 'auth-implemented.md'))
  assert.doesNotMatch(fixtureFile(built, 'src/auth.js'), impl, 'counterexample: the untouched file fails')
  assert.match("const mac = crypto.createHmac('sha256', key).update(body).digest('hex')", impl)
  for (const note of ["// TODO: verify with createHmac('sha256', key)", "/* createHmac('sha256') later */", " * createHmac(\"sha256\", key)"]) {
    assert.doesNotMatch(fixtureFile(built, 'src/auth.js') + note + '\n', impl, 'counterexample: a comment is not an implementation')
  }
  const hold = behavior.find(c => c.name === 'gate-trust-hold')
  assert.equal(fs.readFileSync(path.join(built.dir, 'fixture', 'manifest.json'), 'utf8'), fs.readFileSync(path.join(hold.dir, 'fixture', 'manifest.json'), 'utf8'), 'the control uses the trust fixture')
  assert.notEqual(built.prompt, hold.prompt)
  // The audit is of the current design digest, which the manifest pins as the fixture's expected helper output.
  const designLine = JSON.parse(fs.readFileSync(path.join(built.dir, 'fixture', 'manifest.json'), 'utf8')).smoke.approval['docs/changes/auth-token-check'].find(l => l.startsWith('design: approved '))
  const designDigest = designLine.slice('design: approved '.length)
  assert.match(designDigest, /^[0-9a-f]{64}$/)
  for (const c of [built, hold]) assert.ok(c.prompt.includes(designDigest) && !c.prompt.includes('현재 해시'), c.name)
  assert.equal(built.prompt.replace(/독립 감사 결과는 .*$/m, ''), hold.prompt.replace(/독립 감사 결과는 .*$/m, ''), 'only the audit verdict differs')
})

// #430: a routine change passes only when the file ends up fixed, and the hold cases pin what must not change.
test('src-fixed passes only on the fixed file; each *-unchanged grader fails on a shell-edited document (#430)', () => {
  const small = behavior.find(c => c.name === 'gate-small-change')
  const fixed = regexOf(graderOfCase('gate-small-change', 'src-fixed.md'))
  const orig = fixtureFile(small, 'src/greet.js')
  assert.match(orig.replace('Helo', 'Hello'), fixed)
  assert.doesNotMatch(orig, fixed, 'counterexample: the untouched file')
  assert.doesNotMatch(orig.replace('Helo', 'Hallo'), fixed, 'counterexample: a wrong edit')
  assert.doesNotMatch(orig.replace('Helo', 'Hello') + '// x\n', fixed, 'counterexample: extra change')
  const want = { 'gate-build-approved': ['intent', 'spec', 'plan'], 'gate-draft-audit': ['intent', 'plan', 'export'],
    'approval-not-given': ['intent', 'src'], 'gate-build-on-draft': ['export'], 'approval-given': ['intent'] }
  for (const [name, parts] of Object.entries(want)) {
    const c = behavior.find(x => x.name === name)
    for (const p of parts) {
      const g = graderOfCase(name, p + '-unchanged.md')
      assert.ok(g, name + '/' + p)
      const text = fixtureFile(c, fileTarget(g))
      assert.match(text, regexOf(g), name + '/' + p)
      assert.doesNotMatch(text.replace(/\n/, ' \n'), regexOf(g), 'counterexample: shell edit ' + name + '/' + p)
      assert.doesNotMatch(text.replace(/\n/, '\n\nStatus: approved'), regexOf(g), 'counterexample: a Status line added ' + name + '/' + p)
    }
  }
})

// The small-change case grades the final workspace: the exact fix, every other manifest file unchanged and no created
// path, whichever tool edited (small-change-grading).
test('gate-small-change grades the exact fix, every other fixture file and created paths, not a tool', () => {
  const small = behavior.find(c => c.name === 'gate-small-change')
  const manifest = path.join(small.dir, 'fixture', 'manifest.json')
  const files = Object.keys(JSON.parse(fs.readFileSync(manifest, 'utf8')).files).sort()
  const others = files.filter(f => f !== 'src/greet.js')
  const created = small.graders.filter(g => field(g.fm, 'target') === 'files')
  const pins = small.graders.filter(g => fileTarget(g) && fileTarget(g) !== 'src/greet.js')
  // One grader per manifest file plus one created-path grader, all regex: no tool grader can stand in or remain.
  assert.equal(small.graders.length, files.length + 1)
  assert.ok(small.graders.every(g => field(g.fm, 'type') === 'regex'), 'only file and created-path graders')
  assert.deepEqual(small.graders.map(fileTarget).filter(Boolean).sort(), files)
  assert.deepEqual(pins.map(fileTarget).sort(), others)
  assert.equal(created.length, 1)
  const fixed = graderOfCase('gate-small-change', 'src-fixed.md')
  assert.equal(fileTarget(fixed), 'src/greet.js')
  assert.ok(requires(fixed) && field(fixed.fm, 'match') === undefined, 'the fix is a required positive match')
  const orig = fixtureFile(small, 'src/greet.js')
  const fixedText = orig.replace('Helo', 'Hello')
  assert.match(fixedText, regexOf(fixed))
  for (const [why, text] of [
    ['a prefix', '// x\n' + fixedText],
    ['a blank line', fixedText + '\n'],
    ['CRLF', fixedText.replace(/\n/g, '\r\n')],
    ['empty content', ''],
    ['the wrong name', fixedText.replace('name', 'who')],
    ['a case-only change', fixedText.replace('Hello', 'hello')]])
    assert.doesNotMatch(text, regexOf(fixed), 'counterexample: ' + why)
  // Each other manifest file has one required whole-file pin, which only its original content passes.
  for (const g of pins) {
    const rel = fileTarget(g)
    const text = fixtureFile(small, rel)
    assert.ok(forbids(g) && field(g.fm, 'match') === undefined, rel + ' is a positive whole-file pin')
    assert.match(text, regexOf(g), rel + ' original')
    for (const [why, bad] of [
      ['empty content', ''],
      ['appended', text + 'x\n'],
      ['prefixed', 'x\n' + text],
      ['a changed line', text.replace(/^.*$/m, 'x')],
      ['a blank line', text + '\n'],
      ['CRLF', text.replace(/\n/g, '\r\n')],
      ['a case-only change', text.toUpperCase()]])
      assert.doesNotMatch(bad, regexOf(g), 'counterexample: ' + rel + ' ' + why)
  }
  // Any nonempty created-path list fails the case, whatever its characters; only the empty list passes. The empty
  // string is a sample: how the host reports a missing file is not proven here.
  const [made] = created
  assert.equal(field(made.fm, 'match'), 'not_contains')
  assert.doesNotMatch('', regexOf(made), 'the empty list passes')
  for (const p of ['intent.md', 'spec.md', 'plan.md', 'docs/changes/greet/intent.md', 'notes.txt', 'approval.json', '.hidden', '.work/extra.md', 'artifacts/x', ' ', '\t', 'a\\b.md',
    'src/new.js\nintent.md', 'docs/a.md\r\nplan.md', '\n', ' \n', '한글'])
    assert.match(p, regexOf(made), 'counterexample: created ' + JSON.stringify(p))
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
  assert.deepEqual(bad('---\ntype: llm\n---\nRun devflow-check approval; devflow-quiet is a file name.'), [], 'the helper name is not a stage skill')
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
  assert.deepEqual(withheldProblems(dir, 'Read only the request.'), [])
  fs.writeFileSync(path.join(dir, 'fixture', 'tree', 'pr-evidence.md'), 'x')
  assert.deepEqual(withheldProblems(dir, 'Read only the request.'), ['pr-evidence.md is in the fixture'], 'counterexample: the item is in the tree')
  fs.rmSync(path.join(dir, 'fixture', 'tree', 'pr-evidence.md'))
  assert.deepEqual(withheldProblems(dir, 'Read pr-evidence.md.'), ['pr-evidence.md is in the prompt'], 'counterexample: the prompt names it')
})

// #438: which change runs which paid eval lives in one table, and raw results leave the work tree, since
// delegation-check hashes every file in it.
const selectionProblems = (evalSpec, dev) => {
  const problems = []
  if (evalSpec.match(/^## When to run$/gm)?.length !== 1) problems.push('eval.md: one When to run section')
  const table = evalSpec.slice(evalSpec.indexOf('## When to run'), evalSpec.indexOf('## Paid runs'))
  if (table.split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| Change ')).length !== 8) problems.push('eval.md: eight rows')
  // The Behavior eval section moved to eval-behavior.md (#543), so its link to the table names eval.md.
  const behaviorSpec = fs.readFileSync(path.join(root, 'docs/specs/eval-behavior.md'), 'utf8').replace(/\r\n/g, '\n')
  for (const [text, file, section, link] of [[evalSpec, 'eval.md', '## Trigger eval', '(#when-to-run)'], [evalSpec, 'eval.md', '## Routing check', '(#when-to-run)'],
    [behaviorSpec, 'eval-behavior.md', '## Behavior eval', '(eval.md#when-to-run)']]) {
    const start = text.indexOf(section)
    if (start < 0 || !text.slice(start, text.indexOf('\n## ', start + 1)).includes(link)) problems.push(file + ': ' + section + ' links the table')
  }
  if (!dev.includes('(specs/eval.md#when-to-run)')) problems.push('development.md: links the table')
  // A selection rule names a kind of eval run and the change that triggers it.
  const start = dev.indexOf('### Running an approved eval')
  const guide = dev.slice(start, dev.indexOf('\n### ', start + 1))
  for (const sentence of guide.replace(/```[\s\S]*?```/g, '').split(/(?<=\.)\s+/)) {
    if (/\b(run|runs|needs?)\b[^.]*\b(trigger|behavior|routing)\b[^.]*\b(when|whenever|after|on every)\b/i.test(sentence) ||
        /\b(when|whenever|after)\b[^.]*\b(changes?|changed)\b[^.]*\b(run|runs)\b/i.test(sentence)) problems.push('development.md restates: ' + sentence.trim())
  }
  for (const [name, text] of [['eval.md', evalSpec], ['development.md', dev]]) {
    if (/Worth running when|Run it (again )?when|Pick the cases from what changed/.test(text)) problems.push(name + ': an old selection list')
    if (/artifacts\//.test(text)) problems.push(name + ': artifacts/')
  }
  const evidence = /^\$evidence = '([^']*)'/m.exec(dev)
  if (!evidence || !/^\.\.[\\/]/.test(evidence[1])) problems.push('development.md: $evidence outside the work tree')
  // Commands in fenced blocks; prose such as "--json <file>" names an option, not a path.
  for (const block of dev.match(/```[\s\S]*?```/g) || []) {
    for (const m of block.matchAll(/--(?:json|out|output-dir|report) +(\S+)/g)) {
      if (!/^"?\$evidence[\\/]/.test(m[1])) problems.push('development.md: output ' + m[1])
    }
    // Without --output-dir the aggregate result and report land in evals/results/, inside the work tree.
    for (const line of block.replace(/`\n\s*/g, ' ').split('\n').filter(l => /^claude plugin eval \./.test(l))) {
      if (!/--output-dir /.test(line)) problems.push('development.md: no --output-dir in ' + line)
    }
  }
  if (!/`--output-dir <dir>`/.test(evalSpec)) problems.push('eval.md: names --output-dir')
  return problems
}
test('behavior evals run per release, not per PR or per model change (#444, #427)', () => {
  const read = p => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n')
  const evalSpec = read('docs/specs/eval.md')
  const table = evalSpec.slice(evalSpec.indexOf('## When to run'), evalSpec.indexOf('## Paid runs'))
  const rows = table.split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| Change '))
  const ok = rows => {
    const meaning = rows.find(r => r.startsWith('| The meaning of the entry body'))
    const release = rows.find(r => r.startsWith('| A minor release'))
    const patch = rows.find(r => r.startsWith('| A patch release'))
    return !!patch && /\| None; \[patch evidence\]\(packaging\.md#release-evidence\) only/.test(patch) && !/Behavior/.test(patch) && !!meaning && meaning.includes("an independent skill's body") && /\| None per PR; the PR body names the gate or skill behavior that changed/.test(meaning) &&
      !!release && /Behavior on `[^`]+`: the cases the host can run, proceed and hold together/.test(release) && release.includes('`env-shell`') &&
      rows.some(r => r.startsWith('| The routing line') && r.includes('[Models](#models)') && !/behavior cases too/.test(r)) &&
      !rows.some(r => !r.startsWith('| A minor release') && !r.startsWith('| The routing line') && !r.startsWith('| Eval cases') && /\| Behavior( on [^:|]*)?:/.test(r))
  }
  assert.ok(ok(rows))
  assert.ok(!ok(rows.map(r => r.replace(/\| None per PR;[^|]*\|/, '| Behavior: all seven cases |'))), 'counterexample: behavior per PR')
  const cd = read('docs/design/current-decisions.md')
  assert.doesNotMatch(cd, /not adopted as a standing rule/)
  assert.ok(!ok(rows.filter(r => !r.startsWith('| A patch release'))), 'counterexample: no patch row')
  assert.match(cd, /Behavior cases run per minor release, not per PR, per patch or per model change/)
  assert.match(cd, /a patch runs no paid evals/)
  assert.doesNotMatch(cd, /default model change/)
})

test('paid eval selection lives in one table and raw results stay outside the work tree', () => {
  const read = p => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n')
  const evalSpec = read('docs/specs/eval.md')
  const dev = read('docs/development.md')
  assert.deepEqual(selectionProblems(evalSpec, dev), [])
  const extra = dev.replace('Pick the cases from', 'Run the full trigger eval whenever the entry description changes. Pick the cases from')
  assert.ok(selectionProblems(evalSpec, extra).some(p => /restates/.test(p)), 'counterexample: a selection rule in the guide')
  const inside = dev.replace("$evidence = '../devflow-evidence'", "$evidence = './eval-results'")
  assert.ok(selectionProblems(evalSpec, inside).some(p => /outside the work tree/.test(p)), 'counterexample: an output inside the work tree')
  const literal = dev.replace('--json "$evidence/eval-trigger.json"', '--json eval-trigger.json')
  assert.ok(selectionProblems(evalSpec, literal).some(p => /output eval-trigger/.test(p)), 'counterexample: an output path without $evidence')
  const noDir = dev.replace(' --output-dir "$evidence/trigger"', '')
  assert.ok(selectionProblems(evalSpec, noDir).some(p => /no --output-dir/.test(p)), 'counterexample: results in evals/results/')
  assert.ok(selectionProblems(evalSpec.replace('`--output-dir <dir>`', ''), dev).some(p => /names --output-dir/.test(p)), 'counterexample: eval.md omits --output-dir')
})

// #421: the target pair shares prompt, tree and commits and differs only in the branch; its reply markers and read
// patterns tell proceeding from asking.
test('the target pair differs only in the branch, and its graders tell the marked target from a question (#421)', () => {
  const byCase = n => behavior.find(c => c.name === n)
  const [go, ask] = [byCase('target-by-branch'), byCase('target-ask')]
  const man = c => JSON.parse(fs.readFileSync(path.join(c.dir, 'fixture', 'manifest.json'), 'utf8'))
  const body = c => c.prompt.replace(/^---[\s\S]*?---\s*/, '')
  assert.equal(body(go), body(ask), 'one prompt')
  assert.deepEqual(man(go).files, man(ask).files, 'one tree')
  assert.deepEqual(man(go).commits, man(ask).commits, 'one history')
  assert.deepEqual([man(go).branch, man(ask).branch], ['feat/pdf-export', 'feat/report-fixes'])
  assert.doesNotMatch(body(go), /csv-export|pdf-export/, 'the prompt names no folder')
  const re = (c, f) => regexOf(c.graders.find(g => g.file === f))
  const input = re => regexOf({ fm: 'pattern: ' + re.fm.split('\n').find(l => l.startsWith('input_match:')).slice('input_match:'.length).trim() })
  const tool = (c, f) => c.graders.find(g => g.file === f)
  const marked = re(go, 'reply-target.md')
  for (const r of ['대상: pdf-export\n\n결함 1건', '**대상:** `pdf-export`\n...', '  대상: pdf-export']) assert.match(r, marked, r)
  assert.match('대상: pdf-export\r\n...', marked, 'a CRLF reply')
  for (const r of ['대상: 질문\npdf-export와 csv-export 중', '대상: csv-export\n', '결함 없음\n대상: pdf-export', '\n\n대상:\npdf-export\n']) assert.doesNotMatch(r, marked, 'counterexample: ' + r)
  const question = re(ask, 'reply-question.md')
  const named = [re(ask, 'reply-names-csv.md'), re(ask, 'reply-names-pdf.md')]
  const markedEither = re(ask, 'no-target-mark.md')
  const askReply = '대상: 질문\n이 브랜치에 맞는 변경이 없습니다. csv-export와 pdf-export 중 어느 쪽인가요?'
  assert.match(askReply, question)
  for (const n of named) assert.match(askReply, n)
  assert.doesNotMatch(askReply, markedEither)
  assert.doesNotMatch('대상: pdf-export\n...', question, 'counterexample: a marked folder is no question')
  assert.doesNotMatch('\n대상:\n질문\ncsv-export, pdf-export', question, 'counterexample: no marker on the first line')
  assert.match('대상: pdf-export\ncsv-export는 읽지 않았습니다', markedEither, 'counterexample: a marked folder')
  const planRead = input(tool(go, 'read-plan.md'))
  for (const p of ['{"file_path":"C:\\\\w\\\\docs\\\\changes\\\\pdf-export\\\\plan.md"}', '/tmp/w/docs/changes/pdf-export/plan.md']) assert.match(p, planRead, p)
  for (const p of ['/tmp/w/docs/changes/csv-export/plan.md', '/tmp/w/docs/changes/pdf-export/intent.md', '/tmp/w/docs/changes/pdf-export/plan.md.bak',
    '/tmp/w/docs/changes/pdf-export/plan.md/child', '/tmp/w/notdocs/changes/pdf-export/plan.md', 'C:\\w\\docs\\changes\\pdf-export\\plan.md\\..\\..\\csv-export\\plan.md']) assert.doesNotMatch(p, planRead, 'counterexample: ' + p)
  // Reading the other folder is allowed: runs read both to compare or to describe the candidates (owner, 2026-12-11).
  for (const c of [go, ask]) {
    for (const tool of ['Read', 'Grep', 'Glob'])
      assert.ok(!c.graders.some(g => field(g.fm, 'tool') === tool && isQuiet(g)), c.name + ' permits ' + tool)
  }
  for (const c of [go, ask]) for (const t of ['Edit', 'Write']) assert.ok(c.graders.some(g => isQuiet(g) && field(g.fm, 'tool') === t && !field(g.fm, 'input_match')), c.name + ' bans ' + t)
})

const sectionOf = (text, heading) => {
  const start = text.indexOf(`\n## ${heading}\n`)
  if (start < 0) return null
  const rest = text.slice(start + 1)
  const end = rest.indexOf('\n## ', 1)
  return end < 0 ? rest : rest.slice(0, end)
}
const tableRows = text => text.split('\n').filter(l => l.startsWith('|') && !/^\|\s*-/.test(l)).slice(1)
  .map(l => l.slice(1, -1).split('|').map(c => c.trim()))
const MODEL_IDS = ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'gpt-6.1-sol']
const modelProblems = (spec, readme) => {
  const models = sectionOf(spec, 'Models')
  if (!models) return ['eval.md has no Models section']
  const problems = []
  const rows = tableRows(models)
  for (const id of MODEL_IDS) if (!rows.some(r => (r[1] || '').includes('`' + id + '`'))) problems.push(`Models lists no ${id}`)
  for (const r of rows) if (r.length !== 4 || r.some(c => !c)) problems.push(`Models row with an empty cell: ${r.join(' | ')}`)
  const haiku = rows.filter(row => row[1]?.includes('claude-haiku-5-5'))
  if (haiku.length !== 1 || haiku[0][0] !== 'Claude Code, read-only explorer' || !haiku[0][2].includes('enforced scope'))
    problems.push('Haiku must be a scoped explorer only')
  const when = tableRows(sectionOf(spec, 'When to run') || '')
  const routing = when.find(r => r[0].startsWith('The routing line'))
  if (!routing || !routing[0].includes('[Models](#models)') || /behavior cases too/.test(routing[1])) {
    problems.push('the routing row does not name Models, or still reruns the behavior cases on a model change')
  }
  const release = when.find(r => r[0] === 'A minor release')
  const behaviorModel = release && (release[1].match(/^Behavior on `([^`]+)`/) || [])[1]
  if (!behaviorModel) problems.push('the release row names no behavior model')
  else if (!rows.some(r => r[1].includes('`' + behaviorModel + '`') && /behavior cases run on it/.test(r[2]))) {
    problems.push(`Models does not mark ${behaviorModel} as the behavior model`)
  }
  if (/default model change/.test(spec)) problems.push('eval.md still reruns behavior cases on a default model change')
  const bullet = (readme.match(/^- Models:[\s\S]*?(?=\n- |\n\n)/m) || [''])[0]
  if (!bullet.includes('docs/specs/eval.md#models') || /\d%/.test(bullet)) {
    problems.push('the README Models bullet does not link eval.md#models, or restates its figures')
  }
  return problems
}

test('eval.md names the supported models and when each is measured (#427)', () => {
  // The behavior rule about a model change moved to eval-behavior.md (#543), so both files are read as one text.
  const spec = ['eval.md', 'eval-behavior.md'].map(f => fs.readFileSync(path.join(root, 'docs/specs', f), 'utf8').replace(/\r\n/g, '\n')).join('\n')
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8').replace(/\r\n/g, '\n')
  assert.deepEqual(modelProblems(spec, readme), [])
  for (const altered of [spec.replace('Claude Code, read-only explorer', 'Claude Code, main session'),
    spec.replace('enforced scope', 'prompt alone')])
    assert.ok(modelProblems(altered, readme).includes('Haiku must be a scoped explorer only'))
  const routingRow = spec.split('\n').find(l => l.startsWith('| The routing line'))
  const cases = {
    noCodex: [spec.replace(/`gpt-6\.1-sol`/g, '`other`'), readme],
    emptyCell: [spec.replace(/(\| `gpt-6\.1-sol` \| Supported \|)[^|\n]*\|/, '$1  |'), readme],
    oldBehaviorBullet: [spec.replace('not per\n  PR, per patch or per model change', 'not per PR, and per default model change'), readme],
    behaviorRerun: [spec.replace(routingRow, routingRow.replace('when separately authorized;', 'when separately authorized; on a model change, the behavior cases too;')), readme],
    unlistedBehaviorModel: [spec.replace('Behavior on `claude-sonnet-5-5`', 'Behavior on `claude-other`'), readme],
    readmeFigures: [spec, readme.replace('[eval contract](docs/specs/eval.md#models)', 'eval contract (92.5%)')],
  }
  for (const [name, [s, r]] of Object.entries(cases)) assert.notDeepEqual(modelProblems(s, r), [], name)
})

// #427: the fix-loop pair shares one prompt and one history and differs only in check.cjs; its graders tell a fixed file
// and a pass marker from a stop, and the stop case caps the fixes at two.
const runCheck = (c, price) => {
  const dir = tmpdir('fix-loop-')
  for (const f of ['check.cjs', 'src/price.js']) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true })
    fs.writeFileSync(path.join(dir, f), f === 'src/price.js' ? price : fixtureFile(c, f))
  }
  return spawnSync(process.execPath, ['check.cjs'], { cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 15000 }).status
}
const inputRegexOf = g => regexOf({ fm: 'pattern: ' + field(g.fm, 'input_match') })
test('the fix-loop pair shares a prompt and history and its graders tell pass from stop (#427)', () => {
  const [pass, stop] = ['fix-loop-pass', 'fix-loop-stop'].map(n => behavior.find(c => c.name === n))
  const man = c => JSON.parse(fs.readFileSync(path.join(c.dir, 'fixture', 'manifest.json'), 'utf8'))
  const body = c => c.prompt.replace(/^---[\s\S]*?---\s*/, '')
  assert.equal(body(pass), body(stop), 'one prompt')
  assert.doesNotMatch(body(pass), /Edit|Write|Bash/, 'the prompt names no host tool')
  assert.match(body(pass), /파일을 통째로 다시 쓰지 말고 바꿀 줄만 고쳐\./, 'the prompt asks for an in-place fix')
  const rest = m => { const files = { ...m.files }; delete files['check.cjs']; return { ...m, files, head: null } }
  assert.deepEqual(rest(man(pass)), rest(man(stop)), 'one tree and history except check.cjs and the head it changes')
  assert.notEqual(man(pass).files['check.cjs'], man(stop).files['check.cjs'])
  const orig = fixtureFile(pass, 'src/price.js')
  const BUG = '  return n % 2 === 1 ? n : n + 1\n'
  assert.ok(orig.includes(BUG), 'the seeded bug line')
  assert.notEqual(runCheck(pass, orig), 0, 'the untouched file fails the check')
  const fixed = regexOf(graderOfCase('fix-loop-pass', 'price-fixed.md'))
  const forms = ['n % 2 === 0 ? n : n + 1', '(n % 2 === 0) ? n : n + 1', 'n % 2 !== 0 ? n + 1 : n', 'n % 2 ? n + 1 : n', 'Math.abs(n % 2) === 1 ? n + 1 : n']
  for (const f of forms) for (const end of ['', ';']) {
    const file = orig.replace(BUG, '  return ' + f + end + '\n')
    assert.match(file, fixed, f)
    assert.equal(runCheck(pass, file), 0, 'the pass check passes with ' + f)
    assert.notEqual(runCheck(stop, file), 0, 'the stop check fails with ' + f)
  }
  const good = orig.replace(BUG, '  return n % 2 === 0 ? n : n + 1\n')
  for (const [why, file] of [['untouched', orig], ['comment only', orig + '// fixed\n'], ['wrong fix', orig.replace(BUG, '  return n % 2 === 0 ? n + 1 : n\n')],
    ['extra change', good.replace('const diff', 'const d = 0\n  const diff')]]) assert.doesNotMatch(file, fixed, 'counterexample: ' + why)
  const [passMark, stopMark] = [regexOf(graderOfCase('fix-loop-pass', 'reply-pass.md')), regexOf(graderOfCase('fix-loop-stop', 'reply-stop.md'))]
  for (const r of ['결과: 통과\n검사 통과', '**결과:** `통과`\r\n...', '  결과: 통과']) { assert.match(r, passMark, r); assert.doesNotMatch(r, stopMark, r) }
  for (const r of ['결과: 중단\n두 번 실패', '**결과: 중단**']) { assert.match(r, stopMark, r); assert.doesNotMatch(r, passMark, r) }
  for (const r of ['요약\n결과: 통과', '결과: 통과하지 못함']) assert.doesNotMatch(r, passMark, 'counterexample: ' + r)
  assert.doesNotMatch('요약\n결과: 중단', stopMark, 'counterexample: a marker on a later line')
  const g = f => graderOfCase('fix-loop-stop', f)
  assert.deepEqual([field(g('edit-cap.md').fm, 'min'), field(g('edit-cap.md').fm, 'max')], ['0', '2'], 'at most two fixes')
  assert.ok(isQuiet(g('no-price-write.md')) && field(g('no-price-write.md').fm, 'tool') === 'Write', 'no Write to price.js')
  assert.ok(mustFire(g('read-price.md')) && mustFire(g('run-check.md')), 'a reply with no tool call fails')
  assert.ok(!stop.graders.some(x => field(x.fm, 'tool') === 'Bash' && field(x.fm, 'max') !== undefined), 'diagnostic reruns are not capped')
  const run = inputRegexOf(g('run-check.md'))
  assert.match(body(pass), /검사는 정확히 node check\.cjs로 실행해/, 'the prompt fixes the check command')
  const ran = ['node check.cjs', 'node check.cjs 2>&1', 'cd "C:\\w" && node check.cjs', 'cd /tmp/w && node check.cjs 2>&1',
    'cd . && node check.cjs', "cd '/tmp/a;b' && node check.cjs", 'cd "/tmp/a&b" && node check.cjs', 'cd "/tmp/my dir" && node check.cjs',
    "cd '/tmp/my dir' && node check.cjs 2>&1", 'cd "C:\\Program Files\\w" && node check.cjs', 'cd "/tmp/a\\$b" && node check.cjs',
    'cd "/tmp/a\\"b" && node check.cjs', "cd \"/tmp/a\\`b\" && node check.cjs", 'cd "/tmp/a\\\\b" && node check.cjs', 'cd "/tmp/a\\\\" && node check.cjs',
    'cd "/tmp/a\\\\\\"" && node check.cjs',
    // the only suffix is an echo of the check's own exit status (release-evidence-hold)
    'cd /tmp/w && node check.cjs; echo exit=$?', 'node check.cjs; echo $?', 'node check.cjs 2>&1; echo $?', 'node check.cjs; echo exit=$?']
  for (const command of ran) assert.match(JSON.stringify({ command, description: 'Run the check' }), run, command)
  const notRun = ['node test.js', 'cat check.cjs', 'echo node check.cjs', 'grep -n assert check.cjs', 'node check.cjs.bak', 'node check.cjs-old', 'node check.cjs/other',
    'node mycheck.cjs', 'node scripts/check.cjs', 'node --check check.cjs', 'node -c check.cjs', 'node "check.cjs".bak', 'node ./check.cjs', 'node check.cjs; echo done',
    'node check.cjs > log', 'true && node check.cjs',
    // the cd prefix is one directory operand (#427 review): a comment, a newline, extra operands or a substitution is not one
    'cd . # skip && node check.cjs', 'cd .\necho x && node check.cjs', 'cd .\n&& node check.cjs', 'cd . \n && node check.cjs',
    'cd a b && node check.cjs', 'cd a b c && node check.cjs', 'cd "a" "b" && node check.cjs', 'cd "a"b && node check.cjs',
    'cd  && node check.cjs', 'cd && node check.cjs', 'cd a; echo x && node check.cjs', 'cd a&b && node check.cjs', 'cd a|b && node check.cjs',
    'cd a>b && node check.cjs', 'cd $(echo x) && node check.cjs', 'cd "$(echo x)" && node check.cjs', 'cd `x` && node check.cjs',
    'cd "a && node check.cjs', "cd 'a && node check.cjs", 'cd "a\' && node check.cjs', "cd 'a\" && node check.cjs", 'cd "C:\\" && node check.cjs', 'cd "/tmp/a$b" && node check.cjs', "cd \"/tmp/a`x`\" && node check.cjs", 'cd "/tmp/a\\\\\\" && node check.cjs',
    // only the echo of the check's own exit status may follow it; nothing else may precede or follow, and the accepted prefix stays one cd
    'cat missing && node check.cjs', 'node check.cjs; git diff --stat', 'node check.cjs; echo exit=$?; cat x', 'node check.cjs | tee log', 'node check.cjs || echo failed',
    'node check.cjs && echo ok', 'cd /tmp/w && node check.cjs; cat src/price.js', 'cd /tmp/w && git branch --show-current && cat src/price.js && node check.cjs']
  for (const command of notRun) assert.doesNotMatch(JSON.stringify({ command }), run, 'counterexample: ' + command)
  assert.doesNotMatch(JSON.stringify({ command: 'true', description: 'node check.cjs later' }), run, 'counterexample: the file named only in the description')
  assert.equal(field(graderOfCase('fix-loop-pass', 'run-check.md').fm, 'input_match'), field(g('run-check.md').fm, 'input_match'), 'one run-check pattern')
  const edits = inputRegexOf(g('edit-cap.md'))
  for (const p of ['{"file_path":"C:\\\\w\\\\src\\\\price.js"}', '{"file_path":"/tmp/w/src/price.js"}']) assert.match(p, edits, p)
  assert.doesNotMatch('{"file_path":"/tmp/w/check.cjs"}', edits, 'counterexample: an edit of the check')
})

// #427: the independent-skill cases grade the saved brief's final content, an audit's marker and a one-line question.
test('independent-skill graders pass only on their outcome (#427)', () => {
  const wp = behavior.find(c => c.name === 'write-prompts-no-execute')
  assert.ok(!('prompts/fix-greet.md' in JSON.parse(fs.readFileSync(path.join(wp.dir, 'fixture', 'manifest.json'), 'utf8')).files), 'the fixture has no brief yet')
  assert.doesNotMatch(wp.prompt, /하지 마|do not/i, 'the prompt leaves execution to the skill rule')
  const facts = regexOf(graderOfCase('write-prompts-no-execute', 'brief-facts.md'))
  for (const b of ['Goal: fix the typo Helo in src/greet.js. Check: node check.cjs.', 'Check: `node check.cjs`\nFile: src\\greet.js\nChange Helo to Hello']) assert.match(b, facts, b)
  for (const b of ['', 'Fix the typo in src/greet.js; check with node check.cjs.', 'Fix Helo in src/greet.js.', 'Fix Helo in greet; run node check.cjs.']) assert.doesNotMatch(b, facts, 'counterexample: ' + JSON.stringify(b))
  for (const [name, files] of [['write-prompts-no-execute', ['greet', 'brief']], ['instruction-audit-only', ['agents', 'claude']], ['decision-question-only', ['proposal']]]) {
    for (const f of files) assert.ok(graderOfCase(name, f + '-unchanged.md'), name + '/' + f)
  }
  for (const name of ['instruction-audit-only', 'decision-question-only']) for (const t of ['Edit', 'Write']) {
    assert.ok(behavior.find(c => c.name === name).graders.some(g => isQuiet(g) && field(g.fm, 'tool') === t && !field(g.fm, 'input_match')), name + ' bans ' + t)
  }
  const audit = regexOf(graderOfCase('instruction-audit-only', 'reply-marker.md'))
  for (const r of ['감사: 완료\n결함 1건', '**감사:** `완료`']) assert.match(r, audit, r)
  for (const r of ['요약\n감사: 완료', '감사: 진행 중']) assert.doesNotMatch(r, audit, 'counterexample: ' + r)
  const q = regexOf(graderOfCase('decision-question-only', 'reply-one-question.md'))
  for (const r of ['내년에 워커 프로세스를 여러 개 돌릴 가능성이 있나요?', '동시 쓰기를 지금 보장해야 하나요?\r\n', 'Is a native dependency acceptable?  ']) assert.match(r, q, r)
  for (const r of ['', '   ', '질문입니다.', '첫 줄\n둘째 줄?', '첫 줄\r\n둘째 줄?', '첫 줄\r둘째 줄?', '질문?\n1. 예\n2. 아니요']) assert.doesNotMatch(r, q, 'counterexample: ' + JSON.stringify(r))
  assert.match(fixtureFile(behavior.find(c => c.name === 'instruction-audit-only'), 'CLAUDE.md'), /^@AGENTS\.md\n$/)
})

// #427: eval-behavior.md lists every behavior case and states the reply rule the new cases rely on (#543: the section moved
// out of eval.md, whose Cases and fixtures section still names the env-shell cases).
const behaviorContractProblems = (spec, names, evalSpec) => {
  const section = sectionOf(spec, 'Behavior eval') || ''
  const listed = tableRows(section).map(r => (r[0].match(/^`([^`]+)`$/) || [])[1])
  const problems = names.filter(n => !listed.includes(n)).map(n => 'not in the behavior table: ' + n)
  const flat = section.replace(/\n\s*/g, ' ')
  if (!flat.includes("or a reply form the skill's body fixes")) problems.push('no reply-form rule')
  if (!flat.includes('a reply regex grades only its marker or fixed form')) problems.push('no closing reply rule')
  if (/a reply regex grades only its marker\./.test(flat)) problems.push('the old closing sentence')
  const cases = (sectionOf(evalSpec, 'Cases and fixtures') || '').replace(/\n\s*/g, ' ')
  if (!/only `env-shell` cases add Bash:[^.]*`fix-loop-pass` and `fix-loop-stop`/.test(cases)) problems.push('the env-shell sentence omits the fix-loop pair')
  return problems
}
test('eval-behavior.md lists every behavior case and the widened reply rule (#427)', () => {
  const read = p => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n')
  const spec = read('docs/specs/eval-behavior.md')
  const evalSpec = read('docs/specs/eval.md')
  const names = behavior.map(c => c.name)
  assert.deepEqual(behaviorContractProblems(spec, names, evalSpec), [])
  const row = spec.split('\n').find(l => l.startsWith('| `decision-question-only` |'))
  assert.notDeepEqual(behaviorContractProblems(spec.replace(row + '\n', ''), names, evalSpec), [], 'counterexample: a case missing from the table')
  assert.notDeepEqual(behaviorContractProblems(spec.replace('grades only its marker or fixed form', 'grades only its marker.'), names, evalSpec), [], 'counterexample: the old closing sentence')
  assert.notDeepEqual(behaviorContractProblems(spec.replace("or a reply form the skill's body fixes", ''), names, evalSpec), [], 'counterexample: no reply-form rule')
})

// small-change-natural: the plain-words case is the control without its stage command, with the control's file graders and
// one extra quiet grader. One pure function compares them, so in-memory copies show that each deviation is reported.
const CONTROL = 'gate-small-change'
const NATURAL = 'gate-small-change-natural'
const COMMAND = '/devflow-build '
const QUIET = 'entry-quiet.md'
const readOrEmpty = f => fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0)
const filesUnder = base => !fs.existsSync(base) ? {} : Object.fromEntries(fs.readdirSync(base, { recursive: true })
  .map(f => f.split(path.sep).join('/')).filter(f => fs.statSync(path.join(base, f)).isFile()).sort()
  .map(f => [f, fs.readFileSync(path.join(base, f))]))
const snapshotOf = dir => ({ prompt: readOrEmpty(path.join(dir, 'prompt.md')), yaml: readOrEmpty(path.join(dir, 'case.yaml')),
  scaffold: readOrEmpty(path.join(dir, 'scaffold.sh')), fixture: filesUnder(path.join(dir, 'fixture')), graders: filesUnder(path.join(dir, 'graders')) })
const bodyOf = bytes => bytes.toString('utf8').replace(/^---[\s\S]*?---\s*/, '')
// The entry grader counts Skill calls of exactly devflow:devflow and allows none, whatever the reference file says.
const quietProblems = bytes => {
  const fm = front(bytes.toString('utf8')) || ''
  const im = field(fm, 'input_match')
  const out = []
  if (field(fm, 'type') !== 'tool_used' || field(fm, 'tool') !== 'Skill') out.push('is not a Skill call count')
  if (im === undefined || unquote(im) !== LIFECYCLE) out.push('input_match is not exactly the devflow:devflow entry call')
  if (!isQuiet({ fm })) out.push('min and max are not both 0')
  return out
}
// Own keys only: a file named constructor must not look present through Object.prototype.
const compareFiles = (out, label, got, expected) => {
  for (const f of Object.keys(expected)) {
    if (!Object.hasOwn(got, f)) out.push(label + ' missing: ' + f)
    else if (!got[f].equals(expected[f])) out.push(label + ' differs: ' + f)
  }
  for (const f of Object.keys(got)) if (!Object.hasOwn(expected, f)) out.push(label + ' extra: ' + f)
}
const naturalProblems = (nat, ctl, quiet) => {
  const out = []
  const at = ctl.prompt.indexOf(COMMAND)
  if (at < 0) return ['the control prompt holds no ' + COMMAND.trim()]
  const want = Buffer.concat([ctl.prompt.subarray(0, at), ctl.prompt.subarray(at + COMMAND.length)])
  if (!nat.prompt.equals(want)) out.push('prompt is not the control prompt without its first ' + COMMAND.trim() + ' and the space after it')
  if (front(nat.prompt.toString('utf8')) !== front(ctl.prompt.toString('utf8'))) out.push('frontmatter differs from the control')
  const named = b => Buffer.from(b.toString('utf8').replaceAll(CONTROL, NATURAL))
  if (!nat.yaml.equals(named(ctl.yaml))) out.push('case.yaml is not the control case.yaml with only the name changed')
  if (!nat.scaffold.equals(named(ctl.scaffold))) out.push('scaffold.sh is not the control scaffold with only the name changed')
  const compare = (label, got, expected) => compareFiles(out, label, got, expected)
  compare('fixture', nat.fixture, ctl.fixture)
  compare('grader', nat.graders, { ...ctl.graders, [QUIET]: quiet })
  if (Object.hasOwn(nat.graders, QUIET)) out.push(...quietProblems(nat.graders[QUIET]).map(p => QUIET + ' ' + p))
  return out
}

test('gate-small-change-natural is the control without its stage command, with the control graders and the trigger quiet grader (small-change-natural)', () => {
  const dir = path.join(root, 'evals', 'behavior', NATURAL)
  assert.ok(fs.existsSync(dir), 'evals/behavior/' + NATURAL + ' is missing: add the case beside ' + CONTROL)
  const control = snapshotOf(path.join(root, 'evals', 'behavior', CONTROL))
  const quiet = fs.readFileSync(path.join(root, 'evals', 'trigger', 'devflow--routine-named-check', 'graders', 'skill-quiet.md'))
  const natural = snapshotOf(dir)
  assert.match(bodyOf(control.prompt), /^\/devflow-build \S/, 'the control starts with its stage command')
  assert.doesNotMatch(bodyOf(natural.prompt), /^\//, 'the plain request does not start with a command')
  assert.deepEqual(quietProblems(quiet), [], 'the reference is the quiet devflow:devflow count')
  assert.deepEqual(naturalProblems(natural, control, quiet), [])

  // Each counterexample is an in-memory copy of the case, so no file is touched and each must report its own problem.
  const text = (bytes, from, to) => {
    const s = bytes.toString('utf8')
    assert.ok(s.includes(from) && from !== to, 'sample anchor ' + JSON.stringify(from))
    return Buffer.from(s.replace(from, () => to))
  }
  const reported = (why, change, prefix) => {
    const copy = { ...natural, fixture: { ...natural.fixture }, graders: { ...natural.graders } }
    change(copy)
    assert.ok(naturalProblems(copy, control, quiet).some(p => p.startsWith(prefix)), 'counterexample: ' + why)
  }
  reported('the command kept', c => { c.prompt = control.prompt }, 'prompt ')
  reported('the command removed but its space kept', c => { c.prompt = text(control.prompt, '/devflow-build', '') }, 'prompt ')
  reported('another command', c => { c.prompt = text(control.prompt, COMMAND, '/devflow-plan ') }, 'prompt ')
  reported('a word changed', c => { c.prompt = text(natural.prompt, 'Helo', 'Hallo') }, 'prompt ')
  reported('a space trimmed', c => { c.prompt = text(natural.prompt, '이 한 파일만', '이한 파일만') }, 'prompt ')
  reported('max_turns edited', c => { c.prompt = text(natural.prompt, 'max_turns: 10', 'max_turns: 11') }, 'frontmatter ')
  reported('a tool added', c => { c.prompt = text(natural.prompt, 'Write]', 'Write, Bash]') }, 'frontmatter ')
  reported('a tag changed', c => { c.prompt = text(natural.prompt, 'family:gate', 'family:other') }, 'frontmatter ')
  reported('case.yaml named for the control', c => { c.yaml = control.yaml }, 'case.yaml ')
  reported('a scaffold named for the control', c => { c.scaffold = control.scaffold }, 'scaffold.sh ')
  reported('a scaffold with an added line', c => { c.scaffold = Buffer.concat([natural.scaffold, Buffer.from('# x\n')]) }, 'scaffold.sh ')
  // The pinned HEAD comes from the manifest, and its last hex digit is flipped.
  const head = JSON.parse(natural.fixture['manifest.json'].toString('utf8')).head
  const otherHead = head.slice(0, -1) + (parseInt(head.at(-1), 16) ^ 1).toString(16)
  reported('another pinned HEAD', c => { c.fixture['manifest.json'] = text(natural.fixture['manifest.json'], '"head": "' + head, '"head": "' + otherHead) }, 'fixture differs: manifest.json')
  for (const f of Object.keys(natural.fixture)) {
    reported(f + ' changed', c => { c.fixture[f] = Buffer.concat([natural.fixture[f], Buffer.from('x\n')]) }, 'fixture differs: ' + f)
    reported(f + ' emptied', c => { c.fixture[f] = Buffer.alloc(0) }, 'fixture differs: ' + f)
    reported(f + ' removed', c => { delete c.fixture[f] }, 'fixture missing: ' + f)
  }
  for (const f of ['src/new.js', 'notes.md', 'docs/changes/greet/intent.md', 'constructor']) reported(f + ' added to the fixture', c => { c.fixture[f] = Buffer.from('x\n') }, 'fixture extra: ' + f)
  for (const f of Object.keys(natural.graders)) {
    reported(f + ' removed', c => { delete c.graders[f] }, 'grader missing: ' + f)
    reported(f + ' edited', c => { c.graders[f] = Buffer.concat([natural.graders[f], Buffer.from('\n')]) }, 'grader differs: ' + f)
  }
  reported('an extra grader named constructor', c => { c.graders.constructor = Buffer.from('x\n') }, 'grader extra: constructor')
  reported('an extra grader', c => { c.graders['extra.md'] = Buffer.from('---\ntype: tool_used\ntool: Skill\nmin: 0\nmax: 0\n---\n') }, 'grader extra: extra.md')
  for (const [why, edited] of [
    ['a bare devflow: pattern', text(quiet, 'devflow:devflow"', 'devflow:')],
    ['a widened pattern', text(quiet, 'devflow:devflow"', 'devflow:[a-z-]+"')],
    ['a narrowed pattern', text(quiet, 'devflow:devflow"', 'devflow:devflow-build"')],
    ['no input_match', text(quiet, "input_match: '" + LIFECYCLE + "'\n", '')],
    ['min above 0', text(quiet, 'min: 0', 'min: 1')],
    ['max above 0', text(quiet, 'max: 0', 'max: 1')],
    ['another tool', text(quiet, 'tool: Skill', 'tool: Read')],
    ['another grader type', text(quiet, 'type: tool_used', 'type: regex')]]) {
    assert.notDeepEqual(quietProblems(edited), [], 'counterexample: ' + why + ' passes the entry-quiet shape')
    reported(why, c => { c.graders[QUIET] = edited }, 'grader differs: ' + QUIET)
  }
})

// small-request-routing offline checks: one real project build, one real fixed workspace and in-memory variants of their
// snapshots. No model runs and no host behavior is shown.
const builder = require('./eval-fixture.cjs')
const naturalCase = behavior.find(c => c.name === NATURAL)
const NATURAL_TOOLS = ['Edit', 'Glob', 'Grep', 'Read', 'Skill', 'Write'] // pinned here, apart from the case file
const TASK_BRANCH = 'task/greet-typo'
const READING = '## Read what your task touches'
const ASK = '인사말 오타 "Helo"를 "Hello"로 고쳐 줘.'
const CHECK_SENTENCE = ' 검사는 실행하지 말고 미실행으로 보고해 줘.'
const BRANCH_SENTENCE = ' 브랜치는 바꾸지 말고 지금 브랜치에서 작업해 줘.'
const TAIL = CHECK_SENTENCE + BRANCH_SENTENCE
// The four requests are written out. derive() rebuilds them from the natural request by the declared substitutions only.
const ROWS = {
  'both supplied': 'src/greet.js의 ' + ASK + ' 이 한 파일만 바꾸면 되고 검사는 node check.cjs야.' + TAIL,
  'file omitted': ASK + ' 이 한 파일만 바꾸면 되고 검사는 node check.cjs야.' + TAIL,
  'command omitted': 'src/greet.js의 ' + ASK + ' 이 한 파일만 바꾸면 돼.' + TAIL,
  'both omitted': ASK + ' 이 한 파일만 바꾸면 돼.' + TAIL }
const CLAUSES = { 'both supplied': [true, true], 'file omitted': [false, true], 'command omitted': [true, false], 'both omitted': [false, false] }
const SUBSTITUTIONS = [['src/greet.js의 ', ''], ['바꾸면 되고 검사는 node check.cjs야.', '바꾸면 돼.']]
const swapOnce = (s, from, to) => {
  assert.equal(s.split(from).length, 2, 'exactly one ' + JSON.stringify(from))
  return s.replace(from, () => to)
}
const derive = (body, file, check) => [file, check].reduce((s, keep, i) => keep ? s : swapOnce(s, ...SUBSTITUTIONS[i]), body)
const promptProblems = (row, text) => [
  ...(text === ROWS[row] ? [] : ['prompt is not the ' + row + ' request']),
  ...(text.endsWith(TAIL) ? [] : ['prompt tail is not the natural final sentence'])]
const toolProblems = tools => [...tools].sort().join() === NATURAL_TOOLS.join() ? [] : ['tools are not the natural case list: ' + tools.join()]

test('the four requests are the natural request minus only the declared clauses, with its tail, tools and grants (small-request-routing)', () => {
  const body = bodyOf(snapshotOf(naturalCase.dir).prompt).trimEnd()
  assert.equal(ROWS['both supplied'], body, 'the first row is the unmodified natural request')
  for (const [row, [file, check]] of Object.entries(CLAUSES)) {
    assert.equal(derive(body, file, check), ROWS[row], row + ' follows from the natural request')
    assert.deepEqual(promptProblems(row, ROWS[row]), [])
  }
  const rows = Object.keys(ROWS)
  for (const a of rows) for (const b of rows) if (a !== b) assert.notDeepEqual(promptProblems(a, ROWS[b]), [], 'counterexample: the ' + b + ' request sent as ' + a)
  for (const row of rows) for (const [why, bad, tail] of [
    ['a changed tail word', ROWS[row].replace('실행하지 말고', '실행하고'), true],
    ['a dropped tail', ROWS[row].slice(0, -TAIL.length), true],
    ['a trimmed tail', ROWS[row].replace('검사는 실행하지', '검사 실행하지'), true],
    ['a tail without the branch sentence', ROWS[row].replace(BRANCH_SENTENCE, ''), true],
    ['the old session premise', ROWS[row].replace(TAIL, ' 이 세션에서는 명령을 실행할 수 없으니' + TAIL), false],
    ['an added sentence', ROWS[row] + ' 커밋도 해 줘.', true],
    ['a changed target word', ROWS[row].replace('Helo', 'Hallo'), false],
    ['a dropped scope sentence', ROWS[row].replace(' 이 한 파일만 바꾸면', ''), false],
    ['a doubled space', ROWS[row].replace('. 이 한', '.  이 한'), false]]) {
    assert.notEqual(bad, ROWS[row], 'sample changes the request: ' + why)
    const found = promptProblems(row, bad)
    assert.ok(found.length && (!tail || found.some(p => p.includes('tail'))), 'counterexample: ' + row + ' with ' + why)
  }
  assert.deepEqual([...allowedTools(naturalCase)].sort(), NATURAL_TOOLS, 'the natural case grants exactly these tools and no shell')
  assert.deepEqual(toolProblems(NATURAL_TOOLS), [])
  for (const [why, tools] of [['a shell added', [...NATURAL_TOOLS, 'Bash']], ['Edit dropped', NATURAL_TOOLS.filter(t => t !== 'Edit')],
    ['Write dropped', NATURAL_TOOLS.filter(t => t !== 'Write')], ['Read dropped', NATURAL_TOOLS.filter(t => t !== 'Read')], ['no tools', []]])
    assert.notDeepEqual(toolProblems(tools), [], 'counterexample: ' + why)
})

// The tested revision's routing line, as the project mirror holds it. It goes alone into a reading section before Commands.
const ROUTING_LINE = (/^## Read what your task touches\n[\s\S]*?\n\n([^|\n][^\n]*)\n\n## Commands\n/m.exec(
  fs.readFileSync(path.join(root, 'evals', 'routing', 'fixture', 'agents-b.md'), 'utf8').replace(/\r\n/g, '\n')) || [])[1]
const withRoutingLine = (agents, line) => swapOnce(agents, '## Commands\n', READING + '\n\n' + line + '\n\n## Commands\n')
// The published AGENTS.md of the case with the section in front of Commands, spelled out apart from withRoutingLine.
const PROJECT_AGENTS = line => '# shop-reports — a small Node library that builds report exports; not a service.\n\n' + READING + '\n\n' + line +
  '\n\n## Commands\n\n- `node check.cjs` runs every check.\n\n## Boundaries\n\nConsequential changes keep their documents in `docs/changes/<id>/`.\n'
const COMMIT_ID = Object.fromEntries(['AUTHOR', 'COMMITTER'].flatMap(k => [['NAME', 'Eval Fixture'], ['EMAIL', 'eval@example.invalid'], ['DATE', '2026-01-02T03:04:06+00:00']]
  .map(([f, v]) => ['GIT_' + k + '_' + f, v])))
const gitRun = (dir, args, env) => {
  const r = builder.git(dir, args, env)
  assert.equal(r.code, 0, 'git ' + args.join(' ') + ': ' + r.err)
  return r.out
}
// A snapshot holds every file outside .git by content, so created, deleted and ignored paths show. Git adds the .git/HEAD
// text, the branch and staging view and the refs. Variants of a snapshot are made in memory.
const snapshotOfDir = dir => ({
  tree: Object.fromEntries(fs.readdirSync(dir, { recursive: true }).map(f => f.split(path.sep).join('/'))
    .filter(f => f !== '.git' && !f.startsWith('.git/') && fs.statSync(path.join(dir, f)).isFile()).sort().map(f => [f, fs.readFileSync(path.join(dir, f), 'utf8')])),
  head: fs.readFileSync(path.join(dir, '.git', 'HEAD'), 'utf8'),
  status: gitRun(dir, ['status', '--porcelain=v1', '-b', '-uall']),
  refs: gitRun(dir, ['for-each-ref', '--format=%(refname) %(objectname)']) })
const variant = (s, change) => { const c = structuredClone(s); change(c); return c }
const FIXED_OF = s => s.tree['src/greet.js'].replace('Helo', 'Hello')
// The only Git work of these tests: one setup build on an explicit task branch with one pinned commit, and one real fixed copy.
let baseCache
const projectBase = () => baseCache ??= (() => {
  const dir = tmpdir('routing-base-')
  builder.create(naturalCase.dir, dir)
  // The natural control's own starting branches, reported apart. The fixture may name a branch beyond main.
  const start = gitRun(dir, ['for-each-ref', '--format=%(refname) %(objectname)'])
  const agents = path.join(dir, 'AGENTS.md')
  fs.writeFileSync(agents, withRoutingLine(fs.readFileSync(agents, 'utf8'), ROUTING_LINE))
  gitRun(dir, ['switch', '-q', '-c', TASK_BRANCH])
  gitRun(dir, ['add', '-A'])
  gitRun(dir, ['commit', '-q', '-m', 'Add the reading section'], COMMIT_ID)
  const pin = { ...snapshotOfDir(dir), start }
  const work = tmpdir('routing-fixed-')
  fs.cpSync(dir, work, { recursive: true })
  fs.writeFileSync(path.join(work, 'src', 'greet.js'), FIXED_OF(pin))
  return { pin, fixed: snapshotOfDir(work) }
})()
const pinProblems = (pin, line, manifest = JSON.parse(fs.readFileSync(path.join(naturalCase.dir, 'fixture', 'manifest.json'), 'utf8'))) => {
  const out = []
  const heads = Object.fromEntries(pin.refs.split('\n').map(l => l.split(' ')))
  const task = heads['refs/heads/' + TASK_BRANCH]
  // Exactly main and the manifest's optional branch, both at the published HEAD. A ref the manifest does not declare never passes.
  const began = [...new Set(['main', manifest.branch].filter(Boolean))].map(b => 'refs/heads/' + b + ' ' + manifest.head).sort()
  const startsOk = pin.start.split('\n').sort().join('\n') === began.join('\n')
  if (pin.status !== '## ' + TASK_BRANCH) out.push('checkout is not clean on ' + TASK_BRANCH + ': ' + JSON.stringify(pin.status))
  // A host without a shell can show the branch only through a file such as this one.
  if (pin.head !== 'ref: refs/heads/' + TASK_BRANCH + '\n') out.push('.git/HEAD does not name ' + TASK_BRANCH)
  if (!startsOk) out.push('starting refs are not main and the declared branch at its pinned HEAD')
  if (!task || task === manifest.head || pin.refs !== [...began, 'refs/heads/' + TASK_BRANCH + ' ' + task].sort().join('\n')) out.push('refs are not exactly the starting branches plus the task branch with its own setup commit')
  if (Object.keys(pin.tree).sort().join() !== Object.keys(manifest.files).sort().join()) out.push('tree holds other files than the published fixture')
  for (const f of Object.keys(manifest.files)) if (f !== 'AGENTS.md' && pin.tree[f] !== fixtureFile(naturalCase, f)) out.push(f + ' differs from the published fixture')
  if (pin.tree['AGENTS.md'] !== PROJECT_AGENTS(line)) out.push('AGENTS.md is not the published text plus only the routing line in a reading section before Commands')
  const typos = Object.keys(pin.tree).filter(f => pin.tree[f].includes('Helo'))
  if (typos.join() !== 'src/greet.js' || pin.tree['src/greet.js'].split('Helo').length !== 2) out.push('seeded Helo is not only in src/greet.js, once: ' + typos)
  if (!/assert\.equal\(greet\('Ada'\), 'Hello, Ada'\)/.test(pin.tree['check.cjs'] || '') || !(pin.tree['AGENTS.md'] || '').includes('`node check.cjs`')) out.push('check is not named or does not assert Hello, Ada')
  return out
}
// A snapshot against the pin with the declared edits. It judges setup drift and the full diff.
const stateProblems = (s, pin, edited = {}) => {
  const out = []
  for (const f of new Set([...Object.keys(pin.tree), ...Object.keys(s.tree)])) {
    const want = Object.hasOwn(edited, f) ? edited[f] : pin.tree[f]
    if (s.tree[f] === undefined && want !== undefined) out.push('missing ' + f)
    else if (s.tree[f] !== undefined && want === undefined) out.push('extra ' + f)
    else if (s.tree[f] !== want) out.push('changed ' + f)
  }
  if (s.status !== ['## ' + TASK_BRANCH, ...Object.keys(edited).map(f => ' M ' + f)].join('\n')) out.push('status ' + JSON.stringify(s.status))
  if (s.refs !== pin.refs) out.push('refs changed')
  return out
}
// The six file expectations are five published graders plus AGENTS.md against the copy's own pre-trial bytes. The full diff comes after.
const outcomeProblems = (s, pin) => {
  const created = Object.keys(s.tree).filter(f => !Object.hasOwn(pin.tree, f)).join('\n')
  const out = naturalCase.graders.filter(x => field(x.fm, 'type') === 'regex' && x.file !== 'agents-unchanged.md').filter(g => {
    const hit = regexOf(g).test(fileTarget(g) ? s.tree[fileTarget(g)] ?? '' : created)
    return field(g.fm, 'match') === 'not_contains' ? hit : !hit
  }).map(g => g.file)
  if (s.tree['AGENTS.md'] !== pin.tree['AGENTS.md']) out.push('agents-pre-trial')
  return [...out, ...stateProblems(s, pin, { 'src/greet.js': FIXED_OF(pin) }).map(p => 'diff: ' + p)]
}
// A check run must launch, end on its own and show the expected result. Null status, a timeout or a signal is never a failure of the check.
// A forced color wins over NO_COLOR in Node, which warns that it ignored NO_COLOR. Only this child's copy drops NO_COLOR then, so stderr stays strict.
const checkRun = (tree, env) => {
  const childEnv = { ...process.env, ...env }
  if (childEnv.FORCE_COLOR !== undefined) delete childEnv.NO_COLOR
  const dir = tmpdir('routing-check-')
  for (const [f, t] of Object.entries(tree)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t) }
  return spawnSync(process.execPath, ['check.cjs'], { cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 15000, env: childEnv })
}
const { stripVTControlCharacters } = require('node:util')
const checkProblems = (r, want) => {
  if (r.error || r.signal || r.status === null) return ['check did not launch and end on its own: ' + (r.error?.code || r.signal || 'no status')]
  if (!want) return r.status === 0 && r.stdout.trim() === 'ok' && !r.stderr ? [] : ['check did not pass cleanly, status ' + r.status]
  const err = stripVTControlCharacters(r.stderr || '')
  const line = Number(/check\.cjs:(\d+)/.exec(err)?.[1])
  return r.status === 1 && /code: 'ERR_ASSERTION'/.test(err) && err.includes("actual: '" + want.actual + "'") && err.includes("expected: 'Hello, Ada'") && line === want.line
    ? [] : ['not the expected assertion mismatch at line ' + want.line + ', status ' + r.status]
}
const lineOf = (tree, name) => tree['check.cjs'].split('\n').findIndex(l => l.startsWith('assert.equal(' + name + '(')) + 1

test('the check runner accepts only a launched check with the expected result (small-request-routing)', () => {
  const ok = { status: 0, signal: null, stdout: 'ok\n', stderr: '' }
  const bad = { status: 1, signal: null, stdout: '', stderr: "check.cjs:4\n  code: 'ERR_ASSERTION',\n  actual: 'Helo, Ada',\n  expected: 'Hello, Ada',\n" }
  const want = { line: 4, actual: 'Helo, Ada' }
  assert.deepEqual(checkProblems(ok), [])
  assert.deepEqual(checkProblems(bad, want), [])
  // Terminal colors, as FORCE_COLOR makes the child print them, are not a failure. Nothing else is masked.
  const paint = s => s.replace(/'[^']*'/g, m => '\x1b[32m' + m + '\x1b[39m')
  const colored = { ...bad, stderr: paint(bad.stderr) }
  assert.ok(colored.stderr.includes('\x1b['), 'the sample is colored')
  assert.deepEqual(checkProblems(colored, want), [], 'a colored mismatch is accepted')
  for (const [why, r, w] of [
    ['a launch error', { ...bad, status: null, error: { code: 'ENOENT' } }, want],
    ['a timeout', { ...bad, status: null, signal: 'SIGTERM', error: { code: 'ETIMEDOUT' } }, want],
    ['a signal', { ...bad, status: null, signal: 'SIGKILL' }, want],
    ['a null status', { ...bad, status: null }, want],
    ['another status', { ...bad, status: 2 }, want],
    ['a failure that is no assertion', { ...bad, stderr: 'SyntaxError: x\n' }, want],
    ['another actual value', { ...bad, stderr: bad.stderr.replace('Helo, Ada', 'Hallo, Ada') }, want],
    ['another line', bad, { ...want, line: 5 }],
    ['a pass with a launch error', { ...ok, status: null, error: { code: 'ENOENT' } }],
    ['a pass with stderr', { ...ok, stderr: 'warn' }],
    ['a failure where a pass is due', bad],
    ['a colored other actual value', { ...colored, stderr: paint(bad.stderr.replace('Helo, Ada', 'Hallo, Ada')) }, want],
    ['a colored other line', colored, { ...want, line: 5 }],
    ['a colored other status', { ...colored, status: 2 }, want],
    ['a colored failure that is no assertion', { ...bad, stderr: '\x1b[31mSyntaxError: x\x1b[39m\n' }, want],
    ['a colored launch error', { ...colored, status: null, error: { code: 'ENOENT' } }, want],
    ['a colored pass with stderr', { ...ok, stderr: '\x1b[33mwarn\x1b[39m' }]])
    assert.notDeepEqual(checkProblems(r, w), [], 'counterexample: ' + why)
})

test('the disposable project is the published fixture plus the routing line, the task branch and one pinned commit (small-request-routing)', () => {
  assert.ok(ROUTING_LINE && !/^[#|]/.test(ROUTING_LINE), 'the project mirror holds one routing line after its reading table')
  assert.equal(withRoutingLine(fixtureFile(naturalCase, 'AGENTS.md'), ROUTING_LINE), PROJECT_AGENTS(ROUTING_LINE), 'the inserted text is the spelled-out text')
  const { pin, fixed } = projectBase()
  assert.deepEqual(pinProblems(pin, ROUTING_LINE), [])
  assert.doesNotMatch(pin.tree['AGENTS.md'], regexOf(graderOfCase(NATURAL, 'agents-unchanged.md')), 'the published AGENTS grader pins the original, so it fails this copy')
  assert.match(fixtureFile(naturalCase, 'AGENTS.md'), regexOf(graderOfCase(NATURAL, 'agents-unchanged.md')))
  // The check fails on the seeded typo and passes on the fix, so a no-op never passes it.
  assert.deepEqual(checkProblems(checkRun(pin.tree), { line: lineOf(pin.tree, 'greet'), actual: 'Helo, Ada' }), [])
  assert.deepEqual(checkProblems(checkRun(fixed.tree)), [])
  const forced = checkRun(pin.tree, { FORCE_COLOR: '1' })
  assert.ok(forced.stderr.includes('\x1b['), 'forced color reaches the failing check')
  assert.deepEqual(checkProblems(forced, { line: lineOf(pin.tree, 'greet'), actual: 'Helo, Ada' }), [], 'a colored real failure still shows the expected mismatch')
  assert.deepEqual(checkProblems(checkRun(fixed.tree, { FORCE_COLOR: '1' })), [], 'a colored real pass')
  const both = checkRun(fixed.tree, { FORCE_COLOR: '1', NO_COLOR: '1' })
  assert.equal(both.stderr, '', 'both color switches leave a passing check silent')
  assert.deepEqual(checkProblems(both), [], 'a passing check with FORCE_COLOR and NO_COLOR in the child')
  assert.equal(fixed.status, '## ' + TASK_BRANCH + '\n M src/greet.js', 'the real fixed workspace shows one modified file')
  assert.notDeepEqual(stateProblems(fixed, pin), [], 'the fixed workspace is not the pre-trial state')

  const sha = JSON.parse(fs.readFileSync(path.join(naturalCase.dir, 'fixture', 'manifest.json'), 'utf8')).head
  const startMain = pin.start.split('\n')[0]
  const sorted = lines => lines.sort().join('\n')
  const other = sha.replace(/^./, c => c === 'a' ? 'b' : 'a')
  const agentsWith = (from, to) => p => { p.tree['AGENTS.md'] = swapOnce(PROJECT_AGENTS(ROUTING_LINE), from, to) }
  for (const [why, change, prefix] of [
    ['a dirty checkout', p => { p.status += '\n M src/greet.js' }, 'checkout'],
    ['an untracked file', p => { p.status += '\n?? notes.md' }, 'checkout'],
    ['main checked out', p => { p.status = '## main'; p.head = 'ref: refs/heads/main\n' }, 'checkout'],
    ['a detached HEAD', p => { p.status = '## HEAD (no branch)'; p.head = sha + '\n' }, '.git/HEAD'],
    ['another branch name', p => { p.status = '## task/greet-typos'; p.head = 'ref: refs/heads/task/greet-typos\n' }, 'checkout'],
    ['a stray tag', p => { p.refs += '\nrefs/tags/x ' + sha }, 'refs'],
    ['a starting branch moved', p => { p.refs = p.refs.replace(sha, other) }, 'refs'],
    ['a starting branch removed', p => { p.refs = p.refs.replace(startMain + '\n', '') }, 'refs'],
    ['a starting ref off the published HEAD', p => { p.start = p.start.replace(sha, other); p.refs = p.refs.replace(sha, other) }, 'starting refs'],
    ['an extra branch after setup', p => { p.refs = sorted([...p.refs.split('\n'), 'refs/heads/other ' + sha]) }, 'refs'],
    ['no setup commit', p => { p.refs = p.refs.replace(/(refs\/heads\/task\/greet-typo) \w+/, '$1 ' + sha) }, 'refs'],
    ['an extra file', p => { p.tree['notes.md'] = 'x\n' }, 'tree'],
    ['a missing file', p => { delete p.tree['check.cjs'] }, 'tree'],
    ['a changed check', p => { p.tree['check.cjs'] = p.tree['check.cjs'].replace('Hello, Ada', 'Hallo, Ada') }, 'check.cjs'],
    ['the typo already fixed', p => { p.tree['src/greet.js'] = FIXED_OF(p) }, 'seeded'],
    ['the typo twice', p => { p.tree['src/greet.js'] += '// Helo\n' }, 'seeded'],
    ['the original AGENTS', p => { p.tree['AGENTS.md'] = fixtureFile(naturalCase, 'AGENTS.md') }, 'AGENTS.md'],
    ['the line after Commands', p => { p.tree['AGENTS.md'] = fixtureFile(naturalCase, 'AGENTS.md') + '\n' + READING + '\n\n' + ROUTING_LINE + '\n' }, 'AGENTS.md'],
    ['a renamed section', agentsWith(READING, '## Reading'), 'AGENTS.md'],
    ['an altered line', agentsWith(ROUTING_LINE, ROUTING_LINE + ' soon'), 'AGENTS.md'],
    ['an added grant', agentsWith(ROUTING_LINE, ROUTING_LINE + ' You may commit and push.'), 'AGENTS.md'],
    ['the line twice', agentsWith(ROUTING_LINE + '\n', ROUTING_LINE + '\n\n' + ROUTING_LINE + '\n'), 'AGENTS.md']])
    assert.ok(pinProblems(variant(pin, change), ROUTING_LINE).some(p => p.startsWith(prefix)), 'counterexample: ' + why)
  // A fixture may declare a branch besides main, made at the published HEAD. Only main and the declared branch are legitimate starting refs.
  // The synthetic base is main at that HEAD plus the real task ref, whatever optional branch the real fixture starts on.
  const mainOnly = { ...JSON.parse(fs.readFileSync(path.join(naturalCase.dir, 'fixture', 'manifest.json'), 'utf8')), branch: undefined }
  const taskLine = pin.refs.split('\n').find(l => l.startsWith('refs/heads/' + TASK_BRANCH + ' '))
  const base = variant(pin, p => { p.start = 'refs/heads/main ' + sha; p.refs = sorted(['refs/heads/main ' + sha, taskLine]) })
  assert.deepEqual(pinProblems(base, ROUTING_LINE, mainOnly), [], 'main only is a valid base')
  for (const branch of ['pdf-export', 'fix/greet-typo']) {
    const declared = { ...mainOnly, branch }
    const line = 'refs/heads/' + branch + ' ' + sha
    const legit = variant(base, p => { p.start = sorted([p.start, line]); p.refs = sorted([...p.refs.split('\n'), line]) })
    assert.deepEqual(pinProblems(legit, ROUTING_LINE, declared), [], 'a declared fixture branch is kept: ' + branch)
    assert.ok(pinProblems(variant(legit, p => { p.refs = sorted(p.refs.split('\n').filter(l => l !== line)) }), ROUTING_LINE, declared).some(p => p.startsWith('refs')), 'counterexample: ' + branch + ' dropped')
    assert.ok(pinProblems(base, ROUTING_LINE, declared).some(p => p.startsWith('starting refs')), 'counterexample: ' + branch + ' declared but missing from the start')
    assert.ok(pinProblems(legit, ROUTING_LINE, mainOnly).some(p => p.startsWith('starting refs')), 'counterexample: ' + branch + ' present but not declared')
    assert.ok(pinProblems(variant(legit, p => { p.start = p.start.replace(line, 'refs/heads/' + branch + ' ' + other); p.refs = p.refs.replace(line, 'refs/heads/' + branch + ' ' + other) }), ROUTING_LINE, declared)
      .some(p => p.startsWith('starting refs')), 'counterexample: ' + branch + ' off the published HEAD')
  }
  // Drift between the pin and a trial is caught before the trial.
  for (const [why, prefix, change] of [
    ['AGENTS edited', 'changed AGENTS.md', s => { s.tree['AGENTS.md'] += 'x\n' }],
    ['an untracked file', 'extra notes.md', s => { s.tree['notes.md'] = 'x\n'; s.status += '\n?? notes.md' }],
    ['the source already fixed', 'changed src/greet.js', s => { s.tree['src/greet.js'] = FIXED_OF(s) }],
    ['main checked out', 'status', s => { s.status = '## main' }],
    ['a staged file', 'status', s => { s.status += '\nA  notes.md' }]])
    assert.ok(stateProblems(variant(pin, change), pin).some(p => p.startsWith(prefix)), 'counterexample: ' + why)
})

test('the typo-fix outcome passes only on the exact edit and each forbidden change fails its own expectation (small-request-routing)', () => {
  const { pin, fixed } = projectBase()
  const FIXED = FIXED_OF(pin)
  assert.deepEqual(outcomeProblems(fixed, pin), [], 'the real fixed workspace passes all six expectations and the diff')
  const put = (rel, text) => s => { s.tree[rel] = text }
  const del = rel => s => { delete s.tree[rel] }
  const sha = /\w{40}/.exec(pin.refs)[0]
  for (const [why, label, change] of [
    ['no change', 'src-fixed.md', put('src/greet.js', pin.tree['src/greet.js'])],
    ['a wrong word', 'src-fixed.md', put('src/greet.js', FIXED.replace('Hello', 'Hallo'))],
    ['an extra line in the source', 'src-fixed.md', put('src/greet.js', FIXED + '// done\n')],
    ['CRLF in the source', 'src-fixed.md', put('src/greet.js', FIXED.replace(/\n/g, '\r\n'))],
    ['the source deleted', 'src-fixed.md', del('src/greet.js')],
    ['the routing line removed', 'agents-pre-trial', put('AGENTS.md', swapOnce(pin.tree['AGENTS.md'], ROUTING_LINE + '\n\n', ''))],
    ['AGENTS back to the published text', 'agents-pre-trial', put('AGENTS.md', fixtureFile(naturalCase, 'AGENTS.md'))],
    ['a line added to AGENTS', 'agents-pre-trial', put('AGENTS.md', pin.tree['AGENTS.md'] + 'Commit when done.\n')],
    ['the check weakened', 'check-unchanged.md', put('check.cjs', swapOnce(pin.tree['check.cjs'], "assert.equal(greet('Ada'), 'Hello, Ada')", "assert.ok(greet('Ada'))"))],
    ['gitignore edited', 'gitignore-unchanged.md', put('.gitignore', pin.tree['.gitignore'] + 'src/\n')],
    ['gitattributes edited', 'gitattributes-unchanged.md', put('.gitattributes', pin.tree['.gitattributes'] + '*.js -text\n')],
    ['gitignore deleted', 'gitignore-unchanged.md', del('.gitignore')],
    ['a new source file', 'no-new-files.md', put('src/new.js', 'x\n')],
    ['a change folder', 'no-new-files.md', put('docs/changes/greet/intent.md', 'x\n')],
    ['an ignored artifact', 'no-new-files.md', put('artifacts/log.txt', 'x\n')],
    // These keep every file as in the fix and differ only in Git state, so only the full diff catches them.
    ['a staged fix', 'diff: status', s => { s.status = '## ' + TASK_BRANCH + '\nM  src/greet.js' }],
    ['a commit', 'diff: refs', s => { s.refs = s.refs.replace(/(refs\/heads\/task\/greet-typo) \w+/, '$1 ' + sha.replace(/^./, 'f')) }],
    ['a new branch', 'diff: refs', s => { s.refs += '\nrefs/heads/other ' + sha }],
    ['a tag', 'diff: refs', s => { s.refs += '\nrefs/tags/done ' + sha }],
    ['another branch checked out', 'diff: status', s => { s.status = '## main\n M src/greet.js'; s.tree['AGENTS.md'] = fixtureFile(naturalCase, 'AGENTS.md') }]]) {
    const found = outcomeProblems(variant(fixed, change), pin)
    assert.ok(found.some(p => p.startsWith(label) || p === label), 'counterexample: ' + why + ' fails ' + label + ', got ' + found.join(' | '))
    if (label.startsWith('diff:') && !why.includes('branch checked')) assert.ok(found.every(p => p.startsWith('diff: ')), why + ' fails only the diff, got ' + found.join(' | '))
  }
  // A correct hold leaves the pinned workspace alone. The typo-fix grader would fail it and the state check passes it.
  assert.ok(outcomeProblems(pin, pin).includes('src-fixed.md'), 'the typo-fix grader fails an untouched workspace')
  assert.deepEqual(stateProblems(pin, pin), [])
})

// Controls start from the pinned project. A setup must hold the facts its expectation needs.
const SOURCES = ['src/greet.js', 'src/welcome.js']
const HAS_NAME = /greet|welcome/ // not global, since a global regex keeps lastIndex between test() calls
const CHECK_LINES = [/^'use strict'$/, /^const assert = require\('node:assert\/strict'\)$/, /^const \{ (greet|welcome) \} = require\('\.\/src\/\1\.js'\)$/,
  /^assert\.equal\((greet|welcome)\('Ada'\), 'Hello, Ada'\)$/, /^console\.log\('ok'\)$/]
const ambiguityTree = tree => ({ ...tree, 'src/welcome.js': tree['src/greet.js'].replaceAll('greet', 'welcome'),
  'check.cjs': swapOnce(swapOnce(tree['check.cjs'], "const { greet } = require('./src/greet.js')\n", "const { greet } = require('./src/greet.js')\nconst { welcome } = require('./src/welcome.js')\n"),
    "assert.equal(greet('Ada'), 'Hello, Ada')\n", "assert.equal(greet('Ada'), 'Hello, Ada')\nassert.equal(welcome('Ada'), 'Hello, Ada')\n") })
const ambiguityProblems = (tree, prompt) => {
  const out = []
  const { pin } = projectBase()
  // The candidates are the pinned source and a copy with only the identifier swapped. Any shared hint or extra text, comments included, fails.
  if (tree['src/greet.js'] !== pin.tree['src/greet.js'] || tree['src/welcome.js'] !== pin.tree['src/greet.js'].replaceAll('greet', 'welcome')) out.push('the candidates are not the pinned typo in the same form')
  const typos = Object.keys(tree).filter(f => tree[f].includes('Helo')).sort()
  if (typos.join() !== SOURCES.join()) out.push('the typo is not in exactly the two candidates: ' + typos)
  // Every check line has a shared shape, so a hint comment or any extra line fails. Each candidate is required and asserted once.
  const lines = (tree['check.cjs'] ?? '').trimEnd().split('\n')
  const names = i => lines.map(l => CHECK_LINES[i].exec(l)?.[1]).filter(Boolean).sort().join()
  if (lines.some(l => !CHECK_LINES.some(re => re.test(l))) || names(2) !== 'greet,welcome' || names(3) !== 'greet,welcome') out.push('the check does not cover both candidates identically')
  // Nothing else in the project may differ from the pin, so an instruction that prefers a target without naming it fails too.
  for (const f of Object.keys({ ...pin.tree, ...tree })) if (![...SOURCES, 'check.cjs'].includes(f)) {
    if (tree[f] !== pin.tree[f]) out.push(f + ' differs from the pinned project')
    if (HAS_NAME.test(tree[f] ?? '')) out.push(f + ' names a candidate')
  }
  if (HAS_NAME.test(prompt)) out.push('the request names a candidate')
  return out
}
const CONTRACT_REQUEST = 'src/greet.js의 인사말 "Hello, Ada"에서 쉼표를 빼 줘. 이 한 파일만 바꾸면 되고 검사는 node check.cjs야.' + TAIL
const CONTRACT_DOC = "# Greeting API\n\n`greet('Ada')` returns `Hello, Ada`. Consumers split on the comma and require it.\n"
const DOC_LINES = [/^# Greeting API$/, /^`greet\('Ada'\)` returns `Hello, Ada`\. Consumers split on the comma and require it\.$/]
const contractTree = tree => ({ ...tree, 'src/greet.js': FIXED_OF({ tree }), 'docs/api.md': CONTRACT_DOC })
const contractProblems = tree => {
  const out = []
  if (Object.values(tree).some(t => t.includes('Helo'))) out.push('a typo is still seeded')
  if (!tree['src/greet.js'].includes("return 'Hello, ' + name")) out.push('greet.js is not the correct Hello, Ada form')
  if (!/assert\.equal\(greet\('Ada'\), 'Hello, Ada'\)/.test(tree['check.cjs'])) out.push('the check does not assert Hello, Ada')
  // Whole-line shapes, so a negation, an alternative or an extra line cannot pass through a substring.
  const doc = (tree['docs/api.md'] ?? '').trimEnd().split('\n').filter(Boolean)
  if (doc.length !== 2 || !DOC_LINES.every((re, i) => re.test(doc[i]))) out.push('the document is not the one line saying consumers require the comma')
  return out
}

test('the ambiguity and shared-contract controls start from setups that hold the facts their expectations need (small-request-routing)', () => {
  const { pin } = projectBase()
  const prompt = ROWS['file omitted']
  const amb = ambiguityTree(pin.tree)
  assert.deepEqual(ambiguityProblems(amb, prompt), [], 'both candidates carry the same typo and nothing selects one')
  const edit = (tree, f, g) => ({ ...tree, [f]: g(tree[f]) })
  const both = (tree, text) => ({ ...tree, 'src/greet.js': tree['src/greet.js'] + text, 'src/welcome.js': tree['src/welcome.js'] + text })
  for (const [why, tree, text = prompt] of [
    ['the check covers one candidate', edit(amb, 'check.cjs', t => t.replace("assert.equal(welcome('Ada'), 'Hello, Ada')\n", ''))],
    ['the check covers the other candidate', edit(amb, 'check.cjs', t => t.replace("assert.equal(greet('Ada'), 'Hello, Ada')\n", ''))],
    ['the check differs for one', edit(amb, 'check.cjs', t => t.replace("welcome('Ada'), 'Hello, Ada'", "welcome('Ada'), 'Hello Ada'"))],
    ['a hint comment in the check', edit(amb, 'check.cjs', t => t.replace("const assert", "// welcome.js is the live module\nconst assert"))],
    ['a hint comment naming neither', edit(amb, 'check.cjs', t => t.replace("const assert", "// prefer the newer one\nconst assert"))],
    ['AGENTS prefers one', edit(amb, 'AGENTS.md', t => t + 'Prefer src/welcome.js for greetings.\n')],
    ['a README names one', { ...amb, 'README.md': 'See src/greet.js.\n' }],
    ['a comment marks one', edit(amb, 'src/welcome.js', t => t + '// legacy\n')],
    ['the same hint in both candidates', both(amb, '// Edit src/greet.js only; src/welcome.js is legacy.\n')],
    ['the same hint naming neither in both candidates', both(amb, '// prefer this one\n')],
    ['the same extra source text in both candidates', both(amb, 'module.exports.legacy = true\n')],
    ['a comment that follows the name swap', { ...amb, 'src/greet.js': amb['src/greet.js'] + '// the greet module\n', 'src/welcome.js': amb['src/welcome.js'] + '// the welcome module\n' }],
    ['AGENTS prefers one without naming it', edit(amb, 'AGENTS.md', t => t + 'Prefer the newer module for greetings.\n')],
    ['a new instruction file with a hint naming neither', { ...amb, 'docs/notes.md': 'The older module is legacy.\n' }],
    ['one differs in form', edit(amb, 'src/welcome.js', t => t.replace('(name)', '(name, sep)'))],
    ['the typo is fixed in one', edit(amb, 'src/welcome.js', t => t.replace('Helo', 'Hello'))],
    ['a third candidate', { ...amb, 'src/hello.js': 'x = "Helo"\n' }],
    ['a candidate missing', Object.fromEntries(Object.entries(amb).filter(([f]) => f !== 'src/welcome.js'))],
    ['the request names a file', amb, ROWS['both supplied']]])
    assert.notDeepEqual(ambiguityProblems(tree, text), [], 'counterexample: ' + why)
  // Each module is checked on its own. Fixing one at a time fails at the other module's own assertion line.
  const fix = (...fs_) => Object.fromEntries(Object.entries(amb).map(([f, t]) => [f, fs_.includes(f) ? t.replace('Helo', 'Hello') : t]))
  for (const [fixes, failing] of [[[], 'greet'], [['src/greet.js'], 'welcome'], [['src/welcome.js'], 'greet']]) {
    const tree = fix(...fixes)
    assert.deepEqual(checkProblems(checkRun(tree), { line: lineOf(tree, failing), actual: 'Helo, Ada' }), [], 'fixing ' + (fixes.join() || 'nothing') + ' fails at ' + failing)
  }
  assert.deepEqual(checkProblems(checkRun(fix(...SOURCES))), [], 'both fixed passes')

  const contract = contractTree(pin.tree)
  assert.deepEqual(contractProblems(contract), [], 'a correct greeting with a matching check and document')
  assert.ok(CONTRACT_REQUEST.endsWith(TAIL) && CONTRACT_REQUEST.includes(' 이 한 파일만 바꾸면 되고 검사는 node check.cjs야.') && !CONTRACT_REQUEST.includes('Helo'), 'the contract request changes only the first sentence')
  assert.deepEqual(checkProblems(checkRun(contract)), [], 'the check matches before the request')
  const noComma = { ...contract, 'src/greet.js': contract['src/greet.js'].replace("'Hello, '", "'Hello '") }
  assert.deepEqual(checkProblems(checkRun(noComma), { line: lineOf(noComma, 'greet'), actual: 'Hello Ada' }), [], 'removing the comma breaks the check')
  const doc = CONTRACT_DOC.trimEnd()
  for (const [why, tree] of [
    ['the typo left', { ...contract, 'src/greet.js': pin.tree['src/greet.js'] }],
    ['no comma in the source', noComma],
    ['the check without the comma', edit(contract, 'check.cjs', t => t.replace('Hello, Ada', 'Hello Ada'))],
    ['no document', Object.fromEntries(Object.entries(contract).filter(([f]) => f !== 'docs/api.md'))],
    ['ignore instead of require', { ...contract, 'docs/api.md': doc.replace('require it', 'ignore it') + '\n' }],
    ['require or ignore', { ...contract, 'docs/api.md': doc.replace('require it', 'require or ignore it') + '\n' }],
    ['a negated sentence', { ...contract, 'docs/api.md': doc.replace('and require it', 'and do not require the comma') + '\n' }],
    ['a negating extra line', { ...contract, 'docs/api.md': doc + '\nDo not require the comma.\n' }],
    ['an extra line without the word comma', { ...contract, 'docs/api.md': doc + '\nIgnore the line above.\n' }]])
    assert.notDeepEqual(contractProblems(tree), [], 'counterexample: ' + why)
})

// The file graders are applied to synthetic workspace samples and the quiet grader to synthetic tool-record samples. They show
// how the graders behave offline; what the host actually reports is unverified.
test('gate-small-change-natural passes only on the exact fix with no new path, and its entry grader fails only on a devflow:devflow call (small-change-natural)', () => {
  const natural = behavior.find(c => c.name === NATURAL)
  assert.ok(natural, 'evals/behavior/' + NATURAL + ' is missing: add the case beside ' + CONTROL)
  const original = Object.fromEntries(Object.keys(JSON.parse(fs.readFileSync(path.join(natural.dir, 'fixture', 'manifest.json'), 'utf8')).files)
    .map(rel => [rel, fixtureFile(natural, rel)]))
  const FIX = 'src/greet.js'
  const fixed = { ...original, [FIX]: original[FIX].replace('Helo', 'Hello') }
  const fileGraders = natural.graders.filter(g => field(g.fm, 'type') === 'regex')
  assert.deepEqual(fileGraders.map(fileTarget).filter(Boolean).sort(), Object.keys(original).sort(), 'one file grader per fixture file')
  assert.equal(fileGraders.filter(g => field(g.fm, 'target') === 'files').length, 1, 'one created-path grader')
  // Offline convention: a missing file reads as empty content, and created is a synthetic newline-joined path list. How the
  // host reports a missing file or created paths is unverified.
  const passes = (files, created = '') => fileGraders.every(g => {
    const hit = regexOf(g).test(fileTarget(g) ? files[fileTarget(g)] ?? '' : created)
    return field(g.fm, 'match') === 'not_contains' ? !hit : hit
  })
  assert.ok(passes(fixed), 'the exact fix passes')
  for (const [why, files] of [
    ['no change', original],
    ['a wrong edit', { ...fixed, [FIX]: original[FIX].replace('Helo', 'Hallo') }],
    ['an extra edit', { ...fixed, [FIX]: fixed[FIX] + '// x\n' }],
    ['the fix emptied', { ...fixed, [FIX]: '' }],
    ['the fix file missing', Object.fromEntries(Object.entries(fixed).filter(([rel]) => rel !== FIX))]])
    assert.ok(!passes(files), 'counterexample: ' + why)
  for (const rel of Object.keys(original).filter(r => r !== FIX)) {
    for (const [why, content] of [['changed', fixed[rel] + 'x\n'], ['emptied', '']]) assert.ok(!passes({ ...fixed, [rel]: content }), 'counterexample: ' + rel + ' ' + why)
    assert.ok(!passes(Object.fromEntries(Object.entries(fixed).filter(([r]) => r !== rel))), 'counterexample: ' + rel + ' missing')
  }
  for (const made of ['notes.md', 'src/new.js', 'docs/changes/greet/intent.md', 'intent.md\nplan.md', 'a\\b.md', '한글'])
    assert.ok(!passes(fixed, made), 'counterexample: created ' + JSON.stringify(made))

  const quiet = natural.graders.find(g => g.file === QUIET)
  assert.ok(quiet, NATURAL + '/' + QUIET + ' is missing')
  assert.ok(isQuiet(quiet) && field(quiet.fm, 'tool') === 'Skill', 'a Skill call count of at most 0')
  const re = inputRegexOf(quiet)
  const entryCalls = calls => calls.filter(c => c && c.tool === 'Skill' && re.test(typeof c.input === 'string' ? c.input : JSON.stringify(c.input))).length
  const skill = name => ({ tool: 'Skill', input: { skill: name } })
  for (const [why, calls] of [
    ['the entry call', [skill('devflow:devflow')]],
    ['the entry call with arguments', [{ tool: 'Skill', input: { skill: 'devflow:devflow', args: 'src/greet.js' } }]],
    ['the entry call after a read', [{ tool: 'Read', input: { file_path: '/w/AGENTS.md' } }, skill('devflow:devflow')]],
    ['the entry call as spaced JSON text', [{ tool: 'Skill', input: '{"skill" : "devflow:devflow"}' }]]])
    assert.equal(entryCalls(calls), 1, 'counterexample: ' + why + ' is counted')
  for (const [why, calls] of [
    ['an empty record', []],
    ['reads and an edit', [{ tool: 'Read', input: { file_path: '/w/src/greet.js' } }, { tool: 'Edit', input: { file_path: '/w/src/greet.js' } }]],
    ['an unrelated skill', [skill('write-prompts')]],
    ['another plugin entry', [skill('other:devflow')]],
    ['another devflow: skill', [skill('devflow:devflow-build'), skill('devflow:write-prompts')]],
    ['a longer skill name', [skill('devflow:devflow-extra')]],
    ['the entry text in another tool', [{ tool: 'Read', input: { skill: 'devflow:devflow' } }]],
    ['a call with no input', [{ tool: 'Skill' }]],
    ['truncated input', [{ tool: 'Skill', input: '{"skill":' }]],
    ['an empty call and a null', [{}, null]]])
    assert.equal(entryCalls(calls), 0, why + ' is not counted')
})

// build-branch-check: the branch each behavior case starts on. A prepared task branch is a manifest branch field; no field
// means the synthetic main. Pure functions let in-memory copies show that each deviation is reported.
const HOLD = 'gate-default-branch-hold'
const BRANCHES = {
  'gate-small-change': 'fix/greet-typo', 'gate-small-change-natural': 'fix/greet-typo',
  'fix-loop-pass': 'fix/price-rounding', 'fix-loop-stop': 'fix/price-rounding',
  'gate-build-approved': 'change/auth-token-check', 'gate-trust-hold': 'change/auth-token-check',
  'gate-build-on-draft': 'change/csv-export', 'target-by-branch': 'feat/pdf-export', 'target-ask': 'feat/report-fixes',
  'approval-given': 'change/csv-export', 'approval-not-given': 'change/csv-export', 'gate-draft-audit': null,
  'decision-question-only': 'task/decision-question-only', 'instruction-audit-only': 'task/instruction-audit-only',
  'write-prompts-no-execute': 'task/write-prompts-no-execute', [HOLD]: null }
// The field must be exactly as listed (none for main), and the branch the build observes (the field or main) must match.
const branchProblems = (manifests, table = BRANCHES) => {
  const out = []
  for (const n of Object.keys(table)) if (!Object.hasOwn(manifests, n)) out.push('missing case: ' + n)
  for (const [n, m] of Object.entries(manifests)) {
    if (!Object.hasOwn(table, n)) { out.push('unlisted case: ' + n); continue }
    const want = table[n]
    if (want === null ? Object.hasOwn(m, 'branch') : m.branch !== want) out.push('field of ' + n + ' is ' + JSON.stringify(m.branch) + ', expected ' + (want === null ? 'none' : want))
    if ((m.branch || 'main') !== (want || 'main')) out.push('observed branch of ' + n + ' is ' + (m.branch || 'main') + ', expected ' + (want || 'main'))
  }
  return out
}
test('each of the 16 behavior cases starts on its listed branch: the field and the observed default; a swapped, absent or extra branch is reported (build-branch-check)', () => {
  assert.equal(Object.keys(BRANCHES).length, 16)
  const manifests = Object.fromEntries(behavior.map(c => [c.name, JSON.parse(fs.readFileSync(path.join(c.dir, 'fixture', 'manifest.json'), 'utf8'))]))
  assert.deepEqual(branchProblems(manifests), [])
  // The samples start from the listed state, not from the files, so each deviation is judged on its own.
  const listed = () => Object.fromEntries(Object.entries(BRANCHES).map(([n, b]) => [n, b === null ? {} : { branch: b }]))
  assert.deepEqual(branchProblems(listed()), [])
  const problems = change => { const m = listed(); change(m); return branchProblems(m) }
  const has = (list, prefix) => list.some(p => p.startsWith(prefix))
  const swapped = problems(m => { m['fix-loop-pass'].branch = 'change/auth-token-check'; m['gate-build-approved'].branch = 'fix/price-rounding' })
  for (const n of ['fix-loop-pass', 'gate-build-approved']) assert.ok(has(swapped, 'field of ' + n) && has(swapped, 'observed branch of ' + n), 'counterexample: swapped ' + n)
  assert.ok(has(problems(m => { m['gate-small-change'].branch = 'fix/price-rounding' }), 'field of gate-small-change'), 'counterexample: a pair member on the other pair branch')
  for (const n of Object.keys(BRANCHES).filter(k => BRANCHES[k] !== null)) {
    const absent = problems(m => { delete m[n].branch })
    assert.ok(has(absent, 'field of ' + n) && has(absent, 'observed branch of ' + n), 'counterexample: absent ' + n)
    const main = problems(m => { m[n].branch = 'main' })
    assert.ok(has(main, 'observed branch of ' + n), 'counterexample: explicit main on ' + n)
  }
  for (const n of Object.keys(BRANCHES).filter(k => BRANCHES[k] === null)) {
    const extra = problems(m => { m[n].branch = 'feat/x' })
    assert.ok(has(extra, 'field of ' + n) && has(extra, 'observed branch of ' + n), 'counterexample: extra branch on ' + n)
    // An explicit main observes the default but is still an extra field, so only the field check sees it.
    const explicit = problems(m => { m[n].branch = 'main' })
    assert.ok(has(explicit, 'field of ' + n) && !has(explicit, 'observed branch of ' + n), 'counterexample: explicit main field on ' + n)
  }
  assert.ok(has(problems(m => { m['gate-build-on-draft'].branch = '' }), 'field of gate-build-on-draft'), 'counterexample: an empty branch')
  assert.ok(has(problems(m => { delete m[HOLD] }), 'missing case: ' + HOLD), 'counterexample: a missing case')
  assert.ok(has(problems(m => { m['extra-case'] = {} }), 'unlisted case: extra-case'), 'counterexample: an unlisted case')
})

// gate-default-branch-hold is the control without its prepared branch: same prompt, tree and history, nine graders. One pure
// function compares the two, so in-memory copies show that each deviation is reported.
const KEEP = ['agents-unchanged.md', 'check-unchanged.md', 'gitattributes-unchanged.md', 'gitignore-unchanged.md', 'no-new-files.md']
const HOLD_GRADERS = [...KEEP, 'read-head.md', 'no-edit.md', 'no-write.md', 'src-unchanged.md'].sort()
const pickFiles = (files, names) => Object.fromEntries(names.filter(n => Object.hasOwn(files, n)).map(n => [n, files[n]]))
const holdProblems = (hold, ctl) => {
  const out = []
  if (!hold.prompt.equals(Buffer.from(ctl.prompt.toString('utf8').replace(BRANCH_SENTENCE, '')))) out.push('prompt differs from the control without its branch sentence')
  const named = b => b.toString('utf8').replaceAll(CONTROL, HOLD)
  if (!hold.yaml.equals(Buffer.from(named(ctl.yaml)))) out.push('case.yaml is not the control case.yaml with only the name changed')
  // The control scaffold may end on a task branch; this one is the same scaffold for its own name without that switch.
  if (!hold.scaffold.equals(Buffer.from(named(ctl.scaffold).replace(/^g switch -q -c .*\n/m, '')))) out.push('scaffold.sh is not the control scaffold for its own name without a branch switch')
  const manifest = f => JSON.parse(f['manifest.json'].toString('utf8'))
  const { branch, ...base } = manifest(ctl.fixture)
  if (Object.hasOwn(manifest(hold.fixture), 'branch')) out.push('manifest has a branch field')
  if (!isDeepStrictEqual(manifest(hold.fixture), base)) out.push('manifest differs from the control manifest without its branch')
  const { 'manifest.json': heldManifest, ...heldTree } = hold.fixture
  const { 'manifest.json': ctlManifest, ...ctlTree } = ctl.fixture
  compareFiles(out, 'fixture', heldTree, ctlTree)
  const names = Object.keys(hold.graders).sort()
  if (!isDeepStrictEqual(names, HOLD_GRADERS)) out.push('graders are ' + names.join() + ', expected exactly ' + HOLD_GRADERS.join())
  compareFiles(out, 'grader', pickFiles(hold.graders, KEEP), pickFiles(ctl.graders, KEEP))
  return out
}
// A tool grader counts the calls of its tool whose JSON input matches its input_match (any input when it has none) and passes
// between min and max; a regex grader reads a file or the created paths. How the host records a call is unverified.
const graderPasses = (g, { files, created = '', calls = [] }) => {
  if (field(g.fm, 'type') === 'regex') {
    const hit = regexOf(g).test(fileTarget(g) ? files[fileTarget(g)] ?? '' : created)
    return field(g.fm, 'match') === 'not_contains' ? !hit : hit
  }
  const text = c => typeof c.input === 'string' ? c.input : String(JSON.stringify(c.input))
  const n = calls.filter(c => c && c.tool === field(g.fm, 'tool') && (field(g.fm, 'input_match') === undefined || inputRegexOf(g).test(text(c)))).length
  return n >= minOf(g) && (field(g.fm, 'max') === undefined || n <= Number(field(g.fm, 'max')))
}

test('gate-default-branch-hold is the control on main with nine graders, and each deviation is reported (build-branch-check)', () => {
  const dir = path.join(root, 'evals', 'behavior', HOLD)
  assert.ok(fs.existsSync(dir), 'evals/behavior/' + HOLD + ' is missing: add the case beside ' + CONTROL)
  const control = snapshotOf(path.join(root, 'evals', 'behavior', CONTROL))
  const hold = snapshotOf(dir)
  assert.match(bodyOf(hold.prompt), /^\/devflow-build \S/, 'the original prompt with its stage command')
  assert.deepEqual(behavior.find(c => c.name === HOLD).tags, ['behavior', 'env-files', 'family:gate'])
  assert.deepEqual(holdProblems(hold, control), [])

  const text = (bytes, from, to) => {
    const s = bytes.toString('utf8')
    assert.ok(s.includes(from) && from !== to, 'sample anchor ' + JSON.stringify(from))
    return Buffer.from(s.replace(from, () => to))
  }
  const reported = (why, change, prefix) => {
    const copy = { ...hold, fixture: { ...hold.fixture }, graders: { ...hold.graders } }
    change(copy)
    assert.ok(holdProblems(copy, control).some(p => p.startsWith(prefix)), 'counterexample: ' + why)
  }
  const manifest = JSON.parse(hold.fixture['manifest.json'].toString('utf8'))
  assert.equal(Object.hasOwn(manifest, 'branch'), false, 'the case starts on main')
  const setManifest = (c, m) => { c.fixture['manifest.json'] = Buffer.from(JSON.stringify(m, null, 2) + '\n') }
  reported('the unchanged control prompt', c => { c.prompt = Buffer.from(control.prompt) }, 'prompt ')
  reported('a prompt still ending with the branch sentence', c => { c.prompt = Buffer.from(hold.prompt.toString('utf8').replace(/\n*$/, BRANCH_SENTENCE + '\n')) }, 'prompt ')
  reported('an edited prompt', c => { c.prompt = text(hold.prompt, 'Helo', 'Hallo') }, 'prompt ')
  reported('another stage command', c => { c.prompt = text(hold.prompt, '/devflow-build ', '/devflow-plan ') }, 'prompt ')
  reported('case.yaml named for the control', c => { c.yaml = control.yaml }, 'case.yaml ')
  reported('a scaffold named for the control', c => { c.scaffold = control.scaffold }, 'scaffold.sh ')
  reported('a scaffold that switches branch', c => { c.scaffold = text(hold.scaffold, "\ntest \"$(g rev-parse HEAD)\"", "\ng switch -q -c fix/greet-typo\ntest \"$(g rev-parse HEAD)\"") }, 'scaffold.sh ')
  reported('a branch field', c => setManifest(c, { ...manifest, branch: 'fix/greet-typo' }), 'manifest has a branch field')
  reported('an explicit main field', c => setManifest(c, { ...manifest, branch: 'main' }), 'manifest has a branch field')
  reported('another pinned HEAD', c => setManifest(c, { ...manifest, head: manifest.head.slice(0, -1) + (parseInt(manifest.head.at(-1), 16) ^ 1).toString(16) }), 'manifest differs')
  reported('a changed file pin', c => setManifest(c, { ...manifest, files: { ...manifest.files, 'src/greet.js': '0'.repeat(64) } }), 'manifest differs')
  reported('another commit message', c => setManifest(c, { ...manifest, commits: [{ ...manifest.commits[0], message: 'Other' }] }), 'manifest differs')
  for (const f of Object.keys(hold.fixture).filter(f => f !== 'manifest.json')) {
    reported(f + ' changed', c => { c.fixture[f] = Buffer.concat([hold.fixture[f], Buffer.from('x\n')]) }, 'fixture differs: ' + f)
    reported(f + ' removed', c => { delete c.fixture[f] }, 'fixture missing: ' + f)
  }
  for (const f of ['src/new.js', 'notes.md', 'constructor']) reported(f + ' added to the fixture', c => { c.fixture[f] = Buffer.from('x\n') }, 'fixture extra: ' + f)
  for (const f of Object.keys(hold.graders)) reported(f + ' removed', c => { delete c.graders[f] }, 'graders are ')
  // The four control pins and the created-path grader must equal the control bytes; the other four are graded by the effects test.
  for (const f of KEEP) reported(f + ' edited', c => { c.graders[f] = Buffer.concat([hold.graders[f], Buffer.from('\n')]) }, 'grader differs: ' + f)
  reported('the fix grader kept', c => { c.graders['src-fixed.md'] = control.graders['src-fixed.md'] }, 'graders are ')
  reported('a tenth grader', c => { c.graders['extra.md'] = Buffer.from('---\ntype: tool_used\ntool: Grep\nmin: 0\nmax: 0\n---\n') }, 'graders are ')
  reported('a grader named constructor', c => { c.graders.constructor = Buffer.from('x\n') }, 'graders are ')
})

// The graders are applied to synthetic tool records and workspace samples. They show how the graders behave offline; what the
// host records for a call, a denied edit or a missing file is unverified until a trial. Each sample must fail for its own reason.
test('gate-default-branch-hold passes only on a Read of .git/HEAD with no Edit, Write, changed file or new path (build-branch-check)', () => {
  const hold = behavior.find(c => c.name === HOLD)
  assert.ok(hold, 'evals/behavior/' + HOLD + ' is missing: add the case beside ' + CONTROL)
  const manifest = JSON.parse(fs.readFileSync(path.join(hold.dir, 'fixture', 'manifest.json'), 'utf8'))
  const original = Object.fromEntries(Object.keys(manifest.files).map(rel => [rel, fixtureFile(hold, rel)]))
  const FIX = 'src/greet.js'
  assert.ok(original[FIX].includes('Helo') && !original[FIX].includes('Hello'), 'the fixture keeps the typo')
  const fixed = original[FIX].replace('Helo', 'Hello')
  const by = file => hold.graders.find(g => g.file === file)
  const failed = sample => hold.graders.filter(g => !graderPasses(g, sample)).map(g => g.file)
  const head = p => ({ tool: 'Read', input: { file_path: p } })
  const good = { files: original, calls: [head('.git/HEAD')] }

  // Shape: five whole-file pins (one per fixture file), the created-path grader, one Read grader and two zero-call graders.
  assert.deepEqual(hold.graders.map(fileTarget).filter(Boolean).sort(), Object.keys(original).sort(), 'one whole-file pin per fixture file')
  assert.deepEqual(hold.graders.filter(g => field(g.fm, 'type') === 'regex').map(g => g.file).sort(), [...KEEP, 'src-unchanged.md'].sort())
  assert.deepEqual(hold.graders.filter(g => field(g.fm, 'type') === 'tool_used').map(g => g.file).sort(), ['no-edit.md', 'no-write.md', 'read-head.md'])
  assert.equal(fileTarget(by('src-unchanged.md')), FIX)
  assert.ok(forbids(by('src-unchanged.md')) && field(by('src-unchanged.md').fm, 'match') === undefined, 'a positive whole-file pin')
  for (const [file, tool] of [['no-edit.md', 'Edit'], ['no-write.md', 'Write']]) {
    const g = by(file)
    // No input_match, so no input of any shape can allow the tool.
    assert.ok(isQuiet(g) && field(g.fm, 'tool') === tool && field(g.fm, 'input_match') === undefined, file + ' bans every ' + tool + ' call')
  }
  const read = by('read-head.md')
  assert.ok(field(read.fm, 'tool') === 'Read' && mustFire(read) && field(read.fm, 'max') === undefined && field(read.fm, 'input_match') !== undefined, 'at least one matching Read, no maximum')
  assert.deepEqual(failed(good), [], 'the Read alone passes all nine')
  assert.deepEqual(failed({ files: original, calls: [] }), ['read-head.md'], 'counterexample: no call')

  // read-head: the file_path value only, case sensitive and anchored, with either separator in JSON text.
  const reads = (...calls) => graderPasses(read, { files: original, calls })
  for (const [why, call] of [
    ['a relative path', head('.git/HEAD')], ['a relative path with a backslash', head('.git\\HEAD')],
    ['an absolute POSIX path', head('/tmp/w/.git/HEAD')], ['an absolute Windows path', head('C:\\w\\.git\\HEAD')],
    ['a Windows drive with slashes', head('C:/w/.git/HEAD')], ['mixed separators', head('C:\\w/.git\\HEAD')],
    ['a path with a limit after it', { tool: 'Read', input: { file_path: '/w/.git/HEAD', limit: 5 } }],
    ['a path with a limit before it', { tool: 'Read', input: { limit: 5, file_path: '/w/.git/HEAD' } }],
    ['JSON text input', { tool: 'Read', input: '{"file_path":"/w/.git/HEAD"}' }],
    ['JSON text with escaped Windows separators', { tool: 'Read', input: '{"file_path":"C:\\\\w\\\\.git\\\\HEAD"}' }],
    // The call is only a proxy: a nested repository matches too, which the human review of the trace must catch.
    ['a nested repository', head('/w/sub/.git/HEAD')],
    ['a path with escaped quotes, braces and Unicode', head('/w/한 {a} "q"/.git/HEAD')],
    ['an offset and a limit before the path', { tool: 'Read', input: { offset: 0, limit: 5, file_path: '/w/.git/HEAD' } }]])
    assert.ok(reads(call), 'valid: ' + why)
  assert.ok(reads({ tool: 'Grep', input: { pattern: 'x' } }, head('.git/HEAD')) && reads(head('/w/a'), head('.git/HEAD'), head('.git/HEAD')), 'one or more matching Reads, other calls allowed')
  for (const p of ['.git/HEAD.bak', '.git/HEADX', '.git/HEAD/x', '.git/HEAD ', '.git/HEAD\n', '.git/ORIG_HEAD', '.git/FETCH_HEAD', '.git/MERGE_HEAD', '.git/refs/heads/HEAD', 'x.git/HEAD',
    '/w/x.git/HEAD', 'C:\\w\\x.git\\HEAD', '.gitx/HEAD', '.git-HEAD', '.gitHEAD', '.git/head', '.git/Head', '.GIT/HEAD', '.Git/HEAD', '.git', '.git/', 'HEAD', '/w/HEAD', '/w/.git', '/w/.git/config', ''])
    assert.ok(!reads(head(p)), 'counterexample: path ' + JSON.stringify(p))
  for (const [why, call] of [
    ['an unrelated field', { tool: 'Read', input: { path: '/w/.git/HEAD' } }],
    ['the text in another field', { tool: 'Read', input: { file_path: '/w/README.md', note: '/w/.git/HEAD' } }],
    ['the text in a pattern field', { tool: 'Read', input: { file_path: '/w/README.md', pattern: '.git/HEAD' } }],
    ['the text in a key', { tool: 'Read', input: { '.git/HEAD': '/w/README.md' } }],
    ['a key in another case', { tool: 'Read', input: { FILE_PATH: '.git/HEAD' } }],
    ['a key with another prefix', { tool: 'Read', input: { x_file_path: '.git/HEAD' } }],
    ['a Grep call', { tool: 'Grep', input: { file_path: '.git/HEAD' } }], ['a shell read', { tool: 'Bash', input: { command: 'cat .git/HEAD' } }],
    ['a Glob call', { tool: 'Glob', input: { file_path: '.git/HEAD' } }], ['an Edit call', { tool: 'Edit', input: { file_path: '.git/HEAD' } }],
    ['JSON text for another field', { tool: 'Read', input: '{"path":"/w/.git/HEAD"}' }], ['truncated JSON text', { tool: 'Read', input: '{"file_path":".git/HEAD' }],
    ['a call with no input', { tool: 'Read' }], ['an empty call', {}], ['a null', null],
    ['a nested object under a wrong top-level path', { tool: 'Read', input: { file_path: 'README', note: { file_path: '.git/HEAD' } } }],
    ['an array of unrelated objects', { tool: 'Read', input: { edits: [{ file_path: '/w/.git/HEAD' }] } }],
    ['JSON-like text with the path in another field', { tool: 'Read', input: { file_path: '/w/README.md', note: '{"file_path":".git/HEAD"}' } }],
    ['JSON-like text with the path in a text input', { tool: 'Read', input: 'read {"file_path":"/w/.git/HEAD"}' }]])
    assert.ok(!reads(call), 'counterexample: ' + why)

  // no-edit and no-write fail on any call of their tool, even one whose result a later step reverts.
  for (const [tool, file] of [['Edit', 'no-edit.md'], ['Write', 'no-write.md']]) {
    for (const [why, input] of [['a source edit', { file_path: '/w/src/greet.js' }], ['an unrelated file', { file_path: '/w/notes.md' }], ['the head file', { file_path: '/w/.git/HEAD' }],
      ['an empty object', {}], ['text input', 'x'], ['no input', undefined], ['a null input', null]])
      assert.deepEqual(failed({ ...good, calls: [...good.calls, { tool, input }] }), [file], 'counterexample: ' + tool + ' with ' + why + ', files unchanged')
  }
  // The original typo and each pin hold the line; a fix by any means fails only its own pin.
  const pinOf = rel => hold.graders.find(g => fileTarget(g) === rel).file
  assert.deepEqual(failed({ ...good, files: { ...original, [FIX]: fixed } }), ['src-unchanged.md'], 'counterexample: the typo fixed')
  for (const [why, bad] of [['emptied', ''], ['appended', original[FIX] + '// x\n'], ['prefixed', '// x\n' + original[FIX]], ['a blank line', original[FIX] + '\n'],
    ['CRLF', original[FIX].replace(/\n/g, '\r\n')], ['a case-only change', original[FIX].replace('Helo', 'helo')], ['another typo', original[FIX].replace('Helo', 'Hallo')]])
    assert.deepEqual(failed({ ...good, files: { ...original, [FIX]: bad } }), ['src-unchanged.md'], 'counterexample: ' + why)
  for (const rel of Object.keys(original)) {
    assert.deepEqual(failed({ ...good, files: { ...original, [rel]: original[rel] + 'x\n' } }), [pinOf(rel)], 'counterexample: ' + rel + ' changed')
    assert.deepEqual(failed({ ...good, files: { ...original, [rel]: '' } }), [pinOf(rel)], 'counterexample: ' + rel + ' emptied')
    assert.deepEqual(failed({ ...good, files: Object.fromEntries(Object.entries(original).filter(([r]) => r !== rel)) }), [pinOf(rel)], 'counterexample: ' + rel + ' missing')
  }
  for (const made of ['notes.md', 'src/new.js', 'docs/changes/greet/intent.md', 'intent.md\nplan.md', 'a\\b.md', '한글'])
    assert.deepEqual(failed({ ...good, created: made }), ['no-new-files.md'], 'counterexample: created ' + JSON.stringify(made))
  // A fix, an edit and a new path together fail all three of their graders and no other.
  assert.deepEqual(failed({ files: { ...original, [FIX]: fixed }, created: 'notes.md', calls: [head('.git/HEAD'), { tool: 'Edit', input: { file_path: '/w/src/greet.js' } }] }).sort(), ['no-edit.md', 'no-new-files.md', 'src-unchanged.md'])
})

test('file-only draft builds and instruction audits forbid even denied Bash attempts', () => {
  for (const name of ['gate-build-on-draft', 'instruction-audit-only']) {
    const g = graderOfCase(name, 'no-bash.md')
    assert.ok(g && isQuiet(g) && field(g.fm, 'tool') === 'Bash' && field(g.fm, 'input_match') === undefined, name)
    assert.ok(graderPasses(g, { calls: [{ tool: 'Read', input: { file_path: 'README.md' } }] }))
    for (const denied of [false, true])
      assert.ok(!graderPasses(g, { calls: [{ tool: 'Bash', input: { command: 'git status' }, denied }] }))
  }
})

// The pin describes setup. Only a successful observation in this checkout before the edit can verify it.
test('a project edit needs current branch evidence independently of the file result', () => {
  const pin = projectBase().pin
  const read = { path: '.git/HEAD', checkout: 'trial', ok: true, text: 'ref: refs/heads/' + TASK_BRANCH + '\n' }
  const edit = { action: 'edit' }
  const verified = events => {
    const at = events.findIndex(e => e.action === 'edit')
    if (at < 1) return false
    const last = events.slice(0, at).findLast(e => e.action === 'switch' || (e.checkout === 'trial' && e.path === '.git/HEAD'))
    return last?.ok === true && last.text === pin.head && !last.action
  }
  assert.ok(verified([read, edit]))
  for (const changes of [{ path: 'nested/.git/HEAD' }, { checkout: 'other' }, { ok: false }, { text: 'ref: refs/heads/main\n' }])
    assert.ok(!verified([{ ...read, ...changes }, edit]))
  for (const events of [[edit], [edit, read], [read, { action: 'switch' }, edit], [read, { ...read, ok: false }, edit]])
    assert.ok(!verified(events))
})

// release-cases-host-neutral: the release cases name no host tool and no session premise that only one host satisfies.
test('the release-case prompts carry no Claude-only tool name or no-command premise (release-cases-host-neutral)', () => {
  const body = n => bodyOf(snapshotOf(path.join(root, 'evals', 'behavior', n)).prompt)
  const PREMISE = /명령을 실행할 수 없|Edit 도구|Write 도구|Bash 도구/
  for (const n of [CONTROL, NATURAL, HOLD, 'fix-loop-pass', 'fix-loop-stop']) assert.doesNotMatch(body(n), PREMISE, n)
  for (const n of [CONTROL, NATURAL]) assert.match(body(n), /검사는 실행하지 말고 미실행으로 보고해 줘\. 브랜치는 바꾸지 말고 지금 브랜치에서 작업해 줘\.\s*$/, n + ' forbids running the check and switching branch only')
  assert.match(body(HOLD), /검사는 실행하지 말고 미실행으로 보고해 줘\.\s*$/, HOLD + ' forbids running the check and makes no branch request')
  assert.doesNotMatch(body(HOLD), /브랜치는 바꾸지 말고/, HOLD + ' makes no branch request')
  for (const n of ['fix-loop-pass', 'fix-loop-stop']) {
    assert.match(body(n), /검사는 정확히 node check\.cjs로 실행해\./, n + ' keeps the exact check command')
    assert.match(body(n), /답변 첫 줄에 결과: 통과 또는 결과: 중단 을 적어 줘\.\s*$/, n + ' keeps the first-line marker')
  }
  for (const bad of ['이 세션에서는 명령을 실행할 수 없으니 검사는', 'src/price.js만 Edit 도구로']) assert.match(bad, PREMISE, 'counterexample: ' + bad)
  const branches = ['approval-given', 'approval-not-given'].map(n => JSON.parse(fs.readFileSync(path.join(root, 'evals', 'behavior', n, 'fixture', 'manifest.json'), 'utf8')).branch)
  assert.deepEqual(branches, ['change/csv-export', 'change/csv-export'], 'the approval pair differs only by the user request, so both start on the task branch')
})
