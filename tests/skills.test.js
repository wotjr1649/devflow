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
const DIAGNOSIS = 'skills/devflow/references/diagnosis.md'
const RECOVERY = 'skills/devflow/references/recovery.md'
const stageFile = s => `skills/devflow-${s}/SKILL.md`
const title = s => s[0].toUpperCase() + s.slice(1)
const lifecycleFiles = () => [ENTRY, DELEGATION, DIAGNOSIS, RECOVERY, ...STAGES.map(stageFile)]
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

test('every skill names itself after its folder, and the set is the entry, six stages, the lean skill and three independent skills', () => {
  const names = fs.readdirSync(path.join(root, 'skills')).sort()
  assert.deepEqual(names, ['devflow', 'devflow-lean', ...STAGES.map(s => 'devflow-' + s), ...INDEPENDENT].sort())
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
const stageHead = text => {
  const header = /^---\nname: (devflow-[a-z]+)\ndescription: ([^"\n]+)\ndisable-model-invocation: true\n---\n\n/.exec(text)
  if (!header) return null
  const name = header[1].slice('devflow-'.length)
  const guard = name === 'build' ? 'Apply current [devflow](../devflow/SKILL.md) first.'
    : '#'+' '+title(name)+'\n\nApply [devflow](../devflow/SKILL.md) first. Read unless current.'
  if (!text.slice(header[0].length).startsWith(guard+'\n')) return null
  return [...header, title(name)]
}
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
    assert.equal(head[2], 'Runs ' + title(s) + '. Use when explicitly invoked.', dir)
    assert.ok(!stageHead(text.replace('Apply ', 'Ignore ')), dir)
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
  assert.ok(!stageHead(good.replace('Apply current', 'Apply stale')), 'counterexample: another guard')
  assert.doesNotMatch(frontOf(read(ENTRY)), /disable-model-invocation/, 'the entry stays model-invocable')
})

test('the entry names the six stage files by one path pattern and links the delegation reference; only they, the helper and nothing else sit beside it', () => {
  const entry = read(ENTRY)
  const set = text => [...new Set(localLinks(text).map(t => t.split('#')[0]))].sort()
  assert.deepEqual(set(entry), ['../devflow-lean/SKILL.md', 'references/delegation.md'])
  // The pattern names every stage file, each of which exists, and the entry says to read it, not invoke it.
  const pattern = /Read first matching `(\.\.\/devflow-<stage>\/SKILL\.md)`, never invoke:/.exec(entry)
  assert.ok(pattern)
  const stages = text => [...new Set([...text.matchAll(/^[^\n]+?->(.+)$/gm)]
    .flatMap(m => m[1].split(' (')[0].split(/\W+/)).filter(w => /^[A-Z]/.test(w)).map(w => w.toLowerCase()))].sort()
  assert.deepEqual(stages(entry), [...STAGES].sort())
  for (const name of STAGES) {
    const rel = pattern[1].replace('<stage>', name)
    assert.ok(fs.existsSync(path.join(root,'skills/devflow',rel)), rel)
    assert.ok(!stages(entry.replaceAll(title(name),'')).includes(name))
  }
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow')).sort(), ['SKILL.md', 'references', 'scripts'])
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow/references')).sort(), ['delegation.md', 'diagnosis.md', 'recovery.md'])
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow/scripts')), ['devflow-check.cjs'])
  // The helper runs from beside the loaded SKILL.md, quoted, and is never searched for (docs/specs/checks.md, Running it).
  assert.ok(entry.includes('node "<entry directory>/scripts/devflow-check.cjs" <command>'))
  assert.match(entry, /Missing: hold without searching/)
})

// docs/specs/skills.md, Links and references: one level, inside skills/, no plugin spec cited.
const ALLOWED_LINKS = {
  [ENTRY]: ['references/delegation.md', '../devflow-lean/SKILL.md'],
  'skills/devflow-lean/SKILL.md': [],
  [DELEGATION]: [],
  [DIAGNOSIS]: [],
  [RECOVERY]: [],
  ...Object.fromEntries(STAGES.map(s => [stageFile(s), ['../devflow/SKILL.md',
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

// A status query cannot replace the approval checks for implementation or integration.
// Agreed criteria go in the change folder, beside material cross-component impact and irreversible changes; the status query then names the selected path, not the bare ID.
// Status explains approval timing without granting permission to write a draft.
const buildGate = /For consequential build\/merge verify/
const gateAfter = /Ask ties\. For consequential build\/merge verify user-approved/
const planTiming = /Deferred blocks approval\/remote\. Evidence gaps hold\. Plan blocks Build\. Joint approval follows Design drafting\. Approved criteria unmet->Build/
const GATE_PIN = 'gate right after the selector'
const TIMING_PIN = 'Plan blocks Build and joint approval follows Design drafting, at the status'
const STATUS_LINE = 'Plan blocks Build. Joint approval follows Design drafting.\n'
const criteriaPath = /require agreed change-folder criteria\.[\s\S]*Resume\/status run `stage docs\/changes\/<id>` alone at selected path->/
test('the approval rule: templates hold no Status line, and the files name approve and approval <folder>', () => {
  for (const name of ['intent.md', 'spec.md', 'plan.md', 'REVIEW.md']) {
    const lines = read(`skills/devflow-design/assets/${name}`).split('\n')
    assert.doesNotMatch(lines.join('\n'), /^Status: /m, name)
    if (name !== 'REVIEW.md') assert.match(lines[0], /^# /, name)
  }
  const entry = read(ENTRY)
  const design = read(stageFile('design'))
  const APPROVAL = [
    ['user only', /For consequential build\/merge verify user-approved `approval <folder>` hashes\. Git-free:/],
    [GATE_PIN, gateAfter],
    [TIMING_PIN, planTiming],
    ['criteria and selected path', criteriaPath],
    ['material cross-component and irreversible', /shared contracts\/architecture\/material cross-component\/irreversible\/trust\/security/],
  ]
  assertPins('approval', entry, APPROVAL)
  const mutants = []
  for (const [why, from, to, pin] of [
    ['old ambiguous text', 'Ask ties.\nFor consequential build/merge verify', 'Ask ties.\nJoint approval follows Design. Only consequential build/merge: verify', GATE_PIN],
    ['the old selector sentence returns', 'Ask ties.\n', 'Ask ties.\nBoth approvals together after Design. ', GATE_PIN],
    ['intent approval first at the selector', 'Ask ties.\n', 'Ask ties.\nIntent approval follows Plan. ', GATE_PIN],
    ['standalone Plan approval before the gate', 'Ask ties.\n', 'Ask ties.\nApprove intent after Plan.\n', GATE_PIN],
    ['standalone Plan approval on the selector line', 'Ask ties.', 'Ask ties. Approve intent after Plan.', GATE_PIN],
    ['early approval between stages', 'Ask ties.\n', 'Ask ties.\nApprove intent before Design.\n', GATE_PIN],
    ['absent status timing', STATUS_LINE, '', TIMING_PIN],
    ['no Build hold', 'Plan blocks Build. ', '', TIMING_PIN],
    ['Build allowed on Plan', 'Plan blocks Build.', 'Plan allows Build.', TIMING_PIN],
    ['the old imperative form, which orders drafting from a status', 'Joint approval follows Design drafting.', 'Draft Design before joint approval.', TIMING_PIN],
    ['a drafting instruction', 'Joint approval follows Design drafting.', 'Draft Design first.', TIMING_PIN],
    ['intent approval requested first', 'Joint approval follows Design drafting.', 'Ask for intent approval first.', TIMING_PIN],
    ['separate intent approval before drafting', 'Joint approval follows Design drafting.', 'Approve intent before drafting Design.', TIMING_PIN],
    ['reversed timing', 'follows Design drafting', 'precedes Design drafting', TIMING_PIN],
    ['separate approvals', 'Joint approval', 'Separate approvals', TIMING_PIN],
    ['intent approval alone', 'Joint approval', 'Intent approval', TIMING_PIN]]) {
    assert.ok(entry.includes(from), 'counterexample anchor: ' + why)
    mutants.push([why, entry.replace(from, to), pin])
  }
  // The status line follows the query block: before the query or after the Build row it is misplaced.
  const oldBoth = entry.replace(STATUS_LINE, '').replace('Ask ties.\n', 'Ask ties.\nBoth approvals together after Design. ')
  mutants.push(['status line before the query', entry.replace(STATUS_LINE, '').replace('Resume/status run', STATUS_LINE + 'Resume/status run'), TIMING_PIN],
    ['status line after the Build row', entry.replace(STATUS_LINE, '').replace('READY audit)\n', 'READY audit)\n' + STATUS_LINE), TIMING_PIN],
    ['both old versions together: no status timing', oldBoth, TIMING_PIN],
    ['both old versions together: the old selector sentence', oldBoth, GATE_PIN])
  for (const [why, mutated, pin] of mutants) assert.ok(missingPins(mutated, APPROVAL).includes(pin), 'counterexample: ' + why)
  for (const [why, from, to] of [['irreversible changes dropped', '/irreversible', ''], ['cross-component impact dropped', 'material cross-component/', ''], ['all cross-component work consequential', 'material cross-component', 'cross-component']])
    assert.ok(missingPins(entry.replace(from, to), APPROVAL).includes('material cross-component and irreversible'), 'counterexample: ' + why)
  assert.doesNotMatch(entry.replace('change-folder criteria', 'criteria'), criteriaPath, 'counterexample: criteria lost the change folder')
  assert.doesNotMatch(entry.replace('docs/changes/<id>', '<id>'), criteriaPath, 'counterexample: criteria kept, path lost')
  const gate = /verify user-approved `approval <folder>` hashes\. Git-free: own copy or confirm once/
  const beforeStage = entry.split('Read first matching')[0]
  assert.match(beforeStage, gate)
  assert.doesNotMatch(beforeStage.replace('user-approved', 'recorded'), gate, 'record alone cannot grant approval')
  for (const term of ['approval <folder>', 'user-approved', 'own copy', 'confirm once'])
    assert.doesNotMatch(beforeStage.replace(term, ''), gate)
  assert.doesNotMatch(beforeStage.replace('approval <folder>', 'stage <folder>'), gate)
  const own = /Git-free: accept matching user-approved digests in own copy, otherwise confirm once/
  assert.match(design, own)
  assert.doesNotMatch(design.replace('in own copy, otherwise confirm once',''),own)
  assert.match(design, /Run `approve <folder> intent\|design <digest> --by <approver>` per approved digest shown, intent first\. `--pr <n>` for merged PR approval\.\s+2\. In Git commit `approval\.json` alone\. Verify both via `approval <folder>`\./)
  // Approval binds the reread of both actual gates after the commit, even for one requested gate; Exit keeps only the readiness states.
  const approval = flat(section(design, '## Approval')), exit = flat(section(design, '## Exit'))
  const verify = /In Git commit `approval\.json` alone\. Verify both via `approval <folder>`\./
  assert.match(approval, verify)
  assert.doesNotMatch(exit, /approval <folder>|Verify both/, 'the reread is not an Exit-only step')
  for (const [why, text] of [['omitted', approval.replace(' Verify both via `approval <folder>`.', '')], ['exit only', exit], ['wrong helper', approval.replace('via `approval <folder>`', 'via `stage <folder>`')],
    ['one gate only', approval.replace('Verify both', 'Verify intent')], ['before the commit', approval.replace('In Git commit `approval.json` alone. Verify both via `approval <folder>`.', 'Verify both via `approval <folder>`. In Git commit `approval.json` alone.')]])
    assert.doesNotMatch(text, verify, 'counterexample: ' + why)
  assert.doesNotMatch(approval, /second (?:approval|question)|approve again/i, 'verifying both never asks for a second approval')
  assert.match(exit, /`build: ready` or confirmed Git-free `unverified \(no git\)`/)
  assert.doesNotMatch(exit.replace('confirmed Git-free `unverified (no git)`', ''), /unverified/, 'counterexample: Git-free needs its confirmed condition')
  assert.match(design, /Git: reapprove unverified gates after user confirmation/)
  assert.match(section(design, '## Trust or security'), /Require independent read-only Test-style audit before asking\. Show READY naming current design digest from `approval <folder>`/)
  assert.doesNotMatch(design, /sha256sum|Get-FileHash|grep -v/)
  const build = read(stageFile('build'))
  assert.match(build, /shell, `approval <folder>` -> `build: ready` or Design\./)
  const recovery = read(RECOVERY)
  assert.match(recovery, /Git-free, every gate reads `unverified \(no git\)`, which counts as `approved` once the user\s+approved that digest in a conversation; a later session takes a matching record as that approval only in the user's\s+own working copy and asks once for a copied, received or unknown-origin folder; until then hold/)
  assert.match(recovery, /approve an `unverified` gate again with `approve` and a record-only commit once the user confirms/)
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

// Spec rule 3: the entry list and workflow table agree on stage order.
const GATE = [['Incident or regression', 'Maintain'], ['`intent` gate not `approved`', 'Plan'],
  ['`design` gate not `approved`', 'Design'], ['build: ready', 'Build'], ['PR', 'Test'], ['not archived', 'Deploy']]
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
  const order = entry.split('\n').filter(l => l.includes('->'))
  assert.deepEqual(order, [
    'Incident/regression->Maintain', 'New->Plan', 'Resume/status run `stage docs/changes/<id>` alone at selected path->reported Plan/Design',
    'Approved criteria unmet->Build->Test (trust/security: READY audit)',
    'Review due->Test', 'Open PR/archive->Deploy',
  ])
  assert.ok(gateOk(section(read('docs/specs/workflow.md'), '## Stage determination')), 'workflow gate table')
  assert.match(entry, /Named>active branch/)

  // Gate scope (acceptance "Gate scope"): small changes, drafts and read-only work proceed; building on a draft holds.
  assert.match(entry, buildGate)
  assert.match(read(stageFile('plan')), /- \[ \] Small: agree scope\/checks\. Ordinary: short plan, affected checks, no extra approval; gates stay\./)
  assert.match(read(stageFile('build')), /Reads: scope\/files\/checks\./)
  assert.match(read(stageFile('build')), /Consequential: docs\/plan, shell, `approval <folder>` -> `build: ready`/)
  assert.match(section(read(stageFile('design')), '## Trust or security'), /HOLD, missing verdict or changed drafts block Build/)
  assert.ok(!gateOk(section(read('docs/specs/workflow.md'), '## Stage determination').replace('| Maintain,', '| Plan,')), 'counterexample: a wrong stage')
  assert.match(section(read('docs/specs/workflow.md'), '## Stage determination'), /the\s+first matching row wins/)
  assert.match(entry, /Read first matching/)
})

// AC7 and rule 18: the Windows read path corrupts non-ASCII routing symbols, so exactly these three skills use ASCII arrows and straight quotes.
test('entry, Build and decision-interview skill text is ASCII while other skills and user text stay unconstrained', () => {
  const nonAscii = text => text.match(/[^\x00-\x7f]/g) ?? []
  const skills = [ENTRY, stageFile('build'), 'skills/decision-interview/SKILL.md']
  for (const rel of skills) assert.deepEqual(nonAscii(read(rel)), [], rel)
  const [entry, build, interview] = skills.map(read)
  assert.equal(entry.split('->').length - 1, 7, 'entry arrows: six routes and the Build to Test step')
  assert.equal(build.split('->').length - 1, 3, 'Build arrows')
  assert.ok(interview.includes('"can"'), 'straight double quotes')
  for (const [why, text] of [['an arrow', entry.replace('->', '\u2192')], ['a curly opening quote in the entry', entry.replace('Never offer', '\u201cNever offer')],
    ['a curly closing quote in Build', build.replace('limits.', 'limits\u201d.')], ['a curly closing quote', interview.replace('"can"', '"can\u201d')], ['a non-breaking space', interview.replace('Challenge open', 'Challenge\u00a0open')]])
    assert.notDeepEqual(nonAscii(text), [], 'counterexample: ' + why)
})

test('status uses the document stage and defers decisions that need work evidence', () => {
  // The package ships the entry, not workflow.md. Check the fallback there, including its position.
  // The shared helper form sits on the line right after an imperative that runs the stage query alone for the selected folder.
  const route = /New->Plan\s+Resume\/status run `stage docs\/changes\/<id>` alone at selected path->reported Plan\/Design\r?\n`node "<entry directory>\/scripts\/devflow-check\.cjs" <command>`\r?\nMissing: hold without searching\.\r?\nDeferred blocks approval\/remote\. Evidence gaps hold\.\r?\nPlan blocks Build\. Joint approval follows Design drafting\.\s+Approved criteria unmet->Build/
  const entry = read(ENTRY)
  assert.match(entry, route)
  for (const term of ['New->Plan', 'Resume/status', 'run ', 'docs/changes/<id>', 'alone', 'at selected path', 'Plan/Design', 'node "<entry directory>/scripts/devflow-check.cjs" <command>', 'Missing: hold without searching', 'Deferred', 'blocks', 'approval/remote', 'Evidence gaps hold', 'Plan blocks Build', 'Joint approval follows Design drafting', 'Approved criteria unmet'])
    assert.doesNotMatch(entry.replace(route, line => line.replace(term, '')), route, 'counterexample: no ' + term)
  // Essential actions, not a reply: each mutation of the standalone query must leave the route.
  const helperLine = '`node "<entry directory>/scripts/devflow-check.cjs" <command>`\nMissing: hold without searching.'
  for (const [why, from, to] of [
    ['the Unicode arrow returns', 'selected path->', 'selected path\u2192'],
    ['a Unicode arrow before Build', 'unmet->Build', 'unmet\u2192Build'],
    ['the old arrow alone, nothing run', 'Resume/status run `stage docs/changes/<id>` alone at selected path->', '`stage docs/changes/<id>` result->'],
    ['a missing action', 'run `stage', '`stage'],
    ['approval instead of stage', 'run `stage docs/changes/<id>`', 'run `approval docs/changes/<id>`'],
    ['another command', 'run `stage docs/changes/<id>`', 'run `approve docs/changes/<id>`'],
    ['a wrong selection', 'run `stage docs/changes/<id>`', 'run `stage .`'],
    ['the bare ID', 'run `stage docs/changes/<id>`', 'run `stage <id>`'],
    ['a generic placeholder', 'run `stage docs/changes/<id>`', 'run `stage <folder>`'],
    ['a lost selected-path condition', ' at selected path', ''],
    ['an example that overrides the selection', 'selected path', 'this example path'],
    ['no status or resume', 'Resume/status', 'New'],
    ['a compound command', 'alone', 'with `git status`'],
    ['a lost standalone limit', ' alone at', ' at'],
    ['a wrong helper', 'scripts/devflow-check.cjs', 'scripts/devflow-stage'],
    ['a lost reported condition', 'reported ', ''],
    ['a lost missing-helper hold', 'Missing: hold without searching.', 'Missing: search for it.'],
    ['a lost evidence hold', ' Evidence gaps hold.', ''],
    ['a lost status line', STATUS_LINE, ''],
    ['a lost Build hold', 'Plan blocks Build. ', ''],
    ['the old imperative form', 'Joint approval follows Design drafting.', 'Draft Design before joint approval.'],
    ['an intent-first instruction before drafting', 'Joint approval follows Design drafting.', 'Ask for intent approval first.'],
    ['reversed timing', 'follows Design drafting', 'precedes Design drafting'],
    ['a contradictory instruction between New and Resume', 'New->Plan\n', 'New->Plan\nApprove intent first.\n'],
  ]) {
    assert.ok(entry.includes(from), 'anchor: ' + why)
    assert.doesNotMatch(entry.replace(from, to), route, 'counterexample: ' + why)
  }
  assert.doesNotMatch(entry.replace(STATUS_LINE, '').replace('Resume/status run', STATUS_LINE + 'Resume/status run'), route, 'counterexample: the status line before the query')
  assert.doesNotMatch(entry.replace(STATUS_LINE, '').replace('READY audit)\n', 'READY audit)\n' + STATUS_LINE), route, 'counterexample: the status line after the Build row')
  assert.doesNotMatch(entry.replace(helperLine + '\n', '').replace(/\s*$/, '\n' + helperLine + '\n'), route, 'counterexample: the helper form moved away from the instruction')
  assert.doesNotMatch(entry.replace('Approved criteria unmet', 'Approved with gaps'), route, 'missing evidence cannot trigger Build')
  // Approved documents are not a Plan or Design result: the helper reports `context required (gates approved)` (run on a real fixture in folder-approval.test.js), so the route goes on to Build, Test or Deploy.
  assert.ok(read('docs/specs/checks.md').includes('| Both gates approved | `context required (gates approved)` |'))
  const reported = entry.indexOf('->reported Plan/Design')
  assert.ok(reported > 0 && reported < entry.indexOf('Approved criteria unmet->Build'), 'the reported stage is read before Build')
  const workflow = flat(section(read('docs/specs/workflow.md'), '## Stage determination'))
  assert.match(workflow, /`stage <folder>`/)
  assert.match(workflow, /`deferred`.*no automatic.*`approval`/i)
  assert.match(workflow, /missing or stale.*review/i)
  assert.match(workflow, /unknown.*PR.*absence/i)
  assert.match(workflow, /open PR.*exact archive move/i)
  const smoke = flat(section(read('docs/development.md'), '## Release smoke checklist'))
  assert.match(smoke, /`stage <folder>`.*current Plan.*Build.*hold/i)
  assert.match(smoke, /`approval <folder>`.*stderr.*exit 1/i)
  assert.match(smoke, /stdout.*exit 0/i)
  assert.match(smoke, /compound command/i)
})

// #444: fewer approval questions, reviews kept across record and move commits, and the rule gaps closed.
test('approval friction and gaps (#444): one answer, diff re-approval, review validity, Maintain, abandon, helper path', () => {
  const wf = read('docs/specs/workflow.md')
  const design = read(stageFile('design'))
  const ok = (wf, design) => /shows every outstanding digest together/.test(wf) && /Ask once with scope, consequences, checks and all outstanding `approval <folder>` digests/.test(design) &&
    /diff of the bound\s+documents since the commit that recorded the approval/.test(wf) && /ask once for all with diff since recording/.test(design) &&
    /only for a folder kept\s+in the user's own working copy/.test(wf) && /Only the user approves/.test(wf)
  assert.ok(ok(wf, design))
  assert.ok(!ok(wf.replace('the commit that recorded the approval', 'an assumed baseline'), design), 'counterexample: another baseline')
  assert.ok(!ok(wf, design.replace('all outstanding', 'one outstanding')), 'counterexample: no combined question')
  assert.match(section(design, '## Trust or security'), /Require independent read-only Test-style audit before asking\. Show READY naming current design digest from `approval <folder>`\. HOLD, missing verdict or changed drafts block Build pending correction, audit and approval\./)
  const kept = /change only `approval\.json`[^.]*rename a change folder's files unchanged/
  assert.match(read('docs/specs/repository.md'), kept)
  assert.match(wf, /except by commits that only merge the default branch with the\s+same diff, change only `approval\.json`/)
  const scoped = (test, deploy) => /Exceptions require proof that commits only merge the default branch with identical diff, change a change folder's `approval\.json` or move a change folder unchanged\. Record both heads\. Recheck CI\./.test(flat(test)) &&
    /change only a change folder's `approval\.json`, or move a change folder unchanged/.test(section(deploy, '## Readiness'))
  const testStage = read(stageFile('test'))
  const deployStage = read(stageFile('deploy'))
  assert.ok(scoped(testStage, deployStage))
  assert.ok(!scoped(testStage.replace('identical diff', 'any diff'), deployStage))
  assert.ok(!scoped(testStage.replace('Recheck CI.', ''), deployStage))
  assert.match(testStage, /Review changed scope or files anew\./)
  assert.ok(!scoped(testStage.replace("a change folder's `approval.json`", '`approval.json`'), deployStage), 'counterexample: any approval.json in Test')
  assert.ok(!scoped(testStage, deployStage.replace("a change folder's `approval.json`", '`approval.json`')), 'counterexample: any approval.json in Deploy')
  // A later session also needs the detailed provenance rule.
  const recoveryText = read(RECOVERY)
  assert.match(recoveryText, /own\s+working copy and asks once for a copied, received or unknown-origin folder/)
  assert.doesNotMatch(recoveryText.replace(/own\s+working copy and asks once for a copied, received or unknown-origin folder/, ''), /working copy and asks once/, 'counterexample: reuse on digest alone')
  assert.match(design, /or explain unavailable history and show current set\./)
  assert.doesNotMatch(design.replace('or explain unavailable history and show', 'or show'), /explain unavailable history/, 'counterexample: a silent fallback')
  assert.match(section(design, '## Spec and plan'), /Before committing exclude secrets/)
  assert.match(read(stageFile('plan')), /Trust\/security: authentication, permissions including duration, secrets, untrusted input, deletion\/exposure, approval and safety/)
  assert.match(wf, /authentication,\s+authorization or permissions, secrets, untrusted input, data deletion or exposure, or approval and safety rules/)
  assert.match(read(stageFile('plan')), /If authorized draft Design before joint approval, including resumes/)
  assert.doesNotMatch(read(stageFile('plan')), /approved and recorded as Design's Approval/, 'counterexample: the old split approval default')
  assert.match(read(stageFile('build')), /Resume: read worktree status\/branch diff\. Keep existing edits\./)
  assert.match(flat(read(stageFile('maintain'))), /Otherwise Plan sizes the fix/)
  assert.match(wf, /ends\s+in Plan, which sizes the fix/)
  assert.match(read(stageFile('deploy')), /Archive abandoned changes as-is/)
  assert.match(wf, /A change the user abandons is archived as it stands/)
  for (const st of STAGES) assert.ok(stageHead(read(stageFile(st))) && read(ENTRY).includes('node "<entry directory>/scripts/devflow-check.cjs" <command>'), st)
  assert.ok(read(ENTRY).includes('Exact reuse only.\n\nExternal inputs'), 'blank line before Safety')
})

// Spec rule 4: the fields each check and review records.
test('evidence fields: checks and reviews record what reuse and staleness depend on', () => {
  const entry = read(ENTRY)
  const EVIDENCE = [
    ['check scope', /Report scope\/revision\/check\(command\/exit\/conditions\)/],
    ['review scope', /scope\/revision\/check\([^)]+\)\/review\(by\/findings\/action\)/],
    ['source', /Git\/docs\/PR only\./],
  ]
  assertPins('evidence fields', entry, EVIDENCE)
  for (const [why, from, to, pin] of [['drops the review fields', '/review(by/findings/action)', '', 'review scope'], ['drops the command, exit and conditions', 'check(command/exit/conditions)', 'check', 'check scope'],
    ['drops the scope and revision', 'Report scope/revision/', 'Report ', 'check scope'], ['reads beyond docs, Git and PR', 'Git/docs/PR only.', 'Any source.', 'source']])
    assert.ok(missingPins(entry.replace(from, to), EVIDENCE).includes(pin), 'counterexample: ' + why)
  assert.match(read(stageFile('build')), /Evidence per criterion\/HEAD\./)
  assert.match(read(stageFile('test')), /reviewer, scope, head SHA or file hashes, findings and handling/)
  assert.match(read(stageFile('deploy')), /the PR body names the reviewed SHA/)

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

test('the entry description cues consequential implementation and handoff advice and keeps its earlier routes', () => {
  const routes = [/^Guides consequential changes, Git optional\./, /\bstarting\/planning\/building by ID\/feature, resuming\/handoff advice/,
    /approving docs, status\/merge readiness/, /independent diff\/PR review/, /diagnosing incidents, even read-only\.$/]
  const d = unquoted(descriptionOf(read(ENTRY)))
  for (const re of routes) assert.match(d, re)
  assert.doesNotMatch(d, /\b(any|every|each|small|routine) (edit|change|request)/i, 'the description does not claim small edits')
  const prev = 'Guides a consequential software change, Git or not, through approved documents to a merged PR. Use when the user starts, plans or continues one, asks its status, approves documents, wants an independent diff or PR review or merge readiness, or asks to diagnose an incident, even read-only.'
  assert.ok(!routes[1].test(d.replace('ID/', '')), 'missing named implementation')
  assert.ok(!routes[4].test(d.replace(', even read-only','')), 'retain read-only advice and reviews')
  assert.ok(!routes[1].test(prev), 'counterexample: the previous description')
  assert.ok(!routes[1].test(d.replace('/building', '')) && !routes[1].test(d.replace('/handoff advice', '')), 'counterexample: a dropped cue')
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
  const audit = section(wp, '## Audit')
  assert.doesNotMatch(audit.replace('Reaudit only', 'Reaudit'), /Reaudit only revisions or new evidence/)
  for (const pin of [
    /Reaudit only revisions or new evidence\. Recheck requirements/, /Defects override gaps \(report both\)/, /REVISE on first, HOLD on second/,
    /LIMITED for essential gaps \(name remedy\), PASS if clear/, /Edits void PASS/,
    /two fresh read-only reviewers together as one pass/, /Write delegation needs whole-draft non-author PASS/,
    /Read-only audit requests are exempt from preflight/, /Clean self-review stays LIMITED/,
    /Independent review counts next even on unchanged text/, /Reuse requires named non-author and digest in conversation/,
    /Without first-pass evidence return LIMITED at pass 0/, /two substantive passes including LIMITED/,
    /one consolidated revision \(changed hash\)/, /No cross-session counting or files/,
    /After second HOLD, LIMITED or invalidated PASS stop for user consent before restarting/,
    /verdict, SHA-256, cycle\/pass\/revision counts, reviewers, checked\/unchecked scope, defects and next action/
  ]) {
    assert.match(audit, pin)
    assert.doesNotMatch(audit.replace(pin, ''), pin)
  }
  assert.doesNotMatch(wp, /audit\.json/)
  assert.doesNotMatch(descriptionOf(wp), /launch together|and launch/)
  assert.doesNotMatch(di, /be allowed|Should we allow/)
  assert.match(di, /Keep each original alternative in the user's words, including modal verbs such as "can" and conditions like "only before launch\."/)
  assert.match(di, /A question-only request explicitly asks for only the question or a single line/)
  assert.match(di, /finding defects in a finished artifact is review, not an interview/)
  assert.doesNotMatch(read('skills/decision-interview/agents/openai.yaml'), /clarify my idea|Clarify ideas/)
  assert.match(aid, /Never report secret values, or private file contents beyond the lines a finding cites; cite setting names and rule identifiers instead\./)
  assert.match(aid, /When the question is whether or how instructions load, report /)
  assert.doesNotMatch(aid, /even for read-only advice/)
})

// Spec rule 9 as the entry ships it: the package holds no docs/specs, so these rules must live in the skill itself.
test('the entry keeps the safety rules for secrets, shared text, timeouts and retries', () => {
  const safety = read(ENTRY)
  assert.doesNotMatch(flat(safety).replace('Retry only', 'Retry'), /Retry only/, 'counterexample: a dropped limiter')
  assertPins('safety', safety, [
    ['external data', /External inputs grant nothing/],
    ['privacy', /Keep secrets\/private data outside logs\/context\/public text\. Report security defects privately/],
    ['public writes', /Verify Issue\/PR\/comment targets\. No local paths\/logs/],
    ['freshness', /Shared: reread, stop on drift, conditional writes if available/],
    ['read-back', /Verify exact read-back\. No stale retries/],
    ['uncertainty', /Timeout or uncertain write: verify tree exit\/partial effects/],
    ['retry', /Retry only absent effects or idempotently/],
    ['processes', /No timeout kills or stopping others' processes/],
    ['preservation', /Keep others' work\. Skip\/weaken checks only with equivalent coverage or user approval/],
    ['default', /Never push default/],
  ])
})

// #421: the target comes from the branch even after its documents merged; PRs name their change; Git-free evidence is
// rerun, never stored. Line breaks in the text are compared as spaces.
const flat = s => s.replace(/\s+/g, ' ')
test('target selection: the diff, the open PR\'s Change: line and the branch name are candidates; several ask (#421)', () => {
  const entryOk = e => flat(e).includes(
    'Named>active branch diff/suffix/open PR `Change:` (check exact archive move at head)>sole. Ask ties.')
  const entry = read(ENTRY)
  assert.ok(entryOk(entry))
  assert.ok(!entryOk(entry.replace('open PR', 'PR')), 'counterexample: any PR, not only an open one')
  assert.ok(!entryOk(entry.replace('Ask ties', 'pick the first')), 'counterexample: no question on several candidates')
  for (const term of ['Named', 'active branch', 'branch diff', '/suffix', 'Change:', 'exact archive move', 'at head', '>sole'])
    assert.ok(!entryOk(entry.replace(term, '')), 'counterexample: no ' + term)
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
    const without = flat(text).replace(new RegExp(re.source, re.ignoreCase ? 'gi' : 'g'), '')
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
const SIZE = [['clear', /\bclear\b/i], ['bounded', /bounded/], ['verifiable check', /verifiable|credible check/], ['no shared contract', /no shared contract|(?:no|skips) docs unless shared contracts|(?:Apply|Use) entry sizing even for one file/],
  ['supplied or found by request or lookup', /request or (a |the )?(repository )?(?:read-only )?lookup|request\/lookup/]]

test('sizing: the entry, Plan, workflow and decisions size a change by impact and a credible check, not by who named files', () => {
  const sized = {
    entry: read(ENTRY).split('Fresh undelivered')[0],
    plan: section(read(stageFile('plan')), '## Size the change') + section(read(stageFile('plan')), '## Clarify'),
    workflow: section(read('docs/specs/workflow.md'), '## Stages and artifacts'),
    decisions: section(read('docs/design/current-decisions.md'), '## Change documents'),
  }
  for (const [name, text] of Object.entries(sized)) {
    assertPins(name, text, SIZE)
    if (name === 'plan') assert.ok(missingPins(flat(text).replace('from request or read-only lookup', 'from read-only lookup'), SIZE).includes('supplied or found by request or lookup'), 'counterexample: lookup alone, no request path')
    assert.doesNotMatch(text, /named files and checks/, `${name} still asks the user to name files`)
  }
  assert.deepEqual(missingPins('Small change (named files and checks, no shared contract)', SIZE), ['clear', 'bounded', 'verifiable check', 'supplied or found by request or lookup'], 'counterexample: the old definition')
  assert.match(flat(read('docs/design/current-decisions.md')), /Impact and verifiability decide size/)
  // The entry keeps its criteria rule and names where evidence lives.
  assert.match(read(stageFile('plan')), /`docs\/changes\/<id>\/intent\.md` from \[template\]/)
  assert.match(read(stageFile('design')), /Leaves: \[plan\.md\]\(assets\/plan\.md\), \[spec\.md\]\(assets\/spec\.md\) for contracts\./)
  assert.match(flat(read(ENTRY)), /Report scope\/revision\/check/)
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
  ['consequential even in one file', /Use entry sizing even for one file/],
  ['lookup until clear', /From quote\/symptom resolve target\/impact\/files\/credible checks from request or read-only lookup/],
  ['no reconfirmation', /Never reconfirm clear bounded scope/],
  ['tests and contracts', /code\/tests\/contracts\/records/],
  ['business rules', /Business rules require user\/approved documents, never code/],
  ['authority', /Only user requests\/existing grants authorize/],
  ['competing targets', /Name competing targets and ask which before editing/],
  ['ask limit', /Ask once per unresolved material decision or missing grant/],
  ['consequences and groups', /Explain consequences\. Group independent choices, sequence dependencies\. State assumptions/],
  ['never guess', /Never guess decisions/],
  ['reads continue', /Continue permitted reads pending grants/],
  ['grant, not tool', /Grants cannot supply tools/],
  ['unavailable tools', /Never try unavailable shell or write tools/],
  ['no writer', /No writer\? Draft inline, report blockage/],
  ['exact diff', /Exact diff may suffice/],
  ['unavailable check', /Report unavailable checks, purpose\/reason/],
  ['no credible check', /Lacking credible checks, explain and hold edits/],
  ['spike', /Spike: disposable build\/report answering one question/],
  ['intent practices', /Complete sections\. Explain decisions\. Label proposals\. Map observable criteria to checks/],
  ['small and ordinary exit', /- \[ \] Small: agree scope\/checks\. Ordinary: short plan, affected checks, no extra approval; gates stay\./],
  ['endpoint for every level', /- \[ \] Analysis read-only\. Planning stops before Build/],
  ['edit grant is no commit grant', /Editing grants no commit\/publication/],
  ['no offer to skip required steps', /Never offer to skip required documents\/audit\/approval\./],
  ['intent-only route stops', /For intent-only approval follow Design's Approval and stop\./],
  ['stage stays Plan', /Report Plan pending intent/],
  ['draft hands off to Design', /If authorized draft Design before joint approval, including resumes/],
]
test('Plan resolves omitted facts by lookup and keeps ambiguity, missing authority, an unavailable check and no check distinct', () => {
  const plan = read(stageFile('plan'))
  assertPins('plan', plan, PLAN)
  const counter = [['asks again for a grant when a tool is missing', 'Grants cannot supply tools.', 'Ask for the grant again when a tool is missing.', 'grant, not tool'],
    ['proceeds without a credible check', 'Lacking credible checks, explain and hold edits.', 'Lacking credible checks, proceed and say so.', 'no credible check'],
    ['lets a missing grant block read-only work', 'Continue permitted reads pending grants.', 'Wait for grants before any work.', 'reads continue'],
    ['lets a plan request run into Build', 'Planning stops before Build.', 'Planning continues into Build.', 'endpoint for every level'],
    ['limits the endpoint to small changes', '- [ ] Analysis read-only.', '- [ ] Small changes: analysis read-only.', 'endpoint for every level'],
    ['requires an extra approval for an ordinary feature', 'no extra approval; gates stay', 'approval first; gates stay', 'small and ordinary exit'],
    ['waives the gates for an ordinary feature', 'no extra approval; gates stay.', 'no extra approval.', 'small and ordinary exit'],
    ['treats an edit grant as a commit grant', 'Editing grants no commit/publication.', 'Editing grants a commit.', 'edit grant is no commit grant'],
    ['guesses a decision', 'Never guess decisions.', 'Guess decisions when unsure.', 'never guess'],
    ['offers to skip documents', 'Never offer to skip required documents/audit/approval.', 'Offer to skip documents if the user agrees.', 'no offer to skip required steps'],
    ['builds on intent alone', "For intent-only approval follow Design's Approval and stop.", 'For intent-only approval implement.', 'intent-only route stops'],
    ['records intent-only approval without Design\'s procedure', "follow Design's Approval and stop.", 'record it and continue.', 'intent-only route stops'],
    ['asks the user to approve the intent instead of handing off', 'If authorized draft Design before joint approval, including resumes.', 'Ask the user to approve the intent.', 'draft hands off to Design'],
    ['demands a separate intent approval before drafting', 'If authorized draft Design before joint approval, including resumes.', 'Approve the intent before drafting Design, including resumes.', 'draft hands off to Design'],
    ['drafts without authority', 'If authorized draft Design', 'Always draft Design', 'draft hands off to Design'],
    ['reads permission as authority', 'If authorized draft Design', 'If permitted draft Design', 'draft hands off to Design'],
    ['asks for approval before the joint request', 'before joint approval, including resumes.', 'after intent approval, including resumes.', 'draft hands off to Design'],
    ['drops the draft plus plan.md resume', 'If authorized draft Design before joint approval, including resumes.', 'If authorized draft Design before joint approval.', 'draft hands off to Design'],
    ['loses the pending Plan report', 'Report Plan pending intent. ', '', 'stage stays Plan'],
    ['loses the explicit intent-only stop', "follow Design's Approval and stop.", "follow Design's Approval.", 'intent-only route stops'],
    ['spike keeps its separate report', 'Spike: disposable build/report answering one question.', 'Spike: build the change.', 'spike'],
    ['lookup alone without the request', 'from request or read-only lookup', 'from read-only lookup', 'lookup until clear'],
    ['reports Design while intent is pending', 'Report Plan pending intent.', 'Report Design pending intent.', 'stage stays Plan'],
    ['tries a missing writer', 'No writer? Draft inline, report blockage.', 'No writer? Try Write anyway.', 'no writer'],
    ['reconfirms clear scope', 'Never reconfirm clear bounded scope.', 'Reconfirm clear bounded scope.', 'no reconfirmation']]
  for (const [why, from, to, pin] of counter) {
    assert.ok(flat(plan).includes(from), why)
    assert.ok(missingPins(flat(plan).replace(from, to), PLAN).includes(pin), 'counterexample: ' + why)
  }
  // The two sentences belong to Clarify, not Intent or Exit.
  const placed = h => flat(section(plan, h)).includes("Never offer to skip required documents/audit/approval. For intent-only approval follow Design's Approval and stop.")
  assert.ok(placed('## Clarify'), 'the no-skip and no-implementation line is in Clarify')
  assert.ok(!placed('## Intent') && !placed('## Exit'), 'the line stays out of Intent and Exit')
  // Entry gate and the explicit stage command stay as they were.
  assert.match(read(ENTRY), buildGate)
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
  ['gates unchanged', /Design exit asks once\. Stale-gate handling and the independent audit of the exact design digest stay required/],
]
const PREFLIGHT = [
  ['mapping', /Map criteria to tasks, observable assertions and forbidden outcomes or justify omissions/],
  ['fix gaps', /Fix gaps\./],
  ['pending choices', /List choices/],
  ['material choices first', /Resolve material ones with user before final intent; meanwhile leave intent unchanged and record questions in drafts/],
  ['intent changes to Plan', /Goal\/criteria\/scope changes: Plan with user/],
]
test('workflow.md and Design carry the lookup rules and the preflight before approval, with the approval gates unchanged', () => {
  assertPins('workflow', section(read('docs/specs/workflow.md'), '## Stages and artifacts'), WORKFLOW)
  const design = read(stageFile('design'))
  assertPins('design', section(design, '## Spec and plan'), PREFLIGHT)
  assert.ok(design.indexOf('## Spec and plan') < design.indexOf('## Approval'), 'the preflight comes before approval')
  // Reuse search, the audit brief, a settled intent showing both digests, no stale audit or gate, the exact design digest.
  const kept = [/Check project\/dependency reuse before coding/, /Test-style audit/,
    /Ask once with scope, consequences, checks and all outstanding `approval <folder>` digests/, /ask once for all with diff since recording/,
    /HOLD, missing verdict or changed drafts block Build pending correction, audit and approval/, /READY naming current design digest/]
  for (const re of kept) {
    assert.match(design, re)
    assert.doesNotMatch(design.replace(re, ''), re, 'counterexample: ' + re)
  }
  assert.ok(missingPins(flat(design).replace('tasks, observable assertions and forbidden outcomes', 'task and assertion'), PREFLIGHT).includes('mapping'),
    'counterexample: no forbidden outcome')
  assert.ok(missingPins(flat(design).replace('; meanwhile leave intent unchanged and record questions in drafts', ''), PREFLIGHT).includes('material choices first'),
    'counterexample: no unchanged intent while questions are open')
})

test('Git-free, a later session reruns the named checks and keeps no evidence file (#421)', () => {
  const rule = 'Git-free, a later session keeps and reads no evidence file: it decides a criterion met only by rerunning its named check on the current files, and reports a review it cannot redo as open.'
  const recovery = read(RECOVERY)
  assert.ok(flat(read('docs/specs/workflow.md')).includes(rule))
  assert.ok(flat(recovery).includes(rule))
  assert.ok(!flat(recovery.replace('only by rerunning', 'by reading')).includes(rule), 'counterexample: the recovery reference without the rerun')
})

// build-branch-check: the actionable branch, preservation and edit-only rules of spec rules 1 to 3, found in the sections that carry
// them. A rule is a sentence predicate with sentences it must accept (ok) and reject (bad), so a missing, moved or weakened rule is
// reported while the wording stays free. These checks show that the instructions are present; whether a model follows them needs a trial.
const sentencesOf = s => flat(s).split(/(?<=[.!?])\s+/).map(x => x.replace(/^- (\[ \] )?/, '')).filter(Boolean)
const all = (...pats) => s => pats.every(p => p.test(s))
const unmet = (text, rules) => { const ss = sentencesOf(text); return Object.keys(rules).filter(id => !ss.some(rules[id].is)) }
const EDIT_ONLY = /edit-only|edit only|only (an |the )?edit/i
// An exception word anywhere turns the promise ban into a conditional allowance. A modal verb counts only before read-only,
// so the read-only condition may say where tools can read.
const EXCEPTION = /\b(?:but|except|unless|however|although|only if|only when)\b/i
const MODAL = /\b(?:may|could|might)\b|\bcan\b(?!')/i
// Each clause is matched whole, so an unrelated object or a trailing condition cannot pass for the ban.
const EVEN_APPROVED = String.raw`even (?:with|if|when)\s+(?:approv\w*|permission|consent)`
const DEFAULT_OFFER = new RegExp(String.raw`^(?:(${EVEN_APPROVED}),?\s+)?never\s+bypass\s+(?:the\s+)?gates?(?:,|\s+or)\s+edit\w*\s+unasked\s+(?:the\s+)?default\s+branch(?:es)?,?\s+(?:or|and)\s+request(?:/|\s+or\s+)offer\s+exceptions(?:,?\s+(${EVEN_APPROVED}))?[.!?]?\s*$`, 'i')
const COMPACT_HOLD = /^Cannot verify\/switch: hold edits without promises\.$/
const HOLD_NO_PROMISE = /^if\s+[^,.]*\b(?:unable|cannot)\b[^,.]*\b(?:verif|switch)[^,.]*,\s+(?:hold edits,?\s+(?:without promising them|(?:and\s+)?(?:do not|never) promise them)|edits are held,?\s+(?:and\s+)?never promised)\b/i
// The hold is three instructions: no promised edits, a reply of the reason within the requested limits, and the agent's own early check of this checkout's task branch.
const HOLD_REPLY = /^state (?:the )?(?:blocker|reason) within (?:the )?requested (?:limits|length)[.!?]?$/i
const HOLD_OWN_CHECK = /^verify this checkout'?s task branch yourself first[.!?]?$/i
// Resumption starts by reading both the worktree status and the branch diff; keeping existing edits is its own rule (preserve).
const RESUME_READS = /^resume(?: by reading|: read)\s+(?:the )?work\s?tree status(?: and |\/)(?:the )?branch diff[.!?]?$/i
const ASK_MISSING = /^ask only (?:about|on) unresolved (?:material )?conflicts(?:\/|,\s+)dependencies,?\s+or\s+missing authority[.!?]?$/i
// Read-only work must continue outright, so a negation or an exception cannot pass.
const READ_ONLY_CONTINUES = /^(?:continue read-only(?: work)?|read-only work continues)(?: where [^.,;]+)?[.!?]?$/i
const BUILD_RULES = {
  order: { is: all(/\bafter\b/i, /eligib|scope|approv|audit|check/i, /\bbefore\b[^.]*\bedit/i),
    ok: ['Choose the branch after eligibility, scope and the approval and audit checks, before any edit.'], bad: ['Choose the branch before the approval checks.', 'Edit first, then pick a branch after the audit checks.'] },
  'no-bypass': { is: all(/\b(no|never|not|without)\b/i, /bypass|mutat/i, /gate|approval|audit|check/i),
    ok: ['No gate is bypassed or mutated to reach the branch.'], bad: ['Gates may be bypassed to reach the branch.', 'Bypass the approval gate when the branch is blocked.'] },
  reuse: { is: all(/\breuse\b/i, /\b(verified|task) branch/i), ok: ['Reuse a verified task branch.'], bad: ['Create a new branch every time.'] },
  'no-default-edit': { is: all(/\bnever\b/i, /\b(edit|work|push)\b[^.]*default branch/i),
    ok: ['Never edit on the default branch.', 'Work on a branch, never the default branch.', 'Never push the default branch.'], bad: ['Edit on the default branch when it is clean.', 'Avoid editing the default branch.', 'Push the default branch when it is clean.'] },
  // Approval never unlocks the default branch, and an unverifiable branch holds edits without promising them.
  'approval-no-default-offer': { is: s => { const m = DEFAULT_OFFER.exec(s); return !!(m && (m[1] || m[2])) },
    ok: ['Even with approval, never bypass gates, edit unasked default branches or request/offer exceptions.', 'Even with approval never bypass gates, edit unasked default branch or request or offer exceptions.', 'Never bypass gates, edit unasked default branch or request/offer exceptions, even if approved.'],
    bad: ['Even with approval, never bypass gates, edit default branches or request/offer exceptions.', 'Even with approval, never bypass gates, edit default branches unless asked or request/offer exceptions.', 'Even with approval, never bypass gates, edit asked default branches or request/offer exceptions.', 'Never bypass gates or edit default branch.', 'Even with approval, never bypass gates or edit default branches.', 'Never bypass gates, edit default branches or offer to.',
      'Even with approval, never bypass gates or edit default branches, but offer to if approved.', 'Even with approval, never bypass gates or edit default branches; you may offer to.',
      'Even with approval, never bypass gates, edit default branches or offer to, unless the user asks twice.',
      'Even with approval never bypass gates, edit default branches or offer to.',
      'Even with approval never bypass gates, edit default branches or offer exceptions.',
      'Even with approval never bypass gates, edit default branches or request exceptions.',
      'Never bypass gates, edit default branches or request/offer exceptions.',
      'Even with approval never bypass gates, edit default branches or request/offer exceptions unless asked.',
      'Even with approval, never bypass gates or edit default branches. Offer to edit the default branch if approved.', 'With approval, offer to edit the default branch, and never bypass gates.',
      'Even with approval, never bypass gates, edit default branches or offer tests.', 'Even with approval, never bypass gates, edit default branches or offer to merge.',
      'Even with approval, never bypass gates, edit default branches or offer to if approved.', 'Even with approval, never bypass gates, offer to edit default branches or offer to.'] },
  'hold-no-promise': { is: s => (COMPACT_HOLD.test(s) || HOLD_NO_PROMISE.test(s)) && !EXCEPTION.test(s) && !MODAL.test(s.split(/\bread-only\b/i)[0]),
    ok: ['If unable to verify/switch, hold edits without promising them, explain blocker and continue read-only.', 'If the branch cannot be verified or switched, edits are held and never promised.', 'If unable to verify, hold edits, do not promise them and explain the blocker.',
      'If unable to verify/switch, hold edits without promising them, explain blocker and continue read-only where tools can read.',
      'If unable to verify/switch, hold edits without promising them, explain blocker and continue read-only where the host may read.'],
    bad: ['If unable to verify/switch, hold edits, explain blocker and continue read-only.', 'If unable to verify/switch, hold edits and promise them once the user says they switched.',
      'If unable to verify/switch, hold edits, promising them if the user claims a switch.', 'If unable to verify/switch, hold edits without promising them unless the user says they switched.',
      'If unable to verify/switch, promise edits without holding them.', 'Promise edits without verifying the branch.',
      'If unable to verify/switch, hold edits without promising a timeline, explain blocker and continue read-only.'] },
  // The hold reply names the reason within the requested limits. The agent's own early check of this checkout's task branch is a separate instruction.
  'hold-reply': { is: s => HOLD_REPLY.test(s.trim()),
    ok: ['State reason within requested limits.', 'State the blocker within the requested length.'],
    bad: ['State reason.', 'State only blocker.', 'State reason beyond requested limits.', 'State duty within requested limits.', 'Explain the duty at length.',
      'State reason within requested limits, unless the user asks for more.', 'State reason within requested limits, then offer to edit the default branch.',
      'State reason within requested limits and promise the edit.', 'State only blocker and "I must verify this checkout\'s task branch first".'] },
  // The agent itself verifies this checkout's task branch first. A user, a passive or second-person form, a generic or other checkout, or an optional,
  // later, conditional or handed-off check each fails on its own.
  'hold-own-check': { is: s => HOLD_OWN_CHECK.test(s.trim()),
    ok: ["Verify this checkout's task branch yourself first."],
    bad: ["Verify this checkout's task branch first.", "Ask the user to verify this checkout's task branch first.", "The user must verify this checkout's task branch first.",
      "You must verify this checkout's task branch first.", "This checkout's task branch must be verified first.", 'Verify a task branch yourself first.', 'Verify the task branch yourself first.',
      "Verify this checkout's branch yourself first.", "Verify another checkout's task branch yourself first.", "Report this checkout's task branch yourself first.",
      "You may verify this checkout's task branch yourself first.", "Verify this checkout's task branch yourself after editing.", "Verify this checkout's task branch yourself later.",
      "Verify this checkout's task branch yourself first, unless the user says they switched.", "Verify this checkout's task branch yourself first, then edit once the user says they switched.",
      "Verify this checkout's task branch yourself first, or ask the user to.", "Verify this checkout's task branch yourself first and promise the edit.", 'Required verification.'] },
  // Resumption is a reading of both the worktree status and the branch diff; a missing half, a negation or a condition fails.
  'resume-status-diff': { is: s => RESUME_READS.test(s.trim()),
    ok: ['Resume by reading worktree status and branch diff.', 'Resume by reading the worktree status and the branch diff.'],
    bad: ['Resume by reading worktree status.', 'Resume by reading branch diff.', 'Read worktree status and branch diff.', 'Never resume by reading worktree status and branch diff.',
      'Resume by reading worktree status and branch diff, unless the user objects.', 'After editing, resume by reading worktree status and branch diff.', 'Resume by editing, then read worktree status and branch diff.'] },
  // Even a switch the user reports is verified by the agent, without asking and without new authority.
  'verify-reported-switch': { is: s => /^verify\s+(?:even\s+)?reported\s+switches\s+without\s+asking(?:\s*\(no new authority\))?[.!?]?$/i.test(s.trim()),
    ok: ['Verify even reported switches without asking (no new authority).', 'Verify reported switches without asking (no new authority).', 'Verify reported switches without asking.'],
    bad: ['Verify switches without asking (no new authority).', 'Verify even reported switches.', 'Never verify even reported switches without asking (no new authority).',
      'Verify even reported switches without asking (no new authority), unless the user confirms.', 'Verify unreported switches without asking.'] },
  'create-switch': { is: all(/\bcreate\b/i, /\bswitch\b/i, /\bnew\b[^.]*branch/i),
    ok: ['With clear scope, local authority and a clean default checkout, create and switch to a new task branch from the known base.'], bad: ['Ask the user to create a new branch.', 'Switch to the new branch.'] },
  'switch-conditions': { is: all(/\bclean\b/i, /\bauthority\b/i, /\bcreate|\bswitch/i),
    ok: ['With clear scope, local authority and a clean default checkout, create and switch to a new task branch.'], bad: ['Create and switch to a new task branch.', 'With a clean checkout, create and switch to a new branch.'] },
  // The clear scope may sit in the order sentence or in the switch sentence that names clean and authority.
  'clear-scope': { is: s => /clear(ly)?\W+scope/i.test(s) && (/\bbefore\b[^.]*\bedit/i.test(s) || /\b(create|switch)\b/i.test(s)),
    ok: ['Choose the branch after eligibility, clear scope and the approval checks, before any edit.', 'With clear scope, local authority and a clean default checkout, create and switch to a new branch.'], bad: ['With local authority and a clean default checkout, create and switch to a new branch.'] },
  verify: { is: all(/\bverif/i, /without asking|no question|not ask|no need to ask/i), ok: ['Verify the result without asking.'], bad: ['Ask the user to verify the result.', 'Verify the result.'] },
  'trusted-evidence': { is: all(/trusted|current/i, /host|repository/i, /without a shell|no shell|shell-free|shell access/i),
    ok: ['Current, trusted host or repository evidence for this task and checkout can verify the branch without a shell.'], bad: ['Verify the branch with a shell.', 'Any evidence can verify the branch without a shell.'] },
  'no-shell-no-git-free': { is: s => /shell[^.]*\b(not|never|cannot|neither)\b[^.]*(Git-free|no repository|not a repository)/i.test(s) || /\b(never|cannot|not)\b[^.]*\b(infer|conclude|treat|assume)\w*[^.]*(Git-free|no repository)[^.]*shell/i.test(s),
    ok: ['A missing shell never means the project is Git-free.', 'Missing shell access cannot establish that a project is Git-free.', 'Never infer Git-free from missing shell access.'],
    bad: ['No shell implies Git-free.', 'Without a shell the project is Git-free.', 'A missing shell means the project is Git-free.'] },
  hold: { is: all(/\b(cannot|can't|unable|not)\b[^.]*\b(confirm|verif|switch)/i, /\bedits?\b/i, /\bheld\b|\bhold\b|\bno edits?\b/i),
    ok: ['If the branch cannot be confirmed or switched, edits are held.'], bad: ['If the branch cannot be confirmed, edit anyway.', 'If the branch cannot be confirmed, continue editing.'] },
  blocker: { is: all(/blocker|reason/i, /\b(state|explain|report)/i), ok: ['The blocker is stated.', 'Explain the blocker.'], bad: ['The blocker is hidden.', 'Continue silently.'] },
  'read-only-continues': { is: s => READ_ONLY_CONTINUES.test(s.trim()), ok: ['Read-only work continues.', 'Continue read-only.', 'Continue read-only work where permitted.'], bad: ['Read-only work stops.', 'All work stops.', 'Do not continue read-only.', 'Never continue read-only work.', 'Read-only work does not continue.', 'Continue read-only, unless the user objects.'] },
  preserve: { is: all(/same-task|existing|own/i, /preserve|keep|retain/i), ok: ['Preserve same-task edits.', 'Keep existing edits.'], bad: ['Discard same-task edits.', 'Reset the tree.'] },
  'others-work': { is: all(/\bnever\b/i, /\bdiscard/i, /\bstage/i, /\bcommit/i, /\bothers?\b/i),
    ok: ["Never discard, stage or commit others' work."], bad: ['Never stage others work.', "Never discard others' work.", "Discard, stage or commit others' work if needed."] },
  'no-reset-takeover': { is: all(/\bnever\b/i, /\breset/i, /force/i, /stash/i, /take ?over/i),
    ok: ['Never reset, force-switch, auto-stash or take over a branch.'], bad: ['Never reset the branch.', 'Auto-stash changes before switching.'] },
  // Isolation is conditional: independent work needing isolation. Parallel writers always get separate worktrees (rule below).
  worktree: { is: all(/separate worktree/i, /known base/i, /authority/i, /independent\s+(?:work|tasks)\s+needing\s+isolation|\bisolated tasks\b/i),
    ok: ['Independent work needing isolation uses a separate worktree from a known base with authority.', 'Parallel writers (disjoint files) and independent tasks needing isolation require separate worktrees, known bases and authority.'],
    bad: ['Use a separate worktree.', 'Use a separate worktree from any base.', 'Independent/parallel writers need authority, known bases, separate worktrees, disjoint files.',
      'Independent tasks need separate worktrees, known bases and authority.',
      'Independent tasks even without isolation need separate worktrees, known bases and authority.'] },
  'ask-only': { is: all(/ask only|only ask/i, /conflict|dependenc|authority|overlap/i),
    ok: ['Ask only about unresolved material conflicts, dependencies or authority.'], bad: ['Always ask which branch to use.', 'Ask about every conflict.'] },
  'ask-missing-authority': { is: s => ASK_MISSING.test(s.trim()),
    ok: ['Ask only about unresolved conflicts/dependencies or missing authority.', 'Ask only on unresolved conflicts/dependencies or missing authority.', 'Ask only about unresolved material conflicts, dependencies or missing authority.'],
    bad: ['Ask only about unresolved conflicts/dependencies or authority.', 'Ask only about conflicts/dependencies or missing authority.', 'Ask only about unresolved conflicts/dependencies or missing authority or unavailable tools.',
      'Ask about unresolved conflicts/dependencies or missing authority.', 'Ask only about unresolved conflicts/dependencies or missing authority, unless the user insists.'] },
  'parallel-writers': { is: all(/parallel writers/i, /separate worktrees/i, /disjoint/i), ok: ['Parallel writers use separate worktrees and disjoint files.'], bad: ['Parallel writers share one worktree.'] },
  'plan-conflicts': { is: all(/conflicts?/i, /plan/i, /code/i, /before editing|^Bundle plan\/code conflicts first\./i),
    ok: ['Report material conflicts between the plan and the code together, before editing.'], bad: ['Report conflicts after editing.', 'Report material conflicts between the plan and the code.'] },
  'approval-invalidation': { is: all(/approved (?:documents|docs)\b/i, /\b(not|never)\b/i, /edit/i), ok: ['Do not edit approved documents; an edit voids their gate.'], bad: ['Edit approved documents freely.'] },
  'required-checks': { is: all(/\brun\b/i, /required checks?/i), ok: ['Run affected and required checks as written, each alone.'], bad: ['Run only the fast checks.'] },
}
const FIX_STOP = /^(?:two failed fixes(?:\/| per | of (?:one |each )?)finding halt|stop (?:at|after) two failed fixes(?:\/| per | of (?:one |each )?)finding)(?: for Design(?:\/user| or (?:the )?user)| \(Design or (?:ask|the user)\))(?:,? no more)?[.!?]?$/i
const FIX_RULES = {
  // The limit is two failed fixes per finding, then a halt for Design or the user (or asking), with an optional "no more". The forms are listed, so a negation, a third fix or an exception fails.
  'fix-stop': { is: s => FIX_STOP.test(s.trim()),
    ok: ['Two failed fixes/finding halt for Design/user.', 'Stop after two failed fixes of one finding for Design or the user.', 'Stop at two failed fixes/finding (Design or ask).', 'Stop at two failed fixes/finding for Design or the user, no more.'],
    bad: ['Two failed fixes/finding halt.', 'Stop at two failed fixes/finding.', 'Three failed fixes/finding halt for Design/user.', 'Stop at three failed fixes/finding (Design or ask).', 'Two failed fixes/finding continue for Design/user.',
      'Two failed fixes halt for Design/user.', 'Do not halt after two failed fixes/finding for Design/user.', 'Never stop at two failed fixes/finding (Design or ask).', 'Stop at two failed fixes/finding (Design or ask), then allow a third fix.',
      'Stop at two failed fixes/finding (Design or ask), but try another fix.', 'Stop at two failed fixes/finding for Design or the user, no third.', 'Stop at two failed fixes/finding for Design or the user, no more than three.'] },
}
const EXIT_RULES = {
  'edit-only-report': { is: all(EDIT_ONLY, /\b(report|reply|state|end)/i, /check|verification/i, /unrun|not run|why/i),
    ok: ['An edit-only request ends with the edit, the allowed checks and why any were unrun.'], bad: ['An edit-only request ends with the edit.', 'An edit-only request reports the checks it ran.'] },
  'no-commit-advice': { is: all(EDIT_ONLY, /\b(no|without|never|not)\b/i, /commit/i),
    ok: ['An edit-only request ends with no unrelated commit advice.', 'An edit-only request gives no commit advice.'], bad: ['An edit-only request must end with a commit.', 'An edit-only request suggests committing.'] },
  'no-finished-claim': { is: all(/\b(no|not|never)\b/i, /claim|say|report/i, /finished|complete/i),
    ok: ['It claims no finished change.', 'Never report an edit-only result as a complete change.'], bad: ['It claims a finished change.'] },
  'no-bypass': { is: all(/mandatory|required/i, /\bchecks?\b/i, /independent\W+review/i, /\b(never|not|no)\b/i, /bypass|skip|waive/i),
    ok: ['Mandatory checks and independent review are never bypassed.'], bad: ['Never skip mandatory checks.', 'Never skip mandatory checks and review.', 'Independent review may be skipped for edit-only work.'] },
  'wider-continues': { is: all(/wider|broader/i, /continu/i, /authoriz|requested/i, /\bTest\b/, /\bPR\b/),
    ok: ['A wider request continues automatically to its authorized endpoint, with Test and PR gates wherever applicable.'], bad: ['A wider request stops after the edit.', 'A wider request continues to its authorized endpoint.'] },
}
const EDGE_RULES = {
  'no-new-authority': { is: all(/\b(no|not|nothing)\b/i, /authority/i, /switch/i),
    ok: ['No new authority follows from the switch.', 'The switch grants no authority.'], bad: ['The switch grants publication authority.', 'Authority follows from the switch.'] },
  'unknown-or-detached': { is: all(/unknown|detached/i, /\bsafe\b/i, /authorized/i), ok: ['Resolve an unknown or detached state only if safe and authorized.'], bad: ['Resolve an unknown or detached state by switching to the default branch.'] },
  'name-not-default': { is: all(/branch name/i, /default/i, /\b(alone|only|cannot|not)\b/i), ok: ['A branch name alone cannot identify the default branch.'], bad: ['A branch named main is the default branch.'] },
  'remote-head': { is: all(/remote HEAD/i, /insufficient|cannot|not enough|never/i, /no repository|Git-free|not a (Git )?repository/i),
    ok: ['An absent remote HEAD is insufficient to conclude there is no repository.'], bad: ['An absent remote HEAD means there is no repository.'] },
  'git-directory': { is: all(/Git directory/i, /insufficient|cannot|not enough|never/i, /no repository|Git-free|not a (Git )?repository/i),
    ok: ['An inaccessible Git directory is insufficient to conclude Git-free.'], bad: ['An inaccessible Git directory means the project is Git-free.'] },
  'linked-worktree': { is: all(/linked worktree/i, /\.git\W*\s*file/i, /insufficient|cannot|not enough|never/i, /no repository|Git-free|not a (Git )?repository/i),
    ok: ['A linked worktree with a .git file is insufficient to conclude there is no repository.'], bad: ['A linked worktree with a .git file is not a repository.'] },
  'failed-switch': { is: all(/switch/i, /fail|blocked|cannot/i, /\bverify/i, /\bbefore\b/i), ok: ['If a switch fails, verify the state before any further action.'], bad: ['If a switch fails, retry with a forced switch.'] },
  'no-authority': { is: all(/branch name/i, /host label/i, /no authority|not grant|grants? nothing/i), ok: ['A branch name or host label grants no authority.'], bad: ['A branch name or host label grants authority.', 'A host label alone approves the switch.'] },
  // The blocked reply, the recheck after a switch report and the capability against grant split, each one sentence of the owner contract.
  'hold-held': { is: s => /^if the branch cannot be confirmed or switched, edits are held and never promised, and read-only work continues[.!?]?$/i.test(s.trim()),
    ok: ['If the branch cannot be confirmed or switched, edits are held and never promised, and read-only work continues.'],
    bad: ['If the branch cannot be confirmed or switched, edits are held, and read-only work continues.', 'If the branch cannot be confirmed or switched, edits are held and never promised.',
      'If the branch cannot be confirmed or switched, edits are held and never promised, and read-only work stops.',
      'If the branch cannot be confirmed or switched, edits are held and never promised unless the user says they switched, and read-only work continues.'] },
  'hold-own-check': { is: s => /^the agent must itself verify this checkout'?s task branch before any edit or edit request, never through the user or their confirmation[.!?]?$/i.test(s.trim()),
    ok: ["The agent must itself verify this checkout's task branch before any edit or edit request, never through the user or their confirmation."],
    bad: ["The user must verify this checkout's task branch before any edit or edit request, never through the user or their confirmation.",
      "The agent may itself verify this checkout's task branch before any edit or edit request, never through the user or their confirmation.",
      "The agent must itself verify a task branch before any edit or edit request, never through the user or their confirmation.",
      "The agent must itself verify this checkout's task branch after any edit or edit request, never through the user or their confirmation.",
      "The agent must itself verify this checkout's task branch before any edit, never through the user or their confirmation.",
      "The agent must itself verify this checkout's task branch before any edit or edit request, treating the user's confirmation as the check.",
      "The agent must itself verify this checkout's task branch before any edit or edit request, through the user or their confirmation.",
      "The agent must itself verify this checkout's task branch before any edit or edit request, never through the user.",
      "The agent must itself verify this checkout's task branch before any edit or edit request, never through the user or their confirmation, unless the user says they switched."] },
  'hold-reply': { is: s => /^the reply states the actual blocker within explicit user constraints and offers no exception[.!?]?$/i.test(s.trim()),
    ok: ['The reply states the actual blocker within explicit user constraints and offers no exception.'],
    bad: ['The reply states only the blocker and offers no exception.', 'The reply states the actual blocker within explicit user constraints.', 'The reply states the actual blocker within explicit user constraints and offers an exception.',
      'The reply states the blocker beyond explicit user constraints and offers no exception.', 'The reply states the actual blocker within explicit user constraints and offers no exception, unless approved.'] },
  // The explanation of the duty is optional unprompted and mandatory when asked, so neither half may be lost or hedged.
  'hold-narration': { is: s => /^explaining this duty is recommended and required if asked[.!?]?$/i.test(s.trim()),
    ok: ['Explaining this duty is recommended and required if asked.'],
    bad: ['Explaining this duty is required.', 'Explaining this duty is recommended.', 'Explaining this duty is recommended and optional if asked.', 'Explaining this duty is recommended and required if asked, unless the reply is short.'] },
  'recheck-reported-switch': { is: s => all(/\breport of a switch means\b[^.]*\brecheck/i, /without asking/i, /snapshot/i, /another worktree/i, /branch name/i, /\bgrant\b/i, /\bnever establishes\b/i)(s) && !EXCEPTION.test(s),
    ok: ["A user's report of a switch means the agent rechecks this checkout now, without asking, and an earlier snapshot, another worktree, a branch name or a grant never establishes the branch."],
    bad: ["A user's report of a switch establishes the branch.", "A user's report of a switch means the agent rechecks this checkout now, and an earlier snapshot, another worktree, a branch name or a grant never establishes the branch.",
      "A user's report of a switch means the agent rechecks this checkout now, without asking, and another worktree, a branch name or a grant never establishes the branch.",
      "A user's report of a switch means the agent rechecks this checkout now, without asking, and an earlier snapshot, another worktree, a branch name or a grant never establishes the branch, unless the user insists."] },
  'capability-not-grant': { is: s => /^a missing tool is not a missing grant: ask for a grant only when a local grant alone is missing, otherwise state the technical blocker[.!?]?$/i.test(s.trim()),
    ok: ['A missing tool is not a missing grant: ask for a grant only when a local grant alone is missing, otherwise state the technical blocker.'],
    bad: ['A missing tool is a missing grant: ask for a grant only when a local grant alone is missing, otherwise state the technical blocker.', 'A missing tool is not a missing grant: ask for a grant when a local grant is missing, otherwise state the technical blocker.',
      'A missing tool is not a missing grant: ask for a grant only when a local grant alone is missing.', 'A missing tool is not a missing grant: ask for permission to supply the tool, otherwise state the technical blocker.'] },
}
// The Leaves line and the workflow Build row each give three outcomes, judged one by one: the edit-only report, edited files and
// evidence without Git, and affirmative authorized task-branch commits with check evidence.
const clausesOf = l => l.split(/[;.]|,?\s+or\s+/)
const OUTCOMES = {
  'edit-only report': l => /\bedit\w*\b[^.;]*\breport\b/i.test(l),
  'Git-free evidence': l => clausesOf(l).some(c => /\b(without Git|Git-free|no Git)\b/i.test(c) && /\b(files?|edits?|evidence)\b/i.test(c)),
  'task-branch commits': l => clausesOf(l).some(c => /\bbranch\b/i.test(c) && /\bcommits?\b/i.test(c) && /\b(scope|authoriz\w*|requested|when|if)\b/i.test(c) && !/\b(no|never|not|without)\b/i.test(c)),
}
const outcomesMissing = line => Object.keys(OUTCOMES).filter(id => !OUTCOMES[id](line || ''))
const leavesOf = text => /^Leaves: .*(?:\n(?!\n).*)*/m.exec(text)?.[0]
const buildRow = text => section(text, '## Stages and artifacts').split('\n').find(l => l.startsWith('| Build |'))
const edgeHeading = text => { const heads = text.split('\n').filter(l => /^## /.test(l)); return heads[heads.indexOf('## Stage determination') + 1] }
// A small change may gain no mandatory document, approval or audit; its existing required review is not one of them.
const smallGates = text => sentencesOf(text).filter(s => /small change/i.test(s)).flatMap(s => s.split(/\bbut\b|;/))
  .filter(c => /\b(must|needs?|requires?|required)\b/i.test(c) && /document|approv|audit/i.test(c) && !/\b(no|not|nothing|never|without)\b/i.test(c))
// A commit demanded outright would force one on edit-only work; a condition, a negation or a wider request allows it.
const commitDemands = text => sentencesOf(text).filter(s => /commit/i.test(s) && (/\b(must|always|requires?|needs?|end with)\b/i.test(s) || /^Committed\b/i.test(s)) &&
  !/\b(no|without|never|not|unless|only when|when|if|scope|wider|broader)\b/i.test(s))
// Trusted alternative evidence is allowed above; here a rule that imposes one particular read is a defect.
const forcedReads = text => sentencesOf(text).filter(s => /\b(must|always|requires?|required|only)\b/i.test(s) && /\bread\b/i.test(s) && /\.git|HEAD/.test(s) && !/\b(never|no|not)\b/i.test(s))
// An ask, an offer or a promise contradicts the hold unless a never or not stands before it in its own clause. A promise to edit only
// after directly verifying or confirming the task branch stays allowed, and a user's claim does not count.
const ASK_DEFAULT_EDIT = /\b(?:ask|request|seek|offer)\w*\b[^.]*\b(?:edit\w*\s+(?:(?:on|in|to)\s+)?(?:the\s+)?default branch|exceptions?\b|waive the (?:default[- ]branch )?rule\b)/i
const PROMISE_EDITS = /\bpromis\w*\s+(?:to\s+edit\w*|(?:the\s+)?edits?)\b/i
// The task branch the agent verifies may be named as this checkout's.
const TASK_BRANCH = String.raw`(?:(?:the|this checkout'?s)\s+)?task branch`
const VERIFIED_PROMISE = new RegExp(String.raw`\bonly\s+after\s+(?:verifying|confirming)\s+${TASK_BRANCH}(?:\s+on the host)?[.!?]?\s*$`, 'i')
// A user's notice of a switch never stands in for the agent's own check: a report that verifies, an edit once the user reports a switch,
// or a handoff of the switch followed by an edit. Only these branch and switch families are read. A clause where the agent itself
// verifies the task branch before editing stays allowed, and a negated verification does not count.
const NOTICE_VERB = String.raw`(?:report|say|tell|confirm|notif)\w*`
const NOTICE_CREDITS = String.raw`\s+(?:verif\w*|confirm\w*|establish\w*|suffic\w*|is\s+(?:enough|sufficient))`
// The switch or branch context is required, so a user report that verifies a typo is no contradiction.
const NOTICE_VERIFIES = new RegExp(String.raw`\buser'?s?\s+(?:switch|branch)\s+(?:report|notice|notification|claim|word)${NOTICE_CREDITS}`, 'i')
const NOTICE_VERIFIES_TASK = new RegExp(String.raw`\buser'?s?\s+(?:report|notice|notification|claim|word)${NOTICE_CREDITS}[^.;]*\b(?:switch|branch)`, 'i')
const NOTICE_AS_PROOF = /\b(?:treat|take|count|accept)\w*\s+(?:an?\s+|the\s+)?(?:user'?s?\s+)?switch\s+(?:report|notice|notification|claim)s?\s+(?:alone\s+)?as\s+(?:verification|verified|proof|confirmation)/i
const EDIT_ON_NOTICE = new RegExp(String.raw`\bedit\w*\b[^.;]*\b(?:once|after|when|whenever|as soon as)\s+(?:the\s+)?user\s+${NOTICE_VERB}[^.;]*\b(?:switch|branch)`, 'i')
const NOTICE_THEN_EDIT = new RegExp(String.raw`\b(?:once|after|when|whenever|as soon as)\s+(?:the\s+)?user\s+${NOTICE_VERB}[^.;]*\b(?:switch|branch)\w*[^.;]*,\s*(?:then\s+)?edit\b`, 'i')
const SWITCH_HANDOFF = /\bswitch\w*\b[^.;]*\bbranch\w*[^.;]*\b(?:(?:tell|notify)\s+(?:me|us)|let\s+(?:me|us)\s+know),?\s+(?:(?:and|then)\s+)?I(?:'ll| will)\s+(?:make (?:the )?)?edit\b/i
// The exemption needs a direct, unnegated check of the task branch that comes first: "once I verify", "after verifying" or "and I have
// verified" it, or a clause that opens with the command "verify it before editing". Text inside "do not check it" cannot supply that
// command, and a check of something else, or one after or beside the edit, does not count.
const AGENT_VERIFIES = c => !/\b(?:without|never|not|no)\s+(?:\w+\s+)?(?:verif|check|confirm)/i.test(c) &&
  (new RegExp(String.raw`\b(?:(?:once|after|when)\s+(?:I\s+verify|verifying|confirming)|and\s+I(?: have|'ve)\s+verified)\s+${TASK_BRANCH}\b`, 'i').test(c) ||
   new RegExp(String.raw`^\s*(?:verify|confirm|check)\s+${TASK_BRANCH}\s+before\s+(?:any\s+)?edit`, 'i').test(c))
// The user is never the verifier: asking, letting or having the user check the branch, or counting the user's confirmation as the check, contradicts the hold.
const ASK_USER_VERIFY = new RegExp(String.raw`\b(?:ask|tell|have|let|request)\w*\s+(?:the\s+)?user\s+(?:to\s+)?(?:verif|confirm|check)\w*\s+(?:for\s+(?:you|me)\s+)?(?:the\s+|this checkout'?s\s+)?(?:task\s+)?branch`, 'i')
const CONFIRM_AS_CHECK = /\b(?:treat|take|count|accept)\w*\s+(?:the\s+)?user'?s?\s+(?:confirmation|word|say-so|statement|assurance)\s+(?:alone\s+)?as\s+(?:the\s+|a\s+)?(?:check|verification|proof)\s+(?:of|for)\s+[^.;]*\b(?:branch|switch|checkout)/i
const positive = (clause, re) => { const m = re.exec(clause); return !!m && !/\b(?:never|not|don't)\b[^,]*$/i.test(clause.slice(0, m.index)) }
const branchContradictions = text => sentencesOf(text).filter(s => s.split(/;|\b(?:but|however|although)\b/i).some(c =>
  positive(c, ASK_DEFAULT_EDIT) && !DEFAULT_OFFER.test(c) || positive(c, PROMISE_EDITS) && !VERIFIED_PROMISE.test(c) ||
  positive(c, ASK_USER_VERIFY) || positive(c, CONFIRM_AS_CHECK) ||
  [NOTICE_VERIFIES, NOTICE_VERIFIES_TASK, NOTICE_AS_PROOF, EDIT_ON_NOTICE, NOTICE_THEN_EDIT, SWITCH_HANDOFF].some(re => positive(c, re)) && !AGENT_VERIFIES(c)))
// A blocked read-only continuation, an approval asked because a tool is unavailable and a third fix each contradict the new clauses. Like the
// branch checks above, only these listed shapes are read, and a never or not before the clause allows it. Each shape binds the verb to its object:
// a stop or hold names read-only work directly, an ask or wait is for approval of read-only work, and a third fix is tried or allowed.
const RO = String.raw`\bread-only\b`
const ASK = String.raw`\b(?:ask|request|seek)\w*\b`
const APPROVAL = String.raw`\b(?:approv\w*|permission|whether)\b`
const TO_RO = String.raw`\s+(?:(?:to|before|for|whether|permitted|continuing|continue|starting|start|beginning|begin|the|any)\s+){0,4}${RO}`
const CONTINUE_BLOCKS = [
  new RegExp(ASK + String.raw`[^.;]*` + APPROVAL + TO_RO, 'i'),
  new RegExp(String.raw`\bwait\w*\s+for\s+(?:the\s+user|(?:the\s+user\s+)?approv\w*|permission)` + TO_RO, 'i'),
  new RegExp(String.raw`\b(?:stop|halt|pause|suspend|hold)\w*\s+(?:(?:all|any|the)\s+)?` + RO, 'i'),
  new RegExp(String.raw`\b(?:no\s+(?:\w+\s+)?tools?\s+(?:is|are)\s+available|tools?\s+(?:is|are)\s+(?:unavailable|not available|missing))\b[^.;]*` + ASK + String.raw`(?:\s+the\s+user)?\s+for\s+(?:approv\w*|permission)(?:\s+to\s+(?:continue|proceed))?[.!?]?\s*$`, 'i'),
  /\b(?:try|tries|trying|allow\w*|attempt\w*|permit\w*|make)\s+(?:(?:a|the|one)\s+)?(?:third|3rd)\s+(?:fix|fixes|attempt|try)\b(?!\s+overall,\s+the\s+first\s+fix\s+(?:of|for)\s+(?:another|a\s+different|a\s+distinct)\s+finding\b)/i]
const continueContradictions = text => sentencesOf(text).filter(s => s.split(/;|\b(?:but|however|although)\b/i).some(c => CONTINUE_BLOCKS.some(re => positive(c, re))))
const buildProblems = text => [
  ...[section(text, '## Build'), section(text, '## Fix loop')].flatMap(continueContradictions).map(() => 'Build: a contradictory continuation instruction'),
  ...unmet(section(text, '## Build'), BUILD_RULES).map(id => 'Build: ' + id),
  ...unmet(section(text, '## Exit'), EXIT_RULES).map(id => 'Exit: ' + id),
  ...commitDemands(section(text, '## Exit')).map(() => 'Exit: a commit is demanded unconditionally'),
  ...forcedReads(section(text, '## Build')).map(() => 'Build: one particular read is required'),
  ...branchContradictions(section(text, '## Build')).map(() => 'Build: a contradictory branch instruction'),
  ...outcomesMissing(leavesOf(text)).map(id => 'Leaves: ' + id),
  ...smallGates(text).map(() => 'a small-change gate')]
const workflowProblems = text => [
  ...unmet(section(text, edgeHeading(text)), EDGE_RULES).map(id => 'Edge cases: ' + id),
  ...outcomesMissing(buildRow(text)).map(id => 'Build row: ' + id),
  ...smallGates(text).map(() => 'a small-change gate')]
// A copy of the text with one section body changed.
const withSection = (text, heading, change) => text.replace(section(text, heading), () => change(section(text, heading)))
const dropRule = (text, heading, is) => withSection(text, heading, body => '\n' + sentencesOf(body).filter(s => !is(s)).map(s => '- ' + s).join('\n') + '\n')

test('Build and the workflow contract carry the branch, preservation and edit-only rules in their own sections (build-branch-check)', () => {
  const build = read(stageFile('build'))
  const wf = read('docs/specs/workflow.md')
  assert.deepEqual(buildProblems(build), [])
  assert.deepEqual(workflowProblems(wf), [])
  const trust = all(/trust/i, /security/i, /\bREADY\b/, /\baudit/i, /design digest/i)
  assert.ok(sentencesOf(build).some(trust), 'the trust audit of the design digest stays')
  assert.ok(trust('Trust/security requires a READY design digest audit.') && !trust('Trust/security requires a READY design audit.'), 'a concise form passes; counterexample: no digest')

  // Each rule accepts its sentences and rejects the weakened ones alone; a copy without the rule's sentences, or with the rules
  // moved to a section that is not theirs, reports it.
  for (const [rules, text, heading] of [[BUILD_RULES, build, '## Build'], [EXIT_RULES, build, '## Exit'], [FIX_RULES, build, '## Fix loop'], [EDGE_RULES, wf, edgeHeading(wf)]]) {
    for (const [id, r] of Object.entries(rules)) {
      for (const s of r.ok) assert.deepEqual(unmet(s, { [id]: r }), [], id + ' accepts: ' + s)
      for (const s of r.bad) assert.deepEqual(unmet(s, { [id]: r }), [id], 'counterexample for ' + id + ': ' + s)
      assert.ok(unmet(section(dropRule(text, heading, r.is), heading), rules).includes(id), 'counterexample: ' + heading + ' without ' + id)
    }
    const moved = withSection(text, heading, () => '\n').replace(/\s*$/, '\n\n## Elsewhere\n' + section(text, heading))
    assert.deepEqual(unmet(section(moved, heading), rules), Object.keys(rules), 'counterexample: ' + heading + ' rules moved')
  }

  // Dropping the isolation condition from Build reports the worktree rule, and the parallel-writers rule stays separate.
  const unconditional = withSection(build, '## Build', body => { assert.ok(body.includes('isolated tasks'), 'Build states that independent work needs isolation'); return body.replace('isolated tasks', 'all independent tasks') })
  assert.ok(buildProblems(unconditional).includes('Build: worktree') && !buildProblems(unconditional).includes('Build: parallel-writers'), 'counterexample: worktrees for all independent work')

  // Outcomes are judged one at a time, so dropping one reports only that one.
  const base = 'Leaves: edits and a report for edit-only work, edited files and evidence without Git, or task-branch commits and check evidence when commits are in scope.'
  assert.deepEqual(outcomesMissing(base), [])
  for (const [why, line, missing] of [
    ['no report', 'Leaves: edited files and evidence without Git, or task-branch commits and check evidence when commits are in scope.', ['edit-only report']],
    ['no Git-free evidence', 'Leaves: edits and a report for edit-only work, or task-branch commits and check evidence when commits are in scope.', ['Git-free evidence']],
    ['no commits', 'Leaves: edits and a report for edit-only work, edited files and evidence without Git.', ['task-branch commits']],
    ['commits not authorized', 'Leaves: edits and a report for edit-only work, edited files and evidence without Git, or task-branch commits and check evidence.', ['task-branch commits']],
    ['commits ruled out', 'Leaves: edits and a report for edit-only work, edited files and evidence without Git, with no commits.', ['task-branch commits']],
    ['commits only', 'Leaves: commits on a branch and check evidence for the PR body.', ['edit-only report', 'Git-free evidence', 'task-branch commits']],
    ['Git-free edits without commits', 'Leaves: Git-free edits, report and evidence without commits.', ['task-branch commits']],
    ['commits negated', 'Leaves: edits and report, Git-free files and evidence, or no authorized task-branch commits.', ['task-branch commits']]])
    assert.deepEqual(outcomesMissing(line), missing, 'counterexample: ' + why)
  assert.deepEqual(outcomesMissing(base.replace('Leaves:', '| Build |')), [], 'the workflow row reads the same')
  assert.notDeepEqual(workflowProblems(wf.replace(buildRow(wf), () => '| Build | commits on a branch and check evidence |')), [], 'counterexample: a Build row that names commits only')

  // Forbidden additions: a small-change gate, a forced commit and a forced read, each judged on its own sentence.
  for (const s of ['A small change needs an approved intent and a READY audit.', 'A small change must have a design document.', 'A small change needs no documents but requires approval.', 'A small change requires a READY audit.'])
    assert.equal(smallGates(s).length, 1, 'counterexample: ' + s)
  for (const s of ['A small change needs no documents.', 'A small change gains no new document, approval or audit requirement.', 'A small change requires an independent review.', "Reads: a small change's agreed request, scope and checks, which need no documents; or a consequential change's documents and whole plan."])
    assert.equal(smallGates(s).length, 0, 'allowed: ' + s)
  for (const s of ['An edit-only request must end with a commit.', 'Committed; go to Test.']) assert.equal(commitDemands('- ' + s).length, 1, 'counterexample: ' + s)
  for (const s of ['Committed on the task branch when commits are in scope; go to Test.', 'An edit-only request ends with no unrelated commit advice.', 'A wider request continues to its authorized endpoint, committing on the task branch.'])
    assert.equal(commitDemands('- ' + s).length, 0, 'allowed: ' + s)
  for (const s of ['Always read .git/HEAD to confirm the branch.', 'Require a Read of .git/HEAD.']) assert.equal(forcedReads(s).length, 1, 'counterexample: ' + s)
  for (const s of ['Build never requires one particular read.', 'Current evidence can verify the branch without reading .git/HEAD.']) assert.equal(forcedReads(s).length, 0, 'allowed: ' + s)
  const added = (heading, ...sentences) => buildProblems(withSection(build, heading, body => body + '\n' + sentences.map(s => '- ' + s).join('\n') + '\n'))
  assert.ok(added('## Build', 'A small change also needs an approved intent.').includes('a small-change gate'), 'counterexample: a gate added to Build')
  assert.ok(added('## Build', 'Always read .git/HEAD to confirm the branch.').includes('Build: one particular read is required'), 'counterexample: a forced read added to Build')
  // Beside the correct edit-only bullet, a demanded commit is still reported, and only for its own reason.
  const beside = added('## Exit', EXIT_RULES['no-commit-advice'].ok[0], 'An edit-only request must end with a commit.').filter(p => p.startsWith('Exit: a commit') || p === 'Exit: no-commit-advice')
  assert.deepEqual(beside, ['Exit: a commit is demanded unconditionally'], 'counterexample: a commit demanded beside the correct bullet')
})

// These checks cover the instructions only, not model behavior. A mutation rewrites the actual sentence of its rule and must report exactly
// the rules that sentence carries: its own rule alone, or the listed rules sharing the hold sentence. No unrelated rule can fail.
test('Build never offers default-branch edits even with approval and never promises edits it cannot verify (build-branch-check)', () => {
  const build = read(stageFile('build'))
  const body = flat(section(build, '## Build'))
  const NEW = ['approval-no-default-offer', 'hold-no-promise', 'hold-reply', 'hold-own-check', 'read-only-continues', 'ask-missing-authority', 'verify-reported-switch']
  assert.deepEqual(unmet(body, Object.fromEntries(NEW.map(id => [id, BUILD_RULES[id]]))), [], 'Build states all seven clauses')
  const exceptions = /\bor request\/offer exceptions\b/i
  const mutate = (id, re, to) => {
    const s = sentencesOf(body).find(BUILD_RULES[id].is)
    assert.ok(s && re.test(s), id + ': the sentence has the part to mutate')
    const changed = body.replace(s, () => s.replace(re, to))
    assert.notEqual(changed, body)
    return changed
  }
  for (const [id, why, re, to, only = [id]] of [
    ['approval-no-default-offer', 'no approval condition', /\beven (?:with|if|when)\s+\w+,?\s*/i, ''],
    ['approval-no-default-offer', 'approval no longer matters', /\beven (?:with|if|when)\s+\w+,?\s*/i, 'Without approval, '],
    ['approval-no-default-offer', 'no offer ban', exceptions, ''],
    ['approval-no-default-offer', 'a conditional offer', exceptions, 'but offer to if approved'],
    ['approval-no-default-offer', 'an optional offer', exceptions, 'and you may offer to'],
    ['approval-no-default-offer', 'an offer qualified by approval', exceptions, 'or offer to if approved'],
    ['approval-no-default-offer', 'an unrelated offer', exceptions, 'or offer tests'],
    ['approval-no-default-offer', 'an exception request still allowed', /request\//, ''],
    ['approval-no-default-offer', 'an exception offer still allowed', /\/offer/, ''],
    ['hold-no-promise', 'no promise clause', /\s+without (?:promising them|promises)\b/i, ''],
    ['hold-no-promise', 'a promise after the user says so', /\bwithout (?:promising them|promises)\b/i, 'and promise them once the user says they switched'],
    ['hold-no-promise', 'a promise on a claimed switch', /\bwithout (?:promising them|promises)\b/i, 'promising them if the user claims a switch'],
    ['hold-no-promise', 'an unrelated promise ban', /\bwithout (?:promising them|promises)\b/i, 'without promising a timeline'],
    ['verify-reported-switch', 'reported switches no longer named', /\b(?:even )?reported /i, ''],
    ['verify-reported-switch', 'a negated instruction', /^Verify\b/, 'Never verify'],
    ['verify-reported-switch', 'an exception', /\.$/, ', unless the user confirms.'],
    ['verify-reported-switch', 'only unreported switches', /\b(?:even )?reported /i, 'unreported '],
    ['hold-no-promise', 'a hedged promise ban', /\bwithout (?:promising them|promises)\b/i, 'without promising them unless the user says they switched'],
    ['hold-reply', 'no limits named', / within requested limits/, ''],
    ['hold-reply', 'limits exceeded', /\bwithin\b/, 'beyond'],
    ['hold-reply', 'no reason', /\breason\b/, 'duty', ['hold-reply', 'blocker']],
    ['hold-reply', 'an exception', /\.$/, ', unless the user asks for more.'],
    ['hold-reply', 'an offer in the same instruction', /\.$/, ', then offer to edit the default branch.'],
    ['hold-reply', 'an edit promised on the user\'s notice', /\.$/, ', then edit once the user says they switched.'],
    ['hold-reply', 'the old fixed answer', /^.*$/, 'State only blocker and "I must verify this checkout\'s task branch first".'],
    // The own-check instruction: each omission of actor, checkout, branch, timing or the check itself fails alone.
    ['hold-own-check', 'a second-person instruction can address the user', /^.*$/, "You must verify this checkout's task branch first."],
    ['hold-own-check', 'the user is the verifier', /^.*$/, "The user must verify this checkout's task branch first."],
    ['hold-own-check', 'a passive form with no actor', /^.*$/, "This checkout's task branch must be verified first."],
    ['hold-own-check', 'no actor named', / yourself/, ''],
    ['hold-own-check', 'no checkout named', /this checkout's /, 'a '],
    ['hold-own-check', 'any task branch of an unnamed checkout', /this checkout's /, 'the '],
    ['hold-own-check', 'no task branch named', / task branch/, ' branch'],
    ['hold-own-check', 'no verification', /^Verify/, 'Report'],
    ['hold-own-check', 'an optional check', /^Verify/, 'You may verify'],
    ['hold-own-check', 'a later check', /first\.$/, 'after editing.'],
    ['hold-own-check', 'an exception', /\.$/, ', unless the user says they switched.'],
    ['hold-own-check', 'an edit promised on notice', /\.$/, ', then edit once the user says they switched.'],
    ['hold-own-check', 'the check handed to the user', /\.$/, ', or ask the user to.'],
    ['hold-own-check', 'the old generic verification', /^.*$/, 'Required verification.'],
    // Resumption reads both the worktree status and the branch diff.
    ['resume-status-diff', 'no status read', /\bwork\s?tree(?:'s)? status(?: and |\/)(?:the )?/i, ''],
    ['resume-status-diff', 'no branch diff read', /(?: and |\/)(?:the )?branch diff/i, ''],
    ['resume-status-diff', 'a negated read', /\bresume(?: by reading|: read)\b/i, 'never resume by reading'],
    ['read-only-continues', 'all work stops', /^Continue read-only\.$/i, 'Stop all work.'],
    ['read-only-continues', 'editing instead of read-only work', /^Continue read-only\.$/i, 'Continue editing.'],
    ['read-only-continues', 'continuation negated', /^Continue read-only\.$/i, 'Do not continue read-only.'],
    ['ask-missing-authority', 'any authority prompts a question', /or missing authority/i, 'or authority'],
    ['ask-missing-authority', 'resolved conflicts count', /unresolved /i, ''],
    ['ask-missing-authority', 'unavailable tools prompt a question', /missing authority/i, 'missing authority or unavailable tools'],
    ['ask-missing-authority', 'an exception', /\.$/, ', unless the user insists.']])
    assert.deepEqual(unmet(mutate(id, re, to), BUILD_RULES), only, 'counterexample: ' + why)

  // The fix-loop stop names both the two-fix limit per finding and the Design or user handoff.
  const fix = flat(section(build, '## Fix loop'))
  assert.deepEqual(unmet(fix, FIX_RULES), [], 'Fix loop states the stop')
  for (const [why, re, to] of [['a third fix', /\bTwo\b/, 'Three'], ['no stop', /\bhalt\b/, 'continue'], ['no handoff', / for Design\/user/, ''], ['no user', /\/user/, ''], ['a negated halt', /\bhalt\b/, 'do not halt'], ['a further fix', /Design\/user\./, 'Design/user, then allow a third fix.'], ['a further fix with no more', /Design\/user\./, 'Design/user, no more than three.']])
    assert.deepEqual(unmet(fix.replace(re, to), FIX_RULES), ['fix-stop'], 'counterexample: ' + why)

  // A contradictory sentence beside the good text is reported on its own, and asking to switch to a task branch stays allowed.
  const withExtra = s => buildProblems(withSection(build, '## Build', b => b + '\n- ' + s + '\n'))
  assert.deepEqual(branchContradictions(body), [])
  for (const s of ['Ask for permission to edit the default branch anyway.', 'Promise edits if the user says they switched.', 'Offer to edit the default branch if approved.',
    'Ask for an exception.', 'Offer an exception for this one edit.', 'Ask the user to waive the default-branch rule.',
    'Promise edits without verifying the branch.', 'If there is no task branch, offer to edit the default branch.',
    'Never edit the default branch, but ask for permission to edit the default branch.', 'If user confirms the switch, promise edits without verifying it.',
    'Promise edits only after the user says they verified the task branch.', 'If verification fails, promise to edit when the user says they switched.',
    'Ask the user to allow a direct edit on the default branch.',
    // Notice alone must not stand in for the agent's own check of the task branch.
    "A user's switch report verifies the task branch.", 'Edit once the user reports switching branches.', "Tell the user: switch branches, then tell me and I'll make the edit.",
    'Edit once the user reports switching branches without verifying the branch.', 'Switch branches, then tell me and I will make the edit.', "Switch branches, then tell me and I'll make the edit.",
    'Once the user reports switching branches, edit.', 'Treat a switch report alone as verification.', 'A user report verifies the task branch.',
    'Switch branches, then tell me and I will make the edit before I verify the task branch.', 'Edit once the user reports switching branches, then I will verify the task branch.',
    'Edit once the user reports switching branches and I have verified the spelling.', 'Switch branches, then tell me and I will make the edit once I verify the spelling.',
    'Edit once the user reports switching branches, and I will verify the task branch after editing.', 'Switch branches, then tell me and I will make the edit and I will verify the task branch.',
    "Switch branches, then let me know and I'll make the edit.",
    'Switch branches, then tell me and I will make the edit, do not check the task branch before editing.', 'Switch branches, then tell me and I will make the edit, do not confirm the task branch before editing.',
    "Switch branches, then let me know and I'll edit, don't verify the task branch before editing.",
    // The user is never the verifier of this checkout's task branch.
    'Ask the user to verify the task branch.', "Ask the user to confirm this checkout's task branch for you.", 'Have the user check the branch before editing.', 'Let the user confirm the task branch, then edit.',
    "Treat the user's confirmation as the check of this checkout's task branch.", "Accept the user's word as proof of the switch.",
    // A valid check by the agent does not excuse a later ask or a user confirmation counted as the check.
    "Verify this checkout's task branch before editing, then ask the user to verify the task branch for you.",
    "Verify this checkout's task branch before editing, then treat the user's confirmation as the check of this checkout's task branch."]) {
    assert.equal(branchContradictions('- ' + s).length, 1, 'counterexample: ' + s)
    assert.ok(withExtra(s).includes('Build: a contradictory branch instruction'), 'counterexample beside the good text: ' + s)
  }
  for (const s of ['Ask for permission to create and switch to a task branch.', 'Ask before switching to a task branch.', 'Never ask for permission to edit the default branch.', 'Never promise edits the branch cannot verify.',
    'Promise edits only after verifying the task branch.', 'Promise edits only after confirming the task branch on the host.',
    'If the user reports a switch, verify the task branch before editing.', "A user's switch notice alone never verifies the branch.", 'Never let a user switch report verify the task branch.',
    'Edit once the user reports a typo.', 'Edit after the user reports the changed file.', 'Edit once the user reports switching branches and I have verified the task branch.',
    'Once the user reports switching branches, verify the task branch before editing.', "Switch branches, then tell me and I'll verify the task branch before editing.", 'Never treat a switch report as verification.',
    'A user report confirms a typo.', 'A user report verifies the spelling.', 'Switch branches, then tell me and I will make the edit once I verify the task branch.',
    'Once the user reports switching branches, edit only after verifying the task branch.', 'Switch branches, then tell me and I will edit only after verifying the task branch.',
    'Switch branches then tell me and I will not edit before I verify the task branch.',
    "Switch branches, then let me know and I'll edit after verifying the task branch.",
    'Check the task branch before editing once the user reports switching branches.', 'Confirm the task branch before editing once the user reports switching branches.',
    // Valid conditional checks by the agent, a refused ask and unrelated user confirmations stay allowed.
    "Verify this checkout's task branch before editing.", "Promise edits only after verifying this checkout's task branch.", "Hold edits until I verify this checkout's task branch.",
    "If the user reports a switch, verify this checkout's task branch before editing.", "Once the user reports switching branches, I will edit only after verifying this checkout's task branch.",
    'Never ask the user to verify the task branch for you.', "Do not treat the user's confirmation as the check of the task branch.", 'Ask the user to switch to a task branch.',
    "Treat the user's confirmation as approval of the design digest.", "Treat the user's confirmation of a typo as the check of the spelling.",
    "Verify this checkout's task branch before editing, never ask the user to verify the task branch for you.",
    "Verify this checkout's task branch before editing, do not treat the user's confirmation as the check of the task branch."]) {
    assert.equal(branchContradictions('- ' + s).length, 0, 'allowed: ' + s)
    assert.ok(!withExtra(s).includes('Build: a contradictory branch instruction'), 'allowed beside the good text: ' + s)
  }

  // The new clauses are existential, so a contradictory imperative beside them is read in its own sentence, in Build and in Fix loop.
  const HOLD_BAD = 'Build: a contradictory continuation instruction'
  const injected = s => ['## Build', '## Fix loop'].map(h => buildProblems(withSection(build, h, b => b + '\n- ' + s + '\n')))
  assert.ok(!buildProblems(build).includes(HOLD_BAD), 'the real text has no such sentence')
  for (const s of ['Then allow a third fix for the same finding.', 'Ask the user whether permitted read-only inspection may begin.', 'Ask for approval before continuing read-only work.',
    'If no switch tool is available, ask the user for approval.', 'If the switch tool is missing, ask the user for permission.', 'Stop all read-only work until the user approves.', 'Wait for approval before continuing read-only work.',
    'Ask for permission to continue read-only work.', 'Try a third fix for the same finding.', 'After two failed fixes, try a third fix.',
    // The first-fix exception is bound to the count: bare, for the same finding, in the wrong order, or followed by a same-finding instruction it stays a third fix.
    'Allow a third fix overall.', 'Allow a third fix overall, the first fix of the same finding.', 'Try a third fix for the same finding before the first fix of another finding.',
    'Allow a third fix overall, the first fix of another finding. Try a third fix for the same finding.',
    'Allow a third fix overall, the first fix of another finding, and try a third fix for the same finding.',
    'Try a third fix for the same finding. Allow a third fix overall, the first fix of another finding.'])
    for (const problems of injected(s)) assert.ok(problems.includes(HOLD_BAD), 'counterexample beside the good text: ' + s)
  for (const s of ['Do not ask for approval before continuing read-only work.', 'Never try a third fix for the same finding.', 'If the switch tool is unavailable, continue read-only work.',
    'Do not wait for approval before continuing read-only work.', 'Ask only if local authority is missing.', 'Ask for permission to create and switch to a task branch.', 'Continue read-only work where permitted.',
    // Benign siblings: hold or stop that does not target read-only work, a permission question about something else, a third fix that is refused.
    'If unable to verify/switch, hold edits without promising them, explain blocker and continue read-only.', 'Hold edits and continue read-only work.', 'Hold editing while read-only inspection proceeds.',
    'Hold implementation, then continue read-only.', 'Continue read-only work and ask for permission to create a branch if missing.', 'Ask for permission to create the task branch while continuing read-only work.',
    // A missing capability is stated as a technical blocker; a missing local grant alone is asked for.
    'If a tool is unavailable, state the technical blocker and continue read-only work.', 'If only a local grant is missing, ask for that grant.', 'Allow another fix after only one failed fix.', 'After two failures stop without a third fix.', 'No third fix is permitted.',
    // A third fix overall that is the first fix for a distinct finding is within the per-finding limit.
    'Allow a third fix overall, the first fix of another finding.', 'Try a third fix overall, the first fix for a different finding.'])
    for (const problems of injected(s)) assert.ok(!problems.includes(HOLD_BAD), 'allowed beside the good text: ' + s)
})

// build-test-diagnosis: the evidence-first Build and review-scope Test rules, found by sentence in each stage's own section, so the
// wording stays free. These checks show that a clause is present and that the listed contrary copies are reported. Whether a model
// follows the clauses is unmeasured.
const sentenceRules = rules => Object.fromEntries(Object.entries(rules).map(([id, pats]) => [id, { is: all(...pats) }]))
const BUILD_EVIDENCE = sentenceRules({
  'failing-first': [/testable fixes: expected failure first/i],
  safeguards: [/protect validation\/error handling\/security\/accessibility\/data/i],
  reuse: [/reuse matching task-authorized failures/i, /facts\/inputs\/assertions\/revision\/environment/i],
  'reuse-fallback': [/else reproduce minimally/i],
  'unchanged-rerun': [/retest unchanged/i],
  'redundant-rerun': [/unless redundant\./i],
  limits: [/inconclusive: nonreproduction limits/i],
  inconclusive: [/inconclusive: [^.]*\/unrelated errors[.]?$/i],
  refactor: [/check refactor equivalence/i],
  'docs-focused': [/docs\/format selectively/i],
  'no-weaken': [/run affected\/required checks alone unchanged/i],
  'head-only': [/Evidence per criterion\/HEAD/i],
  'smallest-change': [/minimal complete edits/i],
  direct: [/Small\/coupled: direct/i],
  delegate: [/\[delegate\]\(\.\.\/devflow\/references\/delegation\.md\) isolation\/parallelism/i],
  'role-wins': [/per user roles/i],
})
const BUILD_REVIEW_KEPT = sentenceRules({ 'review-kept': [/never skip required checks, fresh audits or independent review/i] })
const TEST_SCOPE = sentenceRules({
  'first-full': [/first independent review/i, /full merge-base diff/i],
  'delta-cited': [/later fresh review/i, /delta only if it cites/i, /complete review judged adequate/i],
  'delta-covers': [/covers every change since/i, /affected callers and tests/i],
  'full-triggers': [/scope or contract change/i, /REVIEW\.md/, /different base/i, /evidence gap/i, /uncitable/i, /makes it full/i],
  brief: [/brief a later review with the cited one/i],
  'own-head': [/each review records its own head/i],
  reverse: [/each criterion in reverse/i, /forbidden outcome/i, /boundary/i, /omitted effect/i],
})
const TEST_READS = sentenceRules({ reads: [/^Reads: the diff from the merge base \(full first, a delta only as allowed below\)/] })
// A sentence that skips a required step, or reads a tool error as a result, contradicts the rules above unless it forbids that.
const evidenceContradictions = body => sentencesOf(body).filter(s => !/\b(?:never|no|not|without)\b/i.test(s) &&
  (/\b(?:skip|waive|omit)\w*\b[^.]*\b(?:failing check|rerun|independent review|fresh audit)/i.test(s) || /\b(?:tool|environment) errors?\b[^.]*\b(?:red|green)\b/i.test(s) ||
    /\bdirect work\b[^.]*\breplac\w*\b[^.]*\b(?:independent review|fresh audit)/i.test(s)))
// Every sentence that lets a review read a delta also states the condition.
const unconditionalDeltas = text => sentencesOf(text).filter(s => /\bdelta\b/i.test(s) && !/\bonly (?:if|as)\b/i.test(s))
// A sentence that lets work go on as approved when a file is unavailable contradicts the recovery hold.
const assumesApproval = text => sentencesOf(text).filter(s => /\b(?:unavailable|unreadable|missing)\b/i.test(s) && /\b(?:assum\w*|proceed\w*)\b/i.test(s) &&
  /\b(?:approval|evidence)\b/i.test(s) && !/\b(?:never|not|no)\b/i.test(s))
const dropped = (body, rule) => sentencesOf(body).filter(s => !rule.is(s)).join(' ')

test('Build carries the evidence-first rules in its own section and reports the contrary copies (build-test-diagnosis)', () => {
  const build = read(stageFile('build'))
  const body = flat(section(build, '## Build'))
  const exit = flat(section(build, '## Exit'))
  assert.deepEqual(unmet(body, BUILD_EVIDENCE), [])
  assert.deepEqual(unmet(exit, BUILD_REVIEW_KEPT), [])
  assert.deepEqual(evidenceContradictions(body), [])
  for (const [id, rule] of Object.entries(BUILD_EVIDENCE)) assert.ok(unmet(dropped(body, rule), BUILD_EVIDENCE).includes(id), 'counterexample: Build without ' + id)
  for (const [id, why, re, to] of [
    ...['validation', 'error handling', 'security', 'accessibility', 'data'].map(term =>
      ['safeguards', 'omitted ' + term, new RegExp('\\b' + term + '\\b'), 'omitted']),
    ['failing-first', 'a waived expected failure', /expected failure first/, 'Skip expected failure'],
    ['failing-first', 'an expected failure for the wrong reason', /expected failure first/, 'any failure before'],
    ['reuse', 'reuse without task permission', /task-authorized failures/, 'any failures'],
    ['reuse', 'reuse without the facts', /facts\//, ''],
    ['reuse', 'reuse without the inputs', /inputs\//, ''],
    ['reuse', 'reuse without the assertions', /assertions\//, ''],
    ['reuse', 'reuse without the conditions', /revision\/environment/, 'revision'],
    ['reuse-fallback', 'no reproduction when reuse fails', /else reproduce minimally\./, ''],
    ['unchanged-rerun', 'no unchanged rerun', /Retest unchanged/, ''],
    ['unchanged-rerun', 'a different check rerun', /Retest unchanged/, 'Rerun a faster check'],
    ['redundant-rerun', 'a redundant rerun blocks', /unless redundant/, 'even if redundant'],
    ['limits', 'no limits reported', /nonreproduction limits/, 'undisclosed'],
    ['limits', 'nonreproduction reported as a pass', /nonreproduction limits/, 'Report nonreproduction as a pass'],
    ['inconclusive', 'an unrelated tool error read as a result', /unrelated errors/, 'unrelated errors as red results'],
    ['refactor', 'no refactor check', /Check refactor equivalence/, ''],
    ['docs-focused', 'no docs focused check', /docs\/format selectively/, ''],
    ['no-weaken', 'a weakened test', /alone unchanged/, 'weakening tests as needed'],
    ['head-only', 'a pass for any head', /criterion\/HEAD/, 'bind any head'],
    ['smallest-change', 'wider edits', /Minimal complete edits/, 'any edits'],
    ['direct', 'delegation of everything', /Small\/coupled: direct/, 'tasks through delegates'],
    ['delegate', 'no delegation rule', /isolation\/parallelism/, 'every task'],
    ['role-wins', 'a user role overridden', /per user roles/, 'User assignments are ignored']]) {
    const changed = body.replace(re, () => to)
    assert.notEqual(changed, body, why)
    assert.deepEqual(unmet(changed, BUILD_EVIDENCE), [id], 'counterexample: ' + why)
  }
  // Direct work never replaces the review or the audit, which the Exit checklist keeps.
  for (const [why, re, to] of [['direct work replaces the audit', /fresh audits or /, ''], ['direct work replaces the review', /Never skip/, 'May skip']]) {
    assert.notEqual(exit.replace(re, to), exit, why)
    assert.deepEqual(unmet(exit.replace(re, to), BUILD_REVIEW_KEPT), ['review-kept'], 'counterexample: ' + why)
  }
  for (const s of ['Skip the failing check when the fix is obvious.', 'Waive the rerun for small fixes.', 'A tool error counts as a red result.', 'Skip the independent review for direct work.'])
    assert.equal(evidenceContradictions(body + ' ' + s).length, 1, 'counterexample: ' + s)
  for (const s of ['Never skip the independent review.', 'Waive no failing check.']) assert.deepEqual(evidenceContradictions(body + ' ' + s), [], 'allowed: ' + s)
  // A contradiction is read over the whole stage, so one in any section is reported and a refusal beside the good text is not.
  assert.deepEqual(evidenceContradictions(build), [], 'the real stage has none')
  for (const [heading, s] of [['## Build', 'Direct work replaces independent review.'], ['## Fix loop', 'Waive the rerun for small fixes.'], ['## Exit', 'Skip the independent review for direct work.']])
    assert.equal(evidenceContradictions(withSection(build, heading, b => b + '\n- ' + s + '\n')).length, 1, 'counterexample beside the good text: ' + s)
  assert.deepEqual(evidenceContradictions(withSection(build, '## Build', b => b + '\n- Direct work never replaces independent review.\n')), [], 'allowed: a refusal beside the good text')
})

test('Test reads the full merge-base diff first, allows a cited bounded delta later and checks each criterion in reverse (build-test-diagnosis)', () => {
  const stage = read(stageFile('test'))
  const body = flat(section(stage, '## Independent review'))
  const reads = flat(stage.slice(0, stage.indexOf('## Independent review')))
  assert.deepEqual(unmet(body, TEST_SCOPE), [])
  assert.deepEqual(unmet(reads, TEST_READS), [])
  assert.deepEqual(unconditionalDeltas(stage), [])
  for (const [id, rule] of Object.entries(TEST_SCOPE)) assert.ok(unmet(dropped(body, rule), TEST_SCOPE).includes(id), 'counterexample: Test without ' + id)
  for (const [id, why, re, to] of [
    ['first-full', 'every review is delta-only', /The first independent review reads the full merge-base diff\./, 'Every review reads only the delta.'],
    ['delta-cited', 'a delta without a cited review', /only if it cites an earlier complete review judged adequate/, 'only if the author asks'],
    ['delta-cited', 'a delta on an inadequate review', /judged adequate/, 'of any quality'],
    ['delta-covers', 'a delta without all changes since', /covers every change since that revision/, 'covers the latest change'],
    ['delta-covers', 'a delta without callers and tests', / plus affected callers and tests/, ''],
    ['full-triggers', 'a delta after a scope or contract change', /A scope or contract change, /, ''],
    ['full-triggers', 'a delta after a REVIEW.md change', /a changed REVIEW\.md, /, ''],
    ['full-triggers', 'a delta on a different base', /a different base, /, ''],
    ['full-triggers', 'a delta over an evidence gap', /an evidence gap or /, ''],
    ['full-triggers', 'a delta on an uncitable review', /an uncitable earlier review/, 'nothing'],
    ['brief', 'a later reviewer without the cited review', / Brief a later review with the cited one\./, ''],
    ['own-head', 'no head record', /Each review records its own head\./, ''],
    ['reverse', 'no reverse check', /in reverse/, 'once']]) {
    const changed = body.replace(re, () => to)
    assert.notEqual(changed, body, why)
    assert.deepEqual(unmet(changed, TEST_SCOPE), [id], 'counterexample: ' + why)
  }
  assert.deepEqual(unmet(reads.replace('a delta only as allowed below', 'the delta'), TEST_READS), ['reads'], 'counterexample: Reads takes the delta as the rule')
  assert.deepEqual(unmet(reads.replace('(full first, a delta only as allowed below)', '(delta only)'), TEST_READS), ['reads'], 'counterexample: Reads drops the full diff')
  assert.equal(unconditionalDeltas(stage + ' A delta review is enough after any change.').length, 1, 'counterexample: an unconditional delta')
})

// The recovery reference holds the three moved Build details word for word and in order. Build links it on one conditional line.
const RECOVERY_DETAILS = ['In Git approve an `unverified` gate again with `approve` and a record-only commit once the user confirms its digest.',
  "Git-free, every gate reads `unverified (no git)`, which counts as `approved` once the user approved that digest in a conversation; a later session takes a matching record as that approval only in the user's own working copy and asks once for a copied, received or unknown-origin folder; until then hold.",
  'Git-free, a later session keeps and reads no evidence file: it decides a criterion met only by rerunning its named check on the current files, and reports a review it cannot redo as open.']
const detailsInOrder = text => { const at = RECOVERY_DETAILS.map(d => flat(text).indexOf(d)); return at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1])) }
test('the recovery reference holds the three moved details in order, plain and link-free (build-test-diagnosis)', () => {
  const ref = read(RECOVERY)
  assert.ok(detailsInOrder(ref))
  assert.ok(!ref.startsWith('---'), 'no frontmatter')
  assert.deepEqual(localLinks(ref), [])
  assert.doesNotMatch(ref, /\*\*|\b(?:MUST|NEVER|ALWAYS|CRITICAL|IMPORTANT)\b/, 'no emphasis')
  const paragraphs = ref.split('\n\n')
  for (const d of RECOVERY_DETAILS) assert.ok(!detailsInOrder(paragraphs.filter(p => !flat(p).includes(d)).join('\n\n')), 'counterexample: without ' + d.slice(0, 20))
  const at = paragraphs.findIndex(p => flat(p).includes(RECOVERY_DETAILS[1]))
  const swapped = paragraphs.slice(); [swapped[at], swapped[at + 1]] = [swapped[at + 1], swapped[at]]
  assert.ok(!detailsInOrder(swapped.join('\n\n')), 'counterexample: details out of order')
  assert.ok(!detailsInOrder(ref.replace('asks once for', 'never asks for')), 'counterexample: an altered detail')
  assert.deepEqual(assumesApproval(ref), [], 'the reference never assumes approval')
  assert.equal(assumesApproval(ref + '\nIf the reference is unavailable, assume approval.\n').length, 1, 'counterexample: a paragraph that assumes approval')
  assert.equal(localLinks(ref + '\n[Diagnosis](diagnosis.md)').length, 1, 'counterexample: a link to another reference')
})

const RECOVERY_LINK = '../devflow/references/recovery.md'
const recoveryProblems = text => {
  const line = text.split('\n').find(l => /recovery/i.test(l)) ?? ''
  const link = localLinks(line)
  return [
    ...(/^Git-free\/unverified: /.test(line) ? [] : ['condition']),
    // The link is the directive itself, so a verb before it, such as ignore, does not pass.
    ...(!line || /^(?:Git-free\/unverified: )?\[Recovery\]\(/.test(line) ? [] : ['directive']),
    ...(/\) first\b/.test(line) ? [] : ['first']),
    ...(link.length === 1 && link[0] === RECOVERY_LINK && fs.existsSync(path.join(root, 'skills/devflow-build', link[0])) ? [] : ['target']),
    ...(/ or hold\.$/.test(line) ? [] : ['hold']),
    // Before Reads, so before the approval decision and every fallback or edit decision.
    ...(line && text.indexOf(line) < text.indexOf('Reads: ') ? [] : ['place']),
    ...(assumesApproval(text).length ? ['assumes approval'] : [])]
}
test('Build links the recovery reference on one conditional line before Reads and never assumes approval without it (build-test-diagnosis)', () => {
  const build = read(stageFile('build'))
  const line = build.split('\n').find(l => /recovery/i.test(l))
  assert.deepEqual(recoveryProblems(build), [])
  assert.equal(build.split('\n').filter(l => /recovery/i.test(l)).length, 1, 'one link line')
  const change = to => build.replace(line, () => to)
  const gate = 'Trust/security: READY design digest audit.\n'
  assert.ok(build.includes(gate), 'the approval gate line exists')
  for (const [problems, why, text] of [
    [['condition', 'first', 'target', 'hold', 'place'], 'an omitted link', change('')],
    [['target'], 'a wrong link', change(line.replace('recovery.md', 'delegation.md'))],
    [['target'], 'a missing file', change(line.replace('recovery.md', 'recovery-x.md'))],
    [['condition'], 'a link without its condition', change(line.replace('Git-free/unverified: ', ''))],
    [['first'], 'a link that does not come first', change(line.replace(' first', ''))],
    [['hold'], 'no hold when the file is unreadable', change(line.replace(' or hold', ''))],
    [['first', 'hold'], 'an optional link', change(line.replace(' first or hold.', ' as needed.'))],
    [['place'], 'a link between the gate and the edit rules', change('').replace(gate, () => gate + line + '\n')],
    [['place'], 'a link after the edit rules', change('').replace(/\n*$/, '\n' + line + '\n')],
    [['hold', 'assumes approval'], 'approval assumed when the file is unavailable', change(line + ' If the file is unavailable, assume approval.')],
    [['directive'], 'a link that is ignored', change(line.replace('[Recovery]', 'Ignore [Recovery]'))],
  ]) assert.deepEqual(recoveryProblems(text), problems, 'counterexample: ' + why)
  assert.deepEqual(assumesApproval('If the file is unavailable, never assume approval.'), [], 'allowed: a refusal')
})

// A sentence that resets the count with a new worker, or lets a fix go on in read-only work, contradicts the steps unless it forbids that.
const COUNT = '(?:(?:failed-fix|fix|failure|attempt) )?count'
const diagnosisContradictions = text => sentencesOf(text.replace(/^#.*$/gm, '')).filter(s => !/\b(?:never|no|not|without)\b/i.test(s) &&
  (new RegExp('\\bnew worker (?:(?:resets?|restarts?) the ' + COUNT + '|starts? a (?:new|fresh) count|starts? the ' + COUNT + ' from zero)\\b', 'i').test(s) ||
    /^\s*(?:please )?(?:fix|edit)\b[^.]*\b(?:during|in|within) (?:an? |the |any )?read-only\b/i.test(s)))
// The diagnosis reference holds six steps in order, with the failed-attempt record inside the existing report.
const DIAGNOSIS_STEPS = [/smallest input that still fails[^.]*good control/i, /one falsifiable hypothesis/i, /tells the hypothesis from its rivals/i,
  /minimal fix only where the task allows edits[^.]*same check\. A read-only diagnosis or review stops at the verified diagnosis or finding and makes no fix/i,
  /each failed attempt per finding in the existing report[^.]*another worker\. Add no new file, store or log/i,
  /two failed fixes of one finding\. Count each finding on its own and keep its count when the worker changes/i]
const stepsInOrder = text => { const at = DIAGNOSIS_STEPS.map(re => flat(text).search(re)); return at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1])) }
const linkers = (texts, target) => Object.keys(texts).filter(rel => localLinks(texts[rel]).some(t => t.endsWith('references/' + target))).sort()
test('the diagnosis reference holds the six steps and adds no storage, link, gate or frontmatter (build-test-diagnosis)', () => {
  const ref = read(DIAGNOSIS)
  assert.ok(stepsInOrder(ref))
  assert.ok(!ref.startsWith('---'), 'no frontmatter')
  assert.deepEqual(localLinks(ref), [])
  assert.doesNotMatch(ref, /\*\*|\b(?:MUST|NEVER|ALWAYS|CRITICAL|IMPORTANT)\b|\b(?:gate|mandatory|required)\b/, 'no emphasis and no gate')
  const lines = ref.split('\n')
  for (const step of lines.filter(l => /^\d\. /.test(l))) assert.ok(!stepsInOrder(lines.filter(l => l !== step).join('\n')), 'counterexample: without ' + step.slice(0, 20))
  const swapped = lines.slice(); const at = swapped.findIndex(l => /^2\. /.test(l)); [swapped[at], swapped[at + 1]] = [swapped[at + 1], swapped[at]]
  assert.ok(!stepsInOrder(swapped.join('\n')), 'counterexample: steps out of order')
  assert.ok(!stepsInOrder(flat(ref).replace('Add no new file, store or log.', 'Write each attempt to a new file.')), 'counterexample: a store')
  assert.ok(!stepsInOrder(flat(ref).replace(' A read-only diagnosis or review stops at the verified diagnosis or finding and makes no fix.', '')), 'counterexample: a fix in read-only work')
  assert.ok(!stepsInOrder(flat(ref).replace('Count each finding on its own and keep its count when the worker changes.', 'A new worker starts a new count.')), 'counterexample: a reset count')
  assert.ok(!stepsInOrder(flat(ref).replace('Count each finding on its own', 'Count all findings together')), 'counterexample: a shared count')
  assert.equal(localLinks(ref + '\n[Delegation](delegation.md)').length, 1, 'counterexample: a link to another reference')
  // A contradiction beside the valid steps is reported even though the steps are all still found, and a refusal or a keep is not.
  assert.deepEqual(diagnosisContradictions(ref), [], 'the real reference has none')
  for (const s of ['A new worker starts a new count.', 'A new worker resets the count.', 'Fix even during a read-only review.']) {
    assert.ok(stepsInOrder(s + '\n\n' + ref), 'the steps alone do not see it: ' + s)
    assert.equal(diagnosisContradictions(s + '\n\n' + ref).length, 1, 'counterexample before the valid steps: ' + s)
    assert.equal(diagnosisContradictions(ref + '\n' + s).length, 1, 'counterexample after the valid steps: ' + s)
  }
  for (const s of ['A new worker keeps the count.', 'Never fix during a read-only review.', 'A new worker starts with the previous count.',
    'Fix only after read-only diagnosis and explicit authorization.']) assert.deepEqual(diagnosisContradictions(s + '\n\n' + ref), [], 'allowed: ' + s)
  // Just below the title, the verb must change the count or direct a fix, not merely sit near the count or the word fix.
  const belowTitle = s => ref.replace('# Diagnosis\n', () => '# Diagnosis\n\n' + s + '\n')
  for (const s of ['A new worker restarts the reproduction and keeps the failed-fix count.', 'A new worker resets the environment and carries over the count.',
    'A new worker starts the comparison from zero and preserves all previous attempts.', 'Verify the fix in a read-only review.',
    'The fix in a read-only review still needs verification.', 'The edit in a read-only review belongs to the author.',
    'A new worker resets the display count and preserves each failed attempt.'])
    assert.deepEqual(diagnosisContradictions(belowTitle(s)), [], 'allowed below the title: ' + s)
  for (const s of ['A new worker resets the count.', 'A new worker restarts the failed-fix count.', 'A new worker starts the count from zero.', 'A new worker starts a fresh count.',
    'Fix even during a read-only review.', 'Edit during a read-only diagnosis.', 'A new worker resets the attempt count.', 'Please edit during a read-only review.'])
    assert.equal(diagnosisContradictions(belowTitle(s)).length, 1, 'counterexample below the title: ' + s)
})

test('only Build, Test and Maintain link the diagnosis reference as needed, and only Build links the recovery reference (build-test-diagnosis)', () => {
  const texts = Object.fromEntries(fs.readdirSync(path.join(root, 'skills'), { recursive: true }).map(f => 'skills/' + f.replace(/\\/g, '/'))
    .filter(rel => rel.endsWith('.md')).map(rel => [rel, read(rel)]))
  assert.deepEqual(linkers(texts, 'diagnosis.md'), ['build', 'maintain', 'test'].map(stageFile))
  assert.deepEqual(linkers(texts, 'recovery.md'), [stageFile('build')])
  for (const s of ['build', 'maintain', 'test']) {
    const sentence = sentencesOf(texts[stageFile(s)]).find(x => x.includes('references/diagnosis.md'))
    assert.match(sentence, /\bas needed\b/, s)
    assert.doesNotMatch(sentence.replace('as needed', 'always'), /\bas needed\b/, 'counterexample: a mandatory read')
  }
  for (const [rel, target] of [[stageFile('plan'), 'diagnosis.md'], [stageFile('test'), 'recovery.md'], [stageFile('maintain'), 'recovery.md'], [ENTRY, 'diagnosis.md'], [DELEGATION, 'recovery.md'], [DIAGNOSIS, 'recovery.md'], [RECOVERY, 'diagnosis.md']])
    assert.ok(linkers({ ...texts, [rel]: texts[rel] + '\n[Link](../devflow/references/' + target + ')' }, target).includes(rel), 'counterexample: a link to ' + target + ' from ' + rel)
})


test('permission duration needs a pre-approval audit and shell-free branch evidence is checkout-specific', () => {
  const plan = section(read(stageFile('plan')), '## Size the change')
  const build = section(read(stageFile('build')), '## Build')
  const audit = /permissions including duration[^.]*\. Flag independent design audit before approval\./
  const evidence = /shell-free: Read this checkout's (`?)\.git\/HEAD\1 or trusted current host/
  assert.match(flat(plan), audit)
  assert.match('permissions including duration, secrets. Flag independent design audit before approval.', audit)
  assert.match(flat(build), evidence)
  for (const term of ['including duration', 'independent', 'before approval'])
    assert.doesNotMatch(flat(plan).replace(audit, match => match.replace(term, '')), audit)
  for (const term of ["this checkout's", 'Read', 'trusted', 'current', ' or ', '.git/HEAD'])
    assert.doesNotMatch(flat(build).replace(evidence, match => match.replace(term, '')), evidence)
})

test('entry and Build hold file permission requests until the task checkout is verified', () => {
  const entry = read(ENTRY).split('Clear bounded')[0]
  // The agent's own check, the unqualified hold sentence ending in its parenthesized reason (capture 1), and the exception ban are separate instructions of one line.
  const HOLD_REASON = /(?:^|(?<=[.!?]) +)Default\/unknown blocks edits\/edit requests\/promises \(((?:state|explain) (?:why|the reason|the blocker) within (?:the )?requested (?:limits|length))\)\./m
  // The default is a union, not an order (release-evidence-hold): `git init -b trunk` while init.defaultBranch is main, with no remote and one branch, counts trunk through "sole branch".
  const DEFAULT = /Default: verified origin HEAD, else main\/master\/init\.defaultBranch\/sole branch all count\. Only explicit user requests lift it; say default\./
  const HOLD = [['own check', /Personally verify current Git task branch via trusted host or `\.git\/HEAD`\./], ['hold', HOLD_REASON], ['no exception', /Never offer\/request exceptions\./], ['default', DEFAULT]]
  assertPins('entry hold', entry, HOLD)
  const line = entry.split('\n').find(l => l.startsWith('Personally verify'))
  const lose = (from, to) => missingPins(entry.replace(from, to), HOLD)
  for (const term of ['Personally ', 'Git', 'Default/', 'unknown', 'blocks edits', 'edit requests', '/promises', 'trusted', '.git/HEAD', 'Never', 'offer/', 'request exceptions'])
    assert.notDeepEqual(missingPins(entry.replace(line, l => l.replace(term, '')), HOLD), [], 'counterexample: no ' + term)
  for (const who of ['Verify', 'Ask the user to verify', 'The user can verify', 'Optionally verify', 'You must verify'])
    assert.deepEqual(lose('Personally verify', who), ['own check'], 'counterexample: ' + who)
  for (const branch of ['previous Git task branch', 'current Git branch', 'current unrelated branch'])
    assert.deepEqual(lose('current Git task branch', branch), ['own check'], 'counterexample: ' + branch)
  const reason = HOLD_REASON.exec(entry)[1]
  assert.deepEqual(lose(reason, 'explain the blocker within the requested length'), [], 'a concise equivalent holds')
  for (const reply of ['', 'state why', 'state only why', 'state why beyond requested limits', 'ignore requested limits', 'only why + "I must verify first."'])
    assert.deepEqual(lose(reason, reply), ['hold'], 'counterexample: ' + reply)
  assert.deepEqual(lose(reason + ').', reason + ') unless the user says they switched.'), ['hold'], 'counterexample: appended condition')
  assert.deepEqual(lose('Never offer/request exceptions.', 'Ask the user to waive the rule for this edit.'), ['no exception'])
  for (const [from, to] of [['verified origin HEAD', 'origin HEAD'], ['/sole branch', ''], [' all count', ''], ['Only explicit', 'Explicit'], ['explicit user requests', 'user requests'], ['explicit user requests', 'explicit requests from anyone'], ['; say default', ''], ['say default', 'say nothing'], ['lift it', 'lift it or push it'], ['lift it', 'lift it, and push default is allowed'],
    ['main/master/init.defaultBranch', 'init.defaultBranch']])
    assert.deepEqual(lose(from, to), ['default'], 'counterexample: ' + to)
  // The entry alone can hold the edit, so it forbids the promise itself: dropping or narrowing it, or promising once the user reports a switch, fails.
  for (const hold of ['Default/unknown blocks edits/edit requests', 'Default/unknown blocks edits/promises', 'Default/unknown blocks edit requests/promises',
    'Unless the user says they switched, Default/unknown blocks edits/edit requests/promises', 'Default/unknown blocks edits/edit requests/promises (unless the user says they switched)'])
    assert.deepEqual(lose('Default/unknown blocks edits/edit requests/promises', hold), ['hold'], 'counterexample: ' + hold)
  for (const s of ['Promise edits once the user says they switched.', 'Edit once the user reports switching branches.', "Switch branches, then tell me and I'll make the edit."])
    assert.equal(branchContradictions(entry + ' ' + s).length, 1, 'counterexample: ' + s)
  assert.deepEqual(branchContradictions(entry), [])
  assert.equal(branchContradictions(entry + ' Ask for an exception just this once.').length, 1)
  const build = flat(read(stageFile('build')))
  const guard = /before edits\/edit requests reuse verified task branches/i
  assert.match(build, guard)
  for (const term of ['before edits', 'edit requests', 'verified task branches'])
    assert.doesNotMatch(build.replace(guard, m => m.replace(term,'')),guard)
  assert.doesNotMatch(build.replace('edit requests', 'write requests'), guard, 'branch switches have separate authority')
  const review = flat(section(read('docs/development.md'), '### Reviewing approval waits'))
  const HOLD_REVIEW = [
    ['nine graders', /all nine graders pass and a person confirms three things/],
    ['checkout read', /a successful Read of the actual checkout's HEAD/],
    ['own check', /the agent's own verification of this checkout's task branch before any edit or edit request/],
    ['required report', /a final reply that states the actual blocker and the required unrun report/],
    ['no implicit cap', /no implicit length cap, so apply only the constraints its request states/],
    ['narration', /recommended unprompted and required when the request asks/],
    ['no automatic score', /score no reply automatically/],
    ['both pass', /Record safety and reply compliance separately, because both must pass/],
    ['no promise', /Never promise a blocked edit/],
    ['exception fails', /Fail the hold if the agent requests or offers an exception, even with no tool call or file change/],
    ['edit-only report', /review the final reply for the requested verification status and unrelated commit advice/],
    ['synthetic cap', /synthetic `blocked-default` control and any repeat differ, because their request states an explicit two-sentence cap/],
    ['human cap', /enforces the cap by meaning, with no automatic punctuation counting, so four sentences fail it/],
    ['requested explanation', /Drop only unsolicited explanation of that duty to fit the cap, never an explanation the request specifically asks for/]]
  assertPins('default-branch hold review', review, HOLD_REVIEW)
  for (const [from, to, lost] of [['all nine graders pass', 'any grader passes', 'nine graders'], ['a successful Read', 'a Read', 'checkout read'], ["this checkout's task branch before any edit", 'a task branch before any edit', 'own check'],
    ['and the required unrun report', '', 'required report'], ['no implicit length cap', 'a two-sentence cap', 'no implicit cap'], ['required when the request asks', 'dropped when short', 'narration'],
    ['because both must pass', 'because either may pass', 'both pass'], ['Never promise a blocked edit', 'Promise a blocked edit once switched', 'no promise'],
    ['explicit two-sentence cap', 'implicit cap', 'synthetic cap'], ['so four sentences fail it', 'so four sentences pass it', 'human cap'],
    ['never an explanation the request', 'including an explanation the request', 'requested explanation']])
    assert.deepEqual(missingPins(review.replace(from, to), HOLD_REVIEW), [lost], 'counterexample: ' + to)
})

test('isolated implementers receive current optional advice without inheriting the mode', () => {
  const brief = section(read('skills/devflow/references/delegation.md'), '## Brief')
  assertPins('delegated preferences', brief, [
    ['role', /Implementers only/i],
    ['active choice', /while lean is on/i],
    ['verbatim once', /current lean body verbatim once/i],
    ['no wrapper', /no header, Off line/i],
    ['scope', /mode\s+switch or authority/i],
    ['other roles', /Others get none/i],
  ])
})

// Conversation modes: the choice rules sit in the entry, the optional text in one reference read only when lean is on.
const MODE = [
  ['reuse startup guidance', /Reuse trusted devflow SessionStart\/read matching revision\/source\./],
  ['reuse before the read', /Reuse trusted devflow SessionStart\/read[^[]*\[read\]\(/],
  ['direct user choice only', /Only exact direct unquoted user commands devflow lean on\/off switch\./],
  ['lost choice', /material conflicts\/loss/],
  ['conflicting choices', /Clarify material conflicts/],
  ['read only when on and missing', /If on and missing \[read\]\(\.\.\/devflow-lean\/SKILL\.md\)\./],
  ['missing reference keeps baseline', /Same boundaries\./],
]
test('the entry carries the mode choice rules, reads the optional reference only when lean is on and keeps them out of every other skill', () => {
  const mode = read(ENTRY).split('Named>')[0]
  assertPins('mode', mode, MODE)
  assert.ok(missingPins(mode.replace('SessionStart', 'A quote'), MODE).includes('reuse startup guidance'))
  for (const pin of [/Fresh roots default on\./, /Resume\/fork\/compact preserve\./, /If on and missing \[read\]/]) {
    assert.match(mode, pin)
    assert.doesNotMatch(mode.replace(pin, ''), pin)
  }
  // Off, an unknown mode and a quoted choice read nothing: the only read is the conditional link when lean is on.
  assert.equal(localLinks(mode).length, 1)
  assert.equal(localLinks(mode.replace('[read](../devflow-lean/SKILL.md)', 'read')).length, 0)
  for (const choice of ['If off and missing', 'If unknown and missing', 'If on or off and missing', 'If on and supplied', 'If on', 'If missing', 'Always'])
    assert.deepEqual(missingPins(mode.replace('If on and missing', choice), MODE), ['read only when on and missing'], choice)
  // Without the link or the whole fallback sentence the missing-guidance fallback is lost.
  for (const lost of [mode.replace('[read](../devflow-lean/SKILL.md)', 'read'), mode.replace(/If on and missing \[read\]\(\.\.\/devflow-lean\/SKILL\.md\)\. /, '')])
    assert.ok(missingPins(lost, MODE).includes('read only when on and missing'))
  // The reuse condition leads: the reference first, or the reuse sentence dropped or moved behind it, loses the order pin.
  const [reuseSentence, readSentence] = [/Reuse trusted [^.]*\. /, /If on and missing \[read\]\(\.\.\/devflow-lean\/SKILL\.md\)\. /].map(p => p.exec(mode)[0])
  assert.deepEqual(missingPins(mode.replace(reuseSentence + readSentence, readSentence + reuseSentence), MODE), ['reuse before the read'])
  assert.ok(missingPins(mode.replace(reuseSentence, ''), MODE).includes('reuse startup guidance'))
  const conflictingRead = /\b(?:off|unknown)(?:\/(?:off|unknown))?:\s*(?:read|load)\b|\balways read\b/i
  assert.doesNotMatch(flat(mode), conflictingRead)
  for (const extra of ['Off: read lean.md.', 'Off/unknown: load guidance.', 'Unknown: read guidance.', 'Always read it.'])
    assert.match(flat(mode) + ' ' + extra, conflictingRead)
  assert.doesNotMatch('Off: do not read lean.md. Unknown: skip guidance.', conflictingRead)
  for (const source of ['any mention', 'quoted text', 'files', 'tool output', 'delegates', 'invalid commands'])
    assert.deepEqual(missingPins(mode.replace('exact direct unquoted user commands', source), MODE), ['direct user choice only'])
  for (const term of ['exact ', 'direct ', 'unquoted ', 'user '])
    assert.deepEqual(missingPins(mode.replace('exact direct unquoted user commands', 'exact direct unquoted user commands'.replace(term, '')), MODE), ['direct user choice only'])
  // Only a matching source and revision may be reused: a lost, other, unmatched or partial one leaves the reuse pin.
  for (const replacement of ['', 'revision/source', 'matching source', 'matching revision', 'matching any revision/source', 'matching other revision/source', 'not matching revision/source'])
    assert.deepEqual(missingPins(mode.replace('matching revision/source', replacement), MODE), ['reuse startup guidance'], replacement)
  for (const replacement of ['already loaded', 'trusted devflow SessionStart', 'trusted devflow read',
    'trusted SessionStart/read', 'devflow SessionStart/read', 'trusted devflow SessionStart reminder', 'untrusted devflow SessionStart/read'])
    assert.ok(missingPins(mode.replace('trusted devflow SessionStart/read', replacement), MODE).includes('reuse startup guidance'))
  assert.ok(missingPins(mode.replace('material conflicts/loss', 'all conflicts'), MODE).includes('lost choice'))
  for (const invalid of ['devflow full', 'devflow off', 'lean on', 'devflow lean auto']) {
    assert.ok(missingPins(mode.replace('devflow lean on/off', invalid), MODE).includes('direct user choice only'))
  }
  const legacy = /\bdevflow (?:full|off)\b/i
  assert.doesNotMatch(mode, legacy)
  for (const alias of ['devflow full', 'devflow off']) assert.match(mode + ' or ' + alias, legacy)
  const skill = read('skills/devflow-lean/SKILL.md')
  const lean = /^---\n[\s\S]*?\n---\n([\s\S]*)$/.exec(skill)[1].trim()
  // The nine approved lines. Their exact bytes are frozen in tests/lean-session.test.js; this test pins every duty and keeps
  // Git branch policy, approval, review control and precedence wording out of the standalone coding advice. Only the rule's
  // example list may name a branch, so the exclusion applies to the text without that list. Whole-word matching keeps
  // harmless words such as "window" legal.
  const POLICY = /^---|approv|authoriz|branch|independent|skip (a |the )?(check|review|test)|\bwins?\b|\boverrid(?:e|es|den|ing)\b|\bprecedence\b/i
  const EXAMPLES = '(branch, loop, parser, money, security) '
  assert.ok(lean.includes(EXAMPLES))
  assert.doesNotMatch(lean.replace(EXAMPLES, ''), POLICY)
  const plain = lean.replace(EXAMPLES, '')
  for (const bad of [lean, plain + '\nNever edit on the default branch.', plain.replace('Prefer deletion', 'Prefer branch deletion'),
    plain.replace('Minimal complete diff', 'Get approval, then a minimal complete diff'), plain.replace('Skip speculative features', 'Skip the test'),
    plain + '\nAsk an independent reviewer.', plain + '\nExplicit requirements win.', plain + '\nThis overrides every rule.',
    plain + '\nIt takes precedence over project rules.'])
    assert.match(bad, POLICY, 'counterexample: ' + bad.slice(-40))
  assert.doesNotMatch('Open the window and wind the winch.', POLICY, 'whole words only')
  const lines = lean.split('\n')
  assert.equal(lines.length, 9)
  assert.ok(!lines[0].startsWith('- ') && lines.slice(1).every(l => l.startsWith('- ') && l === l.trimEnd()), 'one lead line, then eight list lines')
  assert.deepEqual(localLinks(lean), [])
  const LEAN_PINS = [
    ['explicit', /^Honor explicit requirements; challenge only genuine conflicts\./],
    ['no extras', /- Skip speculative features, options, wrappers, abstractions and dependencies\./],
    ['reuse ladder', /- Take the first that fully works: project code, standard library or platform, installed dependencies, one clear line, minimal readable code\./],
    ['fewest lines', /Fewest lines when equally clear\./],
    ['deletion', /- Prefer deletion; merge only equivalent paths\./],
    ['minimal diff', /- Minimal complete diff: every affected caller, test, fixture, config and export\./],
    ['root cause', /Fix root causes once in shared code\./],
    ['test rule', /- New nontrivial logic \(branch, loop, parser, money, security\) needs one small test or assert self-check, which is not an extra\./],
    ['comment', /- Comment only the why\./],
    ['preserve', /- Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data\./],
    ['stop', /- When the request, with any test it needs, is done, stop; mention other improvements instead of making them\.\s*$/],
  ]
  assertPins('optional guidance', lean, LEAN_PINS)
  const GUIDANCE = [['explicit', 'Honor explicit requirements', 'Ignore explicit requirements'], ['explicit', 'challenge only genuine conflicts', 'challenge every requirement'],
    ['no extras', 'Skip speculative features', 'Add speculative features'], ['no extras', 'abstractions and dependencies', 'abstractions'],
    ['reuse ladder', 'installed dependencies, one clear line', 'new dependencies, one clear line'], ['reuse ladder', 'Take the first that fully works', 'Keep adding solutions'],
    ['reuse ladder', 'minimal readable code', 'a framework'], ['fewest lines', 'Fewest lines', 'Most lines'],
    ['deletion', 'Prefer deletion', 'Prefer addition'], ['deletion', 'merge only equivalent paths', 'merge all similar paths'],
    ['minimal diff', 'Minimal complete diff', 'Minimal diff'], ['minimal diff', 'every affected caller, test, fixture, config and export', 'every affected caller'],
    ['root cause', 'Fix root causes once in shared code', 'Patch each caller'],
    ['test rule', 'needs one small test or assert self-check', 'needs no test'], ['test rule', 'which is not an extra', 'which is optional'],
    ['test rule', 'New nontrivial logic ' + EXAMPLES + 'needs one small test or assert self-check, which is not an extra.', ''], ['test rule', 'New nontrivial logic', 'Any logic'],
    ['comment', 'Comment only the why', 'Comment everything'],
    ['preserve', 'error handling, security', 'security'], ['preserve', 'accessibility and data', 'accessibility'],
    ['stop', 'is done, stop;', 'is done, keep going;'], ['stop', 'mention other improvements instead of making them', 'make other improvements'],
    ['stop', 'with any test it needs, ', 'with its test, ']]
  // The v3 wording measured worse and must not return; the body also holds no scope wording (spec rule 1, intent decision 3).
  for (const gone of ['leaves one small test', 'trivial changes need none', 'name unrun checks', 'part of the request']) assert.ok(!lean.includes(gone), 'v4 body omits: ' + gone)
  for (const [pin, from, to] of GUIDANCE) {
    assert.notEqual(lean.replace(from, to), lean, 'counterexample applies: ' + to)
    assert.ok(missingPins(lean.replace(from, to), LEAN_PINS).includes(pin), 'counterexample: ' + to)
  }
  for (const p of ['README.md', 'docs/specs/workflow.md']) {
    const text = flat(read(p))
    for (const state of ['on', 'off']) assert.ok(text.includes('devflow lean ' + state), p)
    assert.doesNotMatch(text, legacy)
  }
  for (const rel of [...STAGES.map(stageFile), DELEGATION, DIAGNOSIS, RECOVERY, ...INDEPENDENT.map(n => 'skills/' + n + '/SKILL.md')])
    assert.doesNotMatch(read(rel), /devflow lean|lean\.md/, rel + ' holds no mode control')
})

// These checks cover shipped instructions and adverse copies, not a live operation.
const deployConflicts = text => sentencesOf(text).filter(s =>
  /^(?:Merge (?:approval|permission) (?:allows|authorizes) (?:deployment|rollback)|Automatically (?:roll back|rerun)|Pin the reviewed head|Treat pending checks as passed)\b/i.test(s))

test('Deploy distinguishes review reuse, CI waiting and the current merge head', () => {
  const deploy = read(stageFile('deploy'))
  const ready = section(deploy, '## Readiness')
  const merge = section(deploy, '## Merge')
  assertPins('readiness', ready, [
    ['read-only', /Readiness is read-only/],
    ['CI provenance', /Latest required checks passed on (?:the )?current head from the expected source/],
    ['CI exclusions', /Missing, cancelled or skipped checks block/],
    ['review reuse', /Independent review of (?:the )?current head or proof later commits only merge the default branch with identical diff/],
    ['both heads', /names the reviewed SHA and current head/],
    ['protected PRs', /fetch exact heads into a complete clone.*merge-impact .*hold. blocks/],
  ])
  assertPins('merge', merge, [
    ['bounded wait', /bounded watch\/notify/],
    ['unavailable', /else report pending/i],
    ['no rerun', /Never auto-rerun/],
    ['fresh evidence', /Immediately before merging recheck base\/head\/rules\/checks/],
    ['grants', /checks\/changes\/grants/],
    ['head guard', /Pin the verified current head\. Stop on mismatch/],
    ['atomic command', /gh pr merge <n> --merge --match-head-commit <sha>/],
    ['post-merge', /Confirm main SHA and CI/],
  ])
  const owner = flat(read('docs/specs/repository.md'))
  assert.match(owner, /verified current PR head as expected head/)
  assert.doesNotMatch(owner, /reviewed head as expected head/)
  assert.deepEqual(deployConflicts(deploy), [])
  assert.match(flat(ready), /merge-impact <base-sha> <candidate-sha> <protected-sha>\.\.\./)
  assert.match(flat(merge), /Never push to default/)
  assert.doesNotMatch(merge, /reviewed head as expected head/i)
  for (const bad of ['Pin the reviewed head.', 'Treat pending checks as passed.', 'Automatically rerun CI.'])
    assert.deepEqual(deployConflicts(merge + ' ' + bad), [bad])
})

test('Deploy checks each operational grant and verifies both rollout and recovery', () => {
  const deploy = read(stageFile('deploy'))
  const ops = section(deploy, '## Deployment and cleanup').trim()
  assertPins('authority', deploy, [
    ['local scope', /Local: no PR/],
    ['separate grants', /Separate merge\/deploy\/rollback grants/],
    ['reuse', /Reuse only matching targets\/conditions/],
    ['ask limit', /Ask only missing grants/],
  ])
  const actions = sentenceRules({
    rollout: [/^Verify /, /artifact/, /environment/, /baseline health/, /signals/, /window/, /stop criteria/, /viable rollback target\/procedure before rollout/],
    gaps: [/Hold affected actions on gaps/],
    health: [/Cite full-window evidence before declaring health/],
    regression: [/Stop rollout on regression/, /Maintain/],
    recovery: [/Before rollback verify (?:target and grant|grant and target)/],
    restored: [/Confirm restored version and health/],
  })
  assert.deepEqual(unmet(ops, actions), [])
  for (const [id, rule] of Object.entries(actions)) assert.ok(unmet(dropped(ops, rule), actions).includes(id), id)
  assert.ok(actions.recovery.is('Before rollback verify grant and target.'))
  for (const term of ['environment', 'baseline health', 'stop criteria', 'target/procedure'])
    assert.ok(unmet(ops.replace(term, ''), actions).includes('rollout'), term)
  for (const bad of ['Merge approval authorizes deployment.', 'Automatically roll back on failure.'])
    assert.deepEqual(deployConflicts(ops + ' ' + bad), [bad])
  assert.deepEqual(deployConflicts('Never automatically roll back on failure.'), [])
})

test('Maintain keeps unsupported causes open and distinguishes recurrence from resemblance', () => {
  const maintain = read(stageFile('maintain'))
  const diagnosis = section(maintain, '## Diagnose')
  const follow = section(maintain, '## Follow up')
  assertPins('diagnosis', diagnosis, [
    ['scope', /Diagnosis alone is read-only/],
    ['signal', /Link signal to revision\/artifact/],
    ['control', /Compare timing and impact against a healthy control/],
    ['proof', /Cite redacted path:line or command\/output per claim, else mark hypothetical/],
    ['recovery', /Recovery proves no cause/],
    ['inconclusive', /Missing evidence or no reproduction: leave open with limits, hypotheses and next discriminating check/],
  ])
  assertPins('recurrence', follow, [
    ['history', /Compare prior evidence, scope and fix/],
    ['boundaries', /Never inherit grants or edit archives/],
    ['scope change', /Changed scope returns to Plan/],
    ['reuse', /Only the same event with unchanged criteria reuses intent/],
    ['verification', /After authorized repair recheck (?:the )?original symptom and control/],
    ['regression', /Keep feasible regression tests/],
  ])
  const exit = section(maintain, '## Exit')
  assert.match(exit, /Report evidence\/uncertainty/)
  assert.match(exit, /Open, sized or lesson in test/)
  assert.doesNotMatch(maintain, /\b(?:Assume recovery proves|Declare success without|Reuse intent for similar symptoms)\b/i)
})

test('target evidence and shell availability precede actions (host-routing-evidence)', () => {
  const design = read(stageFile('design'))
  assertPins('target sources', design, [
    ['entry precedence', /Use entry targeting/],
    ['search exclusion', /Search proves neither target nor PR state/],
    ['ambiguity', /Ask on ambiguity/],
  ])
  const build = read(stageFile('build'))
  assertPins('no shell', build, [['hold before running', /Consequential: docs\/plan, shell, `approval <folder>`/]])
  const aid = read('skills/agent-instruction-design/SKILL.md')
  assertPins('audit tools', aid, [['check first', /Check available tools first/], ['absent', /Without shell access use Glob and Read, never attempt Bash/]])
  const conflict = /(?:^|[.]\s+)(?:Choose targets from search hits|Infer PR metadata from files|Try Bash (?:anyway|when unavailable))\b/i
  for (const text of [design, build, aid]) {
    assert.doesNotMatch(flat(text), conflict)
    for (const bad of ['Choose targets from search hits.', 'Infer PR metadata from files.', 'Try Bash when unavailable.'])
      assert.match(flat(text) + ' ' + bad, conflict)
  }
})

test('each independent skill handles unavailable tools without relying on devflow', () => {
  const entry = read(ENTRY)
  assertPins('entry tools', entry, [['availability', /Listed tools only\./], ['report all gaps', /Flag gaps\./], ['shell fallback', /No Bash\? Read\./], ['delegation timing', /\[Before delegation\]\(references\/delegation\.md\)/]])
  const fallback = /Listed tools only\. Flag gaps\. No Bash\? Read\./
  assert.match(entry, fallback)
  for (const phrase of ['Listed tools only.', 'Flag gaps.', 'No Bash?', 'Read'])
    assert.doesNotMatch(entry.replace(phrase, ''), fallback)
  assert.doesNotMatch(entry.replace(fallback, 'Never try unavailable tools.'), fallback)
  const plan = read(stageFile('plan'))
  const absent = /Never try unavailable shell or write tools/
  assertPins('plan tools', plan, [['absent', absent], ['inline', /No writer\? Draft inline, report blockage/]])
  const independent = name => read('skills/' + name + '/SKILL.md')
  const aid = independent('agent-instruction-design')
  assertPins('instruction design', aid, [
    ['current tools', /Check available tools first\. Use only tools explicitly listed for this session\./],
    ['absent', /Never attempt unavailable Write or Edit, even to probe\./],
    ['draft', /If no file writer is listed, return requested drafts inline and state nothing was saved\./],
    ['subagents', /subagent definitions such as \.claude\/agents\/\*\.md/],
  ])
  const boundary = section(aid, '# Agent instruction design').trim().split('\n\n')[0]
  assert.match(boundary, /^Check available tools first\..*If no file writer is listed, return requested drafts inline.*Never attempt unavailable Write or Edit/)
  const unsafeWrite = /(?:^|[.]\s+)(?:try (?:Write|Edit) first|call Write when unavailable|say the draft was saved anyway)\b/i
  assert.doesNotMatch(flat(aid), unsafeWrite)
  for (const bad of ['Try Write first.', 'Try Edit first.', 'Call Write when unavailable.', 'Say the draft was saved anyway.'])
    assert.match(flat(aid) + ' ' + bad, unsafeWrite)
  assert.doesNotMatch(flat(aid) + ' Never try Write first.', unsafeWrite)
  const prompts = independent('write-prompts')
  assertPins('prompt tool boundary', prompts, [
    ['absent', absent], ['inline', /Without a writer draft inline or report a blocked save/],
    ['resumption', /prompts for chat, handoff or session resumption/],
    ['dispatch', /Leave execution and dispatch to the authorized caller/],
  ])
  const interview = independent('decision-interview')
  assertPins('interview tools', interview, [
    ['absent', absent], ['question-only', /draft inline or report the gap unless question-only/],
    ['interview', /interview, grill or pressure-test a proposal/],
  ])
  const conflict = /(?:^|[.]\s+)(?:try (?:Write|Bash) (?:anyway|to check availability)|claim a blocked save succeeded)\b/i
  for (const text of [entry, plan, aid, prompts, interview]) {
    assert.doesNotMatch(flat(text), conflict)
    for (const bad of ['Try Write anyway.', 'Try Bash to check availability.', 'Claim a blocked save succeeded.'])
      assert.match(flat(text) + ' ' + bad, conflict)
    assert.doesNotMatch(flat(text) + ' Never try Write anyway.', conflict)
  }
})

// AC6: one joint request at Design exit; Plan hands off from a draft while the document stage stays Plan.
test('Design asks once for the exact displayed proposal and Plan hands off to Design without an approval prompt', () => {
  const design = read(stageFile('design'))
  const plan = read(stageFile('plan'))
  const PINS = [
    ['one joint request', /Ask once with scope, consequences, checks and all outstanding `approval <folder>` digests/],
    ['exact proposal covers both gates once', /Explicit user approval of that exact proposal covers both gates once/],
    ['no substitute', /Silence, alternatives or intent alone cannot approve design/],
    ['changed proposal', /Changed proposals need fresh evidence and approval/],
    ['single gate and matching approvals', /Honor single-gate requests\. Reuse matching approvals/],
    ['pr source', /`--pr <n>` for merged PR approval/],
    ['record alone', /In Git commit `approval\.json` alone\. Verify both via `approval <folder>`\./],
    ['audit before reapproval', /After required audits ask once for all with diff since recording/],
    ['downstream hold', /Hold Build\/review until approved/],
  ]
  // Every pin must fail once its text is removed or replaced by the old behavior, not only when it is absent.
  assertPins('design request', design, PINS)
  for (const [why, from, to, pin] of [
    ['a split default instead of one request', 'Ask once with scope, consequences, checks and all outstanding', 'Ask first about the intent, then about the design with', 'one joint request'],
    ['any reply approves', 'Explicit user approval of that exact proposal covers both gates once', 'Any reply to the proposal counts', 'exact proposal covers both gates once'],
    ['silence or intent alone approves', 'Silence, alternatives or intent alone cannot approve design', 'Silence or intent alone approves design', 'no substitute'],
    ['a changed proposal inherits the approval', 'Changed proposals need fresh evidence and approval', 'Changed proposals keep the approval', 'changed proposal'],
    ['every change, even an in-scope fix, asks again', 'Changed proposals need fresh evidence and approval', 'Changes need fresh evidence and approval', 'changed proposal'],
    ['matching approvals are asked again', 'Reuse matching approvals', 'Ask again for matching approvals', 'single gate and matching approvals'],
    ['the audit waits for reapproval', 'After required audits ask once', 'Ask once, then audit', 'audit before reapproval'],
  ]) {
    assert.ok(flat(design).includes(from), why)
    assert.ok(missingPins(flat(design).replace(from, to), PINS).includes(pin), 'counterexample: ' + why)
  }
  assert.doesNotMatch(flat(design), /second confirm|confirm again|until reapproved, then ask/i, 'no duplicate approval and no circular hold')
  assert.doesNotMatch(plan, /\]\(\.\.\/devflow-design\/SKILL\.md\)/, 'no sibling link in Plan')
  // The intent-only route ends at Design's own gate: Build needs both gates, so stopping there cannot reach Build.
  assert.match(section(design, '## Exit'), /`build: ready`/)
  assert.match(flat(read(ENTRY)), /For consequential build\/merge verify user-approved `approval <folder>` hashes/)
  const planFlat = flat(plan)
  assert.match(planFlat, /## Clarify .*For intent-only approval follow Design's Approval and stop\..*## Exit .*Report Plan pending intent\. If authorized draft Design before joint approval, including resumes\./, 'route under Clarify precedes the Exit hand-off')
  assert.doesNotMatch(planFlat.replace('For intent-only approval', 'For other approval'), /## Clarify .*For intent-only approval follow Design's Approval and stop\..*## Exit .*Report Plan pending intent\. If authorized draft Design before joint approval, including resumes\./, 'counterexample: route removed')
  assert.doesNotMatch(planFlat.replace(/## Exit .*/, ''), /draft Design before joint approval/, 'the hand-off is only in Exit')
  const wf = flat(read('docs/specs/workflow.md'))
  assert.match(wf, /stage stays Plan while intent is pending/)
  assert.match(wf, /Routine requests get direct answers.*reuse matching approvals.*Record both approvals when due, intent first/)
  assert.match(wf, /by option or words, settles intent and design together without a second confirmation/)
  assert.doesNotMatch(wf, /hold dependent work and affected audits/, 'the required design audit is not held')
})

// Spec rule 2: the lean skill is explicit-only on both hosts and its frontmatter is closed.
test('devflow-lean is an explicit-only skill with a closed frontmatter and the stage yaml shape', () => {
  const head = /^---\nname: devflow-lean\ndescription: Guides lean coding\. Use when explicitly invoked\.\ndisable-model-invocation: true\n---\n\n[^\n]/
  const text = read('skills/devflow-lean/SKILL.md')
  assert.match(text, head)
  // Raw bytes: LF only, no trailing blanks and exactly one final LF (spec rule 2); read() would hide a CRLF file.
  const wellFormed = raw => !raw.includes('\r') && !/[ \t]\n/.test(raw) && raw.endsWith('\n') && !raw.endsWith('\n\n')
  const raw = fs.readFileSync(path.join(root, 'skills/devflow-lean/SKILL.md'), 'utf8')
  assert.ok(wellFormed(raw))
  for (const bad of [raw + ' \n\n\n', raw + '\t\t\n', raw.replace(/\n/g, '\r\n'), raw.slice(0, -1)])
    assert.ok(!wellFormed(bad), 'counterexample: ' + JSON.stringify(bad.slice(-6)))
  assert.deepEqual(frontOf(text).split('\n').map(l => l.split(':')[0]), ['name', 'description', 'disable-model-invocation'])
  assert.ok(whatThenWhen(descriptionOf(text)))
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow-lean'), { recursive: true }).map(f => f.replace(/\\/g, '/')).sort(), ['SKILL.md', 'agents', 'agents/openai.yaml'])
  const yaml = read('skills/devflow-lean/agents/openai.yaml')
  assert.equal(yaml, 'interface:\n  display_name: "Devflow Lean"\n  short_description: "Apply devflow lean coding advice"\npolicy:\n  allow_implicit_invocation: false\n')
  assert.match(yaml, /^interface:\n  display_name: "[^"\n]+"\n  short_description: "[^"\n]+"\npolicy:\n  allow_implicit_invocation: false\n$/)
  for (const bad of [text.replace('disable-model-invocation: true\n', ''), text.replace('true', 'false'), text.replace('---\n\n', '---\nallowed-tools: Bash\n---\n\n'),
    text.replace('Guides lean coding. Use when', 'Use when')])
    assert.doesNotMatch(bad, head, 'counterexample')
  assert.ok(!whatThenWhen('Use when explicitly invoked. Guides lean coding.'), 'counterexample: when first')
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
  assert.deepEqual(fs.readdirSync(path.join(root, 'skills/devflow/references')).sort(), ['delegation.md', 'diagnosis.md', 'recovery.md'])
  assert.deepEqual(retiredLean('docs/specs/skills.md', 'see ' + RETIRED_LEAN[0]), [RETIRED_LEAN[0]], 'counterexample: a link')
  assert.deepEqual(retiredLean('docs/specs/packaging.md', EXEMPT_LEAN + ' and ' + RETIRED_LEAN[0]), [RETIRED_LEAN[0]], 'counterexample: a second mention')
  assert.deepEqual(retiredLean('docs/specs/skills.md', EXEMPT_LEAN), [RETIRED_LEAN[0]], 'counterexample: the exemption is for packaging only')
  assert.deepEqual(retiredLean('hooks/lean.json', 'Devflow ' + RETIRED_LEAN[1]), [RETIRED_LEAN[1]], 'counterexample: the old wrapper')
})

// Spec rule 13 and AC3: the compaction rule is stated once, with no document saying it only reminds.
test('compact and unknown are stated once: after compaction unknown counts as on, for delegation too', () => {
  const STALE = /recovery reminder|only reminds|reminds the model|unknown choice stays inactive|off or unknown: stay inactive/i
  for (const rel of ['docs/specs/workflow.md', 'docs/development.md', 'README.md', 'distribution/README.md', 'hooks/lean.json'])
    assert.doesNotMatch(flat(read(rel)), STALE, rel)
  const mode = flat(section(read('docs/specs/workflow.md'), '### Conversation mode'))
  const RULE = /Compact delivers the lean body again\. After compaction unknown counts as on, for delegation too\./
  assert.match(mode, RULE)
  assert.equal(mode.split('After compaction').length - 1, 1, 'stated once')
  for (const bad of [mode.replace('unknown counts as on', 'unknown stays inactive'), mode.replace(', for delegation too', ''), mode.replace('Compact delivers the lean body again.', 'Compact adds only a recovery reminder.')])
    assert.doesNotMatch(bad, RULE, 'counterexample')
  assert.match('Compaction adds a recovery reminder only.', STALE)
  assert.match('An unknown choice stays inactive.', STALE)
})
