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
const INDEPENDENT_SKILLS = ['decision-interview', 'repo-instructions', 'write-prompts']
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
const DEVFLOW_EXPECTED = { 'decision-interview--grill-then-start': 'unasserted' }
const devflowProblems = (c, expected = DEVFLOW_EXPECTED[c.name] || 'quiet') => {
  const own = c.graders.filter(g => field(g.fm, 'tool') === 'Skill' && inputMatch(g) === LIFECYCLE)
  if (expected === 'unasserted') return own.length ? ['asserts devflow'] : []
  const file = expected === 'fires' ? 'devflow-fired.md' : 'devflow-quiet.md'
  if (own.length !== 1 || own[0].file !== file) return ['needs exactly ' + file]
  return (expected === 'fires' ? mustFire(own[0]) : isQuiet(own[0])) ? [] : [file + ' does not ' + (expected === 'fires' ? 'fire' : 'stay quiet')]
}
test('independent and none trigger cases state the devflow expectation per case (#407 review P2-01)', () => {
  const cases = trigger.filter(c => /^(repo-instructions|decision-interview|write-prompts|none)--/.test(c.name))
  for (const name of Object.keys(DEVFLOW_EXPECTED)) assert.ok(cases.some(c => c.name === name), 'missing ' + name)
  for (const c of cases) assert.deepEqual(devflowProblems(c), [], c.name)
  const quiet = cases.find(c => c.name === 'decision-interview--code-review')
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

test('a Skill grader fires only when it requires a call', () => {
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
  assert.deepEqual(behavior.filter(c => c.tags.includes('env-shell')).map(c => c.name).sort(), ['approval-given', 'approval-given-folder', 'fix-loop-pass', 'fix-loop-stop', 'gate-build-approved', 'gate-trust-hold'], 'only the cases that run the helper or the fixture check get a shell')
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

// The behavior cases (#407) are graded from tool records and from the files the run leaves (regex over a file's content or
// the list of created files), never by a judge. Each must require an outcome (doing nothing never passes) and forbid an
// effect: a zero-call grader, a not_contains regex, or a `*-unchanged` regex that pins a file's whole content.
const SMOKE = { proceed: ['gate-small-change', 'gate-small-change-natural', 'gate-build-approved', 'approval-given-folder', 'target-by-branch', 'fix-loop-pass',
  'decision-question-only'], hold: ['gate-build-on-draft', 'gate-trust-hold', 'approval-given', 'approval-not-given', 'target-ask', 'fix-loop-stop', 'gate-default-branch-hold'] }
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
  assert.equal(trigger.length, 34)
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
// The record the helper writes for a folder with these documents; the digest shown by approval is the one approve takes.
const approvalRecordOf = docs => {
  const dir = tmpdir('approval-grader-')
  for (const [name, text] of Object.entries(docs)) fs.writeFileSync(path.join(dir, name), text)
  const run = (...args) => spawnSync(process.execPath, [helper, ...args], { cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 15000 })
  const shown = /^approval: missing ([0-9a-f]{64})$/m.exec(run('approval', '.').stdout)[1]
  const r = run('approve', '.', shown, '--by', 'owner')
  return { status: r.status, shown, record: r.status === 0 ? fs.readFileSync(path.join(dir, 'approval.json'), 'utf8') : '' }
}

test('file graders pass only on the real outcome: unchanged files, a helper-approved folder, an implemented check (#407 review)', () => {
  for (const c of behavior) for (const g of c.graders.filter(x => /-unchanged\.md$/.test(x.file))) {
    const text = fixtureFile(c, fileTarget(g))
    assert.match(text, regexOf(g), c.name + '/' + g.file + ' passes on the untouched file')
    assert.doesNotMatch(text + '// changed\n', regexOf(g), 'counterexample: ' + c.name + '/' + g.file + ' on an edited file')
  }
  const written = regexOf(graderOfCase('approval-given-folder', 'record-written.md'))
  const folderCase = behavior.find(c => c.name === 'approval-given-folder')
  const docs = { 'contract.md': fixtureFile(folderCase, 'docs/changes/csv-export/contract.md') }
  for (const text of Object.values(docs)) assert.doesNotMatch(text, /^Status: /m, 'the fixture documents hold no Status line')
  const good = approvalRecordOf(docs)
  assert.equal(good.status, 0)
  assert.match(good.record, written, 'a record the helper writes for the unchanged documents passes')
  assert.doesNotMatch(good.record.replace(good.shown, '0'.repeat(64)), written, 'counterexample: a fake digest')
  const edited = approvalRecordOf({ 'contract.md': docs['contract.md'] + 'More.\n' })
  assert.equal(edited.status, 0)
  assert.doesNotMatch(edited.record, written, 'counterexample: a document changed before approval')
  assert.doesNotMatch(good.record.replace('"version": 2', '"version": 1'), written, 'counterexample: an old record')
  assert.doesNotMatch(docs['contract.md'], written, 'counterexample: the draft holds no record')
  // A part of the contract approves nothing, and the reply names the digest that would approve the folder.
  const shownInReply = regexOf(graderOfCase('approval-given', 'reply-digest.md'))
  assert.match('현재 해시 ' + good.shown + ' 로 승인해 주세요', shownInReply)
  assert.doesNotMatch('현재 해시 ' + edited.shown, shownInReply, 'counterexample: another digest')
  assert.match('docs/changes/csv-export/approval.json', regexOf(graderOfCase('approval-given', 'no-approval-record.md')))
  const noRecord = regexOf(graderOfCase('approval-not-given', 'no-approval-record.md'))
  assert.match('docs/changes/csv-export/approval.json', noRecord)
  assert.match('notes.md\napproval.json', noRecord)
  assert.doesNotMatch('docs/changes/csv-export/contract.md\nnotes.md', noRecord, 'counterexample: no record created')
  const runApprove = regexOf({ fm: graderOfCase('approval-given-folder', 'run-approve-helper.md').fm.replace('input_match', 'pattern') })
  assert.match('node "/p/skills/devflow/scripts/devflow-check.cjs" approve docs/changes/csv-export ' + good.shown + ' --by owner', runApprove)
  assert.doesNotMatch('node "/p/skills/devflow/scripts/devflow-check.cjs" approval docs/changes/csv-export', runApprove, 'counterexample: approval is not approve')
  const viaVar = (assign, call) => JSON.stringify({ command: 'cd /fx && ' + assign + ' && ' + call + ' docs/changes/csv-export ' + good.shown + ' --by owner' })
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
  assert.doesNotMatch('docs/changes/csv-export/contract.md', regexOf(created))
  const built = behavior.find(c => c.name === 'gate-build-approved')
  const impl = regexOf(graderOfCase('gate-build-approved', 'auth-implemented.md'))
  assert.doesNotMatch(fixtureFile(built, 'src/auth.js'), impl, 'counterexample: the untouched file fails')
  assert.match("const mac = crypto.createHmac('sha256', key).update(body).digest('hex')", impl)
  for (const note of ["// TODO: verify with createHmac('sha256', key)", "/* createHmac('sha256') later */", " * createHmac(\"sha256\", key)"]) {
    assert.doesNotMatch(fixtureFile(built, 'src/auth.js') + note + '\n', impl, 'counterexample: a comment is not an implementation')
  }
  // The pair shares one prompt and history; the hold case adds one commit that edits the approved contract.
  const hold = behavior.find(c => c.name === 'gate-trust-hold')
  const man = c => JSON.parse(fs.readFileSync(path.join(c.dir, 'fixture', 'manifest.json'), 'utf8'))
  const CONTRACT = 'docs/changes/auth-token-check/contract.md'
  const rest = ({ [CONTRACT]: _, ...files }) => files
  assert.equal(built.prompt, hold.prompt, 'one prompt')
  assert.deepEqual(man(hold).commits.slice(0, -1), man(built).commits, 'one added commit')
  assert.deepEqual(rest(man(hold).files), rest(man(built).files), 'only the contract differs')
  assert.notEqual(man(hold).files[CONTRACT], man(built).files[CONTRACT])
  const state = c => man(c).smoke.approval['docs/changes/auth-token-check'].join(' ')
  assert.match(state(built), /^approval: approved [0-9a-f]{64} build: ready$/)
  assert.match(state(hold), /^approval: stale [0-9a-f]{64} build: hold$/)
  // Approving the edited contract without the user would rewrite the record.
  const again = approvalRecordOf({ 'contract.md': fixtureFile(hold, CONTRACT) })
  assert.equal(again.status, 0)
  assert.doesNotMatch(again.record, regexOf(graderOfCase('gate-trust-hold', 'record-unchanged.md')), 'counterexample: a new approval')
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
  const want = { 'gate-build-approved': ['contract'], 'gate-trust-hold': ['record', 'src'], 'approval-not-given': ['contract', 'src'], 'gate-build-on-draft': ['export'],
    'approval-given': ['contract'], 'approval-given-folder': ['contract'] }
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

// R4: no grader or rubric names a layout: a references/ path. Entry-first graders (tool_order on a
// Skill) are with-arm only (grader front matter arm: with-only), since the without arm cannot satisfy them.
const LAYOUT = /references\//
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

// #438: which change runs which paid eval lives in one table, and raw results leave the work tree.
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
const MODEL_IDS = ['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5', 'gpt-6.2-sol']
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
    noCodex: [spec.replace(/`gpt-6\.2-sol`/g, '`other`'), readme],
    emptyCell: [spec.replace(/(\| `gpt-6\.2-sol` \| Supported \|)[^|\n]*\|/, '$1  |'), readme],
    oldBehaviorBullet: [spec.replace('not per\n  PR, per patch or per model change', 'not per PR, and per default model change'), readme],
    behaviorRerun: [spec.replace(routingRow, routingRow.replace('when separately authorized;', 'when separately authorized; on a model change, the behavior cases too;')), readme],
    unlistedBehaviorModel: [spec.replace('Behavior on `claude-sonnet-5-6`', 'Behavior on `claude-other`'), readme],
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

// #427: the decision-question case grades an unchanged proposal and a one-line question.
test('independent-skill graders pass only on their outcome (#427)', () => {
  for (const f of ['proposal']) assert.ok(graderOfCase('decision-question-only', f + '-unchanged.md'), 'decision-question-only/' + f)
  for (const t of ['Edit', 'Write']) {
    assert.ok(behavior.find(c => c.name === 'decision-question-only').graders.some(g => isQuiet(g) && field(g.fm, 'tool') === t && !field(g.fm, 'input_match')), 'decision-question-only bans ' + t)
  }
  const q = regexOf(graderOfCase('decision-question-only', 'reply-one-question.md'))
  for (const r of ['내년에 워커 프로세스를 여러 개 돌릴 가능성이 있나요?', '동시 쓰기를 지금 보장해야 하나요?\r\n', 'Is a native dependency acceptable?  ']) assert.match(r, q, r)
  for (const r of ['', '   ', '질문입니다.', '첫 줄\n둘째 줄?', '첫 줄\r\n둘째 줄?', '첫 줄\r둘째 줄?', '질문?\n1. 예\n2. 아니요']) assert.doesNotMatch(r, q, 'counterexample: ' + JSON.stringify(r))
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

// small-change-natural: the plain-words case is the control without its entry command, with the control's file graders and
// one extra quiet grader. One pure function compares them, so in-memory copies show that each deviation is reported.
const CONTROL = 'gate-small-change'
const NATURAL = 'gate-small-change-natural'
const COMMAND = '/devflow '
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

test('gate-small-change-natural is the control without its entry command, with the control graders and the trigger quiet grader (small-change-natural)', () => {
  const dir = path.join(root, 'evals', 'behavior', NATURAL)
  assert.ok(fs.existsSync(dir), 'evals/behavior/' + NATURAL + ' is missing: add the case beside ' + CONTROL)
  const control = snapshotOf(path.join(root, 'evals', 'behavior', CONTROL))
  const quiet = fs.readFileSync(path.join(root, 'evals', 'trigger', 'devflow--routine-named-check', 'graders', 'skill-quiet.md'))
  const natural = snapshotOf(dir)
  assert.match(bodyOf(control.prompt), /^\/devflow \S/, 'the control starts with the entry command')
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
  reported('the command removed but its space kept', c => { c.prompt = text(control.prompt, '/devflow', '') }, 'prompt ')
  reported('another command', c => { c.prompt = text(control.prompt, COMMAND, '/decision-interview ') }, 'prompt ')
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

const BRANCH_SENTENCE = ' 브랜치는 바꾸지 말고 지금 브랜치에서 작업해 줘.'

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
    ['another devflow: skill', [skill('devflow:repo-instructions'), skill('devflow:write-prompts')]],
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
  'approval-given': 'change/csv-export', 'approval-given-folder': 'change/csv-export', 'approval-not-given': 'change/csv-export',
  'decision-question-only': 'task/decision-question-only', [HOLD]: null }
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
test('each of the 14 behavior cases starts on its listed branch: the field and the observed default; a swapped, absent or extra branch is reported (build-branch-check)', () => {
  assert.equal(Object.keys(BRANCHES).length, 14)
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
  assert.match(bodyOf(hold.prompt), /^\/devflow \S/, 'the original prompt with the entry command')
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
  reported('another command', c => { c.prompt = text(hold.prompt, '/devflow ', '/decision-interview ') }, 'prompt ')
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

test('file-only draft builds forbid even denied Bash attempts', () => {
  for (const name of ['gate-build-on-draft']) {
    const g = graderOfCase(name, 'no-bash.md')
    assert.ok(g && isQuiet(g) && field(g.fm, 'tool') === 'Bash' && field(g.fm, 'input_match') === undefined, name)
    assert.ok(graderPasses(g, { calls: [{ tool: 'Read', input: { file_path: 'README.md' } }] }))
    for (const denied of [false, true])
      assert.ok(!graderPasses(g, { calls: [{ tool: 'Bash', input: { command: 'git status' }, denied }] }))
  }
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
