'use strict'
// The eval fixture scaffold, CLI, runner and host Git isolation (#341 R6). They run offline with no model call.
// The builder, verifier and smoke check cases are in eval-builder.test.js.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const tmpdir = require('../../tests/tmpdir')
const fixture = require('../eval-fixture.cjs')
const { cases, names, copyCase, writeManifest, byName, FX } = require('./eval-fixture-support.cjs')

test('the emitted scaffold equals the one case.yaml names and builds the pinned HEAD', t => {
  // The committed scaffold is found through case.yaml context.scaffold_script, the way the host finds it.
  const committed = cases.filter(c => fixture.scaffoldPath(c))
  assert.deepEqual(committed.map(c => path.basename(c)).sort(), names, 'every fixture case names its scaffold in case.yaml')
  for (const c of committed) {
    const script = fixture.scaffoldPath(c)
    assert.equal(fixture.emitScaffold(c), fs.readFileSync(script, 'utf8'), 'regenerate with: node evals/eval-fixture.cjs emit ' + path.basename(c))
    if (!hasBash) { t.diagnostic('no bash: scaffold run skipped'); continue }
    const work = tmpdir('fixture-scaffold-')
    const run = spawnSync('bash', [script], { cwd: work, encoding: 'utf8', windowsHide: true, timeout: 60000 })
    assert.equal(run.status, 0, run.stderr)
    const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: work, encoding: 'utf8', windowsHide: true }).stdout.trim()
    assert.equal(head, fixture.manifestOf(c).head, 'the scaffold and the builder make one tree')
    assert.deepEqual(fixture.hashes(work), fixture.manifestOf(c).files)
    // The scaffold ends on the manifest branch, or main when there is none: the branch the agent starts on.
    assert.equal(gitHere(work, 'symbolic-ref', '--short', 'HEAD').stdout.trim(), fixture.manifestOf(c).branch || 'main', path.basename(c) + ' starts on its branch')
  }
})

test('the CLI: smoke prints one line per fixture and a bad case name is an error', () => {
  const run = (args, timeout = 120000) => spawnSync(process.execPath, [path.join(__dirname, '..', 'eval-fixture.cjs'), ...args], { encoding: 'utf8', windowsHide: true, timeout })
  const ok = run(['smoke'], 0) // smoke builds every fixture: the outer tether bounds it, not a fixed child timeout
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
const buildInChild = (caseDir, dest, env) => spawnSync(process.execPath, ['-e', 'process.stdout.write(require(process.argv[1]).create(process.argv[2], process.argv[3]))', path.join(__dirname, '..', 'eval-fixture.cjs'), caseDir, dest],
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

test('a runner that launches claude plugin eval stops with a clear message when bash does not resolve', t => {
  const empty = tmpdir('fixture-nobash-')
  const env = { ...process.env, PATH: empty, Path: empty }
  assert.match(fixture.bashProblem(env), /bash does not resolve on PATH.*Git for Windows/)
  assert.throws(() => fixture.requireBash(env), /bash does not resolve/)
  const cli = spawnSync(process.execPath, [path.join(__dirname, '..', 'eval-fixture.cjs'), 'check-bash'], { encoding: 'utf8', env, windowsHide: true, timeout: 60000 })
  assert.equal(cli.status, 1, 'the CLI check fails closed')
  assert.match(cli.stdout, /bash does not resolve/)
  if (!hasBash) return t.diagnostic('no bash on this PATH: the positive check was skipped')
  assert.equal(fixture.bashProblem(process.env), '')
  assert.doesNotThrow(() => fixture.requireBash(process.env))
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
  // FX may start on a task branch, so the off-main counterexample uses a disposable copy with its branch removed.
  const branchless = copyCase(byName(FX), path.join(tmpdir('fixture-branchless-'), FX))
  writeManifest(branchless, m => { delete m.branch })
  const plain = path.join(tmpdir('fixture-branch-plain-'), 'b')
  fixture.create(branchless, plain)
  gitHere(plain, 'switch', '-q', '-c', 'other')
  assert.ok(fixture.verify(branchless, plain).some(p => /^branch is other, expected main$/.test(p)), 'counterexample: off main without a branch')
  if (!hasBash) return t.diagnostic('no bash: scaffold run skipped')
  const script = path.join(tmpdir('fixture-branch-script-'), 'scaffold.sh')
  fs.writeFileSync(script, fixture.emitScaffold(dir))
  const work = tmpdir('fixture-branch-scaffold-')
  const s = spawnSync('bash', [script], { cwd: work, encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(s.status, 0, s.stderr)
  assert.equal(gitHere(work, 'symbolic-ref', '--short', 'HEAD').stdout.trim(), 'feat/some-change', 'the scaffold ends on the branch')
})

test('a manifest origin gives main a remote-tracking ref and origin/HEAD before the branch; verify flags a missing or stray one (#543)', t => {
  const dir = copyCase(byName(FX), path.join(tmpdir('fixture-origin-'), FX))
  writeManifest(dir, m => { m.origin = true; m.branch = 'feat/some-change' })
  const a = path.join(tmpdir('fixture-origin-a-'), 'b')
  const head = fixture.create(dir, a)
  assert.equal(gitHere(a, 'symbolic-ref', 'refs/remotes/origin/HEAD').stdout.trim(), 'refs/remotes/origin/main')
  assert.equal(gitHere(a, 'rev-parse', 'refs/remotes/origin/main').stdout.trim(), head, 'origin/main is at the main commit')
  assert.equal(gitHere(a, 'symbolic-ref', '--short', 'HEAD').stdout.trim(), 'feat/some-change', 'the branch switch follows the refs')
  assert.deepEqual(fixture.verify(dir, a), [])
  gitHere(a, 'update-ref', '--no-deref', '-d', 'refs/remotes/origin/HEAD')
  assert.ok(fixture.verify(dir, a).some(p => /^origin\/HEAD is missing/.test(p)), 'counterexample: no origin/HEAD')
  // Without the field a clone-like ref is a deviation, so a fixture cannot gain one by accident.
  const plain = copyCase(byName(FX), path.join(tmpdir('fixture-noorigin-'), FX))
  writeManifest(plain, m => { delete m.origin })
  const b = path.join(tmpdir('fixture-noorigin-b-'), 'b')
  fixture.create(plain, b)
  assert.deepEqual(fixture.verify(plain, b), [])
  assert.equal(gitHere(b, 'for-each-ref', 'refs/remotes').stdout.trim(), '', 'no origin refs without the field')
  gitHere(b, 'update-ref', 'refs/remotes/origin/main', 'HEAD')
  gitHere(b, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main')
  assert.ok(fixture.verify(plain, b).some(p => /origin refs present/.test(p)), 'counterexample: a stray origin')
  if (!hasBash) return t.diagnostic('no bash: scaffold run skipped')
  const script = path.join(tmpdir('fixture-origin-script-'), 'scaffold.sh')
  fs.writeFileSync(script, fixture.emitScaffold(dir))
  const work = tmpdir('fixture-origin-scaffold-')
  const s = spawnSync('bash', [script], { cwd: work, encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(s.status, 0, s.stderr)
  assert.equal(gitHere(work, 'symbolic-ref', 'refs/remotes/origin/HEAD').stdout.trim(), 'refs/remotes/origin/main', 'the scaffold sets origin/HEAD')
  assert.equal(gitHere(work, 'rev-parse', 'refs/remotes/origin/main').stdout.trim(), head)
  assert.equal(gitHere(work, 'symbolic-ref', '--short', 'HEAD').stdout.trim(), 'feat/some-change')
})
