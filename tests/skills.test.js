'use strict'
// Structure and safety of the skills (docs/specs/skills.md): layout, frontmatter, links, templates, the helper command line,
// the core's first-edit step, Safety lines and Working rules, and the approval rules. Other wording is reviewed, not pinned
// here; token limits are in devflow-token-budget.cjs and the core delivery bytes in core-hook.test.js.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const tmpdir = require('./tmpdir')

const root = path.join(__dirname, '..')
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n')
const list = rel => fs.readdirSync(path.join(root, rel)).sort()
const INDEPENDENT = ['decision-interview', 'repo-instructions', 'write-prompts']
const WRITE_PROMPTS_ASSETS = ['handoff.md', 'implement-brief.md', 'research-brief.md', 'review-brief.md']
const REPO_INSTRUCTIONS_ASSETS = ['AGENTS.md', 'CLAUDE.md']
const ENTRY = 'skills/devflow/SKILL.md'
const CORE = 'skills/devflow/core.md'
const CONTRACT = 'skills/devflow/references/contract.md'
const REVIEW = 'skills/devflow/references/review.md'
const DEPLOY = 'skills/devflow/references/deploy.md'
const TEMPLATES = ['skills/devflow/assets/contract.md', 'skills/devflow/assets/REVIEW.md']
const frontOf = text => /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? ''
const descriptionOf = text => /^description: (.*)$/m.exec(frontOf(text))[1]
const unfenced = text => {
  let fence = null
  return text.split('\n').map(line => {
    const m = /^\s*(`{3,}|~{3,})/.exec(line)
    if (m) { if (!fence) fence = m[1][0]; else if (m[1][0] === fence) fence = null; return '' }
    return fence ? '' : line
  })
}
const linkTargets = text => unfenced(text).join('\n').replace(/`[^`]*`/g, '')
  .match(/\]\(\s*<?[^)\s>]+/g)?.map(m => m.replace(/^\]\(\s*<?/, '')) ?? []
const section = (text, heading) => {
  const lines = text.split('\n')
  const start = lines.findIndex(l => l === heading)
  if (start < 0) return ''
  const level = heading.match(/^#+/)[0].length
  const end = lines.findIndex((l, i) => i > start && new RegExp(`^#{1,${level}} `).test(l))
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n')
}

test('the skills are the devflow entry and three independent skills, each named after its folder', () => {
  const names = list('skills')
  assert.deepEqual(names, ['devflow', ...INDEPENDENT].sort())
  for (const name of names) {
    const front = frontOf(read(`skills/${name}/SKILL.md`))
    assert.match(front, new RegExp(`^name: ${name}$`, 'm'), name)
    assert.match(front, /^description: \S/m, name)
  }
  assert.doesNotMatch(frontOf(read(ENTRY)), /disable-model-invocation/, 'the entry stays model-invocable')
})

test('devflow ships the entry, the core, three references, two templates and the two scripts', () => {
  assert.deepEqual(list('skills/devflow'), ['SKILL.md', 'assets', 'core.md', 'references', 'scripts'])
  assert.deepEqual(list('skills/devflow/references'), ['contract.md', 'deploy.md', 'review.md'])
  assert.deepEqual(list('skills/devflow/assets'), ['REVIEW.md', 'contract.md'])
  assert.deepEqual(list('skills/devflow/scripts'), ['devflow-check.cjs', 'devflow-gate.cjs'])
})

test('independent skills ship as SKILL.md and agents/openai.yaml without mentioning devflow or each other', () => {
  for (const name of INDEPENDENT) {
    const entries = fs.readdirSync(path.join(root, 'skills', name), { recursive: true }).map(f => f.replace(/\\/g, '/'))
    const assets = name === 'write-prompts' ? WRITE_PROMPTS_ASSETS : name === 'repo-instructions' ? REPO_INSTRUCTIONS_ASSETS : []
    assert.deepEqual(entries.sort(), ['SKILL.md', ...(assets.length ? ['assets', ...assets.map(a => 'assets/' + a)] : []), 'agents', 'agents/openai.yaml'].sort(), name)
    for (const rel of [`skills/${name}/SKILL.md`, `skills/${name}/agents/openai.yaml`, ...assets.map(a => `skills/${name}/assets/${a}`)]) {
      const text = read(rel)
      assert.doesNotMatch(text, /devflow|\.\.\//i, rel)
      for (const other of INDEPENDENT.filter(n => n !== name)) assert.ok(!text.includes(other), `${rel} names ${other}`)
    }
    assert.match(read(`skills/${name}/agents/openai.yaml`), /^policy:\n  allow_implicit_invocation: true$/m, name)
  }
})

test('skill descriptions say what then when in two sentences, in the third person, and name no other skill', () => {
  const names = list('skills')
  for (const name of names) {
    const d = descriptionOf(read(`skills/${name}/SKILL.md`)).replace(/^"|"$/g, '')
    const sentences = d.split(/(?<=[.!?])\s+(?=[A-Z])/)
    assert.ok(sentences.length === 2 && !/Use when/.test(sentences[0]) && sentences[1].startsWith('Use when '), `${name}: what, then "Use when"`)
    assert.doesNotMatch(d, /\byou(r)?\b/i, name)
    // An unquoted ": " would break the YAML.
    const raw = descriptionOf(read(`skills/${name}/SKILL.md`))
    assert.ok(raw.startsWith('"') || !/: /.test(raw.replace(/`[^`]*`/g, '')), `${name}: unquoted ": "`)
    for (const other of names.filter(n => n !== name && n !== 'devflow')) assert.ok(!d.includes(other), `${name} names ${other}`)
  }
})

test('skill files are ASCII with LF endings and one final newline', () => {
  for (const rel of [ENTRY, CORE, CONTRACT, REVIEW, DEPLOY, ...TEMPLATES, 'skills/decision-interview/SKILL.md']) {
    const raw = fs.readFileSync(path.join(root, rel), 'utf8')
    assert.ok(!raw.includes('\r') && !/[^\x00-\x7f]/.test(raw) && raw.endsWith('\n') && !raw.endsWith('\n\n'), rel)
  }
})

// docs/specs/skills.md, Skill layout: the entry links the core and the references, a reference only a template.
const LINKS = {
  [ENTRY]: ['core.md', 'references/contract.md', 'references/deploy.md', 'references/review.md'],
  [CORE]: [], [CONTRACT]: ['../assets/contract.md'], [REVIEW]: ['../assets/REVIEW.md'], [DEPLOY]: [],
  ...Object.fromEntries(TEMPLATES.map(rel => [rel, []])),
}
const SPEC_NAME = /\b(workflow|safety|checks|packaging|skills|repository|eval|host-facts|sources|overview)\.md\b/
test('skill files link only what the skills spec allows, each to a file, and cite no plugin spec', () => {
  for (const [rel, allowed] of Object.entries(LINKS)) {
    const text = read(rel)
    const linked = [...new Set(linkTargets(text).map(t => t.split('#')[0]))].sort()
    assert.deepEqual(linked, allowed, rel)
    for (const file of linked) assert.ok(fs.existsSync(path.join(root, path.dirname(rel), file)), `${rel} links ${file}, which does not exist`)
    assert.doesNotMatch(text, SPEC_NAME, `${rel} cites a plugin spec`)
  }
})

test('the core has its four headings and no frontmatter, link, backtick or command', () => {
  const raw = read(CORE)
  assert.ok(!raw.startsWith('---'), 'no frontmatter')
  assert.deepEqual(unfenced(raw).filter(l => l.startsWith('#')), ['# devflow core', '## When to use devflow', '## Safety', '## Working rules'])
  assert.deepEqual(linkTargets(raw), [])
  assert.doesNotMatch(raw, /`|\bgit\b|\.git\b|devflow-check|\bnode\b/i)
})

const SAFETY = [
  '- Before editing, verify the checked-out branch. Edit the default branch only when the user explicitly asks in this session or a project or global instruction known to be written or approved by the user names default-branch work. Otherwise create or reuse this task\'s branch without asking. If no command can, or the branch is unknown, hold edits and ask for a task branch, never offering the default. A folder confirmed to lack version control needs none.',
  '- Never push to the default branch.',
]
const WORKING_RULES = [
  '- Honor explicit requirements; challenge only genuine conflicts.',
  '- Add no speculative features, options, wrappers, abstractions or dependencies.',
  '- Choose the smallest design that meets the criteria: the first option that fully works among project code, the standard library or platform, installed dependencies, one clear line, then minimal readable code. Prefer fewer lines when equally clear.',
  '- Prefer deletion; merge only equivalent paths. Make the minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code.',
  '- Give new nontrivial logic (a branch, loop, parser, money or security code) one small test or assert self-check; it is not an extra.',
  '- Comment only the why.',
  '- Preserve edge cases, conventions, interfaces, validation, error handling, security, accessibility and data.',
  '- Resolve technical facts from evidence and state low-risk technical assumptions. Code never settles business rules or authority; the user does. Ask open decisions together, recommended first with each outcome; reopen settled ones only on new evidence or request.',
  '- Start a bug fix with a failing test. Run the affected tests once after a change, the full tests once at the end, and one independent review per pull request. Rerun a passing test only after a code change or for a hard bug or irreversible change. After two failed fixes of one problem, ask the user.',
  '- Never skip, weaken or offer to skip a gate, approval or required check.',
  '- Keep documents and reports to what is needed, without padding or retelling the diff; reports name what failed or is unchecked.',
  '- When the request and its tests are done, stop; only mention other improvements.',
]
const FIRST_STEP = 'Before the first edit, list what the request leaves open that only the user can know; if anything, stop and ask, even if a default is easy to change. '
test('the core keeps its first step, Safety lines and Working rules, and an implementer brief passes the step and the rules on', () => {
  assert.ok(section(read(CORE), '## When to use devflow').trim().startsWith(FIRST_STEP))
  assert.equal(section(read(CORE), '## Safety').trim(), SAFETY.join('\n'))
  assert.equal(section(read(CORE), '## Working rules').trim(), WORKING_RULES.join('\n'))
  assert.match(read(REVIEW), /may commit but never push or publish, and the core's first-edit step and Working rules word for word/)
})

test('only the user approves, code starts at build: ready, and only a listed path, several pull requests or a request bring a contract', () => {
  assert.match(read(CONTRACT), /Only the user approves that exact text; silence, a part or another choice is none and leaves no note\./)
  assert.match(section(read(ENTRY), '## Gates'), /^- Code under a contract starts only when `approval <folder>` prints `build: ready`\./m)
  assert.match(section(read(ENTRY), '## Gates'), /^- Before edits verify the branch yourself, in `\.git\/HEAD` if you have no shell, and apply the core's branch rule\.$/m)
  assert.match(section(read(ENTRY), '## Gates'), /^- Tests the user rules out block no edit; report them unrun\.$/m)
  assert.match(section(read(CONTRACT), '## Write it').trim(), /^Until the user answers the open decisions, change no draft, not even to fill an obvious gap\. Then fill in /)
  const flat = rel => read(rel).replace(/\s+/g, ' ')
  assert.ok(section(read(CORE), '## When to use devflow').includes('A change needs a contract the owner approves before code only if it touches a path in docs/risk-paths.txt, needs several pull requests, or the user asks for one. '))
  assert.ok(section(read(CORE), '## When to use devflow').trim().endsWith("Report what cannot be undone; change real data only on the user's word."))
  assert.ok(flat(CONTRACT).includes('names the only cases; neither the subject nor the size of a change brings one.'))
  assert.ok(flat('docs/specs/workflow.md').includes('A change needs a contract only when it touches a path in `docs/risk-paths.txt` ([format](checks.md#gate)), needs several pull requests, or the user asks for one.'))
  assert.match(flat(REVIEW), /report what changed since the review, without a second one\./)
  // No audit of a contract's text (slim-contract).
  for (const rel of [CORE, ENTRY, CONTRACT, REVIEW, DEPLOY, 'docs/specs/workflow.md', 'docs/specs/safety.md']) assert.doesNotMatch(read(rel), /\baudit/i, rel)
})

test('the helper runs from beside the entry and works on the contract template: missing, approved, stale after an edit', () => {
  // Quoted, and never searched for (docs/specs/checks.md, Running it).
  assert.ok(read(ENTRY).includes('node "<devflow skill directory>/scripts/devflow-check.cjs" <command>'))
  const dir = tmpdir('skills-approval-')
  const helper = path.join(root, 'skills/devflow/scripts/devflow-check.cjs')
  const run = (...args) => spawnSync(process.execPath, [helper, ...args], { cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 15000 }).stdout
  fs.writeFileSync(path.join(dir, 'contract.md'), read(TEMPLATES[0]))
  const digest = /^approval: missing ([0-9a-f]{64})$/m.exec(run('approval', '.'))?.[1]
  assert.ok(digest)
  assert.match(run('approve', '.', digest, '--by', 'owner'), /^build: ready$/m)
  fs.appendFileSync(path.join(dir, 'contract.md'), 'edit\n')
  assert.match(run('approval', '.'), /^approval: stale [0-9a-f]{64}\nbuild: hold$/m)
})

test('the templates open with one header comment, keep their sections, link nothing and hold no progress', () => {
  const sections = {
    'contract.md': ['Goal', 'Done when', 'Out of scope', 'Decisions', 'Risks and undo'],
    'REVIEW.md': ['Passes', 'What Important means here', 'Nits', 'Do not report'],
  }
  for (const rel of TEMPLATES) {
    const name = path.basename(rel)
    const text = read(rel)
    const [first, second, ...rest] = text.split('\n')
    assert.match(first, /^<!-- devflow template: save as \S.* delete this comment\..* -->$/, name)
    assert.match(second, name === 'REVIEW.md' ? /^# Review instructions$/ : /^# Contract: <title>$/, name)
    assert.deepEqual(unfenced(text).filter(l => l.startsWith('## ')).map(l => l.slice(3)), sections[name], name)
    assert.doesNotMatch(text, /\]\(|https?:\/\/|^Status: |^## .*(status|progress|next action)/im, name)
    // A ticked box would edit an approved document and make it stale (#419).
    assert.doesNotMatch(text, /^\s*- \[[ xX]\] /m, name)
    // Every placeholder is one <...> phrase on one line.
    assert.equal(rest.join('\n').replace(/<[^<>\n]+>/g, '').match(/[<>]/g), null, name)
  }
  assert.match(read(TEMPLATES[1]), /^Generated files and anything CI already enforces, except a weakened, skipped or deleted check\.$/m)
})
