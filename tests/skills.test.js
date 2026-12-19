'use strict'
// Structure and safety of the skills (docs/specs/skills.md): skill set and names, frontmatter and invocation policy,
// links, the helper command line, one check each for the approval gate and the default-branch gate, and retired terms.
// Skill wording is reviewed, not pinned here; the lean startup bytes are frozen in lean-session.test.js.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const tmpdir = require('./tmpdir')

const root = path.join(__dirname, '..')
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n')
const INDEPENDENT = ['agent-instruction-design', 'decision-interview', 'write-prompts']
const STAGES = ['plan', 'design', 'build', 'test', 'deploy', 'maintain']
const ENTRY = 'skills/devflow/SKILL.md'
const DELEGATION = 'skills/devflow/references/delegation.md'
const DIAGNOSIS = 'skills/devflow/references/diagnosis.md'
const RECOVERY = 'skills/devflow/references/recovery.md'
const COMMON = 'skills/devflow/references/common.md'
const RESTRAINT = 'skills/devflow-restraint/SKILL.md'
const RESTRAINT_READERS = ['plan', 'design', 'test']
const stageFile = s => `skills/devflow-${s}/SKILL.md`
const title = s => s[0].toUpperCase() + s.slice(1)
const lifecycleFiles = () => [ENTRY, COMMON, DELEGATION, DIAGNOSIS, RECOVERY, RESTRAINT, ...STAGES.map(stageFile)]
const frontOf = text => /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? ''
const descriptionOf = text => /^description: (.*)$/m.exec(frontOf(text))[1]
const unquoted = d => d.replace(/^"|"$/g, '')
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
const localLinks = text => linkTargets(text).filter(t => !/^[a-z][a-z0-9+.-]+:/i.test(t) && !t.startsWith('#'))
const section = (text, heading) => {
  const lines = text.split('\n')
  const start = lines.findIndex(l => l === heading)
  if (start < 0) return ''
  const level = heading.match(/^#+/)[0].length
  const end = lines.findIndex((l, i) => i > start && new RegExp(`^#{1,${level}} `).test(l))
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n')
}

test('every skill names itself after its folder, and the set is the entry, six stages, the lean and restraint skills and three independent skills', () => {
  const names = fs.readdirSync(path.join(root, 'skills')).sort()
  assert.deepEqual(names, ['devflow', 'devflow-lean', 'devflow-restraint', ...STAGES.map(s => 'devflow-' + s), ...INDEPENDENT].sort())
  for (const name of names) {
    const front = frontOf(read(`skills/${name}/SKILL.md`))
    assert.match(front, new RegExp(`^name: ${name}$`, 'm'), name)
    assert.match(front, /^description: \S/m, name)
  }
})

test('independent skills ship as SKILL.md and agents/openai.yaml without mentioning devflow or each other', () => {
  for (const name of INDEPENDENT) {
    const entries = fs.readdirSync(path.join(root, 'skills', name), { recursive: true }).map(f => f.replace(/\\/g, '/'))
    assert.deepEqual(entries.sort(), ['SKILL.md', 'agents', 'agents/openai.yaml'], name)
    for (const rel of [`skills/${name}/SKILL.md`, `skills/${name}/agents/openai.yaml`]) {
      const text = read(rel)
      assert.doesNotMatch(text, /devflow|\.\.\//i, rel)
      for (const other of INDEPENDENT.filter(n => n !== name)) assert.ok(!text.includes(other), `${rel} names ${other}`)
    }
    assert.match(read(`skills/${name}/agents/openai.yaml`), /^policy:\n  allow_implicit_invocation: true$/m, name)
  }
  for (const rel of lifecycleFiles()) for (const name of INDEPENDENT) assert.ok(!read(rel).includes(name), `${rel} names ${name}`)
})

// Six explicit-only stage skills under one header, each linking back to the entry.
test('stage skills: explicit-only header on both hosts and the shipped files', () => {
  for (const s of STAGES) {
    const dir = `skills/devflow-${s}`
    assert.deepEqual(fs.readdirSync(path.join(root, dir)).sort(), s === 'design' ? ['SKILL.md', 'agents', 'assets'] : ['SKILL.md', 'agents'], dir)
    assert.deepEqual(fs.readdirSync(path.join(root, dir, 'agents')), ['openai.yaml'], dir)
    assert.match(read(`${dir}/agents/openai.yaml`),
      /^interface:\n  display_name: "[^"\n]+"\n  short_description: "[^"\n]+"\npolicy:\n  allow_implicit_invocation: false\n$/, dir)
    const text = read(stageFile(s))
    assert.match(text, new RegExp(`^---\\nname: devflow-${s}\\ndescription: Runs ${title(s)}\\. Use when explicitly invoked\\.\\ndisable-model-invocation: true\\n---\\n`), dir)
    assert.ok(text.includes('(../devflow/SKILL.md)'), `${dir} links the entry`)
    assert.doesNotMatch(text, /!`|\$ARGUMENTS/, `${dir}: nothing runs at invocation`)
  }
  assert.doesNotMatch(frontOf(read(ENTRY)), /disable-model-invocation/, 'the entry stays model-invocable')
})

test('the entry links common, delegation and lean and ships only the expected references and helper', () => {
  const entry = read(ENTRY)
  assert.deepEqual([...new Set(localLinks(entry).map(t => t.split('#')[0]))].sort(), ['../devflow-lean/SKILL.md', 'references/common.md', 'references/delegation.md'])
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow')).sort(), ['SKILL.md', 'references', 'scripts'])
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow/references')).sort(), ['common.md', 'delegation.md', 'diagnosis.md', 'recovery.md'])
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow/scripts')), ['devflow-check.cjs'])
  // The helper runs from beside the loaded SKILL.md, quoted, and is never searched for (docs/specs/checks.md, Running it).
  assert.ok(entry.includes('node "<entry directory>/scripts/devflow-check.cjs" <command>'))
})

// docs/specs/skills.md, Links and references: one level, inside skills/, no plugin spec cited.
const ALLOWED_LINKS = {
  [ENTRY]: ['references/common.md', 'references/delegation.md', '../devflow-lean/SKILL.md'],
  'skills/devflow-lean/SKILL.md': [],
  [RESTRAINT]: [],
  [COMMON]: [],
  [DELEGATION]: [],
  [DIAGNOSIS]: [],
  [RECOVERY]: [],
  ...Object.fromEntries(STAGES.map(s => [stageFile(s), ['../devflow/SKILL.md',
    ...(RESTRAINT_READERS.includes(s) ? ['../devflow-restraint/SKILL.md'] : []),
    ...(s === 'build' || s === 'test' ? ['../devflow/references/delegation.md'] : []),
    ...(s === 'build' || s === 'test' || s === 'maintain' ? ['../devflow/references/diagnosis.md'] : []),
    ...(s === 'build' ? ['../devflow/references/recovery.md'] : []),
    ...(s === 'plan' ? ['../devflow-design/assets/intent.md'] : []),
    ...(s === 'design' ? ['assets/spec.md', 'assets/plan.md', 'assets/REVIEW.md'] : [])]])),
}
const SPEC_NAME = /\b(workflow|safety|checks|packaging|skills|repository|eval|host-facts|sources|overview)\.md\b/
test('skill files link only what the skills spec allows, each to a file, and cite no plugin spec', () => {
  for (const [rel, allowed] of Object.entries(ALLOWED_LINKS)) {
    const text = read(rel)
    const linked = new Set()
    for (const t of localLinks(text)) {
      const file = t.split('#')[0]
      linked.add(file)
      assert.ok(allowed.includes(file), `${rel} links ${t}`)
      assert.ok(fs.existsSync(path.join(root, path.dirname(rel), file)), `${rel} links ${t}, which does not exist`)
    }
    // The links are also required: a file links exactly the targets listed for it, each at least once.
    assert.deepEqual([...linked].sort(), [...allowed].sort(), `${rel} link set`)
    assert.doesNotMatch(text, SPEC_NAME, `${rel} cites a plugin spec`)
  }
})

// The two gates the entry must keep: user-approved approval hashes before a consequential build or merge, and no edits on a default or unknown branch.
test('the entry keeps the approval gate and the default-branch gate, and the templates and helper agree on approval', () => {
  const entry = read(ENTRY)
  assert.match(entry, /For consequential build\/merge verify user-approved `approval <folder>` hashes/)
  assert.match(entry, /Default\/unknown blocks edits/)
  for (const name of ['intent.md', 'spec.md', 'plan.md', 'REVIEW.md']) {
    const lines = read(`skills/devflow-design/assets/${name}`).split('\n')
    assert.doesNotMatch(lines.join('\n'), /^Status: /m, name)
    if (name !== 'REVIEW.md') assert.match(lines[0], /^# /, name)
  }
  // The commands the files name work on a template: a folder is missing, then unverified without Git, then stale after an edit.
  const dir = tmpdir('skills-approval-')
  const helper = path.join(root, 'skills/devflow/scripts/devflow-check.cjs')
  const run = (...args) => {
    const r = spawnSync(process.execPath, [helper, ...args], { encoding: 'utf8', windowsHide: true, timeout: 15000 })
    return { status: r.status, stdout: r.stdout + r.stderr }
  }
  fs.writeFileSync(path.join(dir, 'intent.md'), read('skills/devflow-design/assets/intent.md'))
  const digest = /^intent: missing ([0-9a-f]{64})$/m.exec(run('approval', dir).stdout)?.[1]
  assert.ok(digest)
  assert.equal(run('approve', dir, 'intent', digest, '--by', 'owner').status, 0)
  const after = run('approval', dir)
  assert.match(after.stdout, new RegExp(`^intent: unverified ${digest} \\(no git\\)$`, 'm'))
  assert.match(after.stdout, /^build: hold$/m)
  fs.appendFileSync(path.join(dir, 'intent.md'), 'edit\n')
  assert.match(run('approval', dir).stdout, /^intent: stale [0-9a-f]{64}$/m)
})

test('every skill file is ASCII where the Windows read path needs it: the entry, Build and decision-interview', () => {
  for (const rel of [ENTRY, stageFile('build'), 'skills/decision-interview/SKILL.md']) assert.deepEqual(read(rel).match(/[^\x00-\x7f]/g) ?? [], [], rel)
})

test('the Design templates keep their sections, link nothing and hold no progress section', () => {
  const expected = {
    'intent.md': ['Problem', 'Outcome', 'Affected users and systems', 'Constraints', 'Decisions', 'Open questions',
      'Acceptance criteria', 'Scope, exclusions, dependencies and permissions'],
    'spec.md': ['Goal', 'Rules', 'Acceptance criteria and assertions', 'Contracts changed', 'Preservation'],
    'plan.md': ['Goal', 'Files and order', 'Git', 'Inputs and conditions', 'Commands and expected assertions', 'CI', 'Risks',
      'Dependencies', 'Evidence links', 'Decided', 'Rejected alternatives'],
    'REVIEW.md': ['Passes', 'What Important means here', 'Nits', 'Do not report'],
  }
  const dir = path.join(root, 'skills/devflow-design/assets')
  assert.deepEqual(fs.readdirSync(dir).sort(), Object.keys(expected).sort())
  const headings = text => unfenced(text).filter(l => l.startsWith('## ')).map(l => l.slice(3))
  for (const [name, order] of Object.entries(expected)) {
    const text = read(`skills/devflow-design/assets/${name}`)
    assert.ok(text.length < 2000, name)
    assert.doesNotMatch(text, /\]\(|https?:\/\//, `${name} links nothing`)
    assert.deepEqual(headings(text), order, name)
    assert.doesNotMatch(text, /^## .*(status|progress|next action)/im, name)
  }
  // #419: a ticked box would edit an approved document and make it stale; criteria are met in the PR's evidence.
  for (const name of Object.keys(expected)) assert.doesNotMatch(read(`skills/devflow-design/assets/${name}`), /^\s*- \[[ xX]\] /m, name)
})

// docs/specs/skills.md, Skill descriptions.
const OPENING_VERBS = ['Asks', 'Designs', 'Guides', 'Runs', 'Writes']
const sentences = d => d.split(/(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean)
const whatThenWhen = d => {
  const s = sentences(unquoted(d))
  return s.length === 2 && OPENING_VERBS.includes(s[0].split(/[\s,]/)[0]) && !/Use when/.test(s[0]) && s[1].startsWith('Use when ')
}
const plainColon = d => !/^"/.test(d) && /: /.test(d.replace(/`[^`]*`/g, ''))
test('skill descriptions: two sentences, what then when, third person; the entry names no independent skill', () => {
  for (const name of fs.readdirSync(path.join(root, 'skills'))) {
    const d = descriptionOf(read(`skills/${name}/SKILL.md`))
    assert.ok(whatThenWhen(d), `${name}: what it does, then "Use when"`)
    assert.doesNotMatch(d, /\byou(r)?\b/i, name)
    assert.ok(!plainColon(d), `${name}: unquoted ": " in its description`)
  }
  const entry = descriptionOf(read(ENTRY))
  for (const name of INDEPENDENT) assert.ok(!entry.includes(name), name)
})

test('size: lifecycle SKILL.md files stay under 500 lines (token limits: tests/devflow-token-budget.cjs)', () => {
  for (const rel of lifecycleFiles()) assert.ok(read(rel).split('\n').length < 500, rel)
})

const datedOrVersioned = text => /\b20\d\d-\d\d-\d\d\b|\bv?\d+\.\d+\.\d+\b/.test(text)
test('the project AGENTS.md holds no date or version', () => {
  assert.ok(!datedOrVersioned(read('AGENTS.md')))
})

// docs/specs/skills.md, Retired terms: shipped and operating text names no retired work-memory mechanism and no memory tool.
const RETIRED = [/resume card/i, /\bledgers?\b/i, /\bcheckpoints?\b/i, /state block/i, /change-check/i, /assigned changes?\b/i,
  /NO_ISSUE_RULE/, /devflow-state/i, /membaton/i, /claude-mem/i]
// "hook" is retired as a plugin mechanism; Git's hooks, the pre-push gate and instruction-design hook messages stay. It is
// checked in prose only: the helper's code handles Git's hooks directory.
const HOOK = /\bhooks?\b/i
const HOOK_ALLOWED = /hook messages|pre-push hook|Git hooks?|hooks? paths?|hook scripts|ships no hooks/gi
const PROSE = /\.(md|ya?ml|json)$/
const SCANNED = ['skills', 'docs/specs', 'AGENTS.md', 'README.md', '.github', 'distribution']
// skills.md's Retired terms section describes the retired mechanisms by definition.
const scannable = (rel, text) => rel === 'docs/specs/skills.md' ? text.replace(section(text, '## Retired terms'), '') : text
const retiredIn = (rel, text) => {
  const found = RETIRED.filter(re => re.test(text)).map(String)
  if (PROSE.test(rel) && HOOK.test(text.replace(/`[^`\n]*`/g, '').replace(HOOK_ALLOWED, ''))) found.push('hook')
  return found
}
test('retired terms: skills, specs, AGENTS.md, README.md, .github and distribution name no retired mechanism (#407)', () => {
  const tracked = spawnSync('git', ['ls-files', '-z', '--', ...SCANNED], { cwd: root, encoding: 'utf8' })
  assert.equal(tracked.status, 0, tracked.stderr)
  const files = tracked.stdout.split('\0').filter(Boolean)
  assert.ok(files.includes(ENTRY) && files.includes('AGENTS.md') && files.includes('.github/workflows/test.yml'), files.join())
  for (const rel of files) {
    if (!fs.existsSync(path.join(root, rel))) continue
    assert.deepEqual(retiredIn(rel, scannable(rel, read(rel))), [], `${rel} names a retired term`)
  }
})

test('README lists the shipped independent skills and gives each host its install commands as separate bash lines', () => {
  const readme = read('README.md')
  for (const name of INDEPENDENT) assert.ok(readme.includes('`' + name + '`'), name)
  const install = section(readme, '## Install')
  const bash = [...install.matchAll(/^```bash\n([\s\S]*?)^```$/gm)].flatMap(m => m[1].split('\n'))
  for (const host of ['codex', 'claude']) {
    assert.ok(bash.some(l => l.startsWith(`${host} plugin marketplace add `)), host)
    assert.ok(bash.some(l => new RegExp(`^${host} plugin (add|install) `).test(l)), host)
  }
})

test('devflow-lean is an explicit-only skill with a closed frontmatter and the stage yaml shape', () => {
  const head = /^---\nname: devflow-lean\ndescription: Guides lean coding\. Use when explicitly invoked\.\ndisable-model-invocation: true\n---\n\n[^\n]/
  const text = read('skills/devflow-lean/SKILL.md')
  assert.match(text, head)
  // Raw bytes: LF only, no trailing blanks and exactly one final LF (spec rule 2); read() would hide a CRLF file.
  const raw = fs.readFileSync(path.join(root, 'skills/devflow-lean/SKILL.md'), 'utf8')
  assert.ok(!raw.includes('\r') && !/[ \t]\n/.test(raw) && raw.endsWith('\n') && !raw.endsWith('\n\n'))
  assert.deepEqual(frontOf(text).split('\n').map(l => l.split(':')[0]), ['name', 'description', 'disable-model-invocation'])
  assert.ok(whatThenWhen(descriptionOf(text)))
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow-lean'), { recursive: true }).map(f => f.replace(/\\/g, '/')).sort(), ['SKILL.md', 'agents', 'agents/openai.yaml'])
  const yaml = read('skills/devflow-lean/agents/openai.yaml')
  assert.equal(yaml, 'interface:\n  display_name: "Devflow Lean"\n  short_description: "Apply devflow lean coding advice"\npolicy:\n  allow_implicit_invocation: false\n')
  assert.match(yaml, /^interface:\n  display_name: "[^"\n]+"\n  short_description: "[^"\n]+"\npolicy:\n  allow_implicit_invocation: false\n$/)
})

// Spec rule 12 and AC2: the retired reference is gone everywhere except one historical sentence.
const RETIRED_LEAN = ['references/' + 'lean.md', 'lean.md ' + 'loaded']
const EXEMPT_LEAN = 'the advisory `references/' + 'lean.md` and the check and intent wording of'
const retiredLean = (rel, text) => {
  const flatText = text.replace(/\s+/g, ' ')
  const kept = rel === 'docs/specs/packaging.md' ? flatText.replaceAll(EXEMPT_LEAN, '') : flatText
  return RETIRED_LEAN.filter(s => kept.includes(s))
}
test('no reference to the retired lean reference remains outside archived and change documents', () => {
  const tracked = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
  assert.equal(tracked.status, 0, tracked.stderr)
  let exempt = 0
  for (const rel of tracked.stdout.split('\0').filter(f => f && !/^docs\/(archive|changes)\//.test(f) && /\.(md|js|cjs|json|ya?ml|sh|toml)$/.test(f))) {
    if (!fs.existsSync(path.join(root, rel))) continue
    const text = read(rel)
    assert.deepEqual(retiredLean(rel, text), [], `${rel} names the retired lean reference`)
    if (rel === 'docs/specs/packaging.md') exempt += text.replace(/\s+/g, ' ').split(EXEMPT_LEAN).length - 1
  }
  assert.equal(exempt, 1, 'exactly the one historical 0.21.0 closure sentence stays')
  assert.ok(!fs.existsSync(path.join(root, 'skills/devflow', RETIRED_LEAN[0])))
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow/references')).sort(), ['common.md', 'delegation.md', 'diagnosis.md', 'recovery.md'])
})

test('devflow-restraint is an explicit-only skill with a closed frontmatter, the stage yaml shape and exactly Plan, Design and Test as readers', () => {
  const text = read(RESTRAINT)
  assert.match(text, /^---\nname: devflow-restraint\ndescription: Guides [^\n]+\. Use when explicitly invoked\.\ndisable-model-invocation: true\n---\n\n[^\n]/)
  assert.doesNotMatch(text, /\b(MUST|NEVER|CRITICAL|ALWAYS|IMPORTANT)\b/)
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow-restraint'), { recursive: true }).map(f => f.replace(/\\/g, '/')).sort(), ['SKILL.md', 'agents', 'agents/openai.yaml'])
  assert.match(read('skills/devflow-restraint/agents/openai.yaml'), /^interface:\n  display_name: "[^"\n]+"\n  short_description: "[^"\n]+"\npolicy:\n  allow_implicit_invocation: false\n$/)
  const readers = STAGES.filter(s => read(stageFile(s)).includes('(../devflow-restraint/SKILL.md)'))
  assert.deepEqual(readers, RESTRAINT_READERS)
})
