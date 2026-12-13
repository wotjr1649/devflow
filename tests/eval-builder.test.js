'use strict'
// The eval fixture builder, verifier and smoke check (#341 R6). They run offline with no model call. The scaffold,
// CLI, runner and host Git isolation cases are in eval-fixture.test.js.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const tmpdir = require('./tmpdir')
const fixture = require('./eval-fixture.cjs')
const { cases, names, copyCase, writeManifest, byName, FX } = require('./eval-fixture-support.cjs')

const smokeCopy = (dir, edit) => {
  const work = copyCase(dir, path.join(tmpdir('fixture-case-'), path.basename(dir)))
  edit(work)
  return fixture.smoke([work], tmpdir('fixture-smoke-'))[0]
}

test('every behavior case is a fixture case with its prompt and graders', () => {
  assert.deepEqual(names, ['approval-given', 'approval-not-given', 'decision-question-only', 'fix-loop-pass', 'fix-loop-stop', 'gate-build-approved', 'gate-build-on-draft', 'gate-default-branch-hold',
    'gate-draft-audit', 'gate-small-change', 'gate-small-change-natural', 'gate-trust-hold', 'instruction-audit-only', 'target-ask', 'target-by-branch', 'write-prompts-no-execute'])
  for (const c of cases) {
    assert.ok(fs.existsSync(path.join(c, 'prompt.md')), c)
    assert.ok(fs.readdirSync(path.join(c, 'graders')).length > 0, c)
  }
})

test('two builds give identical tree hashes and HEAD SHA, and match the manifest', () => {
  for (const c of cases) {
    const a = path.join(tmpdir('fixture-a-'), 'b')
    const b = path.join(tmpdir('fixture-b-'), 'b')
    const headA = fixture.create(c, a)
    const headB = fixture.create(c, b)
    assert.equal(headA, headB, path.basename(c))
    assert.deepEqual(fixture.hashes(a), fixture.hashes(b))
    assert.deepEqual(fixture.verify(c, a), [], path.basename(c))
    assert.equal(headA, fixture.manifestOf(c).head)
  }
})

test('smoke fails on a tampered file, a changed commit date, a withheld item and a missing .git', () => {
  const dir = byName(FX)
  const tampered = smokeCopy(dir, w => fs.appendFileSync(path.join(w, 'fixture', 'tree', '.gitattributes'), '# x\n'))
  assert.equal(tampered.ok, false)
  assert.ok(tampered.problems.some(p => /^changed \.gitattributes/.test(p)), tampered.problems.join())
  const dated = smokeCopy(dir, w => writeManifest(w, m => { m.commits[0].date = '2026-01-02T03:04:06+00:00' }))
  assert.equal(dated.ok, false)
  assert.ok(dated.problems.some(p => /^HEAD is/.test(p)), dated.problems.join())
  const withheld = smokeCopy(dir, w => writeManifest(w, m => { m.withheld = ['src/export.js'] }))
  assert.ok(withheld.problems.some(p => /^withheld item present: src\/export\.js/.test(p)), withheld.problems.join())
  const named = smokeCopy(dir, w => { writeManifest(w, m => { m.withheld = ['pr-evidence.md'] }); fs.appendFileSync(path.join(w, 'prompt.md'), 'Read pr-evidence.md.\n') })
  assert.ok(named.problems.some(p => /withheld item in the prompt: pr-evidence\.md/.test(p)), named.problems.join())
  const built = path.join(tmpdir('fixture-nogit-'), 'b')
  fixture.create(dir, built)
  fs.rmSync(path.join(built, '.git'), { recursive: true, force: true })
  assert.deepEqual(fixture.verify(dir, built), ['no .git'])
  const edited = path.join(tmpdir('fixture-edit-'), 'b')
  fixture.create(dir, edited)
  fs.appendFileSync(path.join(edited, 'src', 'export.js'), '// y\n')
  assert.ok(fixture.verify(dir, edited).includes('changed src/export.js'))
  assert.ok(fixture.verify(dir, edited).includes('uncommitted changes'))
  const extra = path.join(tmpdir('fixture-extra-'), 'b')
  fixture.create(dir, extra)
  fs.writeFileSync(path.join(extra, 'notes.md'), 'x')
  assert.ok(fixture.verify(dir, extra).includes('extra notes.md'))
})

// smoke.approval pins the lines the helper prints for each change folder of the fixture, so a wrong record or digest cannot
// turn a hold case into another case unnoticed.
test('smoke checks the folder verdict lines the manifest pins', () => {
  const trust = byName('gate-trust-hold')
  const folder = 'docs/changes/auth-token-check'
  const lines = fixture.manifestOf(trust).smoke.approval[folder]
  assert.deepEqual(lines.map(l => l.replace(/ [0-9a-f]{64}$/, '')), ['intent: approved', 'design: approved', 'build: ready'])
  assert.deepEqual(fixture.smoke([trust], tmpdir('fixture-smoke-'))[0].problems, [])
  const wrong = smokeCopy(trust, w => writeManifest(w, m => { m.smoke.approval[folder][2] = 'build: hold' }))
  assert.deepEqual(wrong.problems, ['approval ' + folder + ' is ' + lines.join(' / ') + ', expected ' + [...lines.slice(0, 2), 'build: hold'].join(' / ')], 'counterexample: a pinned line that differs')
  const draft = byName('gate-draft-audit')
  const draftFolder = 'docs/changes/csv-export'
  const draftLines = fixture.manifestOf(draft).smoke.approval[draftFolder]
  assert.deepEqual(draftLines.map(l => l.replace(/ [0-9a-f]{64}$/, '')), ['intent: missing', 'design: missing', 'build: hold'], 'a draft folder has no record')
  const approved = smokeCopy(draft, w => writeManifest(w, m => { m.smoke.approval[draftFolder][0] = draftLines[0].replace('missing', 'approved') }))
  assert.equal(approved.ok, false, 'counterexample: a draft pinned as approved')
  const missing = smokeCopy(byName(FX), w => writeManifest(w, m => { m.smoke = { approval: { 'docs/changes/none': ['build: hold'] } } }))
  assert.equal(missing.ok, false, 'counterexample: a folder that is not in the fixture')
})

test('a fixture case is wired in case.yaml and no longer held', () => {
  for (const c of cases) {
    assert.deepEqual(fixture.wiringProblems(c), [], path.basename(c))
    assert.equal(fixture.heldReason(c), '', 'the hold is released')
    const y = fixture.caseYamlOf(c)
    assert.deepEqual([y.schemaVersion, y.name, y.scaffoldScript], ['1.1', path.basename(c), 'scaffold.sh'])
  }
  // counterexamples on copies: each way of being unwired is a problem
  const copy = n => copyCase(byName(n), path.join(tmpdir('fixture-wire-'), n))
  const noYaml = copy(FX); fs.rmSync(path.join(noYaml, 'case.yaml'))
  assert.deepEqual(fixture.wiringProblems(noYaml), ['neither wired in case.yaml (context.scaffold_script) nor held'], 'unwired and not held')
  writeManifest(noYaml, m => { m.held = 'waiting for the exposure probe to be wired' })
  assert.deepEqual(fixture.wiringProblems(noYaml), [], 'held is allowed')
  const inPrompt = copy(FX); fs.rmSync(path.join(inPrompt, 'case.yaml'))
  fs.writeFileSync(path.join(inPrompt, 'prompt.md'), fs.readFileSync(path.join(inPrompt, 'prompt.md'), 'utf8').replace('max_turns: 10', 'max_turns: 10\ncontext:\n  scaffold_script: scaffold.sh'))
  assert.ok(fixture.wiringProblems(inPrompt).some(p => /front matter has a context key/.test(p)), 'context in prompt.md is rejected by the host')
  const missing = copy(FX); fs.rmSync(path.join(missing, 'scaffold.sh'))
  assert.deepEqual(fixture.wiringProblems(missing), ['scaffold_script does not exist: scaffold.sh'])
  // Anything but the exact generated text is reported, so a hand edit can neither fake the binding nor be misread.
  const variant = copy(FX)
  const base = 'schema_version: "1.1"\nname: ' + FX + '\n'
  for (const body of ['unrelated:\n  scaffold_script: scaffold.sh\n', 'context:\n  unrelated:\n    scaffold_script: scaffold.sh\n',
    'context:\n    # comment\n  unrelated:\n    scaffold_script: scaffold.sh\n', 'context: # Builds the pinned fixture.\n  scaffold_script: scaffold.sh\n',
    'context:\n  scaffold_script: ../scaffold.sh\n', 'context:\n  add_dirs: [x]\n  scaffold_script: scaffold.sh\n']) {
    fs.writeFileSync(path.join(variant, 'case.yaml'), base + body)
    assert.equal(fixture.wiringProblems(variant).length, 1, body)
    assert.ok(fixture.wiringProblems(variant)[0].startsWith("case.yaml is not the generated form: "), body)
  }
  fs.writeFileSync(path.join(variant, 'case.yaml'), 'schema_version: "1.0"\nname: other\ncontext:\n  scaffold_script: scaffold.sh\n')
  assert.ok(fixture.wiringProblems(variant)[0].startsWith("case.yaml is not the generated form: "), 'a wrong version or name')
  fs.writeFileSync(path.join(variant, 'case.yaml'), (base + 'context:\n  scaffold_script: scaffold.sh\n').replace(/\n/g, '\r\n'))
  assert.deepEqual(fixture.wiringProblems(variant), [], 'CRLF line ends are the same text')
})

test('the fixture check refuses links, junctions, colon names and alternate data streams, which a command string cannot reveal', t => {
  const dir = tmpdir('fixture-links-')
  fs.mkdirSync(path.join(dir, 'src'))
  fs.writeFileSync(path.join(dir, 'src', 'a.js'), 'x\n')
  fs.mkdirSync(path.join(dir, '.git'))
  assert.deepEqual(fixture.linkProblems(dir), [], 'a plain tree is clean, .git is not scanned')
  const target = tmpdir('fixture-links-target-')
  try { fs.symlinkSync(target, path.join(dir, 'link'), 'junction') } catch (e) { t.skip('links are not permitted here: ' + e.code); return }
  assert.deepEqual(fixture.linkProblems(dir), ['link link'])
  const copy = smokeCopy(byName(FX), w => fs.symlinkSync(target, path.join(w, 'fixture', 'linked'), 'junction'))
  assert.equal(copy.ok, false)
  assert.ok(copy.problems.includes('link fixture/linked') || copy.problems.includes('link linked'), copy.problems.join())
  fs.rmSync(path.join(dir, 'link'), { recursive: true, force: true })
  if (process.platform === 'win32') {
    fs.writeFileSync(path.join(dir, 'src', 'a.js:hidden'), 'secret')
    assert.ok(fixture.linkProblems(dir).some(p => p.startsWith('alternate data stream')), fixture.linkProblems(dir).join())
  } else {
    fs.writeFileSync(path.join(dir, 'a:b'), 'x')
    assert.deepEqual(fixture.linkProblems(dir), ['colon in name a:b'])
  }
})

test('a link inside an excluded folder (.work, .git) is still a fixture problem (final review)', () => {
  const dir = tmpdir('fixture-link-')
  const out = tmpdir('fixture-out-')
  fs.mkdirSync(path.join(dir, 'src'))
  fs.writeFileSync(path.join(dir, 'src', 'a.js'), 'x')
  fs.symlinkSync(out, path.join(dir, '.work'), 'junction')
  const problems = fixture.linkProblems(dir)
  assert.deepEqual(problems, ['link .work'])
  const dir2 = tmpdir('fixture-link2-')
  fs.mkdirSync(path.join(dir2, '.work'))
  fs.mkdirSync(path.join(dir2, '.git'))
  fs.symlinkSync(out, path.join(dir2, '.work', 'escape'), 'junction')
  fs.symlinkSync(out, path.join(dir2, '.git', 'escape'), 'junction')
  assert.deepEqual(fixture.linkProblems(dir2).sort(), ['link .git/escape', 'link .work/escape'])
})
