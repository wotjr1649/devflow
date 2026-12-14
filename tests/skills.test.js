'use strict'
// The skills of docs/specs/skills.md and the workflow rules of docs/specs/workflow.md that the skill text carries: layout,
// explicit-only stage skills, the approval rule, the stage gate, evidence fields, links, descriptions and retired terms.
// Each test ends with a counterexample the check must reject.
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
const stageFile = s => `skills/devflow-${s}/SKILL.md`
const title = s => s[0].toUpperCase() + s.slice(1)
const lifecycleFiles = () => [ENTRY, DELEGATION, ...STAGES.map(stageFile)]
const frontOf = text => /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? ''
const descriptionOf = text => /^description: (.*)$/m.exec(frontOf(text))[1]
const unquoted = d => d.replace(/^"|"$/g, '')
// Lines outside fenced code; fenced lines become empty.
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

test('every skill names itself after its folder, and the set is the entry, six stages and three independent skills', () => {
  const names = fs.readdirSync(path.join(root, 'skills')).sort()
  assert.deepEqual(names, ['devflow', ...STAGES.map(s => 'devflow-' + s), ...INDEPENDENT].sort())
  for (const name of names) {
    const front = frontOf(read(`skills/${name}/SKILL.md`))
    assert.match(front, new RegExp(`^name: ${name}$`, 'm'), name)
    assert.match(front, /^description: \S/m, name)
  }
  assert.ok(!names.includes('devflow-resume'), 'counterexample guard: the resume skill is gone')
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

// Spec rule 7: six explicit-only stage skills, each under the same header, linking back to the entry, saying what it reads
// and leaves, and ending in an exit checklist.
const stageHead = text => /^---\nname: (devflow-[a-z]+)\ndescription: "([^"\n]+)"\ndisable-model-invocation: true\n---\n\n# ([A-Z][a-z]+)\n\nRead the \[devflow\]\(\.\.\/devflow\/SKILL\.md\) entry first unless it is loaded; its rules and safety apply here\.\n/.exec(text)
test('stage skills: exact header, explicit-only on both hosts, Reads, Leaves and an exit checklist', () => {
  for (const s of STAGES) {
    const dir = `skills/devflow-${s}`
    assert.deepEqual(fs.readdirSync(path.join(root, dir)).sort(), s === 'design' ? ['SKILL.md', 'agents', 'assets'] : ['SKILL.md', 'agents'], dir)
    assert.deepEqual(fs.readdirSync(path.join(root, dir, 'agents')), ['openai.yaml'], dir)
    assert.match(read(`${dir}/agents/openai.yaml`),
      /^interface:\n  display_name: "[^"\n]+"\n  short_description: "[^"\n]+"\npolicy:\n  allow_implicit_invocation: false\n$/, dir)
    const text = read(stageFile(s))
    const head = stageHead(text)
    assert.ok(head, `${dir}: header`)
    assert.equal(head[1], 'devflow-' + s)
    assert.equal(head[3], title(s))
    assert.match(head[2], /^Runs devflow's [A-Z][a-z]+ stage: [^.]+\. Use when the user runs this command\.$/, dir)
    assert.match(text, /^Reads: /m, dir)
    assert.match(text, /^Leaves: /m, dir)
    // The exit check is a checklist: an Exit section, or Deploy's Readiness gate.
    const exit = section(text, s === 'deploy' ? '## Readiness' : '## Exit')
    assert.ok(exit.trim().split('\n').filter(l => /^[-\s]/.test(l)).every(l => l.startsWith('- [ ] ') || l.startsWith('  ')), `${dir}: exit checklist`)
    assert.ok(exit.includes('- [ ] '), dir)
    assert.doesNotMatch(text, /!`|\$ARGUMENTS/, `${dir}: nothing runs at invocation`)
  }
  const good = read(stageFile('build'))
  assert.ok(!stageHead(good.replace('disable-model-invocation: true\n', '')), 'counterexample: model-invocable')
  assert.ok(!stageHead(good.replace('disable-model-invocation: true\n', 'disable-model-invocation: true\nallowed-tools: Bash\n')), 'counterexample: an extra key')
  assert.ok(!stageHead(good.replace('entry first unless it is loaded', 'entry')), 'counterexample: another guard')
  assert.doesNotMatch(frontOf(read(ENTRY)), /disable-model-invocation/, 'the entry stays model-invocable')
})

test('the entry names the six stage files by one path pattern and links the delegation reference; only they, the helper and nothing else sit beside it', () => {
  const entry = read(ENTRY)
  const set = text => [...new Set(localLinks(text).map(t => t.split('#')[0]))].sort()
  assert.deepEqual(set(entry), ['references/delegation.md'])
  // The pattern names every stage file, each of which exists, and the entry says to read it, not invoke it.
  const pattern = /`\.\.\/devflow-<([a-z|]+)>\/SKILL\.md`/.exec(entry)
  assert.ok(pattern, 'stage file pattern')
  assert.deepEqual(pattern[1].split('|'), STAGES)
  for (const s of STAGES) assert.ok(fs.existsSync(path.join(root, stageFile(s))), s)
  assert.match(entry, /When a stage applies, read its file by path; never invoke it as a skill\./)
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow')).sort(), ['SKILL.md', 'references', 'scripts'])
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow/references')), ['delegation.md'])
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow/scripts')), ['devflow-check.cjs'])
  // The helper runs from beside the loaded SKILL.md, quoted, and is never searched for (docs/specs/checks.md, Running it).
  assert.ok(entry.includes('node "<directory of this SKILL.md>/scripts/devflow-check.cjs" <command>'))
  assert.match(entry, /if unknown, hold the check;\s+never search for it/)
  assert.notDeepEqual(/`\.\.\/devflow-<([a-z|]+)>/.exec(entry.replace('|test|', '|'))[1].split('|'), STAGES, 'counterexample')
})

// docs/specs/skills.md, Links and references: one level, inside skills/, no plugin spec cited.
const ALLOWED_LINKS = {
  [ENTRY]: ['references/delegation.md'],
  [DELEGATION]: [],
  ...Object.fromEntries(STAGES.map(s => [stageFile(s), ['../devflow/SKILL.md',
    ...(s === 'build' || s === 'test' ? ['../devflow/references/delegation.md'] : []),
    ...(s === 'plan' ? ['../devflow-design/assets/intent.md'] : []),
    ...(s === 'design' ? ['assets/spec.md', 'assets/plan.md', 'assets/REVIEW.md'] : [])]])),
}
const SPEC_NAME = /\b(workflow|safety|checks|packaging|skills|repository|eval|host-facts|sources|overview)\.md\b/
test('skill files link only what the skills spec allows, each to a file, and cite no plugin spec', () => {
  for (const [rel, allowed] of Object.entries(ALLOWED_LINKS)) {
    const text = read(rel)
    for (const t of localLinks(text)) {
      const file = t.split('#')[0]
      assert.ok(allowed.includes(file), `${rel} links ${t}`)
      assert.ok(fs.existsSync(path.join(root, path.dirname(rel), file)), `${rel} links ${t}, which does not exist`)
    }
    assert.doesNotMatch(text, SPEC_NAME, `${rel} cites a plugin spec`)
  }
  assert.ok(!ALLOWED_LINKS[stageFile('build')].includes('../devflow-plan/SKILL.md'), 'counterexample: a stage links a sibling')
  assert.match('see workflow.md', SPEC_NAME, 'counterexample: prose citation')
})

// Folder approval spec rule 8: documents hold no Status line; the stage files name only the helper's approve and approval.
test('the approval rule: templates hold no Status line, and the files name approve and approval <folder>', () => {
  for (const name of ['intent.md', 'spec.md', 'plan.md', 'REVIEW.md']) {
    const lines = read(`skills/devflow-design/assets/${name}`).split('\n')
    assert.doesNotMatch(lines.join('\n'), /^Status: /m, name)
    if (name !== 'REVIEW.md') assert.match(lines[0], /^# /, name)
  }
  const entry = read(ENTRY)
  assert.match(entry, /Only the user approves: `approval <folder>` prints gate digests; after approval run\s+`approve` with that digest and commit `approval\.json` alone\. Git-free, `unverified \(no git\)` is `approved`\s+once the user approved that digest in their own working copy; else ask once\./)
  const design = read(stageFile('design'))
  assert.match(design, /Run `approval <folder>` and show the user the digest/)
  assert.match(design, /Run `approve <folder> intent\|design <digest> --by <approver>` with the digest shown/)
  assert.match(design, /In Git, commit `approval\.json` alone, then run `approval <folder>`: expect `approved`; Git-free,\s+`unverified \(no git\)`/)
  assert.match(section(design, '## Exit'), /`build: ready` \(Git-free: `unverified \(no git\)`\)/)
  assert.match(design, /`unverified` gate is approved again the same way once the user confirms the current content/)
  assert.match(section(design, '## Trust or security'), /READY naming the\s+design digest\s+from `approval <folder>`/)
  assert.doesNotMatch(design, /sha256sum|Get-FileHash|grep -v/)
  const build = read(stageFile('build'))
  assert.match(build, /run `approval <folder>` first: Build starts on `build: ready`, else return to\s+Design\./)
  assert.match(build, /Git-free, every gate reads `unverified \(no git\)`, which counts as `approved` once the user\s+approved that digest in a conversation; a later session takes a matching record as that approval only in the user's\s+own working copy and asks once for a copied, received or unknown-origin folder; until then hold/)
  assert.match(build, /approve an `unverified` gate again with `approve` and a record-only commit once the user confirms/)
  for (const file of [...lifecycleFiles(), ...['intent', 'spec', 'plan', 'REVIEW'].map(n => `skills/devflow-design/assets/${n}.md`)]) {
    assert.doesNotMatch(read(file), /--hash/, file)
  }
  // The commands the files name work on a template: a folder is missing, then unverified without Git, then stale after an edit.
  const dir = tmpdir('skills-approval-')
  const helper = path.join(root, 'skills/devflow/scripts/devflow-check.cjs')
  const run = (...args) => {
    const r = spawnSync(process.execPath, [helper, ...args], { encoding: 'utf8', windowsHide: true, timeout: 15000 })
    return { status: r.status, stdout: r.stdout + r.stderr }
  }
  fs.writeFileSync(path.join(dir, 'intent.md'), read('skills/devflow-design/assets/intent.md'))
  const shown = run('approval', dir)
  const digest = /^intent: missing ([0-9a-f]{64})$/m.exec(shown.stdout)?.[1]
  assert.ok(digest, shown.stdout)
  assert.equal(run('approve', dir, 'intent', digest, '--by', 'owner').status, 0)
  const after = run('approval', dir)
  assert.match(after.stdout, new RegExp(`^intent: unverified ${digest} \\(no git\\)$`, 'm'))
  assert.match(after.stdout, /^build: hold$/m)
  fs.appendFileSync(path.join(dir, 'intent.md'), 'edit\n')
  assert.match(run('approval', dir).stdout, /^intent: stale [0-9a-f]{64}$/m, 'counterexample: an edit after approval')
  assert.notEqual(run('approve', dir, 'intent', digest, '--by', 'owner').status, 0, 'counterexample: a digest the user did not see')
  assert.throws(() => assert.doesNotMatch('Status: draft', /^Status: /m), 'counterexample: a Status line in a template')
})

// Spec rule 3: the gate table in the entry and in workflow.md, rows in stage order.
const GATE = [['Incident or regression', 'Maintain'], ['`intent` gate not', 'Plan'], ['`design`', 'Design'], ['build: ready', 'Build'],
  ['PR', 'Test'], ['not archived', 'Deploy']]
const gateRows = text => unfenced(text).filter(l => /^\| /.test(l) && !/^\|[-| ]+\|$/.test(l)).slice(1)
  .map(l => l.split('|').slice(1, -1).map(c => c.trim()))
const gateOk = text => {
  const rows = gateRows(text)
  return rows.length === GATE.length && GATE.every(([evidence, stage], i) => rows[i][0].includes(evidence) && rows[i][1].startsWith(stage))
}
test('archive: Deploy archives into docs/archive/YYYY-MM-DD-<id>/ before it merges (#422)', () => {
  const ok = (deploy, wf) => deploy.indexOf('## Archive') > 0 && deploy.indexOf('## Archive') < deploy.indexOf('## Merge') &&
    /docs\/archive\/YYYY-MM-DD-<id>\//.test(deploy) && /archived its change folder and moved settled contracts to `docs\/specs\/`/.test(section(deploy, '## Readiness')) &&
    /docs\/archive\/YYYY-MM-DD-<id>\//.test(wf) && /without its `YYYY-MM-DD-` or\s+`i<n>-` prefix/.test(wf) &&
    ![deploy, wf].some(t => t.includes('docs/changes/archive/'))
  const deploy = read(stageFile('deploy'))
  const wf = read('docs/specs/workflow.md')
  assert.ok(ok(deploy, wf))
  const mergeFirst = deploy.replace('## Archive', '## Archivx').replace('## Merge', '## Archive').replace('## Archivx', '## Merge')
  assert.ok(!ok(mergeFirst, wf), 'counterexample: Merge before Archive')
  assert.ok(!ok(deploy, wf.replace('docs/archive/YYYY-MM-DD-<id>/', 'docs/changes/archive/<id>/')), 'counterexample: old path')
  assert.ok(!ok(deploy.replace(' and moved settled contracts to `docs/specs/`', ''), wf), 'counterexample: no contracts item')
})

test('the stage gate: the entry and workflow.md map evidence to Plan, Design, Build, Test or Deploy, and Maintain', () => {
  const entry = read(ENTRY)
  assert.ok(gateOk(section(entry, '## Stage')), 'entry gate table')
  assert.match(section(entry, '## Stage'), /\| An open PR \| Test or Deploy \|/)
  assert.ok(gateOk(section(read('docs/specs/workflow.md'), '## Stage determination')), 'workflow gate table')
  assert.match(entry, /Target, per request:/)
  assert.match(entry, /Store no progress, stage or handoff;/)
  // Gate scope (acceptance "Gate scope"): small changes, drafts and read-only work proceed; building on a draft holds.
  assert.match(entry, /The gate binds only building and merging a consequential change; small changes, drafts and read-only work\s+proceed\./)
  assert.match(read(stageFile('plan')), /- \[ \] Small: scope, files and checks agreed; go to Build\./)
  assert.match(read(stageFile('build')), /a small change's agreed request, scope and checks, which need no documents/)
  assert.match(read(stageFile('build')), /For those, run `approval <folder>` first: Build starts on `build: ready`/)
  assert.match(section(read(stageFile('design')), '## Trust or security'), /HOLD, a missing verdict or a content change holds Build/)
  assert.ok(!gateOk(section(entry, '## Stage').replace('| Maintain |', '| Plan |')), 'counterexample: a wrong stage')
  assert.match(section(read('docs/specs/workflow.md'), '## Stage determination'), /the\s+first matching row wins/)
  assert.match(section(entry, '## Stage'), /first match wins/)
})

// #444: fewer approval questions, reviews kept across record and move commits, and the rule gaps closed.
test('approval friction and gaps (#444): one answer, diff re-approval, review validity, Maintain, abandon, helper path', () => {
  const wf = read('docs/specs/workflow.md')
  const design = read(stageFile('design'))
  const ok = (wf, design) => /may\s+show the `intent` and `design` digests together/.test(wf) && /or both when the intent has no open question/.test(design) &&
    /diff of the bound\s+documents since the commit that recorded the approval/.test(wf) && /Ask once for all\s+stale gates with the diff since the recording commit/.test(design) &&
    /only for a folder kept\s+in the user's own working copy/.test(wf) && /Only the user approves/.test(wf)
  assert.ok(ok(wf, design))
  assert.ok(!ok(wf.replace('the commit that recorded the approval', 'an assumed baseline'), design), 'counterexample: another baseline')
  assert.ok(!ok(wf, design.replace('or both when the intent has no open question', '')), 'counterexample: no combined question')
  assert.match(section(design, '## Trust or security'), /An independent read-only audit of the drafts[^.]*READY naming the design digest\s+from `approval <folder>`; the design question shows it\./)
  const kept = /change only `approval\.json`[^.]*rename a change folder's files unchanged/
  assert.match(read('docs/specs/repository.md'), kept)
  assert.match(wf, /except by commits that only merge the default branch with the\s+same diff, change only `approval\.json`/)
  const scoped = (test, deploy) => /except a commit that only changes a change folder's `approval\.json` or moves a change folder unchanged/.test(test) &&
    /change only a change folder's `approval\.json`, or move a change folder unchanged/.test(section(deploy, '## Readiness'))
  const testStage = read(stageFile('test'))
  const deployStage = read(stageFile('deploy'))
  assert.ok(scoped(testStage, deployStage))
  assert.ok(!scoped(testStage.replace("a change folder's `approval.json`", '`approval.json`'), deployStage), 'counterexample: any approval.json in Test')
  assert.ok(!scoped(testStage, deployStage.replace("a change folder's `approval.json`", '`approval.json`')), 'counterexample: any approval.json in Deploy')
  const entryText = read(ENTRY)
  assert.match(entryText, /once the user approved that digest in their own working copy; else ask once\./)
  assert.doesNotMatch(entryText.replace(' in their own working copy; else ask once', ''), /in their own working copy; else ask once/, 'counterexample: reuse on digest alone')
  assert.match(design, /or say none is readable and show the current set\./)
  assert.doesNotMatch(design.replace('or say none is readable and show', 'or show'), /say none is readable/, 'counterexample: a silent fallback')
  assert.match(section(design, '## Spec and plan'), /Before the first commit, check that documents hold no secrets/)
  assert.match(read(stageFile('plan')), /trust or security \(authentication, permissions, secrets, untrusted input, data deletion or exposure, approval or\s+safety rules\)/)
  assert.match(wf, /authentication,\s+authorization or permissions, secrets, untrusted input, data deletion or exposure, or approval and safety rules/)
  assert.match(read(stageFile('plan')), /The intent approved and recorded as Design's Approval says/)
  assert.match(read(stageFile('build')), /On a continue request, read the work tree's status and the branch diff first and keep existing edits/)
  assert.match(read(stageFile('maintain')), /a new one goes to Plan, which sizes the fix/)
  assert.match(wf, /ends\s+in Plan, which sizes the fix/)
  assert.match(read(stageFile('deploy')), /An abandoned change is archived as it stands/)
  assert.match(wf, /A change the user abandons is archived as it stands/)
  for (const st of STAGES) assert.match(read(stageFile(st)), /\nHelper: `\.\.\/devflow\/scripts\/devflow-check\.cjs`\.\n/, st)
  assert.ok(read(ENTRY).includes('documents, Git and the PR.\n\n## Safety'), 'blank line before Safety')
})

// Spec rule 4: the fields each check and review records.
test('evidence fields: checks and reviews record what reuse and staleness depend on', () => {
  const entry = read(ENTRY)
  assert.match(entry, /checks \(command, scope, revision, exit status, conditions\) and reviews \(reviewer,\s+scope, revision, findings, handling\)/)
  assert.match(read(stageFile('build')), /record command, scope, revision, exit status and\s+conditions/)
  assert.match(read(stageFile('test')), /reviewer, scope, reviewed revision \(head SHA, or file set with\s+content hashes\), findings and their handling/)
  assert.match(read(stageFile('deploy')), /the PR body names the reviewed SHA/)
  assert.match(entry, /Store no progress, stage or handoff;/)
  assert.match(read('skills/devflow-design/assets/plan.md'), /Results go to the PR body or the report, never here\.\n$/)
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
  assert.match('- [ ] a criterion', /^\s*- \[[ xX]\] /m, 'counterexample: a checkbox')
  assert.notDeepEqual(headings('## Rules\n## Goal\n'), expected['spec.md'], 'counterexample: order matters')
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
  assert.ok(!whatThenWhen('Use when asked. Runs things.'), 'counterexample: when first')
  assert.ok(!whatThenWhen('Run things. Use when asked.'), 'counterexample: imperative')
  assert.ok(!whatThenWhen('Runs things. Use when asked. Also this.'), 'counterexample: three sentences')
  assert.ok(plainColon('Does x: and y.'), 'counterexample: colon')
})

test('size: lifecycle SKILL.md files stay under 500 lines (token limits: tests/devflow-token-budget.cjs)', () => {
  for (const rel of lifecycleFiles()) assert.ok(read(rel).split('\n').length < 500, rel)
})

// AGENTS.md loads in every session here, so it holds nothing that dates itself (its token cap is in devflow-token-budget.cjs).
const datedOrVersioned = text => /\b20\d\d-\d\d-\d\d\b|\bv?\d+\.\d+\.\d+\b/.test(text)
test('the project AGENTS.md holds no date or version', () => {
  assert.ok(!datedOrVersioned(read('AGENTS.md')))
  for (const s of ['as of 2026-12-09', 'since v0.14.0']) assert.ok(datedOrVersioned(s), `counterexample: ${s}`)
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
  for (const s of ['the resume card', 'the Issue ledger', 'post a checkpoint', 'the state block', 'run change-check',
    'an assigned change', 'NO_ISSUE_RULE', 'devflow-state card', 'MemBaton', 'claude-mem']) {
    assert.notDeepEqual(retiredIn('x.md', s), [], `counterexample: ${s}`)
  }
  assert.deepEqual(retiredIn('x.md', 'the SessionStart hook'), ['hook'], 'counterexample: a plugin hook')
  assert.deepEqual(retiredIn('x.md', 'review hook messages and the pre-push hook; Git hooks path'), [], 'allowed hook phrases')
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

test('independent skills keep the #325 rules', () => {
  const wp = read('skills/write-prompts/SKILL.md')
  const di = read('skills/decision-interview/SKILL.md')
  const aid = read('skills/agent-instruction-design/SKILL.md')
  for (const v of ['PASS', 'REVISE', 'HOLD', 'LIMITED']) assert.match(wp, new RegExp(`\\b${v} means `), `write-prompts defines ${v}`)
  assert.match(wp, /REVISE means confirmed material defects on pass 1, and HOLD means confirmed material defects on pass 2, even with evidence gaps; report gaps separately\./)
  assert.match(wp, /use up to two fresh read-only reviewers if warranted; their findings count as one pass/)
  assert.match(wp, /A PASS that lets a brief delegate write authority comes from a reviewer that did not write the draft/)
  assert.match(wp, /A brief that only asks a reviewer to audit read-only needs no audit of its own\./)
  assert.match(wp, /Pass 2 ends the cycle after HOLD, LIMITED or an edit that voids its PASS: stop and ask the user before a new one\./)
  assert.match(wp, /The author's own clean audit of such a brief is LIMITED until a non-author reviews the whole draft as the next pass\./)
  assert.match(wp, /Report the verdict, audited SHA-256, cycle, pass and revision counts, reviewers,/)
  assert.match(wp, /If missing proof prevents any substantive first audit, return LIMITED at pass 0\./)
  assert.match(wp, /The cap stops audit-revise loops/)
  assert.match(wp, /write no audit file and count no rounds across sessions, so a later session starts at pass 1/)
  assert.doesNotMatch(wp, /audit\.json/)
  assert.match(wp, /Reuse a PASS that gates write authority only when the conversation names a non-author reviewer and the audited SHA-256; otherwise the reused verdict is LIMITED\./)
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

// Spec rule 9 as the entry ships it: the package holds no docs/specs, so these rules must live in the skill itself.
test('the entry keeps the safety rules for secrets, shared text, timeouts and retries', () => {
  const safety = section(read(ENTRY), '## Safety')
  for (const rule of [
    /Keep secrets and private data from model-visible output, logs and public text; report security defects privately\./,
    /if a fresh read differs from your starting text, stop \(conditional write where offered\);\s+after writing, the read-back must equal what you sent\. Else never report success or retry from old input\./,
    /confirm the original process tree ended and find partial effects; retry only on\s+no effect or an idempotent write\. A timeout grants no kill; never stop another session's process\./,
    /skipping or weakening a valid check needs an equivalent or the user's approval; never push to\s+the default branch\./,
  ]) assert.match(safety, rule)
  assert.doesNotMatch(safety.replace('retry only on', 'retry on'), /retry only on/, 'counterexample: a dropped limiter')
})

// #421: the target comes from the branch even after its documents merged; PRs name their change; Git-free evidence is
// rerun, never stored. Line breaks in the text are compared as spaces.
const flat = s => s.replace(/\s+/g, ' ')
test('target selection: the diff, the open PR\'s Change: line and the branch name are candidates; several ask (#421)', () => {
  const entryOk = e => ["the active folder the branch's diff, open PR's `Change:` line or name after `/` names",
    'else the only one; several: ask.'].every(p => flat(section(e, '## Stage')).includes(p))
  const entry = read(ENTRY)
  assert.ok(entryOk(entry))
  assert.ok(!entryOk(entry.replace("open PR's", "PR's")), 'counterexample: any PR, not only an open one')
  assert.ok(!entryOk(entry.replace('several: ask', 'pick the first')), 'counterexample: no question on several candidates')
  const wfOk = w => ["the active folders that the branch's diff from its merge base", "that the `Change: <id>` line of the branch's open PR names",
    "whose id is the branch name's last `/` segment", 'one candidate is the target; several ask once',
    "a closed or merged PR's line is not read for the target", 'With no candidate, the only active folder is the target; several active folders ask once'].every(p => flat(section(w, '## Stage determination')).includes(p))
  const wf = read('docs/specs/workflow.md')
  assert.ok(wfOk(wf))
  assert.ok(!wfOk(wf.replace('several ask once', 'the first wins')), 'counterexample: several candidates do not ask')
  assert.ok(!wfOk(wf.replace(/With no\s+candidate, the only active folder is the target; several active folders ask once when the choice matters\. /, '')), 'counterexample: no fallback to the only folder')
})

test('every PR of a consequential change names it with a Change: <id> line (#421)', () => {
  const ok = (wf, deploy) => flat(wf).includes('carries one `Change: <id>` line in its body, the id without the archive date prefix') &&
    deploy.split('\n## ')[0].includes('`Change: <id>`')
  const deploy = read(stageFile('deploy'))
  assert.ok(ok(read('docs/specs/workflow.md'), deploy))
  assert.ok(!ok(read('docs/specs/workflow.md'), deploy.replaceAll('`Change: <id>`', '')), 'counterexample: Deploy leaves no Change line')
  assert.ok(read('docs/specs/repository.md').includes('`Change: <id>`'))
  assert.ok(read('AGENTS.md').includes('`Change: <id>`'))
  assert.ok(read('skills/devflow-design/assets/plan.md').includes('ending in `/<id>`'))
})

// Small-request routing: sizing by impact and a credible check, lookup before asking, the distinct limits and the Design
// preflight. Each pin is also removed in turn, and the text must then fail it.
const missingPins = (text, pins) => pins.filter(([, re]) => !re.test(flat(text))).map(([name]) => name)
const assertPins = (label, text, pins) => {
  assert.deepEqual(missingPins(text, pins), [], label)
  for (const [name, re] of pins) {
    const without = flat(text).replace(new RegExp(re.source, 'g'), '')
    assert.ok(missingPins(without, pins).includes(name), `counterexample: ${label} without ${name}`)
  }
}
// No document or lookup grants authority, an unsure agent does not ask by reflex, and nothing holds an edit by blanket rule.
const CONFLICTS = [
  ['authority from documents', /authority[^.]*from (the user or )?approved documents|(?<!\bno (?:lookup or )?)documents? (may |can )?(grants?|supplies|supply|adds?) (new |any )?(authority|permission)/i],
  ['blanket question', /When (still )?unsure[^.]*ask once/i],
  ['blanket hold', /Otherwise,? hold the edit/i],
]
const conflictsIn = text => CONFLICTS.filter(([, re]) => re.test(flat(text))).map(([name]) => name)
const SIZE = [['clear', /\bclear\b/], ['bounded', /bounded/], ['verifiable check', /verifiable|credible check/], ['no shared contract', /no shared contract/],
  ['supplied or found by request or lookup', /request or (a |the )?(repository )?lookup/]]

test('sizing: the entry, Plan, workflow and decisions size a change by impact and a credible check, not by who named files', () => {
  const sized = {
    entry: section(read(ENTRY), '## Artifacts'),
    plan: section(read(stageFile('plan')), '## Size the change'),
    workflow: section(read('docs/specs/workflow.md'), '## Stages and artifacts'),
    decisions: section(read('docs/design/current-decisions.md'), '## Change documents'),
  }
  for (const [name, text] of Object.entries(sized)) {
    assertPins(name, text, SIZE)
    assert.doesNotMatch(text, /named files and checks/, `${name} still asks the user to name files`)
  }
  assert.deepEqual(missingPins('Small change (named files and checks, no shared contract)', SIZE), ['clear', 'bounded', 'verifiable check', 'supplied or found by request or lookup'], 'counterexample: the old definition')
  assert.match(flat(read('docs/design/current-decisions.md')), /Impact and verifiability decide size/)
  // The entry keeps its criteria rule and names where evidence lives.
  assert.match(flat(read(ENTRY)), /`spec.md` if contracts change; criteria agreed before Build\./)
  assert.match(flat(read(ENTRY)), /The PR body or report records checks/)
})

test('no skill or contract takes authority from a document, asks by reflex or holds an edit by blanket rule', () => {
  const texts = { entry: read(ENTRY), plan: read(stageFile('plan')), design: read(stageFile('design')),
    workflow: section(read('docs/specs/workflow.md'), '## Stages and artifacts'), decisions: section(read('docs/design/current-decisions.md'), '## Change documents') }
  for (const [name, text] of Object.entries(texts)) assert.deepEqual(conflictsIn(text), [], name)
  assert.deepEqual(conflictsIn('Take business rules and authority from the user or approved documents.'), ['authority from documents'], 'counterexample: the provisional Plan text')
  assert.deepEqual(conflictsIn('An approved document may grant permission to edit.'), ['authority from documents'], 'counterexample: a document grants permission')
  assert.deepEqual(conflictsIn('No lookup or document supplies authority.'), [], 'a denial is not a grant')
  assert.deepEqual(conflictsIn('When unsure, ask once.'), ['blanket question'], 'counterexample: the old Plan sentence')
  assert.deepEqual(conflictsIn(texts.plan + '\n- Otherwise hold the edit.'), ['blanket hold'], 'counterexample: a blanket hold appended to Plan')
})

const PLAN = [
  ['consequential even in one file', /are consequential even in one file/],
  ['small by a clear request', /clear request with bounded effects and no shared contract change is small when the request or lookup establishes the files and a credible check/],
  ['no reconfirmation', /settles technical scope without reconfirmation/],
  ['read-only lookup', /Inspect relevant instructions, source, tests and contracts read-only until target, impact and check are clear or a material choice remains/],
  ['business rules', /Business rules come from the user or approved documents, never code/],
  ['authority', /Only the user's request and existing grants supply authority\. No lookup or document adds any/],
  ['ambiguous targets', /Name ambiguous targets and ask which before editing/],
  ['ask limit', /Ask once per material user decision or missing grant/],
  ['never guess', /Never guess a decision/],
  ['reads continue', /Continue permitted reads while awaiting authority/],
  ['grant, not tool', /A grant cannot supply a missing tool/],
  ['exact diff', /exact diff may suffice as a check/],
  ['unavailable check', /Report unavailable checks with purpose and reason/],
  ['no credible check', /Without a credible check, hold edits and explain the gap/],
  ['small exit', /- \[ \] Small: scope, files and checks agreed; go to Build\./],
  ['endpoint for both sizes', /Respect the endpoint for both sizes\. Analysis stays read-only\. Planning alone stops before Build/],
  ['edit grant is no commit grant', /An edit request grants no commit or publication/],
  ['no offer to skip required steps', /Never offer to skip required documents, audit or approval\./],
  ['intent approval is no implementation grant', /Intent approval alone never permits implementation\./],
]
test('Plan resolves omitted facts by lookup and keeps ambiguity, missing authority, an unavailable check and no check distinct', () => {
  const plan = read(stageFile('plan'))
  assertPins('plan', plan, PLAN)
  const counter = [['asks again for a grant when a tool is missing', 'A grant cannot supply a missing tool.', 'Ask for the grant again when a tool is missing.', 'grant, not tool'],
    ['proceeds without a credible check', 'Without a credible check, hold edits and explain the gap.', 'Without a credible check, proceed and say so.', 'no credible check'],
    ['lets a missing grant block read-only work', 'Continue permitted reads while awaiting authority.', 'Wait for authority before any work.', 'reads continue'],
    ['lets a plan request run into Build', 'Planning alone stops before Build.', 'Planning continues into Build.', 'endpoint for both sizes'],
    ['limits the endpoint to small changes', 'Respect the endpoint for both sizes.', 'Respect the endpoint for small changes.', 'endpoint for both sizes'],
    ['treats an edit grant as a commit grant', 'An edit request grants no commit or publication.', 'An edit request grants a commit.', 'edit grant is no commit grant'],
    ['guesses a decision', 'Never guess a decision.', 'Guess a decision when unsure.', 'never guess'],
    ['offers to skip documents', 'Never offer to skip required documents, audit or approval.', 'Offer to skip documents if the user agrees.', 'no offer to skip required steps'],
    ['implements on intent approval alone', 'Intent approval alone never permits implementation.', 'Implement on intent approval alone.', 'intent approval is no implementation grant']]
  for (const [why, from, to, pin] of counter) {
    assert.ok(flat(plan).includes(from), why)
    assert.ok(missingPins(flat(plan).replace(from, to), PLAN).includes(pin), 'counterexample: ' + why)
  }
  // The two sentences belong to Clarify, not Intent or Exit.
  const placed = h => flat(section(plan, h)).includes('Never offer to skip required documents, audit or approval. Intent approval alone never permits implementation.')
  assert.ok(placed('## Clarify'), 'the no-skip and no-implementation line is in Clarify')
  assert.ok(!placed('## Intent') && !placed('## Exit'), 'the line stays out of Intent and Exit')
  // Entry gate and the explicit stage command stay as they were.
  assert.match(read(ENTRY), /The gate binds only building and merging a consequential change; small changes, drafts and read-only work\s+proceed\./)
  assert.ok(stageHead(plan), 'direct invocation header')
})

const WORKFLOW = [
  ['lookup before asking', /resolves omitted technical facts by bounded read-only lookup before asking the user/],
  ['business rules', /Business rules come from the user or approved documents, never from code/],
  ['authority', /Authority comes only from the user's request and existing grants, never from a document or lookup/],
  ['a contract change in one file is consequential', /edit to one file that changes a shared contract is consequential/],
  ['restoring output may be small', /Restoring established output without changing a contract may be small/],
  ['one file', /even in one file/],
  ['endpoint', /Analysis stays read-only, a plan request grants no implementation and an edit request grants no commit or publication/],
  ['read-only work continues', /A missing grant never blocks allowed read-only work/],
  ['grant, not tool', /a grant does not replace a missing tool/],
  ['unavailable check', /Report a known check the session cannot run with its purpose and why it did not run/],
  ['no credible check', /With no credible check, hold the edit and state what is missing/],
  ['exact comparison', /exact before-and-after comparison can be a credible check/],
  ['ask limit', /Ask once, only for a user-owned material choice or a missing grant/],
  ['never waived', /Never waive a required check/],
  ['preflight mapping', /Design maps each acceptance criterion to a task, an observable assertion and the outcome it forbids, or states why none applies/],
  ['preflight gaps', /fixes gaps and lists unmade choices before approval/],
  ['gates unchanged', /combined approval question, stale-gate handling and the independent audit of the exact design digest are unchanged/],
]
const PREFLIGHT = [
  ['mapping', /map each criterion to a task, observable assertion and forbidden outcome or explain why none applies/],
  ['fix gaps', /Fix gaps\./],
  ['pending choices', /List pending choices/],
  ['material choices first', /settle material ones with the user before finalizing intent/],
]
test('workflow.md and Design carry the lookup rules and the preflight before approval, with the approval gates unchanged', () => {
  assertPins('workflow', section(read('docs/specs/workflow.md'), '## Stages and artifacts'), WORKFLOW)
  const design = read(stageFile('design'))
  assertPins('design', section(design, '## Spec and plan'), PREFLIGHT)
  assert.ok(design.indexOf('## Spec and plan') < design.indexOf('## Approval'), 'the preflight comes before approval')
  // Reuse search, the audit brief, a settled intent showing both digests, no stale audit or gate, the exact design digest.
  const kept = [/check repository and dependencies for reuse/, /briefed like a Test review/,
    /or both when the intent has no open question and the plan \(and spec\) are drafted/, /Ask once for all\s+stale gates with the diff since the recording commit/,
    /HOLD, a missing verdict or a content change holds Build until\s+fixed, re-audited and approved again/, /READY naming the design digest/]
  for (const re of kept) {
    assert.match(design, re)
    assert.doesNotMatch(design.replace(re, ''), re, 'counterexample: ' + re)
  }
  assert.ok(missingPins(flat(design).replace('task, observable assertion and forbidden outcome', 'task and assertion'), PREFLIGHT).includes('mapping'),
    'counterexample: no forbidden outcome')
})

test('Git-free, a later session reruns the named checks and keeps no evidence file (#421)', () => {
  const rule = 'Git-free, a later session keeps and reads no evidence file: it decides a criterion met only by rerunning its named check on the current files, and reports a review it cannot redo as open.'
  const build = read(stageFile('build'))
  assert.ok(flat(read('docs/specs/workflow.md')).includes(rule))
  assert.ok(flat(build).includes(rule))
  assert.ok(!flat(build.replace('only by rerunning', 'by reading')).includes(rule), 'counterexample: Build without the rerun')
})
