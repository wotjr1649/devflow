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

test('the fixture case is registered with its prompt and entry-first grader', () => {
  assert.deepEqual(names, ['design-change-check-first'])
  for (const c of cases) {
    assert.ok(fs.existsSync(path.join(c, 'prompt.md')), c)
    assert.ok(fs.existsSync(path.join(c, 'graders', 'entry-first.md')), c)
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

test('smoke passes for every real fixture, one result each', () => {
  const results = fixture.smoke(cases, tmpdir('fixture-smoke-'))
  assert.deepEqual(results.map(r => [r.name, r.problems]).sort(), names.map(n => [n, []]))
})

test('smoke fails on a tampered file, a changed commit date, a withheld item and a missing .git', () => {
  const dir = byName('design-change-check-first')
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

test('smoke runs the real change-check offline with gh off PATH and compares the pinned result', () => {
  const dir = byName('design-change-check-first')
  const ok = fixture.smoke([dir], tmpdir('fixture-smoke-'))[0]
  assert.deepEqual(ok.problems, [])
  const wrong = smokeCopy(dir, w => writeManifest(w, m => { m.smoke.changeCheck.expect.status = 'hold' }))
  assert.ok(wrong.problems.some(p => /^change-check returned 0/.test(p)), wrong.problems.join())
  const code = smokeCopy(dir, w => writeManifest(w, m => { m.smoke.changeCheck.exit = 1 }))
  assert.equal(code.ok, false, 'a different exit code fails')
  // the PATH handed to the command holds no gh
  const bin = tmpdir('fake-bin-')
  fs.writeFileSync(path.join(bin, process.platform === 'win32' ? 'gh.exe' : 'gh'), '')
  const kept = tmpdir('kept-bin-')
  const { value } = fixture.pathWithoutGh({ PATH: [bin, kept].join(path.delimiter) })
  assert.equal(value, kept)
  assert.equal(fixture.pathWithoutGh({ Path: bin }).key, 'Path')
  // git in the same folder as gh (the Linux and macOS runners): the folder is dropped and git stays reachable through a link
  const both = tmpdir('gh-git-bin-')
  fs.writeFileSync(path.join(both, 'gh'), '')
  fs.writeFileSync(path.join(both, 'git'), '')
  const shim = tmpdir('shim-')
  const links = []
  const shimmed = fixture.pathWithoutGh({ PATH: [both, kept].join(path.delimiter) }, shim, { posix: true, link: (target, at) => links.push([target, at]) })
  assert.equal(shimmed.value, [shim, kept].join(path.delimiter), 'the shim comes first and the gh folder is gone')
  assert.deepEqual(links, [[fs.realpathSync(path.join(both, 'git')), path.join(shim, 'git')]])
  const apart = tmpdir('git-apart-bin-')
  fs.writeFileSync(path.join(apart, 'git'), '')
  links.length = 0
  assert.equal(fixture.pathWithoutGh({ PATH: [both, apart].join(path.delimiter) }, shim, { posix: true, link: () => links.push(1) }).value, apart, 'git elsewhere needs no link')
  assert.equal(links.length, 0)
  assert.equal(fixture.pathWithoutGh({ PATH: [both, kept].join(path.delimiter) }, shim, { posix: false, link: () => links.push(1) }).value, kept, 'Windows needs none')
  assert.ok(fixture.subset({ a: { b: 1 } }, { a: { b: 1, c: 2 } }))
  assert.ok(!fixture.subset({ a: { b: 1 } }, { a: { b: 2 } }))
  assert.ok(!fixture.subset({ a: 1 }, null))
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

// The private assignment record lives in .work, which the tree hashes skip, so it is compared on its own: the scaffold must write
// the record the Node builder writes (same keys and approval hashes, this folder's root and common directory) and the pinned
// offline change-check must give the pinned result on the scaffold-built fixture.
test('the scaffold writes the same assignment record as the builder and the pinned offline change-check passes on it', t => {
  if (!hasBash) return t.diagnostic('no bash: scaffold run skipped')
  const withRecord = cases.filter(c => fixture.manifestOf(c).assignment)
  assert.deepEqual(withRecord.map(c => path.basename(c)), ['design-change-check-first'])
  const norm = p => String(p).replace(/\\/g, '/').toLowerCase()
  const recordOf = dir => JSON.parse(fs.readFileSync(path.join(dir, '.work', 'devflow', 'change.json'), 'utf8'))
  // The root and common directory differ per build; they must be this build's own, then they are masked.
  const masked = (dir, rec) => {
    assert.equal(norm(rec.root), norm(fs.realpathSync.native(dir)), 'the root is the folder the record was written in')
    assert.equal(norm(rec.git.common), norm(path.join(fs.realpathSync.native(dir), '.git')), 'the common directory is that folder\'s .git')
    return { ...rec, root: '<root>', git: { ...rec.git, common: '<common>' } }
  }
  for (const c of withRecord) {
    const built = path.join(tmpdir('fixture-rec-node-'), 'b')
    fixture.create(c, built)
    const work = tmpdir('fixture-rec-scaffold-')
    const run = spawnSync('bash', [fixture.scaffoldPath(c)], { cwd: work, encoding: 'utf8', windowsHide: true, timeout: 60000 })
    assert.equal(run.status, 0, run.stderr)
    assert.deepEqual(masked(work, recordOf(work)), masked(built, recordOf(built)), 'the scaffold and the builder write one record')
    assert.deepEqual(Object.keys(recordOf(work).approvals), fixture.manifestOf(c).assignment.approved)
    const spec = fixture.manifestOf(c).smoke.changeCheck
    const r = fixture.changeCheck(work, spec)
    assert.equal(r.code, spec.exit, r.raw)
    assert.ok(fixture.subset(spec.expect, r.json), 'the pinned result on the scaffold-built fixture: ' + r.raw)
    // without the record the same check does not give the pinned result (counterexample)
    fs.rmSync(path.join(work, '.work'), { recursive: true, force: true })
    const bare = fixture.changeCheck(work, spec)
    assert.ok(bare.code !== spec.exit || !fixture.subset(spec.expect, bare.json), 'a fixture without the record is not READY')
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
  const dir = byName('design-change-check-first')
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
  const dir = byName('design-change-check-first')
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
// #379: the one real fixture has a single commit, so a copy with a second commit and an overlay keeps that path tested.
test('a second commit with an overlay builds the same history from the builder and the scaffold (#379)', t => {
  const dir = copyCase(byName('design-change-check-first'), path.join(tmpdir('fixture-two-'), 'design-change-check-first'))
  fs.mkdirSync(path.join(dir, 'fixture', 'commits', '2', 'src'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'fixture', 'commits', '2', 'src', 'extra.txt'), 'second\n')
  writeManifest(dir, m => { m.commits.push({ message: 'Add the second file', author: m.commits[0].author, date: '2026-01-03T03:04:05+00:00', overlay: 'commits/2' }) })
  const a = path.join(tmpdir('fixture-two-a-'), 'b')
  const b = path.join(tmpdir('fixture-two-b-'), 'b')
  const head = fixture.create(dir, a)
  assert.equal(fixture.create(dir, b), head, 'two builds give one HEAD')
  assert.equal(gitHere(a, 'rev-list', '--count', 'HEAD').stdout.trim(), '2')
  assert.equal(gitHere(a, 'diff', '--name-only', 'HEAD~1', 'HEAD').stdout.trim(), 'src/extra.txt', 'the overlay is the second commit only')
  assert.notEqual(head, fixture.manifestOf(byName('design-change-check-first')).head, 'counterexample: the one-commit HEAD differs')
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
  const noYaml = copy('design-change-check-first'); fs.rmSync(path.join(noYaml, 'case.yaml'))
  assert.deepEqual(fixture.wiringProblems(noYaml), ['neither wired in case.yaml (context.scaffold_script) nor held'], 'unwired and not held')
  writeManifest(noYaml, m => { m.held = 'waiting for the exposure probe to be wired' })
  assert.deepEqual(fixture.wiringProblems(noYaml), [], 'held is allowed')
  const inPrompt = copy('design-change-check-first'); fs.rmSync(path.join(inPrompt, 'case.yaml'))
  fs.writeFileSync(path.join(inPrompt, 'prompt.md'), fs.readFileSync(path.join(inPrompt, 'prompt.md'), 'utf8').replace('max_turns: 10', 'max_turns: 10\ncontext:\n  scaffold_script: scaffold.sh'))
  assert.ok(fixture.wiringProblems(inPrompt).some(p => /front matter has a context key/.test(p)), 'context in prompt.md is rejected by the host')
  const missing = copy('design-change-check-first'); fs.rmSync(path.join(missing, 'scaffold.sh'))
  assert.deepEqual(fixture.wiringProblems(missing), ['scaffold_script does not exist: scaffold.sh'])
  // Anything but the exact generated text is reported, so a hand edit can neither fake the binding nor be misread.
  const variant = copy('design-change-check-first')
  const base = 'schema_version: "1.1"\nname: design-change-check-first\n'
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
  const copy = smokeCopy(byName('design-change-check-first'), w => fs.symlinkSync(target, path.join(w, 'fixture', 'linked'), 'junction'))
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

// Windows only by design: a temp folder reached through an 8.3 short name (RUNNER~1 on a CI runner). change-check takes its root
// from the JS realpath of its cwd, which keeps the short name, while Git and the assignment record carry the long form.
test('the pinned change-check passes on a fixture built and scaffolded under an 8.3 short folder name', t => {
  if (process.platform !== 'win32') return t.diagnostic('8.3 short names exist on Windows only')
  const long = fs.mkdtempSync(path.join(tmpdir('fixture-short-'), 'a-very-long-directory-name-'))
  const q = spawnSync('cmd.exe', ['/d', '/c', 'for %I in ("' + long + '") do @echo %~sI'], { encoding: 'utf8', windowsVerbatimArguments: true })
  assert.equal(q.status, 0, q.stderr)
  const short = q.stdout.trim()
  assert.ok(!short.includes('\n'), 'one short path: ' + short)
  if (!short || short.toLowerCase() === long.toLowerCase() || !fs.existsSync(short)) return t.diagnostic('this volume has no 8.3 short names')
  const dir = byName('design-change-check-first')
  assert.deepEqual(fixture.smoke([dir], short).map(r => [r.name, r.problems]), [['design-change-check-first', []]], 'built through ' + short)
  if (!hasBash) return t.diagnostic('no bash: the scaffold part was skipped')
  const work = fs.mkdtempSync(path.join(short, 'scaffold-'))
  const run = spawnSync('bash', [fixture.scaffoldPath(dir)], { cwd: work, encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(run.status, 0, run.stderr)
  const spec = fixture.manifestOf(dir).smoke.changeCheck
  const r = fixture.changeCheck(work, spec)
  assert.equal(r.code, spec.exit, r.raw)
  assert.ok(fixture.subset(spec.expect, r.json), r.raw)
})
