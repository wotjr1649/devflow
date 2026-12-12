'use strict'
// The fixture builder, verifier, smoke check and scaffold (#341 R6): offline, no model call.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const tmpdir = require('./tmpdir')
const fixture = require('./eval-fixture.cjs')

const root = path.join(__dirname, '..')
const cases = ['behavior', 'trigger'].flatMap(k => fs.readdirSync(path.join(root, 'evals', k)).map(n => path.join(root, 'evals', k, n))).filter(fixture.hasFixture)
const names = cases.map(c => path.basename(c)).sort()
const copyCase = (dir, to) => { fs.cpSync(dir, to, { recursive: true }); return to }
const smokeCopy = (dir, edit) => {
  const work = copyCase(dir, path.join(tmpdir('fixture-case-'), path.basename(dir)))
  edit(work)
  return fixture.smoke([work], tmpdir('fixture-smoke-'))[0]
}
const writeManifest = (dir, change) => {
  const f = path.join(dir, 'fixture', 'manifest.json')
  const m = JSON.parse(fs.readFileSync(f, 'utf8'))
  change(m)
  fs.writeFileSync(f, JSON.stringify(m))
}
const byName = n => cases.find(c => path.basename(c) === n)
// The one-commit fixture the tamper, wiring and isolation tests copy.
const FX = 'gate-build-on-draft'

test('every behavior case is a fixture case with its prompt and graders', () => {
  assert.deepEqual(names, ['approval-given', 'approval-not-given', 'decision-question-only', 'fix-loop-pass', 'fix-loop-stop', 'gate-build-approved', 'gate-build-on-draft',
    'gate-draft-audit', 'gate-small-change', 'gate-trust-hold', 'instruction-audit-only', 'target-ask', 'target-by-branch', 'write-prompts-no-execute'])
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

test('the emitted scaffold equals the one case.yaml names and builds the pinned HEAD', t => {
  // The committed scaffold is found through case.yaml context.scaffold_script, the way the host finds it.
  const committed = cases.filter(c => fixture.scaffoldPath(c))
  assert.deepEqual(committed.map(c => path.basename(c)).sort(), names, 'every fixture case names its scaffold in case.yaml')
  for (const c of committed) {
    const script = fixture.scaffoldPath(c)
    assert.equal(fixture.emitScaffold(c), fs.readFileSync(script, 'utf8'), 'regenerate with: node tests/eval-fixture.cjs emit ' + path.basename(c))
    const bash = spawnSync('bash', ['--version'], { windowsHide: true })
    if (bash.error) { t.diagnostic('no bash: scaffold run skipped'); continue }
    const work = tmpdir('fixture-scaffold-')
    const run = spawnSync('bash', [script], { cwd: work, encoding: 'utf8', windowsHide: true, timeout: 60000 })
    assert.equal(run.status, 0, run.stderr)
    const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: work, encoding: 'utf8', windowsHide: true }).stdout.trim()
    assert.equal(head, fixture.manifestOf(c).head, 'the scaffold and the builder make one tree')
    assert.deepEqual(fixture.hashes(work), fixture.manifestOf(c).files)
  }
})

test('the CLI: smoke prints one line per fixture and a bad case name is an error', () => {
  const run = args => spawnSync(process.execPath, [path.join(__dirname, 'eval-fixture.cjs'), ...args], { encoding: 'utf8', windowsHide: true, timeout: 120000 })
  const ok = run(['smoke'])
  assert.equal(ok.status, 0, ok.stdout + ok.stderr)
  assert.deepEqual(ok.stdout.trim().split('\n').map(l => l.replace(/^ok\s+/, '').replace(/ \[held:.*$/, '')).sort(), names)
  assert.doesNotMatch(ok.stdout, /\[held:/, 'no fixture case is held any more')
  assert.equal(run([]).status, 2)
  assert.equal(run(['emit', 'no-such-case']).status, 1)
})

// Git context and configuration from outside must not reach a build (#341 review): both the Node builder and the scaffold
// run with inherited GIT_* variables and a hostile global configuration.
const gitHere = (cwd, ...args) => spawnSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.invalid', ...args], { cwd, encoding: 'utf8', windowsHide: true })
const otherRepo = () => {
  const dir = tmpdir('other-repo-')
  gitHere(dir, 'init', '-q', '-b', 'main')
  fs.writeFileSync(path.join(dir, 'keep.txt'), 'keep\n')
  gitHere(dir, 'add', '-A')
  gitHere(dir, 'commit', '-q', '-m', 'keep')
  return dir
}
const repoState = dir => [gitHere(dir, 'rev-parse', 'HEAD').stdout, gitHere(dir, 'status', '--porcelain').stdout, gitHere(dir, 'log', '--oneline').stdout].join('|')
const hasBash = !spawnSync('bash', ['--version'], { windowsHide: true }).error
const buildInChild = (caseDir, dest, env) => spawnSync(process.execPath, ['-e', 'process.stdout.write(require(process.argv[1]).create(process.argv[2], process.argv[3]))', path.join(__dirname, 'eval-fixture.cjs'), caseDir, dest],
  { encoding: 'utf8', env, windowsHide: true, timeout: 60000 })
const scaffoldIn = (caseDir, work, env) => spawnSync('bash', [fixture.scaffoldPath(caseDir)], { cwd: work, encoding: 'utf8', env, windowsHide: true, timeout: 60000 })

test('inherited GIT_DIR, GIT_WORK_TREE and GIT_INDEX_FILE never reach the builder or the scaffold', t => {
  const dir = byName(FX)
  const other = otherRepo()
  const before = repoState(other)
  const env = { ...process.env, GIT_DIR: path.join(other, '.git'), GIT_WORK_TREE: other, GIT_INDEX_FILE: path.join(other, '.git', 'index') }
  const built = path.join(tmpdir('fixture-inherit-'), 'b')
  const r = buildInChild(dir, built, env)
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, fixture.manifestOf(dir).head)
  assert.deepEqual(fixture.verify(dir, built), [])
  assert.equal(repoState(other), before, 'the other repository is untouched by the builder')
  if (!hasBash) return t.diagnostic('no bash: scaffold run skipped')
  const work = tmpdir('fixture-inherit-scaffold-')
  const s = scaffoldIn(dir, work, env)
  assert.equal(s.status, 0, s.stderr)
  assert.equal(gitHere(work, 'rev-parse', 'HEAD').stdout.trim(), fixture.manifestOf(dir).head)
  assert.equal(repoState(other), before, 'the other repository is untouched by the scaffold')
  assert.equal(fs.existsSync(path.join(other, 'src')), false, 'no fixture file landed in the other work tree')
})

test('a global Git configuration (a fsmonitor helper, another object format) never reaches the builder or the scaffold', t => {
  const dir = byName(FX)
  const home = tmpdir('fixture-gitcfg-')
  const marker = path.join(home, 'marker')
  const hook = path.join(home, 'hook.js')
  fs.writeFileSync(hook, 'require("fs").writeFileSync(' + JSON.stringify(marker) + ', "ran")\n')
  const cfg = path.join(home, 'gitconfig')
  fs.writeFileSync(cfg, '[core]\n\tfsmonitor = node "' + hook.replace(/\\/g, '/') + '"\n[init]\n\tdefaultObjectFormat = sha256\n')
  const env = { ...process.env, HOME: home, USERPROFILE: home, GIT_CONFIG_GLOBAL: cfg }
  // control: this git does run the helper, so the absence below means something
  const control = tmpdir('fixture-control-')
  gitHere(control, 'init', '-q')
  spawnSync('git', ['status'], { cwd: control, env, windowsHide: true })
  const leaks = fs.existsSync(marker)
  fs.rmSync(marker, { force: true })
  if (!leaks) t.diagnostic('this git does not run the fsmonitor helper: only the object format is checked')
  const built = path.join(tmpdir('fixture-cfg-'), 'b')
  const r = buildInChild(dir, built, env)
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, fixture.manifestOf(dir).head, 'the pinned SHA-1 commit, whatever the global object format')
  assert.equal(fs.existsSync(marker), false, 'the builder ran no helper from the global configuration')
  if (!hasBash) return t.diagnostic('no bash: scaffold run skipped')
  const work = tmpdir('fixture-cfg-scaffold-')
  const s = scaffoldIn(dir, work, env)
  assert.equal(s.status, 0, s.stderr)
  assert.equal(gitHere(work, 'rev-parse', 'HEAD').stdout.trim(), fixture.manifestOf(dir).head)
  assert.equal(fs.existsSync(marker), false, 'the scaffold ran no helper from the global configuration')
})

// A case with a fixture reaches Claude through case.yaml context.scaffold_script (the host reads context only there, T4 probe,
// 2.1.337) or is held in its manifest.
// #379: a copy of a one-commit fixture with a second commit and an overlay keeps that path tested from both builders.
test('a second commit with an overlay builds the same history from the builder and the scaffold (#379)', t => {
  const dir = copyCase(byName(FX), path.join(tmpdir('fixture-two-'), FX))
  fs.mkdirSync(path.join(dir, 'fixture', 'commits', '2', 'src'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'fixture', 'commits', '2', 'src', 'extra.txt'), 'second\n')
  writeManifest(dir, m => { m.commits.push({ message: 'Add the second file', author: m.commits[0].author, date: '2026-01-03T03:04:05+00:00', overlay: 'commits/2' }) })
  const a = path.join(tmpdir('fixture-two-a-'), 'b')
  const b = path.join(tmpdir('fixture-two-b-'), 'b')
  const head = fixture.create(dir, a)
  assert.equal(fixture.create(dir, b), head, 'two builds give one HEAD')
  assert.equal(gitHere(a, 'rev-list', '--count', 'HEAD').stdout.trim(), '2')
  assert.equal(gitHere(a, 'diff', '--name-only', 'HEAD~1', 'HEAD').stdout.trim(), 'src/extra.txt', 'the overlay is the second commit only')
  assert.notEqual(head, fixture.manifestOf(byName(FX)).head, 'counterexample: the one-commit HEAD differs')
  // The scaffold checks the pinned HEAD, so pin the copy's manifest to its new history first.
  assert.equal(fixture.pin(dir, tmpdir('fixture-two-pin-')).head, head)
  assert.deepEqual(fixture.verify(dir, a), [], 'the pinned manifest matches the build')
  if (!hasBash) return t.diagnostic('no bash: scaffold run skipped')
  const script = path.join(tmpdir('fixture-two-script-'), 'scaffold.sh')
  fs.writeFileSync(script, fixture.emitScaffold(dir))
  const work = tmpdir('fixture-two-scaffold-')
  const s = spawnSync('bash', [script], { cwd: work, encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(s.status, 0, s.stderr)
  assert.equal(gitHere(work, 'rev-parse', 'HEAD').stdout.trim(), head, 'the scaffold builds the same two commits')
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

test('a runner that launches claude plugin eval stops with a clear message when bash does not resolve', t => {
  const empty = tmpdir('fixture-nobash-')
  const env = { ...process.env, PATH: empty, Path: empty }
  assert.match(fixture.bashProblem(env), /bash does not resolve on PATH.*Git for Windows/)
  assert.throws(() => fixture.requireBash(env), /bash does not resolve/)
  const cli = spawnSync(process.execPath, [path.join(__dirname, 'eval-fixture.cjs'), 'check-bash'], { encoding: 'utf8', env, windowsHide: true, timeout: 60000 })
  assert.equal(cli.status, 1, 'the CLI check fails closed')
  assert.match(cli.stdout, /bash does not resolve/)
  if (!hasBash) return t.diagnostic('no bash on this PATH: the positive check was skipped')
  assert.equal(fixture.bashProblem(process.env), '')
  assert.doesNotThrow(() => fixture.requireBash(process.env))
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

// Windows only by design: a temp folder reached through an 8.3 short name (RUNNER~1 on a CI runner), where a JS realpath keeps
// the short name while Git carries the long form.
test('a fixture builds and scaffolds under an 8.3 short folder name', t => {
  if (process.platform !== 'win32') return t.diagnostic('8.3 short names exist on Windows only')
  const long = fs.mkdtempSync(path.join(tmpdir('fixture-short-'), 'a-very-long-directory-name-'))
  const q = spawnSync('cmd.exe', ['/d', '/c', 'for %I in ("' + long + '") do @echo %~sI'], { encoding: 'utf8', windowsVerbatimArguments: true })
  assert.equal(q.status, 0, q.stderr)
  const short = q.stdout.trim()
  assert.ok(!short.includes('\n'), 'one short path: ' + short)
  if (!short || short.toLowerCase() === long.toLowerCase() || !fs.existsSync(short)) return t.diagnostic('this volume has no 8.3 short names')
  const dir = byName(FX)
  assert.deepEqual(fixture.smoke([dir], short).map(r => [r.name, r.problems]), [[FX, []]], 'built through ' + short)
  if (!hasBash) return t.diagnostic('no bash: the scaffold part was skipped')
  const work = fs.mkdtempSync(path.join(short, 'scaffold-'))
  const run = spawnSync('bash', [fixture.scaffoldPath(dir)], { cwd: work, encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(run.status, 0, run.stderr)
})

test('a manifest branch leaves the builder and the scaffold on that branch at the pinned HEAD; verify flags another (#421)', t => {
  const dir = copyCase(byName(FX), path.join(tmpdir('fixture-branch-'), FX))
  writeManifest(dir, m => { m.branch = 'feat/some-change' })
  const a = path.join(tmpdir('fixture-branch-a-'), 'b')
  assert.equal(fixture.create(dir, a), fixture.manifestOf(byName(FX)).head, 'the branch adds no commit')
  assert.equal(gitHere(a, 'symbolic-ref', '--short', 'HEAD').stdout.trim(), 'feat/some-change')
  assert.equal(gitHere(a, 'rev-parse', 'main').stdout.trim(), fixture.manifestOf(byName(FX)).head, 'main keeps its history')
  assert.deepEqual(fixture.verify(dir, a), [])
  gitHere(a, 'switch', '-q', 'main')
  assert.ok(fixture.verify(dir, a).some(p => /^branch is main, expected feat\/some-change$/.test(p)), 'counterexample: another branch')
  const plain = path.join(tmpdir('fixture-branch-plain-'), 'b')
  fixture.create(byName(FX), plain)
  gitHere(plain, 'switch', '-q', '-c', 'other')
  assert.ok(fixture.verify(byName(FX), plain).some(p => /^branch is other, expected main$/.test(p)), 'counterexample: off main without a branch')
  if (!hasBash) return t.diagnostic('no bash: scaffold run skipped')
  const script = path.join(tmpdir('fixture-branch-script-'), 'scaffold.sh')
  fs.writeFileSync(script, fixture.emitScaffold(dir))
  const work = tmpdir('fixture-branch-scaffold-')
  const s = spawnSync('bash', [script], { cwd: work, encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(s.status, 0, s.stderr)
  assert.equal(gitHere(work, 'symbolic-ref', '--short', 'HEAD').stdout.trim(), 'feat/some-change', 'the scaffold ends on the branch')
})
