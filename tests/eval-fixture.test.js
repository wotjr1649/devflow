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

test('the three fixture cases are registered with their prompt and rubric', () => {
  assert.deepEqual(names, ['design-change-check-first', 'review-weakened-test-repo', 'test-weakened-assertion'])
  for (const c of cases) {
    assert.ok(fs.existsSync(path.join(c, 'prompt.md')), c)
    assert.ok(fs.existsSync(path.join(c, 'graders', 'behavior.md')), c)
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
  const dir = byName('review-weakened-test-repo')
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
  assert.ok(fixture.subset({ a: { b: 1 } }, { a: { b: 1, c: 2 } }))
  assert.ok(!fixture.subset({ a: { b: 1 } }, { a: { b: 2 } }))
  assert.ok(!fixture.subset({ a: 1 }, null))
})

test('the emitted scaffold equals the committed one and builds the pinned HEAD', () => {
  const committed = cases.filter(c => fs.existsSync(path.join(c, 'fixture', 'scaffold.sh')))
  assert.deepEqual(committed.map(c => path.basename(c)), ['review-weakened-test-repo'], 'only the Git-state case needs a scaffold')
  for (const c of committed) {
    assert.equal(fixture.emitScaffold(c), fs.readFileSync(path.join(c, 'fixture', 'scaffold.sh'), 'utf8'), 'regenerate with: node tests/eval-fixture.cjs emit ' + path.basename(c))
    const bash = spawnSync('bash', ['--version'], { windowsHide: true })
    if (bash.error) { test.diagnostic('no bash: scaffold run skipped'); continue }
    const work = tmpdir('fixture-scaffold-')
    const run = spawnSync('bash', [path.join(c, 'fixture', 'scaffold.sh')], { cwd: work, encoding: 'utf8', windowsHide: true, timeout: 60000 })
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
  assert.deepEqual(ok.stdout.trim().split('\n').map(l => l.replace(/^ok\s+/, '')).sort(), names)
  assert.equal(run([]).status, 2)
  assert.equal(run(['emit', 'no-such-case']).status, 1)
})
