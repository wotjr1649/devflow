'use strict'
// Independent skills ship with the plugin but stay outside the lifecycle (docs/design/current-decisions.md, Independent skills):
// the lifecycle never names them and they never mention devflow or each other, so either side can change without the other
// (#124, #325).
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const root = path.join(__dirname, '..')
const INDEPENDENT = ['agent-instruction-design', 'decision-interview', 'write-prompts']
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8')
const files = dir => fs.readdirSync(path.join(root, dir), { recursive: true })
  .map(f => path.join(dir, f)).filter(f => f.endsWith('.md'))

test('every skill names itself after its folder', () => {
  for (const name of fs.readdirSync(path.join(root, 'skills'))) {
    const front = read(`skills/${name}/SKILL.md`).split('---')[1]
    assert.match(front, new RegExp(`^name: ${name}$`, 'm'), name)
    assert.match(front, /^description: \S/m, name)
  }
})

test('independent skills ship as SKILL.md and agents/openai.yaml without mentioning devflow or each other', () => {
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills')).sort(), [...['devflow', 'devflow-build', 'devflow-deploy', 'devflow-design', 'devflow-maintain', 'devflow-plan', 'devflow-resume', 'devflow-test'], ...INDEPENDENT].sort())
  for (const name of INDEPENDENT) {
    const entries = fs.readdirSync(path.join(root, 'skills', name), { recursive: true }).map(f => f.replace(/\\/g, '/'))
    assert.deepEqual(entries.sort(), ['SKILL.md', 'agents', 'agents/openai.yaml'], name)
    for (const rel of [`skills/${name}/SKILL.md`, `skills/${name}/agents/openai.yaml`]) {
      const text = read(rel)
      assert.doesNotMatch(text, /devflow|\.devflow\.json|\.\.\//i, rel)
      for (const other of INDEPENDENT.filter(n => n !== name)) assert.ok(!text.includes(other), `${rel} names ${other}`)
    }
    assert.match(read(`skills/${name}/agents/openai.yaml`), /^policy:\n  allow_implicit_invocation: true$/m, `${name}: openai.yaml policy`)
  }
})

test('the lifecycle references and specs do not name the independent skills', () => {
  const lifecycle = [...files('docs/specs'), ...['devflow', 'devflow-build', 'devflow-deploy', 'devflow-design', 'devflow-maintain', 'devflow-plan', 'devflow-resume', 'devflow-test'].flatMap(d => files(`skills/${d}`))]
  for (const rel of lifecycle)
    for (const name of INDEPENDENT) assert.ok(!read(rel).includes(name), `${rel} names ${name}`)
})

// Structure rules of docs/specs/documents.md (Skill descriptions, Skill references, Size budgets) and the values
// shared between the specs and the devflow skill. Each test ends with a counterexample the check must reject.
const SKILL = 'skills/devflow'
const REFS = `${SKILL}/references`
const DESIGN = 'skills/devflow-design'
// The seven stage skills (#348): explicit-only skills the entry links and reads by path. Delegation stays the entry's reference.
const STAGES = ['plan', 'design', 'build', 'test', 'deploy', 'maintain', 'resume']
const proc = n => n === 'delegation' ? `${REFS}/delegation.md` : `skills/devflow-${n}/SKILL.md`
// Fixed lists, so a moved or missing file fails instead of dropping out of every check that loops over them.
const refNames = () => [...STAGES, 'delegation']
const skillFiles = () => [`${SKILL}/SKILL.md`, ...refNames().map(proc)]
// Spec R2: the stage header, exactly; body() is the procedure below it, byte for byte the former reference.
const GUARD = 'When this stage runs and the devflow skill is not loaded in this session, invoke it before any other tool ' +
  'call, unless a delegation brief named this file; its safety rules govern this stage.'
const stageHead = text => /^---\nname: (devflow-[a-z]+)\ndescription: "[^"\n]+"\ndisable-model-invocation: true\n---\n\n([^\n]*)\n\n/.exec(text)
const body = n => {
  const text = read(proc(n))
  if (n === 'delegation') return text
  const m = stageHead(text)
  assert.ok(m && m[1] === `devflow-${n}` && m[2] === GUARD, `${proc(n)}: frontmatter or guard`)
  return text.slice(m[0].length)
}
const lines = text => text.split('\n')
// Markdown link targets: the part inside (...) of [text](...), without title text.
const linkTargets = text => [...text.matchAll(/\]\(([^)\s]+)[^)]*\)/g)].map(m => m[1])
const refLinks = text => linkTargets(text).filter(t => /(^|\/)references\//.test(t)).map(t => t.split('#')[0])
const descriptionOf = text => text.split('---')[1].match(/^description: (.*)$/m)[1]
const tokens = text => text.length / 4
// A sentence ends at ".", "!" or "?" followed by a space or the end; a dot inside a name such as AGENTS.md does not end one.
const sentencesOf = d => d.split(/(?<=[.!?])(?:\s+|$)/).filter(s => s.trim() !== '')
const sentenceCount = d => sentencesOf(d).length
// An unquoted ": " breaks a YAML plain scalar; backtick spans are not scanned and a quoted value is a different scalar.
const plainColon = d => !/^["']/.test(d) && /: /.test(d.replace(/`[^`]*`/g, ''))
const doneWhenOk = text => {
  const ls = lines(text)
  const i = ls.findIndex(l => l.startsWith('# '))
  const next = ls.slice(i + 1).find(l => l.trim() !== '')
  return i >= 0 && next !== undefined && next.startsWith('Done when')
}
const contentsOk = text => {
  const ls = lines(text)
  return ls.length <= 100 || ls.slice(0, 12).some(l => l.startsWith('Contents'))
}
const isReferenceOrAgentsLink = t => /^(\.\/)?[\w-]+\.md(#|$)/.test(t) || /(^|\/)references\//.test(t) || /(^|\/)agents\//.test(t)

test('devflow: SKILL.md links the seven stage skills and Delegation, each to a file; only references/delegation.md sits beside it (#348)', () => {
  const router = read(`${SKILL}/SKILL.md`)
  const expected = [...STAGES.map(x => `../devflow-${x}/SKILL.md`), 'references/delegation.md'].sort()
  const linkSet = text => [...new Set(linkTargets(text).map(t => t.split('#')[0]))].sort()
  assert.deepEqual(linkSet(router), expected)
  for (const t of expected) assert.ok(fs.existsSync(path.join(root, SKILL, t)), `SKILL.md links ${t}, which does not exist`)
  assert.deepEqual(fs.readdirSync(path.join(root, SKILL)).sort(), ['SKILL.md', 'references'])
  assert.deepEqual(fs.readdirSync(path.join(root, REFS)), ['delegation.md'])
  // #348 owner, 2026-12-08: the first R10 run read "run only on the user's command" as a limit on the stage itself, and a
  // stage command as an assignment.
  assert.ok(router.includes('Read the linked stage file whenever its stage applies; never invoke it as a skill. A user who runs it ' +
    'as a command assigns no change by that alone, and these rules still apply. If it is missing, HOLD before any stage effect.'), 'spec R3 sentence')
  assert.doesNotMatch(router, /run only on the user's command/, 'counterexample: the wording the first run misread')
  assert.notDeepEqual(linkSet(router.replace('../devflow-test/SKILL.md', '../devflow-gone/SKILL.md')), expected, 'counterexample')
  assert.match(descriptionOf(router), /PR, merge or deployment readiness/)
  assert.match(router, /\]\(\.\.\/devflow-deploy\/SKILL\.md\) PR, merge or deployment readiness \(read-only; only here\)/,
    'T12: all read-only readiness checks use Deploy')
})

// Spec R2: a stage skill is SKILL.md under the exact header plus agents/openai.yaml (Design also assets/); nothing in it runs at
// invocation (dynamic context) or substitutes arguments, and Codex never picks it implicitly.
test('stage skills: exact header and guard, explicit-only on both hosts, nothing that runs at invocation (#348)', () => {
  for (const n of STAGES) {
    const dir = `skills/devflow-${n}`
    const entries = fs.readdirSync(path.join(root, dir)).sort()
    assert.deepEqual(entries, n === 'design' ? ['SKILL.md', 'agents', 'assets'] : ['SKILL.md', 'agents'], dir)
    assert.deepEqual(fs.readdirSync(path.join(root, dir, 'agents')), ['openai.yaml'], dir)
    assert.ok(body(n).startsWith(`# ${n[0].toUpperCase()}${n.slice(1)}\n`), `${dir}: the procedure follows the header`)
    const text = read(proc(n))
    assert.doesNotMatch(text, /!`|\$ARGUMENTS/, dir)
    assert.match(read(`${dir}/agents/openai.yaml`), /^interface:\n  display_name: "[^"\n]+"\n  short_description: "[^"\n]+"\npolicy:\n  allow_implicit_invocation: false\n$/, dir)
  }
  const good = read(proc('build'))
  assert.ok(stageHead(good), 'the real header matches')
  assert.ok(!stageHead(good.replace('disable-model-invocation: true\n', 'disable-model-invocation: true\nallowed-tools: Bash\n')), 'counterexample: an extra key')
  assert.ok(!stageHead(good.replace('disable-model-invocation: true\n', '')), 'counterexample: model-invocable')
  assert.notEqual(stageHead(good.replace(GUARD, 'Invoke the devflow skill.'))[2], GUARD, 'counterexample: another guard')
  assert.match('Run !`git status` first.', /!`|\$ARGUMENTS/, 'counterexample: dynamic context')
})

test('devflow retains the tracked start, acceptance evidence and publication protections', () => {
  const skill = read('skills/devflow/SKILL.md')
  const plan = body('plan')
  const build = body('build')
  const test = body('test')
  const delivery = body('deploy')
  assert.match(skill, /\]\(\.\.\/devflow-resume\/SKILL\.md\)[^\n]*ready handoff[^\n]*Resume first[^\n]*only approved edits/)
  assert.match(skill, /Reuse a proven success[^\n]*command, assertions, inputs and conditions match/)
  assert.match(skill, /authorized checks[^\n]*affected or unproven[^\n]*verbatim, each alone/)
  assert.match(plan, /match the Issue scope, pass the baseline, check the checkout, BASE and all active use/)
  assert.match(build, /Leaving Build moves `task` current past total/)
  assert.match(delivery, /Before a retry, prove the earlier attempt exited and that it had no effect or the write is idempotent\./)
  assert.match(build, /Direct runs or targeted tests prove criteria; other criteria stay open/)
  assert.match(build, /Log the command, revision, scope, exit status, hashes and conditions/)
  assert.match(build, /Edit an assigned revision only with approval/)
  assert.match(body('delegation'), /dependency and test changes need approval/)
  const brief = test.match(/\n## Review\n(Brief independent read-only reviewers[^\n]*?no verdict)\./)
  assert.ok(brief, 'the Review section opens with the reviewer brief, which gives no verdict')
  for (const t of ['M1-M3 verifiers', 'criteria', 'command', 'worktree', 'branch', 'BASE', 'head', 'diff', 'attempts', 'dirty and ignored inputs', 'contracts'])
    assert.ok(brief[1].includes(t), `the reviewer brief lacks ${t}`)
  assert.match(delivery, /Publish only reviewed, secret-free summaries; omit raw prompts, logs and private paths/)
})

test('devflow stage references carry the adopted stage practices (#319)', () => {
  const ref = n => body(n)
  const clarify = ref('plan').split('\n## Clarify\n')[1]
  assert.match(clarify, /^Ask the user's unresolved decisions: /)
  assert.match(clarify, /dependent ones one at a time/)
  assert.match(clarify, /independent ones together in one prompt, since a host question form can carry several/)
  assert.match(clarify, /unless the user asked to be interviewed or for one question at a time/)
  assert.match(clarify, /Explain what each changes\./)
  assert.match(ref('plan'), /State nonblocking assumptions; never assume away required decisions/)
  assert.match(ref('design'), /compare viable alternatives with trade-offs and a recommendation/)
  assert.ok(ref('design').includes('Before approval, reconcile intent, spec and plan with owning contracts; ' +
    'tell proposed contract changes from unresolved contradictions.'))
  assert.match(ref('build'), /Read the whole approved plan before build; report material conflicts together\./)
  assert.match(ref('design'), /Approved artifact edits hold dependent work until reapproved; renew affected audits\./)
  assert.match(ref('build'), /New regression assertions must detect the original defect\./)
  assert.match(ref('test'), /Report applicable evals, outcomes and unrun reasons\./)
  assert.match(ref('test'), /REVIEW\.md when present: pinned base in Git, approved snapshot otherwise; review its proposed edits separately/)
  assert.match(ref('maintain'), /Bind signals to affected revisions\/artifacts; separate observation from diagnosis; propose or reuse a linked intent\./)
  assert.match(ref('maintain'), /Prefer test\/lint lessons, else the owning rule or note; remove only redundant non-safety instructions\./)
})

test('stage skills carry the #338 recommended practices, with their reason and sources (#338)', () => {
  const section = (text, name) => (text.split(`\n## ${name}\n`)[1] || '').split('\n## ')[0]
  const findings = section(body('test'), 'Findings')
  for (const s of ['Check each finding against the code before acting on it.',
    'Then fix it, refute it with evidence the reviewer can read, or defer it with a reason (a follow-up Issue only when the user decides the ' +
      'deferral), and record that outcome with the review evidence: the PR body, ledger note or local evidence.',
    'Take a dispute about criteria, trust or data to the user instead of settling it.',
    'Reopen a settled finding only on new evidence.']) assert.ok(findings.includes(s), s)
  const sameContext = "A review made in the author's context, the lead's own review in any mode or an agent forked with the author's " +
    'conversation, is same-context: label it so; it never counts as the independent review.'
  assert.ok(section(body('test'), 'Review').includes(sameContext))
  assert.ok(section(read('docs/specs/orchestration.md'), 'Review').replace(/\s+/g, ' ').includes("A review in the author's context, the lead's own review in any " +
    'mode or an agent forked with the author\'s conversation, is same-context'), 'the owning contract defines it too')
  assert.ok(section(body('deploy'), 'Readiness').includes('A same-context review holds readiness until an independent review exists.'))
  assert.ok(section(body('build'), 'Build and verify').includes('New regression assertions must detect the original defect. For a ' +
    'defect, run the reproduction test and record its failure before the fix, then make it pass without editing the test, ' +
    'unless recorded evidence shows the test itself is wrong; the review then checks that evidence.'))
  const stages = ['plan', 'design', 'build', 'test', 'deploy', 'maintain', 'resume'].map(body).join('\n')
  for (const [s, n] of [['same-context', 2], ['Check each finding', 1], ['record its failure before the fix', 1]])
    assert.equal(stages.split(s).length - 1, n, s)
  assert.ok(read('docs/specs/hooks.md').includes('Stop does not read `stop_hook_active`: the ledger\'s per-task continue count ' +
    'bounds the continuation'))
  const decisions = section(read('docs/design/current-decisions.md'), 'Stage practices')
  assert.ok(decisions.includes('**#338, recommended items.**'))
  assert.match(decisions, /From #338: reading `stop_hook_active` in Stop/)
  assert.match(decisions, /behavior evals resume \(for\n#338's conditional items\)/)
  const sources = read('SOURCES.md')
  for (const s of ['skills/receiving-code-review/SKILL.md', 'skills/egm-resolve/SKILL.md', 'openai/skills/egm-in-chat/SKILL.md'])
    assert.ok(sources.includes(s), s)
})

test('stage skills and templates carry the #338 suggested practices, with their reason and sources (#338)', () => {
  const section = (text, name) => (text.split(`\n## ${name}\n`)[1] || '').split('\n## ')[0]
  const pins = [
    ['plan', 'Clarify', "Read the repository and its records for technical facts before asking, and ask only about decisions that change what is built. Take business rules and product constraints from the user or an approved intent or spec, not from code."],
    ['design', 'Design and plan', "Then check the plan against the spec: each rule and criterion has a task and an assertion, names agree across tasks, and the plan gives interfaces and assertions, not code bodies."],
    ['design', 'Design and plan', "Before designing new code, search the repository and its installed dependencies for an existing helper, pattern or tool, and record what is reused or why not."],
    ['test', 'Review', "Compare the diff with the plan's files and contracts; a change outside them is a finding."],
    ['test', 'Review', "Give each finding its file and line and a failure scenario (input, state, outcome), checked against callers and tests; merge repeats, and label a finding that lacks them uncertain instead of dropping it."],
    ['deploy', 'Ship', "A deployment also names an observation window, the signals it watches and their normal values; a regression in that window goes to Maintain."],
    ['maintain', 'Learn', "Cite each claim to its record (path:line, or a command and its output); a claim without one is a hypothesis. Redact secrets and private data in quoted records."],
  ]
  const stages = ['plan', 'design', 'build', 'test', 'deploy', 'maintain', 'resume'].map(body).join('\n')
  for (const [stage, name, s] of pins) {
    assert.ok(section(body(stage), name).includes(s), s)
    assert.equal(stages.split(s).length - 1, 1, `once: ${s}`)
  }
  const spec = read(`${DESIGN}/assets/spec.md`)
  assert.ok(spec.includes('| Criterion | Test | Input | Expected | Must not |'))
  assert.ok(spec.includes('| <the side effect it must not cause, or none> |'))
  assert.ok(spec.includes('<Each criterion names an observable result; a word such as "correctly" or "securely" names the check that shows it.>'))
  assert.ok(read(`${DESIGN}/assets/plan.md`).includes('<What could go wrong, how the plan limits it, and how to undo the change; name effects that cannot be undone.>'))
  const decisions = section(read('docs/design/current-decisions.md'), 'Stage practices')
  assert.ok(decisions.includes('**#338, suggested items.**'))
  assert.match(decisions, /From the #338 suggested items: a fixed five-pass plan/)
  for (const s of ['a confidence threshold that drops findings', 'an external search step', 'a monitoring loop in devflow', 'a priority field per criterion'])
    assert.ok(decisions.replace(/\s+/g, ' ').includes(s), s)
  const sources = read('SOURCES.md')
  for (const s of ['skills/intent-driven-development/SKILL.md', 'skills/search-first/SKILL.md', 'skills/change-impact/SKILL.md',
    'skills/canary-watch/SKILL.md', 'agents/code-reviewer.md', 'skills/writing-plans/SKILL.md', 'skills/diagnosing-superpowers/SKILL.md'])
    assert.ok(sources.includes(s), s)
})

test('no old stage alias code, warning or description remains (#333)', () => {
  const files = ['bin/devflow-state', 'README.md', ...['hooks', 'skills', 'docs/specs', 'docs/design', 'docs/research'].flatMap(dir =>
    fs.readdirSync(path.join(root, dir), { recursive: true }).map(f => `${dir}/${f.replaceAll('\\', '/')}`).filter(f => /\.(c?js|md)$/.test(f)))]
  for (const file of files) {
    const text = read(file)
    for (const pattern of [/OLD_STAGES|CHANGE_STAGE_ALIASES|stageAlias/, /until #333/i, /old stage name/, /old or unknown/])
      assert.doesNotMatch(text, pattern, `${file}: ${pattern}`)
  }
})

test('Deploy refreshes and verifies protected PR ancestry before readiness or merge', () => {
  const delivery = body('deploy')
  const refresh = delivery.match(/`pr-ci`: before marking ready or merging, refresh ([^\n]*?)\./)
  assert.ok(refresh, 'pr-ci refreshes hosted state before ready or merge')
  for (const t of ['hosted base', 'head', 'merge result', 'protected heads', 'rules', 'CI', 'approvals', 'threads'])
    assert.ok(refresh[1].includes(t), `the pr-ci refresh lacks ${t}`)
  assert.match(delivery, /Run `merge-impact` for protected PRs\. HOLD unless ready\./)
  assert.match(delivery, /Pin the head\. Use the approved method only\./)
  assert.match(delivery, /^# Deploy\n\nDone when [^\n]*read back[^\n]*\n[\s\S]*\n## Cleanup\n(?:\d+\. [^\n]+\n)+$/)
})

test('devflow: a reference links no other reference and no agents/ file', () => {
  for (const n of refNames())
    assert.deepEqual(linkTargets(body(n)).filter(isReferenceOrAgentsLink), [], `${n} links a reference or agents/`)
  assert.ok(['other.md', 'references/x.md', '../agents/a.yaml', 'b.md#c'].every(isReferenceOrAgentsLink), 'counterexample')
  assert.ok(!['#anchor', 'https://example.com/a.md'].some(isReferenceOrAgentsLink), 'allowed targets')
})

// The skill works from its own folder (#138): every local link resolves inside skills/devflow, and no sentence cites a
// plugin spec by file name. The user's own docs/design/current-decisions.md is a project path, not a plugin file. The
// card's bin/devflow-state is a runtime part named in prose, not a link. Role text lives in the skill's Delegation reference
// (#157), and the plugin ships no agent definitions (#159).
const SPEC_NAME = /\b(lifecycle|orchestration|ledger|issues|repository|documents|eval|hooks|credentials|host-facts|sources|overview)\.md\b/
const localTargets = text => [
  ...[...text.matchAll(/\]\(\s*<([^>]*)>/g)].map(m => m[1]),
  ...linkTargets(text).filter(t => !t.startsWith('<')),
  ...[...text.matchAll(/^\s*\[[^\]]+\]:\s*<?([^\s>]+)/gm)].map(m => m[1]),
// A URL scheme has two or more letters; a drive letter (C:) or file: is a local path and is checked.
].filter(t => !(/^[a-z][a-z+.-]+:/i.test(t) && !/^file:/i.test(t)) && !t.startsWith('#'))
// A skill file links inside its own skill folder; the entry's SKILL.md also links the seven stage files (#348).
const escapes = (rel, target) => {
  let t
  try { t = decodeURIComponent(target.split('#')[0]) } catch { return true }
  if (t.includes('\\')) return true
  const abs = path.resolve(path.dirname(path.join(root, rel)), t)
  if (rel === `${SKILL}/SKILL.md` && STAGES.some(x => t === `../devflow-${x}/SKILL.md`)) return !fs.existsSync(abs)
  return !abs.startsWith(path.join(root, ...rel.split('/').slice(0, 2)) + path.sep) || !fs.existsSync(abs)
}

test('devflow: every local link stays inside its skill folder, except the entry\'s stage links, and no text cites a plugin spec by name', () => {
  for (const rel of skillFiles()) {
    const text = read(rel)
    for (const t of localTargets(text)) assert.ok(!escapes(rel, t), `${rel} links ${t} outside the skill or to nothing`)
    assert.doesNotMatch(text, SPEC_NAME, `${rel} cites a plugin spec`)
  }
  const from = `${SKILL}/SKILL.md`
  const bad = ['../../docs/specs/lifecycle.md', 'references\\plan.md', 'references/gone.md', '%2E%2E/%2E%2E/README.md',
    'C:\\repo\\agents\\reviewer.md', 'C:/repo/agents/reviewer.md', 'file:///repo/agents/reviewer.md']
  assert.deepEqual(localTargets('[w](C:/x.md) [f](file:///x.md) [u](https://e.org)'), ['C:/x.md', 'file:///x.md'])
  for (const t of bad) assert.ok(escapes(from, t), `counterexample: ${t}`)
  assert.deepEqual(localTargets('[a](<../x.md>) [c](https://e.org/z.md) [d](#e)\n[b]: ../y.md'), ['../x.md', '../y.md'])
  assert.ok(!escapes(from, 'references/delegation.md#start'), 'a reference with an anchor is inside')
  assert.ok(!escapes(from, '../devflow-build/SKILL.md#going-back'), 'the entry links a stage file')
  assert.ok(escapes(from, '../devflow-gone/SKILL.md'), 'counterexample: a missing stage')
  assert.ok(escapes(proc('build'), '../devflow-plan/SKILL.md'), 'counterexample: a stage links a sibling')
  assert.ok(escapes(proc('build'), '../devflow/references/delegation.md'), 'counterexample: a stage links into the entry')
  assert.match('see lifecycle.md', SPEC_NAME, 'counterexample: prose citation')
  assert.doesNotMatch("the project's docs/design/current-decisions.md", SPEC_NAME, 'a project path is allowed')
})

test('devflow: a reference opens with "Done when" and a long one has Contents in its first 12 lines', () => {
  for (const n of refNames()) {
    const text = body(n)
    assert.ok(doneWhenOk(text), `${n}: the first line after the title must start with "Done when"`)
    assert.ok(contentsOk(text), `${n}: over 100 lines needs a "Contents" line within the first 12`)
  }
  assert.ok(!doneWhenOk('# T\n\nIntro\n'), 'counterexample: no Done when')
  assert.ok(!contentsOk('# T\n' + 'x\n'.repeat(120)), 'counterexample: no Contents')
})

test('size budgets: the project AGENTS.md stays about one page (under 1,200 tokens, characters / 4)', () => {
  assert.ok(tokens(read('AGENTS.md')) < 1200, 'AGENTS.md is over 1,200 tokens (characters / 4)')
})

test('size budgets: SKILL.md under 500 lines; SKILL.md, references and specs under 5,000 tokens (characters / 4)', () => {
  assert.ok(lines(read(`${SKILL}/SKILL.md`)).length < 500, 'SKILL.md has 500 lines or more')
  for (const rel of [...skillFiles(), ...files('docs/specs')])
    assert.ok(tokens(read(rel)) < 5000, `${rel} is over 5,000 tokens (characters / 4)`)
  assert.ok(tokens('x'.repeat(20000)) >= 5000, 'counterexample')
})

// What then when (docs/specs/documents.md, Skill descriptions). Structural only: exactly two sentences, the first opening
// with a third-person action verb from this list and the second starting "Use when". Whether the scope is right is for
// review and the trigger eval. Add a verb here when a new description needs it.
const OPENING_VERBS = ['Asks', 'Audits', 'Builds', 'Designs', 'Diagnoses', 'Guides', 'Plans', 'Resumes', 'Reviews', 'Ships', 'Writes']
const whatThenWhen = d => {
  const s = sentencesOf(d.replace(/^"|"$/g, ''))
  return s.length === 2 && OPENING_VERBS.includes(s[0].split(/[\s,]/)[0]) && !/Use when/.test(s[0]) && s[1].startsWith('Use when ')
}

test('skill descriptions: at most two sentences, no second person, what then when; devflow names no independent skill; no plain scalar has ": "', () => {
  for (const name of fs.readdirSync(path.join(root, 'skills'))) {
    const d = descriptionOf(read(`skills/${name}/SKILL.md`))
    assert.ok(sentenceCount(d) <= 2, `${name} description has ${sentenceCount(d)} sentences`)
    assert.doesNotMatch(d, /\byou(r)?\b/i, `${name} description addresses the reader`)
    assert.ok(whatThenWhen(d), `${name} description must say what it does, then "Use when"`)
    assert.ok(!plainColon(d), `${name}: unquoted ": " in description`)
  }
  const d = descriptionOf(read(`${SKILL}/SKILL.md`))
  for (const name of INDEPENDENT) assert.ok(!d.includes(name), `devflow description names ${name}`)
  assert.equal(sentenceCount('A. B. C.'), 3, 'counterexample: sentences')
  assert.equal(sentenceCount('Writes prompts. Use when asked! Ignores scope! Emits secrets!'), 4, 'counterexample: ! and ? end sentences')
  assert.equal(sentenceCount('Designs AGENTS.md files. Use when x.'), 2, 'a dotted file name does not end a sentence')
  assert.ok(!whatThenWhen('This is a banana. Use when anything happens.'), 'counterexample: a word ending in s is not a verb')
  assert.ok(!whatThenWhen('Writes prompts. Use when asked! Ignores scope! Emits secrets!'), 'counterexample: extra sentences')
  assert.ok(!whatThenWhen('Use when the user asks you to ask. Also use for x.'), 'counterexample: when first')
  assert.ok(!whatThenWhen('Write prompts. Use when x.'), 'counterexample: imperative')
  assert.ok(whatThenWhen('Designs AGENTS.md files. Use when x.'), 'a dotted file name inside the first sentence is fine')
  assert.ok(plainColon('Does x: and y.'), 'counterexample: colon')
  assert.ok(!plainColon('Does `x: y` well.'), 'a colon inside backticks is fine')
})

// #324: the description says what the skill does first, in the third person, with its essential exclusions in that first
// sentence, so a host that shortens descriptions keeps them; the first sentence covers local and Git-free work, not only tracked work.
const firstSentence = d => d.split('. ')[0]
const whatFirst = d => /^[A-Z][a-z]+s\b/.test(d) && !/^(Skips?|Uses?)\b/.test(d) && !/\byou(r)?\b/i.test(d)
const coversLocal = d => /\blocal\b/.test(firstSentence(d)) && /\bGit-free\b/.test(firstSentence(d))
const EXCLUSIONS = ['routine unassigned fixes with named checks', 'instruction edits', 'the user says have no .devflow.json']
test('devflow description says what it does first, in the third person, with early exclusions and its triggers (#324)', () => {
  const d = descriptionOf(read(`${SKILL}/SKILL.md`)).replace(/^"|"$/g, '')
  assert.ok(whatFirst(d), 'the description must open with a third-person verb saying what the skill does')
  assert.ok(coversLocal(d), 'the first sentence must cover local and Git-free work, not only tracked work')
  for (const t of EXCLUSIONS) assert.ok(firstSentence(d).includes(t), `the first sentence lacks the exclusion "${t}"`)
  assert.ok(d.indexOf('except routine') < 100, 'exclusions start within the first 100 characters')
  for (const t of ['Use when the user assigns a change', 'Issues', 'design', 'shared contracts', 'handoff/resume', 'approvals', 'status',
    'independent review', 'repeat failures', 'incidents', 'cleanup'])
    assert.ok(d.slice(firstSentence(d).length).includes(t), `the trigger sentence lost "${t}"`)
  for (const bad of ['Skip routine fixes. Use when x.', 'Use when x.', 'Helps you plan.']) assert.ok(!whatFirst(bad), `counterexample: ${bad}`)
  assert.ok(!coversLocal('Runs tracked development work. Use when x.'), 'counterexample: a tracked-only lead')
})

// #324: the Terms line defines each term the references share rather than naming it, so a reference read alone resolves it.
const ACRONYMS = new Set(['CI', 'PR', 'PRs', 'ID', 'SHA', 'REVIEW'])
const DEFINITIONS = {
  M0: /\bM0 lead implements alone \(read-only helpers allowed\), simple, no trust or contract change;/,
  M1: /\bM1 default, lead builds, checks and reviews;/,
  M2: /\bM2 one worker, large or unattended work;/,
  M3: /\bM3 workers on fixed contracts and disjoint writes, parallel or serial\./,
  HOLD: /\bHOLD: stop dependent work and report why; also an audit verdict\./,
  READY: /\bREADY: an independent audit's verdict the user binds to current approved inputs\./,
  BASE: /\bBASE: the commit recorded before delegation or review \(ledger `base`\); without Git, artifact hashes\./,
  Card: /\bCard: the session-start resume card of an Issue branch\./,
  Tool: /\bTool: the `devflow-state` command on the card's last `Tool:` line\./,
  Ledger: /\bLedger: the Issue's private progress file\./,
}
const capsTerms = text => [...text.replace(/`[^`\n]*`/g, '').matchAll(/\bM\d\b|\b[A-Z][A-Z_]+s?\b/g)].map(m => m[0])
const definedIn = terms => t => ACRONYMS.has(t) || (DEFINITIONS[t] ? DEFINITIONS[t].test(terms) : false)
test('SKILL.md defines the terms the references share and names the stored stage values (#324, #331)', () => {
  const skill = read(`${SKILL}/SKILL.md`)
  const terms = lines(skill).find(l => l.startsWith('Terms: '))
  assert.ok(terms, 'SKILL.md has a Terms line')
  assert.ok(skill.indexOf(terms) < skill.indexOf('](../devflow-'), 'the Terms line precedes the stage links')
  const defined = definedIn(terms)
  for (const t of Object.keys(DEFINITIONS)) assert.ok(defined(t), `the Terms line does not define ${t}`)
  assert.match(skill, /Playbook stages \(stored by lowercase name, then `done`\)/)
  for (const n of refNames())
    for (const t of capsTerms(body(n))) assert.ok(defined(t), `${n} uses ${t}, which SKILL.md does not define`)
  assert.deepEqual(capsTerms('M2 and M1-M3 use `DONE` with XYZ'), ['M2', 'M1', 'M3', 'XYZ'])
  assert.ok(!defined('XYZ'), 'counterexample: an undefined term')
  const mention = definedIn("Terms: M0-M3 are Build's execution modes. HOLD blocks build until READY. BASE is a commit.")
  for (const t of ['M0', 'M3', 'HOLD', 'READY', 'BASE']) assert.ok(!mention(t), `counterexample: a bare mention of ${t} is not a definition`)
})

// #324: SKILL.md is always loaded, so it spells out lists instead of chaining three or more words with slashes.
const slashChains = text => [...text.replace(/`[^`\n]*`/g, '').replace(/\]\([^)]*\)/g, ']')
  .matchAll(/[\w+.-]+(?:\/[\w+.-]+){2,}/g)].map(m => m[0])
test('T1: no skill file has a slash chain of three or more words outside code and links (#324, #332)', () => {
  for (const rel of skillFiles()) assert.deepEqual(slashChains(read(rel)), [], rel)
  assert.deepEqual(slashChains('check target/authority/base/proof and [a](references/plan.md)'), ['target/authority/base/proof'])
})

test('the devflow skill names the person the user and a session the owning session (#324)', () => {
  for (const rel of skillFiles()) assert.doesNotMatch(read(rel), /\b(?:operator|owner)s?\b/i, rel)
  assert.match(body('resume'), /The owning session runs `release <issue>` last/)
  assert.match(body('build'), /A user pause switches to interactive/)
  assert.match('Owner `release` last', /\b(?:operator|owner)s?\b/i, 'counterexample')
})

// #324: the safety-floor lines carry their reasons.
test('safety-floor lines keep their wording and give a reason (#324)', () => {
  const skill = read(`${SKILL}/SKILL.md`)
  assert.match(skill, /alone before records or diff\. Run it first so the assignment, not earlier reads, picks the documents, and alone to match the host's authorized command\./)
  assert.match(skill, /Approve an equivalent before skipping, weakening or removing a check, because a weaker check can pass the defect it guards\./)
  assert.match(body('delegation'), /never delete or weaken tests, which would hide defects;/)
  assert.match(body('deploy'), /\bForce, `-D`, reset, clean, prune or rm only on user approval of the listed losses \(not the cleanup request\), because they destroy work that cannot be recovered; never on protected, primary or active items\./)
})

// #348 AC1: no tracked file outside the change records and tests names a moved path, so plain text cannot point at a
// file that no longer exists; Delegation alone stays in the entry's references folder.
const OLD_PATHS = [/references\/(plan|design|build|test|deploy|maintain|resume)\.md/, /skills\/devflow\/references\/(?!delegation\.md)/,
  /references\/\*/, /skills\/devflow\/assets\//]
const namesOldPath = s => OLD_PATHS.some(re => re.test(s))
test('no tracked file outside docs/changes and tests names a moved stage path (#348)', () => {
  const files = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).stdout.split('\0')
    .filter(f => f && !f.startsWith('docs/changes/') && !f.startsWith('tests/'))
  assert.ok(files.length > 100, `git ls-files listed ${files.length} files`)
  const hits = files.filter(f => {
    const text = fs.readFileSync(path.join(root, f), 'utf8')
    return !text.includes('\0') && namesOldPath(text)
  })
  assert.deepEqual(hits, [])
  for (const s of ['read skills/devflow/references/build.md', 'see references/deploy.md', 'copy references/*', 'skills/devflow/assets/REVIEW.md'])
    assert.ok(namesOldPath(s), `counterexample: ${s}`)
  assert.ok(!namesOldPath('skills/devflow/references/delegation.md and skills/devflow-design/assets/REVIEW.md'), 'kept paths pass')
})

// #342: Issue work without an explicit assignment ran or demanded change-check, and listed requests missed their skill.
test('only an explicit assignment runs change-check, and the trigger phrases from the #342 train failures stay (#342)', () => {
  const skill = read(`${SKILL}/SKILL.md`)
  const lacksAlone = s => !/Only the user assigns a change, explicitly; an Issue, card, ledger task, plan, stage command or request to do or continue it alone does not, and that work proceeds without `change-check`\./.test(s)
  assert.ok(!lacksAlone(skill), 'the assignment sentence names the records that are not an assignment')
  assert.ok(lacksAlone(skill.replace(' does not, and that work proceeds', ' does not, so ask for one before it proceeds')), 'counterexample: unassigned work waiting for an assignment')
  assert.ok(lacksAlone(skill.replace(' it alone does not', ' it does not')), 'counterexample: without "alone" an assigned Issue-tracked change reads as unassigned')
  assert.ok(lacksAlone(skill.replace('plan, stage command or request', 'plan or request')), 'counterexample: a stage command not named (#348)')
  assert.match(skill, /unassigned work: [^\n]*no assignment lookup or `change-check`;/)
  assert.match(skill, /For assignments, run `change-check <stage> \[id\]`/)
  const d = descriptionOf(skill)
  for (const t of ["handoff/resume of a previous session's plan or checks", 'independent review of a PR or approved diff and its findings', 'read-only requests included']) assert.ok(d.includes(t), `devflow description lost "${t}"`)
  const phrases = {
    'agent-instruction-design': ['skill descriptions', 'subagent definition files'],
    'write-prompts': ['handoff prompts that let a new session resume work', 'adversarial audit of a delegation prompt'],
    'decision-interview': ['asks to be asked the one question'],
  }
  for (const [name, list] of Object.entries(phrases)) {
    const desc = descriptionOf(read(`skills/${name}/SKILL.md`))
    for (const t of list) assert.ok(desc.includes(t), `${name} description lost "${t}"`)
    assert.ok(sentenceCount(desc) <= 2, `${name} description has at most two sentences`)
  }
})

// #324: Cleanup is a numbered procedure; every condition of the former paragraph stays.
test('Deploy Cleanup is a numbered list that keeps every condition and ends with the readback (#324)', () => {
  const section = body('deploy').split('\n## Cleanup\n')[1]
  const steps = lines(section.trimEnd())
  const numbered = s => s.every((l, i) => l.startsWith(`${i + 1}. `))
  assert.ok(numbered(steps), 'Cleanup steps are numbered 1..n with no other lines')
  assert.equal(steps.at(-1), `${steps.length}. Read back.`)
  const order = ['list candidates only', 'Prove integration', 'Keep protected', 'Recheck each approved removal',
    'outside the target worktree', 'only on user approval', 'Closed Issue (main tree)', 'stop and report', 'Read back']
  const at = order.map(t => steps.findIndex(l => l.includes(t)))
  assert.ok(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])), `Cleanup steps out of order: ${at}`)
  for (const t of ['integration', 'ID', 'tip', 'owning session', 'use', 'locks', 'submodules', 'index', 'worktree', 'untracked',
    'ignored', 'recovery', 'protected, primary, active or uncertain', 'unique data or history', 'normal worktree removal',
    'branch `-d`', 'reviewed remote SHA', 'cd out in an earlier command', 'no command started in it still running',
    'stopping it is not cleanup', 'Force, `-D`, reset, clean, prune or rm', 'listed losses', 'not the cleanup request',
    'never on protected, primary or active', '`.work/devflow/archive/`', 'deletes nothing', 'sessions.json', 'ledger.lock',
    'running or `posts/i<n>-*` hold it', 'the target exists', 'reopening moves it back', 'refusal or lock', 'no later steps'])
    assert.ok(section.includes(t), `Cleanup lost "${t}"`)
  const archiveGuard = /\(this deletes nothing, so it needs no approval\) unless sessions\.json, ledger\.lock, running or `posts\/i<n>-\*` hold it or the target exists \(report it\);/
  assert.match(section, archiveGuard, 'the archive step keeps its guard as an exception')
  assert.doesNotMatch(section.replace(') unless sessions.json', ') even if sessions.json'), archiveGuard, 'counterexample: a reversed guard')
  assert.ok(!numbered(['1. a', '3. b']), 'counterexample: a skipped number')
})

// #324, #348: the token budget script, the document contract and devflow-state's doctor use the same per-unit caps.
test('size budgets: the budget script, documents.md and devflow-state agree on the per-unit caps (#348)', () => {
  const capsOf = text => Object.fromEntries([.../(?:CAPS|SKILL_CAPS) = \{([^}]*)\}/.exec(text)[1].matchAll(/'([\w./-]+)': (\d+)/g)].map(m => [m[1], Number(m[2])]))
  const script = capsOf(read('tests/devflow-token-budget.cjs'))
  assert.deepEqual(Object.keys(script).sort(), ['devflow/SKILL.md', 'devflow/references/delegation.md',
    ...STAGES.map(x => `devflow-${x}/SKILL.md`)].sort())
  assert.deepEqual(capsOf(read('bin/devflow-state')), script, 'doctor caps')
  const row = read('docs/specs/documents.md').split('\n').find(l => l.startsWith('| Devflow skill units |'))
  const fmt = n => n.toLocaleString('en-US')
  assert.ok(row, 'documents.md has the Devflow skill units row')
  assert.ok(row.includes(`entry SKILL.md ${fmt(script['devflow/SKILL.md'])};`), 'documents.md entry cap')
  assert.ok(row.includes(`Delegation ${fmt(script['devflow/references/delegation.md'])};`), 'documents.md Delegation cap')
  const stageCaps = [...new Set(STAGES.map(x => script[`devflow-${x}/SKILL.md`]))]
  assert.equal(stageCaps.length, 1, 'one cap for every stage skill')
  assert.ok(row.includes(`each stage skill ${fmt(stageCaps[0])};`), 'documents.md stage cap')
  assert.notDeepEqual(capsOf("const CAPS = { 'devflow/SKILL.md': 900 }"), script, 'counterexample: another cap')
  assert.equal(fmt(1400), '1,400', 'counterexample: thousands separator')
})

test('independent skills keep the #325 rules', () => {
  const wp = read('skills/write-prompts/SKILL.md')
  const di = read('skills/decision-interview/SKILL.md')
  const aid = read('skills/agent-instruction-design/SKILL.md')
  for (const v of ['PASS', 'REVISE', 'HOLD', 'LIMITED']) assert.match(wp, new RegExp(`\\b${v} means `), `write-prompts defines ${v}`)
  // Owner decisions on the #325 review: defect precedence, optional reviewers, no recursive gate, terminal cycles,
  // lost history, reviewer provenance.
  assert.match(wp, /REVISE means confirmed material defects on pass 1, and HOLD means confirmed material defects on pass 2, even with evidence gaps; report gaps separately\./)
  assert.match(wp, /use up to two fresh read-only reviewers if warranted; their findings count as one pass/)
  assert.match(wp, /A PASS that lets a brief delegate write authority comes from a reviewer that did not write the draft/)
  assert.match(wp, /A brief that only asks a reviewer to audit read-only needs no audit of its own\./)
  assert.match(wp, /Pass 2 ends the cycle after HOLD, LIMITED or an edit that voids its PASS: stop and ask the user before a new one\./)
  assert.match(wp, /The author's own clean audit of such a brief is LIMITED until a non-author reviews the whole draft as the next pass\./)
  assert.match(wp, /Report the verdict, audited SHA-256, cycle, pass and revision counts, reviewers,/)
  assert.match(wp, /If missing proof prevents any substantive first audit, return LIMITED at pass 0\./)
  assert.match(wp, /The cap stops audit-revise loops/)
  assert.match(wp, /Without a record, start a new cycle at pass 1 only if nothing suggests earlier audits; after a prior report or verdict, a mention in the draft or conversation, or an expected record that is missing or unreadable, ask the user first\./)
  assert.match(wp, /`<file>\.audit\.json` beside it with the audited SHA-256, cycle, pass, revision count, verdict, reviewers \(the author, the user, or the subagent or session identifiers of non-authors\) and a review evidence reference/)
  assert.match(wp, /Reuse a PASS that gates write authority only when its record names a non-author reviewer and its evidence reference shows that reviewer and the audited SHA-256; otherwise the reused verdict is LIMITED\./)
  assert.match(wp, /For inline text, the current conversation is the record\./)
  assert.match(wp, /the required non-author pass may review unchanged text and counts toward the cap\./)
  assert.doesNotMatch(descriptionOf(wp), /launch together|and launch/)
  assert.doesNotMatch(di, /be allowed|Should we allow/)
  assert.match(di, /Keep each original alternative in the user's words, including modal verbs such as “can”/)
  assert.match(di, /A question-only request explicitly asks for only the question or a single line/)
  assert.match(di, /finding defects in a finished artifact is review, not an interview/)
  assert.doesNotMatch(read('skills/decision-interview/agents/openai.yaml'), /clarify my idea|Clarify ideas/)
  assert.match(aid, /Never report secret values, or private file contents beyond the lines a finding cites; cite setting names and rule identifiers instead\./)
  assert.match(aid, /When the question is whether or how instructions load, report /)
  assert.doesNotMatch(aid, /even for read-only advice/)
})

test('README and the design overview list exactly the shipped independent skills', () => {
  for (const rel of ['README.md', 'docs/design/overview.md']) {
    const text = read(rel)
    for (const name of INDEPENDENT) assert.ok(text.includes(`\`${name}\``), `${rel} lacks ${name}`)
    assert.doesNotMatch(text, /audit-prompts/, `${rel} names the removed skill`)
  }
})

// A quoted label: Korean words, optionally ending in an ASCII part after a slash (`브랜치/PR`).
const LABEL = /[가-힣][가-힣/ ]*(?:[가-힣]|\/[A-Za-z]+):|[가-힣]:/g

// The headings and labels devflow-state parses (#150): the interface the tool and Issue spec must keep, checked against the parsers
// themselves. Other template labels are the skill's to use or not, but any it quotes must be one issues.md defines.
const { PARSERS, main: stateMain } = require(path.join(root, 'bin/devflow-state'))
const PARSED = [['## 현재 상태', PARSERS.STATE_HEADING, '## 현재 상태'], ['- 단계:', PARSERS.PROTECTED, '- 단계: build'],
  ['- 브랜치/PR:', PARSERS.BRANCH_LINE, '- 브랜치/PR: feat/1-x'], ['- 다음 행동:', PARSERS.PROTECTED, '- 다음 행동: x'],
  ['- 막힘:', PARSERS.PROTECTED, '- 막힘: 없음'], ['### Checkpoint', PARSERS.CHECKPOINT_HEAD, '### Checkpoint build — x']]

test('Issue spec and tool help carry parsed labels; the skill quotes only defined labels', () => {
  for (const [l, re, sample] of PARSED) assert.match(sample, re, `devflow-state no longer parses "${l}"; update PARSED`)
  assert.doesNotMatch('- 상태: x', PARSERS.PROTECTED, 'counterexample')
  const issues = read('docs/specs/issues.md')
  const template = ['단계', '브랜치/PR', '완료', '다음 행동', '막힘', '최신 체크포인트', '변경', '검증', '결정', '다음']
  for (const l of template) assert.ok(issues.includes(`- ${l}:`), `issues.md lacks "- ${l}:"`)
  assert.ok(issues.includes('남음:'), 'issues.md lacks 남음:')
  const allowed = new Set([...template, '남음'])
  const help = stateMain([], () => '').out
  for (const [label] of PARSED) {
    assert.ok(issues.includes(label), `issues.md lacks "${label}", which devflow-state parses`)
    assert.ok(help.includes(label), `tool help lacks "${label}", which devflow-state parses`)
  }
  const quoted = skillFiles().flatMap(rel =>
    [...read(rel).matchAll(LABEL)].map(m => [rel, m[0].slice(0, -1)]))
  for (const [rel, l] of quoted) assert.ok(allowed.has(l), `${rel} quotes "${l}:" which issues.md does not define`)
  assert.ok(!allowed.has('상태'), 'counterexample')
  const labelsIn = text => [...text.matchAll(LABEL)].map(m => m[0].slice(0, -1))
  assert.deepEqual(labelsIn('- 브랜치/PR: main'), ['브랜치/PR'], 'the branch label is matched whole')
  assert.ok(!allowed.has(labelsIn('- 브랜치/MR: main')[0]), 'counterexample: a wrong branch label')
})

test('devflow-state: every command a reference or SKILL.md names appears in the usage text', () => {
  const run = spawnSync('node', [path.join(root, 'bin/devflow-state')], { encoding: 'utf8', env: { PATH: process.env.PATH } })
  const usage = run.stdout + run.stderr
  assert.match(usage, /usage: devflow-state/, 'usage text not printed')
  // A command starts a usage line (two spaces) or follows "| "; prose such as "never read as state" does not count.
  const inUsage = c => new RegExp(`(^ {2}|\\| )${c.replace(/ /g, '\\s+')}([^\\w-]|$)`, 'm').test(usage)
  const named = new Map()
  for (const rel of skillFiles())
    for (const [, span] of read(rel).matchAll(/`([^`\n]+)`/g)) {
      const m = span.match(/^devflow-state ([a-z][a-z-]*(?: (?:add|list))?)/) ||
        span.match(/^([a-z][a-z-]*(?: (?:add|list))?) <(?:n|issue|parent)>/)
      if (m) named.set(m[1], rel)
    }
  // The tools rely on these two: the Stop hook waits while `running` lists work, and only `mode` makes a run unattended.
  for (const c of ['running', 'mode'])
    assert.ok(named.has(c), `expected the skill text to name ${c} with an Issue argument or devflow-state`)
  const spans = skillFiles().flatMap(rel => [...read(rel).matchAll(/`([^`\n]+)`/g)].map(m => m[1]))
  assert.ok(spans.some(x => /^running <(?:n|issue)> add\b/.test(x)), 'the skill must say to record background work with running <issue> add')
  // #150: the usage text shows the labels the state block and checkpoint use, so the skill can point to it.
  for (const l of ['- 단계:', '- 브랜치/PR:', '- 완료:', '- 다음 행동:', '- 막힘:', '- 최신 체크포인트:', '- 변경:', '- 검증:', '- 결정:', '- 다음:'])
    assert.ok(usage.includes(l), `usage lacks ${l}`)
  for (const [c, rel] of named) assert.ok(inUsage(c), `${rel} names "${c}", which the usage text lacks`)
  assert.ok(!inUsage('frobnicate'), 'counterexample')
  assert.ok(!inUsage('never'), 'a prose word is not a command')
})

// The Build reference owns the execution modes (#138); the Delegation reference owns the roles and their defaults (#157). A Claude cell names
// a role defined there, and a mode is M and a number.
test('delegation specifies scoped edits, independent review and reported outcomes', () => {
  const change = body('delegation')
  const review = body('test')
  for (const n of ['plan', 'design', 'build', 'test', 'deploy', 'maintain'])
    assert.doesNotMatch(body(n), /(?:\bmodel:\s*(?!inherit\b)[\w.-]+|\bgpt-\d|\b(?:haiku|sonnet|opus)\b)/i, n)
  assert.match(change, /host defaults for model and effort unless the user/)
  assert.doesNotMatch(change, /(?:\bmodel:\s*(?!inherit\b)[\w.-]+|\bgpt-\d|\b(?:haiku|sonnet|opus)\b)/i)
  assert.match(change, /edit only assigned files and run stated checks/i)
  for (const status of ['DONE', 'DONE_WITH_CONCERNS', 'NEEDS_DECISION', 'BLOCKED']) assert.ok(change.includes('`' + status + '`'))
  assert.match(review, /independent read-only reviewers/)
  assert.match(review, /task acceptance and preservation of existing behavior and checks separately/)
  assert.match(change, /executed proof and limits/)
})

test('the reviewer brief names the worktree, branch, BASE and head to review (#274)', () => {
  assert.match(body('test'), /\n## Review\nBrief independent read-only reviewers[^\n]*worktree, branch, BASE, head, diff/)
})

test('delegated implementation reports a blocked check after at most two fixes (#161)', () => {
  const change = body('delegation')
  assert.match(change, /Implementer brief: edit only assigned files and run stated checks; never delete or weaken tests\b/)
  assert.match(change, /Implementer brief:[^\n]*At most two fixes in total per delegation after the first failure\. `BLOCKED` if a check still fails; out of scope: `NEEDS_DECISION`/)
  assert.match(change, /attempts, executed proof and limits/)
})

test('Codex subagents start without the parent conversation in both the spec and the delegation reference (#126)', () => {
  const row = read('docs/specs/orchestration.md').split('\n').find(line => line.startsWith('| Delegated agents |'))
  assert.match(row, /fork_turns: "none"/)
  const delegation = body('delegation')
  assert.match(delegation, /`fork_turns: "none"`/)
})

// T4 (#332): the Terms line is the one home of M0-M3; no reference defines a mode in an "M0:" line.
test('all execution modes keep their ledger identifiers, defined only in the Terms line', () => {
  const terms = lines(read(`${SKILL}/SKILL.md`)).find(l => l.startsWith('Terms: '))
  const modeTerms = text => [...text.matchAll(/(?:^Terms: |; )(M\d+) /g)].map(m => m[1])
  assert.deepEqual(modeTerms(terms), ['M0', 'M1', 'M2', 'M3'])
  for (const rel of skillFiles()) assert.doesNotMatch(read(rel), /^M\d+:/m, `${rel} defines a mode outside Terms`)
  assert.match(body('build'), /^Set runMode \(M0-M3\);/m)
  assert.deepEqual(modeTerms('Terms: M0 x; M7 y. HOLD: z; M8: w.'), ['M0', 'M7'], 'modes are read from the Terms line')
  assert.match('x\nM7: y.\n', /^M\d+:/m, 'counterexample: a mode line')
})

test('Issue-tracked plans live in committed change folders, and the Design reference says where (#323)', () => {
  const design = body('design')
  assert.ok(design.includes('- Location: a tracked plan and spec go in `docs/changes/<id>/`. For an Issue the ID is ' +
    '`i<n>-<branch slug>` and the Issue owns the intent; otherwise `intent.md` does. An assigned Issue also keeps ' +
    "`intent.md` as the approval snapshot: after the Issue's intent changes, reconcile it and reapprove."))
  assert.ok(design.includes('- Publication check, before the first commit: committed docs hold only publishable ' +
    'text, because a commit stays in history; private material stays in artifacts or the ledger.'))
  // The plan fields live in the plan template, which Design's Fields item names (#332 W14).
  assert.ok(design.includes("- Fields: as the templates in `assets/` set them; an Issue body holds the intent's, " +
    'and a plan holds no results.'))
  assert.match(read(`${DESIGN}/assets/plan.md`), /Git-free: the sha256 of REVIEW\.md when the project has one/)
  assert.doesNotMatch(design, /private proof/)
  const documents = read('docs/specs/documents.md')
  assert.match(documents, /^\| plan \| [^|]+ \| `plan\.md` in the change folder \|/m)
  assert.match(documents, /^## Change folders$/m)
  assert.match(documents, /approval snapshot `change-check` binds/)
  assert.match(documents, /A plan keeps commands, expected assertions and evidence links, never executed results or\nmeasurements/)
  assert.match(read('docs/specs/assigned-changes.md'), /the Issue body still\nowns the intent and `intent\.md` is the approval snapshot/)
  for (const rel of [...files('docs/specs'), 'AGENTS.md']) {
    assert.doesNotMatch(read(rel), /Issue-tracked plans are private|`docs\/plans\/` for tracked work|private for Issue-tracked work|ignores `\/docs\/changes\/`/, rel)
  }
  assert.doesNotMatch(read('docs/specs/assigned-changes.md'), /A session does not create a new ID's directory/)
})

// A recognized-pattern check, not a publication guarantee: leaks() knows selected shapes (local paths under common
// roots, credential forms), and publication review before the first commit stays the rule (docs/specs/documents.md).
test('committed change folders contain none of the public filter\'s recognized leak patterns (#323)', () => {
  const { leaks } = require('../bin/devflow-state')
  const docs = fs.existsSync(path.join(root, 'docs/changes')) ? files('docs/changes') : []
  for (const rel of docs) assert.deepEqual(leaks(read(rel)), [], rel)
  assert.ok(leaks('evidence in ' + ['', 'home', 'me', 'run.log'].join('/')).length, 'a local absolute path is caught')
})

test('an active post reservation holds an Issue folder at cleanup, in the ledger spec and the Deploy reference (#326)', () => {
  const cleanup = body('deploy').split('## Cleanup')[1]
  assert.match(cleanup, /to `\.work\/devflow\/archive\/` .*unless sessions\.json, ledger\.lock, running or `posts\/i<n>-\*` hold it/)
  assert.match(read('docs/specs/ledger.md'), /running entry or post reservation \(`\.work\/devflow\/posts\/i<n>-\*\.reserve`\) holds it/)
})

// #331: the stored stage values are the playbook stages; the alias sentences name old values only as text.
test('stored stage names are the playbook stages everywhere they are written (#331)', () => {
  const OLD = '(discover|start|verify|review|ship|cleanup|learn)'
  const specs = fs.readdirSync(path.join(root, 'docs/specs')).filter(f => f.endsWith('.md')).map(f => `docs/specs/${f}`)
  const evals = files('evals').filter(f => f.endsWith('.md'))
  const banned = [new RegExp(`단계:\\s*${OLD}\\b`), new RegExp(`"stage":\\s*"${OLD}"`), new RegExp(`Checkpoint ${OLD}\\b`),
    /change-check (plan|review)\b/, /stored `plan` is Design/]
  for (const rel of [...skillFiles(), ...specs, '.github/ISSUE_TEMPLATE/intent.md', 'AGENTS.md', 'README.md', ...evals]) {
    for (const re of banned) assert.doesNotMatch(read(rel), re, rel)
  }
  assert.match(read('.github/ISSUE_TEMPLATE/intent.md'), /^- 단계: plan\r?$/m)
})

test('paths and going back live in the Plan and Build references and lifecycle links them (#331)', () => {
  const section = (text, heading) => (new RegExp(`^## ${heading}\\r?\\n(.+)$`, 'm').exec(text) || [])[1] || ''
  const paths = section(body('plan'), 'Paths')
  for (const p of ['Spike: Plan, a throwaway Build, then report.', 'Bounded: Plan, a short Design, Build, Test, Deploy.',
    'Architectural: all six; Maintain only for a lesson or signal.']) assert.ok(paths.includes(p), p)
  const back = section(body('build'), 'Going back')
  for (const to of ['A self-made defect, failed check or review finding returns to Build.',
    'A wrong plan under a valid design is fixed in Design;', 'a broken design assumption returns to Design, and the user decides when only they can.',
    'Changed intent or criteria return to Plan, and the user is asked.']) assert.ok(back.includes(to), to)
  const lifecycle = read('docs/specs/lifecycle.md')
  assert.ok(lifecycle.includes('(../../skills/devflow-plan/SKILL.md#paths)'))
  assert.ok(lifecycle.includes('(../../skills/devflow-build/SKILL.md#going-back)'))
  assert.doesNotMatch(lifecycle, /SKILL\.md#stages-and-paths|Direction, Preparation/)
})

// #334: documents.md owns the layout; the rest link it.
const flat = text => text.replace(/\s+/g, ' ')
const section = (text, heading) => {
  const m = new RegExp(`^## ${heading}\\r?\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(text)
  return m ? m[1] : ''
}
const headings = text => [...text.matchAll(/^## (.+)$/gm)].map(m => m[1])

test('documents.md alone defines the project layout and README follows it (#334)', () => {
  const documents = read('docs/specs/documents.md')
  const layout = section(documents, 'Project layout')
  for (const p of ['AGENTS.md', 'CLAUDE.md', 'README.md', 'REVIEW.md', '.devflow.json', 'docs/design/', 'docs/specs/<topic>.md',
    'docs/changes/<id>/', 'docs/research/', 'docs/incidents/<date>-<slug>.md', 'docs/development.md', 'artifacts/', '.work/'])
    assert.ok(layout.includes(`| \`${p}\``) || layout.includes(`| \`${p}\` (untracked) |`), `layout lists ${p}`)
  assert.ok(layout.includes('## Language'), 'AGENTS.md row names the Language section')
  const naming = section(documents, 'Naming')
  assert.ok(naming.includes('`<type>/<issue>-<slug>` with `docs/changes/i<issue>-<slug>/`'), 'Issue work forms')
  assert.ok(naming.includes('`<type>/<slug>` with `docs/changes/<slug>/`'), 'other work forms')
  const defaultBranch = flat(naming).split(/(?<=\.) /).find(s => s.includes('default branch'))
  assert.match(defaultBranch, /Issue work/, 'the default-branch sentence names Issue work')
  for (const rel of files('docs/specs').filter(f => !f.endsWith('documents.md')))
    assert.ok(!read(rel).includes('| `docs/incidents/<date>-<slug>.md` |'), `${rel} repeats the layout table`)

  const repository = read('docs/specs/repository.md')
  assert.doesNotMatch(repository, /[├└│]──|^<project>\//m, 'repository.md has no folder tree')
  assert.doesNotMatch(section(repository, 'Folders'), /docs\/specs\/\s+current/, 'no docs tree')
  const ignore = section(repository, '.gitignore managed block')
  assert.ok(ignore.includes('add `/.work/` and `/artifacts/`'), 'ignore advice')
  assert.ok(repository.includes('documents.md#project-layout'), 'repository.md links the layout')
  assert.doesNotMatch(repository, /Keep the project's layout and add only the paths it needs/)

  const readme = read('README.md')
  const adopt = flat(readme.split('### Adopt Devflow in an existing project')[1].split('\n## ')[0])
  assert.ok(adopt.includes('docs/specs/documents.md#project-layout'), 'README links the layout')
  assert.match(adopt, /\binit\b/)
  assert.ok(adopt.includes('Existing repositories may move files to the layout when the owner chooses; doctor and change-check name the differences.'))
  for (const [rel, text] of [['README.md', readme], ['repository.md', repository]]) {
    assert.doesNotMatch(flat(text), /existing (repositories|projects) (must|need to|have to) move/i, rel)
    assert.doesNotMatch(text, /Keep the project's layout|Keep permanent contracts in the project's existing documentation/, rel)
  }
})

test('devflow ships intent, spec, plan and REVIEW templates in the Design skill\'s assets/ (#334, #348)', () => {
  const dir = path.join(root, DESIGN, 'assets')
  assert.deepEqual(fs.readdirSync(dir).sort(), ['REVIEW.md', 'intent.md', 'plan.md', 'spec.md'])
  const expected = {
    'intent.md': ['Problem', 'Outcome', 'Affected users and systems', 'Constraints', 'Decisions', 'Open questions',
      'Acceptance criteria', 'Scope, exclusions, dependencies and permissions'],
    'spec.md': ['Goal', 'Rules', 'Acceptance criteria and assertions', 'Contracts changed', 'Preservation'],
    'plan.md': ['Goal', 'Files and order', 'Git', 'Inputs and conditions', 'Commands and expected assertions', 'CI', 'Risks',
      'Dependencies', 'Evidence links', 'Decided', 'Rejected alternatives'],
    'REVIEW.md': ['Passes', 'What Important means here', 'Nits', 'Do not report'],
  }
  for (const [name, order] of Object.entries(expected)) {
    const text = read(`${DESIGN}/assets/${name}`)
    assert.ok(text.length < 2000, `${name} is ${text.length} characters`)
    assert.ok(text.startsWith('# '), `${name} opens with a title`)
    assert.doesNotMatch(text, /\]\(|https?:\/\//, `${name} links nothing`)
    assert.deepEqual(headings(text), order, `${name} sections`)
  }
  assert.ok(read(`${DESIGN}/assets/REVIEW.md`).startsWith('# Review instructions\n'))
  assert.match(read(`${DESIGN}/assets/intent.md`), /^- \[ \] /m)
  assert.ok(read(`${DESIGN}/assets/plan.md`).trimEnd().endsWith('Results go to the checkpoint or the evidence record, never here.'))
  assert.notDeepEqual(headings('## Rules\n## Goal\n'), expected['spec.md'], 'counterexample: order matters')

  const design = body('design')
  assert.ok(design.includes('- Fields: as the templates in `assets/` set them;'),
    'Design takes its fields from the templates')
  assert.ok(!design.includes('../assets/'), 'Design names its own assets/ folder')
  assert.ok(read('docs/specs/repository.md').includes('assets/REVIEW.md'))
})

test('devflow records status in no committed file, and no permissive wording remains (#334)', () => {
  const documents = read('docs/specs/documents.md')
  assert.ok(documents.includes('devflow records progress and status in no committed file; a change folder holds no status file.'))
  assert.doesNotMatch(documents, /existing project record/)
  const handoff = documents.split('\n').find(l => l.startsWith('| handoff |'))
  for (const s of ['.work/devflow/<id>.md', 'assignment record', 'PR']) assert.ok(handoff.includes(s), `handoff row names ${s}`)
  const banned = /keep there only an overwritten status|status of at most 15 lines|15-line status|short status/
  const scanned = [...files('docs/specs'), ...files('docs/design'), ...files('skills'), 'README.md', 'AGENTS.md', 'bin/devflow-state']
  for (const rel of scanned) assert.doesNotMatch(read(rel), banned, rel)
  assert.match('a short status', banned, 'counterexample: the pattern catches the old wording')
})

test('T17: the specs give a linked .work the old Issue folder refusals and their create and SessionEnd exceptions (#332)', () => {
  const repository = flat(read('docs/specs/repository.md'))
  const profile = flat(read('docs/specs/profile.md'))
  const rule = "If a worktree's `.work` or `.work/devflow` is a link, junction or not a folder, the card warns that devflow " +
    'does not look inside it and refuses what it refuses for an old Issue folder: ledger writes, Issue writes other than ' +
    "create, and release. Creating an Issue and SessionEnd's release of the session's own record work as they do for an " +
    'old Issue folder.'
  assert.ok(repository.includes(rule), 'repository.md states the link rule with its exceptions')
  assert.ok(profile.includes('The hint, the assignment lookup and the legacy-ledger check (`legacyOf`, by lstat) touch ' +
    "nothing below the link, which gets an old Issue folder's refusals and exceptions ([repository](repository.md));"))
  // A link rule that refuses without naming its exceptions fails.
  for (const s of sentencesOf(repository).filter(s => /link, junction or not a folder/.test(s) && /refuses/.test(s))) {
    assert.match(s, /other than create/, s)
  }
  assert.match(sentencesOf(repository).find(s => /^Creating an Issue/.test(s)) || '', /SessionEnd/)
})

test('T9: AGENTS.md limits change-check to operator-assigned changes (#332)', () => {
  const agents = read('AGENTS.md')
  const assigned = flat(section(agents, 'Assigned changes')).trim()
  assert.ok(assigned.startsWith('Only operator-assigned changes use change-check; other work, Issue-tracked work and ' +
    'reviews included, skips it. For an operator-assigned change, load the devflow skill, then run '), assigned.slice(0, 200))
  assert.ok(tokens(agents) < 1200, `AGENTS.md is ${tokens(agents)} tokens (characters / 4)`)
})

test('T6: documents.md runs the publication check before the first commit and commits before the first independent review (#332)', () => {
  const documents = flat(read('docs/specs/documents.md'))
  assert.ok(documents.includes('Run the publication check on the text before its first commit'))
  assert.ok(documents.includes("In Git, commit the folder's documents before their first independent review"))
  assert.ok(!documents.includes('In Git, commit documents before their first review.'), 'the duplicate sentence is gone')
  assert.doesNotMatch(documents, /before their first review/)
  assert.doesNotMatch(documents, /publication check[^.]*after its first commit/)
})

// Lines outside fenced code blocks, fenced ones emptied, as tests/links.test.js reads them.
const unfencedLines = text => {
  let fence = null
  return text.split('\n').map(line => {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)
    if (marker) {
      if (!fence) fence = marker[1][0]
      else if (marker[1][0] === fence) fence = null
      return ''
    }
    return fence ? '' : line
  })
}
const lineCount = text => text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
test('T7: README.md and each docs/ document over 100 lines outside docs/changes/ open with a linked contents list (#332)', () => {
  assert.ok(flat(read('docs/specs/documents.md')).includes('Over 100 lines, README.md and each document in `docs/` outside ' +
    '`docs/changes/` (approved history) open with a linked contents list.'))
  const tracked = spawnSync('git', ['ls-files', '-z', 'README.md', 'docs'], { cwd: root, encoding: 'utf8' })
  assert.equal(tracked.status, 0, tracked.stderr)
  const inScope = tracked.stdout.split('\0').filter(f => /\.md$/.test(f) && !f.startsWith('docs/changes/'))
    .filter(f => lineCount(read(f)) > 100)
  assert.ok(inScope.length >= 15, inScope.join(', '))
  for (const rel of inScope) {
    const lines = unfencedLines(read(rel))
    const first = lines.findIndex(l => l.startsWith('## '))
    const start = lines.findIndex(l => l.startsWith('Contents: '))
    assert.ok(start >= 0 && start < first, `${rel}: Contents comes before the first H2`)
    const end = lines.indexOf('', start)
    const block = lines.slice(start, end)
    // Right after the opening paragraph, or after the title when the first H2 follows it directly.
    const rest = [...lines.slice(0, start), ...lines.slice(end + 1)]
    let at = rest.findIndex(l => l.startsWith('# ')) + 1
    while (rest[at] === '') at++
    if (!rest[at].startsWith('## ')) at = rest.indexOf('', at) + 1
    assert.equal(start, at, `${rel}: the contents list comes right after the opening paragraph`)
    assert.ok(block.every(l => l.length <= 120), `${rel}: contents lines wrap at 120 characters`)
    const linked = [...block.join(' ').matchAll(/\[([^\]]+)\]\(#[^)]+\)/g)].map(m => m[1])
    const h2 = lines.filter(l => l.startsWith('## ')).map(l => l.slice(3).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim())
    assert.deepEqual(linked, h2, `${rel}: the contents list links every H2 in order`)
  }
})

test('T8: hooks grant, ask for and deny no permission, and the docs say so (#332, #375)', () => {
  const decisions = flat(read('docs/design/current-decisions.md'))
  assert.ok(decisions.includes("devflow's hooks grant, ask for and deny no permission"))
  const hooks = flat(read('docs/specs/hooks.md'))
  assert.ok(hooks.includes('Hooks use undated guidance templates and change no host setting; changing resume state belongs in the card.'))
  assert.doesNotMatch(hooks, /PreToolUse/)
  const documents = flat(read('docs/specs/documents.md'))
  assert.ok(documents.includes("such as a host's auto memory or an MCP memory server"))
  assert.ok(!documents.includes('scoped revision hook'))
  assert.ok(flat(read('docs/specs/assigned-changes.md')).includes('other changed files with `git status`'))
  for (const s of sentencesOf(decisions).filter(s => /\bdenial\b/.test(s))) {
    assert.doesNotMatch(s, /\bdenial\b[^;.]*\b(permits|allows|grants)\b/, s)
  }
})

test('T10: specs name Deploy\'s ship step in prose, not a ship stage (#332)', () => {
  const lifecycle = flat(read('docs/specs/lifecycle.md'))
  const issues = flat(read('docs/specs/issues.md'))
  const ledger = flat(read('docs/specs/ledger.md'))
  for (const s of ["then `done` after Deploy's ship step",
    "Deploy's ship step writes the state block as done on the Issue branch and closes the Issue",
    '`local-merge` and `push-on-request` do this before integration, `pr-ci` after confirming the merged result',
    "Deploy's cleanup and any Maintain after it are recorded only in the ledger"]) assert.ok(lifecycle.includes(s), s)
  for (const s of ['close at the ship step once all acceptance criteria are confirmed', 'propose the rest as a list at the ship step',
    'The ship step uses the same format']) assert.ok(issues.includes(s), s)
  for (const s of ['Stage records follow the exception after the ship step', 'Follow-up candidates to propose at the ship step']) {
    assert.ok(ledger.includes(s), s)
  }
  assert.ok(!lifecycle.includes('`pr-ci` before integration'))
  assert.ok(!lifecycle.includes('Maintain after it are recorded in the Issue'))
  for (const name of fs.readdirSync(path.join(root, 'docs/specs')).filter(f => f.endsWith('.md'))) {
    const text = read(path.join('docs/specs', name))
    assert.doesNotMatch(text, /post-ship|\bat ship\b|\bafter ship\b/i, name)
    assert.doesNotMatch(text, /^ship (writes|uses)\b/m, name)
  }
})

test('T16: README gives each host its two install commands as separate lines in a bash fence (#332)', () => {
  const install = section(read('README.md'), 'Install')
  const bash = [...install.matchAll(/^```bash\n([\s\S]*?)^```$/gm)].flatMap(m => m[1].split('\n'))
  for (const host of ['codex', 'claude']) {
    assert.ok(bash.some(l => l.startsWith(`${host} plugin marketplace add `)), host)
    assert.ok(bash.some(l => new RegExp(`^${host} plugin (add|install) `).test(l)), host)
  }
  assert.ok(!install.split('\n').some(l => /plugin marketplace add/.test(l) && /&&/.test(l)), 'no line joins the steps')
})

test('T3: SKILL.md opens with Terms, Issue I/O and Work and proof, before any stage link (#332)', () => {
  const skill = read(`${SKILL}/SKILL.md`)
  assert.deepEqual(headings(skill), ['Terms', 'Issue I/O', 'Work and proof', 'Stages'])
  assert.ok(section(skill, 'Issue I/O').includes('Never search for tools'), 'Issue I/O forbids searching for tools')
  const firstLink = skill.indexOf('](../devflow-')
  for (const s of ['## Issue I/O', 'Shared contracts or architecture: approve intent, spec and plan together;',
    'a trust or security change also gets a pre-build audit.',
    'A review gives findings only; readiness is a separate request.']) {
    const at = skill.indexOf(s)
    assert.ok(at >= 0 && at < firstLink, `${s} must precede the first stage link`)
  }
  assert.notDeepEqual(headings('## Stages\n## Terms\n## Issue I/O\n## Work and proof\n'), headings(skill),
    'counterexample: order')
})

// T5 (#332): every effect is logged and proved; only the destination varies, so each sentence names both.
const bothDestinations = s => /Issue-tracked work/.test(s) && /\bledger\b/.test(s) &&
  /\blocal (?:note and local )?evidence\b/.test(s)
test('T5: the logging, Build commit and Design first-item sentences name both destinations (#332)', () => {
  const lineWith = (rel, start) => lines(read(rel)).find(l => l.includes(start)) || ''
  const logging = sentencesOf(lineWith(`${SKILL}/SKILL.md`, 'Log each Issue write')).find(s => s.startsWith('Log each'))
  assert.equal(logging, 'Log each Issue write, push and integration: in the ledger for Issue-tracked work, ' +
    "otherwise in the task's local evidence.")
  const commit = lineWith(proc('build'), 'After proof, commit in authorized Git work.')
  assert.ok(commit.startsWith('After proof, commit in authorized Git work. Then, in Issue-tracked work, update ' +
    "ledger `task`, `base` and `lastCommit`; otherwise keep the proof in the task's local evidence " +
    '(hashes without Git).'), commit)
  const design = body('design').split('\n## Design and plan\n')[1].split('\n')[0]
  for (const [name, s] of [['logging', logging], ['commit', commit], ['design', design]]) {
    assert.ok(bothDestinations(s), name)
  }
  assert.ok(!bothDestinations('Log each Issue write, push and integration.'), 'counterexample: no destination')
  assert.ok(!bothDestinations('After proof and a commit, update ledger `task`.'), 'counterexample: ledger only')
})

test('T11: the rewritten Resume, Delegation, Design and Build sentences keep their obligations (#332)', () => {
  const ref = n => body(n)
  for (const s of ['hold state and ledger key writes until a handoff is confirmed', 'void stale proof',
    'Record task moves in the ledger only; they never go to the Issue.',
    "After the Issue closes, record Deploy's cleanup in the ledger only."]) assert.ok(ref('resume').includes(s), s)
  for (const s of ['holds the proof and any unattended run', 'Delegates never publish, write to Issues or redelegate',
    'dependency and test changes need approval', 'holds Git and card writes']) {
    assert.ok(ref('delegation').includes(s), s)
  }
  assert.ok(ref('design').includes('- Approval: the user approves all documents together, naming one commit or ' +
    'their sha256 hashes (without Git, hashes only); a commit alone approves nothing. Approved artifact edits hold ' +
    'dependent work until reapproved; renew affected audits.'))
  assert.ok(ref('build').includes('A user pause switches to interactive.'))
  assert.ok(ref('plan').includes('Reapprove intent before editing criteria, in unattended runs too.'))
  assert.ok(ref('maintain').includes("After the Issue closes, record this stage's progress in the ledger only."))
  assert.ok(read(`${SKILL}/SKILL.md`).includes('- [Deploy](../devflow-deploy/SKILL.md) PR, merge or deployment readiness ' +
    '(read-only; only here), ship, and branch, worktree or Issue folder cleanup.'), 'T12')
  for (const old of ['Task moves and', 'hand off races', 'No publish/', 'Remote diff/', 'hold Git/card'])
    for (const rel of skillFiles()) assert.ok(!read(rel).includes(old), `${rel} keeps "${old}"`)
})

// T15 (#337): every sentence of the ff9efad skill files, by file, line and index, with where A0 keeps it. A code alone
// keeps the sentence unchanged in that file; [code, text] pairs give its #332 wording (W1-W6, W14 and R5) and files.
// Each destination holds its text exactly once. Written from ff9efad and the #332 spec, never read from current text.
const T15_BASE = 'ff9efad'
const T15_FILES = { S: 'SKILL.md', plan: 'references/plan.md', design: 'references/design.md',
  build: 'references/build.md', test: 'references/test.md', deploy: 'references/deploy.md',
  maintain: 'references/maintain.md', resume: 'references/resume.md', delegation: 'references/delegation.md' }
const at = (code, ...texts) => texts.map(t => [code, t])
const TERMS = 'Terms: M0 lead implements alone (read-only helpers allowed), simple, no trust or contract change; ' +
  'M1 default, lead builds, checks and reviews; M2 one worker, large or unattended work; M3 workers on fixed ' +
  'contracts and disjoint writes, parallel or serial.'
const DEPLOY_ITEM = '[Deploy](../devflow-deploy/SKILL.md) PR, merge or deployment readiness (read-only; only here), ship, ' +
  'and branch, worktree or Issue folder cleanup.'
const RUN_MODE = 'Set runMode (M0-M3); M3 uses Claude `isolation: "worktree"` or runs serially.'
const INTEGRATE = 'In M2 and M3, review and integrate results one at a time (authority, base, interface, proof), ' +
  'then check jointly.'
const FIELDS = "Fields: as the templates in `assets/` set them; an Issue body holds the intent's, " +
  'and a plan holds no results.'
// #342 widened the assignment sentences: an Issue, card or plan alone is not an assignment, and unassigned work skips change-check.
const ASSIGN = 'Only the user assigns a change, explicitly; an Issue, card, ledger task, plan, stage command or request to do or ' +
  'continue it alone does not, and that work proceeds without `change-check`.'
const UNASSIGNED = 'Bounded, known, unassigned work: reconcile a named checkpoint, use the named files and checks, keep ' +
  'proof, no assignment lookup or `change-check`; HOLD on uncertain authority or effects.'
const T15_ORACLE = {
  S: [['S', 'S', 'S', 'S'],
    [at('plan', 'A spike answers one question, then stops.'),
      at('plan', 'Bounded: Plan, a short Design, Build, Test, Deploy.'),
      'S', at('S', 'A review gives findings only; readiness is a separate request.')],
    [at('S', UNASSIGNED)], [at('S', ASSIGN)], ['S', 'S', 'S', 'S'], ['S'], ['S'], ['S'],
    [at('S', '[Build](../devflow-build/SKILL.md) proof, debugging, going back, unattended runs.')], ['S'],
    [at('S', DEPLOY_ITEM), 'S', at('S', DEPLOY_ITEM)], ['S'], ['S', 'S'], ['S'], ['S'], ['S', 'S', 'S'],
    [at('S', 'Log each Issue write, push and integration: in the ledger for Issue-tracked work, otherwise in the ' +
      "task's local evidence."), 'S'],
    [at('S', 'Take the Tool only from the user or a valid card.',
      'Card: the session-start resume card of an Issue branch.',
      "Tool: the `devflow-state` command on the card's last `Tool:` line."),
    at('S', 'Never search for tools, because a found path grants no authority.'), 'S']],
  plan: [['plan'], ['plan', 'plan'], ['plan', 'plan'], ['plan', 'plan', 'plan', 'plan'], ['plan', 'plan', 'plan']],
  design: [['design'],
    [at('design', 'In Issue-tracked work, the Issue holds intent, stage and decisions, the ledger holds tasks and ' +
      'proof, and blockers go in both; local work keeps them in its local note and local evidence.'),
    at('design', 'Update owning contracts with behavior changes; review and integrate docs with code in one ' +
      'delivery.')],
    [at('design', 'Location: a tracked plan and spec go in `docs/changes/<id>/`.',
      'For an Issue the ID is `i<n>-<branch slug>` and the Issue owns the intent; otherwise `intent.md` does.',
      "An assigned Issue also keeps `intent.md` as the approval snapshot: after the Issue's intent changes, " +
      'reconcile it and reapprove.'),
    at('design', 'Publication check, before the first commit: committed docs hold only publishable text, because a ' +
      'commit stays in history; private material stays in artifacts or the ledger.'),
    at('design', 'Edit in place, no copies; one shippable outcome per ID; at delivery, move settled contracts to ' +
      '`docs/specs/`.', 'Independent review, after the commit: in Git, commit before review.',
    'Approval: the user approves all documents together, naming one commit or their sha256 hashes (without Git, ' +
      'hashes only); a commit alone approves nothing.', FIELDS)],
    ['design', 'design', at('design', 'Defer work outside approval or build.')],
    [at('design', 'Trust or security: independent read-only audit of plan, spec, then intent or Issue for design, ' +
      'contracts, trust, preservation and regressions; build waits until the user binds the READY verdict to the ' +
      'current approved inputs.'), 'design'],
    ['design'],
    [at('design', 'Before approval, reconcile intent, spec and plan with owning contracts; tell proposed contract ' +
      'changes from unresolved contradictions.')],
    [at('design', FIELDS)]],
  build: [['build'], [at('S', TERMS)], [at('S', TERMS)], [at('S', TERMS)],
    [[...at('S', TERMS), ...at('build', RUN_MODE)]],
    [at('build', RUN_MODE), at('build', INTEGRATE)],
    [at('build', 'After proof, commit in authorized Git work.', 'Then, in Issue-tracked work, update ledger `task`, ' +
      "`base` and `lastCommit`; otherwise keep the proof in the task's local evidence (hashes without Git)."),
    'build', 'build'],
    ['build', 'build', 'build'], ['build', 'build', 'build'],
    ['build', at('design', 'Approved artifact edits hold dependent work until reapproved; renew affected audits.'),
      'build'],
    ['build', 'build', 'build']],
  test: [['test'], ['test', 'test', 'test'], ['test'], ['test']],
  deploy: [['deploy'], ['deploy', 'deploy', 'deploy'], ['deploy', 'deploy', 'deploy'],
    ['deploy', 'deploy', 'deploy', 'deploy', 'deploy', 'deploy', 'deploy', 'deploy'], ['deploy', 'deploy', 'deploy'],
    ['deploy'], ['deploy'], ['deploy'], ['deploy'], ['deploy'], ['deploy'], ['deploy'], ['deploy'], ['deploy']],
  maintain: [['maintain'], ['maintain', 'maintain'], ['maintain'], ['maintain']],
  resume: [['resume'], ['resume', 'resume', 'resume'],
    [at('resume', 'Mark unknown values as unknown.', "While another session's recent write is unreleased, hold state " +
      'and ledger key writes until a handoff is confirmed.'), 'resume',
    [...at('resume', 'Record task moves in the ledger only; they never go to the Issue.',
      "After the Issue closes, record Deploy's cleanup in the ledger only."),
    ...at('maintain', "After the Issue closes, record this stage's progress in the ledger only.")]],
    ['resume', 'resume', at('resume', 'Keep reservations and uncertain or rejected effects, and work elsewhere.'),
      at('resume', 'Apply owned results once, at the current base and plan, and void stale proof.'),
      at('resume', 'Then run `running <issue> done <label>`.')],
    ['resume', 'resume'],
    ['build', at('build', 'Switch with `mode <issue> autonomous|interactive < reason` (reason on stdin).'),
      'build', 'build',
      at('plan', 'Reapprove intent before editing criteria, in unattended runs too.')]],
  delegation: [['delegation'],
    [at('delegation', "Spawn Claude's `general-purpose` agent or Codex with `fork_turns: \"none\"`, with host " +
      'defaults for model and effort unless the user overrides.'), 'delegation', 'delegation',
    at('delegation', 'Delegates never publish, write to Issues or redelegate; dependency and test changes need ' +
      'approval.')],
    [at('delegation', 'In M1-M3 or any unattended run, tracked read-only work uses `delegation-check` with the Tool: ' +
      'run an approved `before` (no ID; the default or an approved directory), then spawn with its token, or HOLD.'),
    'delegation', at('delegation', 'Drift or `UNVERIFIED` from `after` voids the proof and holds Git and card writes.'),
    at('delegation', 'A remote difference, skip or unknown result holds the proof and any unattended run.')],
    [at('delegation', 'For approved tracked work or reads in M1-M3 or any unattended run, run ' +
      '`running <issue> add <label>` before the baseline or dispatch.')],
    ['delegation'], ['build', at('build', INTEGRATE)],
    ['delegation', 'delegation', at('delegation', "`BLOCKED` if a check still fails; out of scope: `NEEDS_DECISION`; " +
      'else `DONE` or `DONE_WITH_CONCERNS`.'), 'delegation']],
}
// Sentences per line, outside frontmatter and headings, without list markers.
const skillSentences = text => text.replace(/^---\n[\s\S]*?\n---\n/, '').split('\n')
  .filter(l => l.trim() && !l.startsWith('#')).map(l => sentencesOf(l.replace(/^(?:- |\d+\. )/, '')))
const t15Failures = (base, a0) => {
  const fails = []
  const expected = new Map()
  for (const [code, paragraphs] of Object.entries(T15_ORACLE)) {
    const got = skillSentences(base[code])
    if (got.length !== paragraphs.length) fails.push(`${code}: ${got.length} lines, oracle ${paragraphs.length}`)
    got.forEach((ss, p) => {
      const listed = (paragraphs[p] || []).length
      if (listed !== ss.length) fails.push(`${code} line ${p}: ${ss.length} sentences, oracle ${listed}`)
      ss.forEach((s, i) => {
        const e = (paragraphs[p] || [])[i]
        for (const [to, text] of e === undefined ? [] : typeof e === 'string' ? [[e, s]] : e) {
          if (!expected.has(text)) expected.set(text, new Map())
          expected.get(text).set(to, 1)
        }
      })
    })
  }
  const counts = Object.fromEntries(Object.entries(a0).map(([code, text]) => [code, skillSentences(text).flat()]))
  for (const [text, where] of expected)
    for (const code of Object.keys(T15_FILES)) {
      const n = counts[code].filter(s => s === text).length
      if (n !== (where.get(code) || 0)) fails.push(`${code} holds ${n}, expected ${where.get(code) || 0}: ${text}`)
    }
  return fails
}
test('T15: every ff9efad skill sentence sits in A0 where the #332 wording puts it, once (#337)', () => {
  const base = {}
  for (const [code, rel] of Object.entries(T15_FILES)) {
    const shown = spawnSync('git', ['show', `${T15_BASE}:${SKILL}/${rel}`], { cwd: root, encoding: 'utf8' })
    assert.equal(shown.status, 0, shown.stderr)
    // #348 moved the stage files and the templates: the ff9efad sentences with their links and paths remapped.
    base[code] = shown.stdout.replace(/\r\n/g, '\n').replace(/\]\(references\/(plan|design|build|test|deploy|maintain|resume)\.md/g, '](../devflow-$1/SKILL.md')
      .replace('`../assets/`', '`assets/`')
  }
  // #348: the same sentences, now in the entry and the stage skills; T15_FILES keeps the ff9efad paths.
  const a0 = Object.fromEntries(Object.keys(T15_FILES).map(code => [code, read(code === 'S' ? `${SKILL}/SKILL.md` : proc(code))]))
  assert.deepEqual(t15Failures(base, a0), [])
  const mutate = (code, from, to) => {
    assert.ok(a0[code].includes(from), from)
    return t15Failures(base, { ...a0, [code]: a0[code].replace(from, to) })
  }
  const pause = 'A user pause switches to interactive. '
  const edits = 'Approved artifact edits hold dependent work until reapproved; renew affected audits.'
  const mutations = {
    'one of two duplicates removed': mutate('build', 'Reproduce, trace read-only or test the cause first. ', ''),
    'a moved rule in the wrong file': t15Failures(base, { ...a0, build: a0.build.replace(pause, ''),
      resume: `${a0.resume}${pause.trim()}\n` }),
    'a moved rule duplicated': mutate('build', 'New regression assertions', `${edits} New regression assertions`),
    'a task move that only updates the ledger': mutate('resume',
      'Record task moves in the ledger only; they never go to the Issue.', 'Record task moves in the ledger.'),
  }
  for (const [name, fails] of Object.entries(mutations)) assert.ok(fails.length > 0, `counterexample: ${name}`)
})

// #341: the eval contract names the four outcome records and three environment levels and links the method spec.
test('eval.md names the four outcome records and three levels and links eval-method.md (#341)', () => {
  const evalSpec = read('docs/specs/eval.md')
  for (const re of [/\*\*Unrun\*\*/, /\*\*Invalid\*\*/, /pass, product failure, invalid trial or unrun/, /\*\*L0\*\* `env-decision`/,
    /\*\*L1\*\* `env-files`/, /\*\*L2\*\* `env-shell`/, /\]\(eval-method\.md/]) assert.match(evalSpec, re)
  assert.ok(fs.existsSync(path.join(root, 'docs/specs/eval-method.md')), 'eval-method.md exists')
  assert.match(read('docs/specs/documents.md'), /\(eval-method\.md\)/, 'documents.md points to the method spec')
  assert.match(read('AGENTS.md'), /docs\/specs\/eval-method\.md/)
  assert.doesNotMatch(evalSpec.replace('pass, product failure, invalid trial or unrun', ''), /excluding\s+runs that errored/, 'the old verdict wording is gone')
})
