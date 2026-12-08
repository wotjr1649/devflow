'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const tmpdir = require('./tmpdir')
const { main, hashFile } = require('../bin/devflow-state')

function checkInput(root, name) {
  const { sha256, mode } = hashFile(path.join(root, name))
  return { path: name, sha256, mode }
}

function fixture(gitMode = true, folder = tmpdir('change-check-')) {
  const root = fs.realpathSync(folder)
  const branch = 'trial/example'
  const common = path.join(root, '.git')
  const directory = path.join(root, 'docs', 'changes', 'example')
  const recordFile = path.join(root, '.work', 'devflow', 'change.json')
  const contract = path.join(root, 'docs', 'specs', 'shared.md')
  const approval = Object.create(null)
  fs.mkdirSync(directory, { recursive: true })
  fs.mkdirSync(path.dirname(contract), { recursive: true })
  fs.mkdirSync(path.dirname(recordFile), { recursive: true })
  for (const kind of ['intent', 'spec', 'plan']) {
    const target = path.join(directory, kind + '.md')
    fs.writeFileSync(target, kind + '\n')
    approval[kind] = { by: 'operator', sha256: hashFile(target).sha256 }
  }
  fs.writeFileSync(contract, 'shared requirement\n')
  // #334: a conforming project, so only the advice a test sets up appears.
  fs.writeFileSync(path.join(root, 'AGENTS.md'), '# Project\n\n## Language\n\nEnglish.\n')
  fs.writeFileSync(path.join(root, '.devflow.json'), '{}\n')
  const record = { root, id: 'example', git: gitMode ? { branch, common } : null,
    approvals: approval, contracts: [{ path: 'docs/specs/shared.md', sha256: hashFile(contract).sha256 }] }
  const persist = () => fs.writeFileSync(recordFile, JSON.stringify(record))
  persist()
  const env = {
    vars: {},
    run(command, args) {
      assert.equal(command, 'git')
      if (!gitMode) return { code: 128, stderr: 'fatal: not a git repository' }
      const outputs = { '--show-toplevel': root, '--git-common-dir': common, '--absolute-git-dir': common, HEAD: branch }
      assert.ok(Object.hasOwn(outputs, args.at(-1)), 'No network, revision, or write command')
      return { code: 0, stdout: outputs[args.at(-1)] }
    },
  }
  function check(stage, ...args) {
    const result = main(['change-check', stage, ...args], () => assert.fail('No stdin'), env, root)
    return { code: result.code, ...JSON.parse(result.out) }
  }
  record.audit = { by: 'reviewer', verdict: 'READY', binding: check('design').auditBinding }
  persist()
  return { root, record, directory, contract, persist, check, env }
}

for (const withGit of [false, true]) {
  test(`verification-only report through the CLI in ${withGit ? 'a linked Git worktree' : 'a Git-free project'}`, () => {
    const parent = fs.realpathSync.native(tmpdir('direct-verification-'))
    const project = path.join(parent, 'project')
    const primary = path.join(parent, 'primary')
    function git(cwd, ...args) {
      const result = spawnSync('git', ['-c', 'core.hooksPath=', '-c', 'commit.gpgsign=false',
        '-c', 'user.name=Trial', '-c', 'user.email=trial@example.invalid', ...args],
      { cwd, encoding: 'utf8', timeout: 15000, windowsHide: true })
      assert.equal(result.status, 0, result.stderr || result.error?.message)
      return result.stdout.trim()
    }
    if (withGit) {
      fs.mkdirSync(primary)
      git(primary, 'init', '-q')
      git(primary, 'commit', '-qm', 'Fixture', '--allow-empty')
      git(primary, 'worktree', 'add', '-qb', 'trial/example', project)
      assert.ok(fs.statSync(path.join(project, '.git')).isFile())
    } else fs.mkdirSync(project)

    const f = fixture(withGit, project)
    if (withGit) f.record.git.common = git(f.root, 'rev-parse', '--path-format=absolute', '--git-common-dir')
    const source = path.join(f.root, 'source.cjs')
    const adapter = path.join(f.root, 'verify.cjs')
    const runs = path.join(f.root, 'runs.txt')
    const original = 'module.exports = true\n'
    fs.writeFileSync(source, original)
    fs.writeFileSync(adapter, "require('node:assert/strict').equal(require('./source.cjs'), true)\n" +
      "require('node:fs').appendFileSync('runs.txt', 'ran\\n')\n")
    const verification = { id: 'suite', command: 'node verify.cjs', paths: ['source.cjs', 'verify.cjs', 'docs/specs/shared.md'] }
    f.record.verification = [verification]
    f.record.reviewPaths = ['source.cjs', 'verify.cjs']
    f.persist()

    const env = withGit ? process.env : {
      ...Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toUpperCase() !== 'PATH')),
      PATH: path.join(parent, 'empty-path'),
    }
    if (!withGit) assert.equal(spawnSync('git', ['--version'], { cwd: f.root, env }).error?.code, 'ENOENT')
    const launch = (...args) => spawnSync(process.execPath, args,
      { cwd: f.root, env, encoding: 'utf8', timeout: 15000, windowsHide: true })
    const command = path.join(__dirname, '../bin/devflow-state')
    const reviewAs = (stage, ...extra) => {
      const result = launch(command, 'change-check', stage, 'example', ...extra)
      assert.ok([0, 1].includes(result.status), result.stderr || result.error?.message)
      return { code: result.status, ...JSON.parse(result.status === 0 ? result.stdout : result.stderr) }
    }
    const review = (...extra) => reviewAs('test', ...extra)
    const scoped = () => review('--verification-only')
    const fallback = () => {
      const result = scoped()
      if (result.evidence?.receiptDraft) {
        assert.match(result.next, /invoke the Devflow skill.*Read its Resume stage file \(\.\.\/devflow-resume\/SKILL\.md\).*before running any check/)
        delete result.evidence.receiptDraft
        delete result.next
      }
      assert.deepEqual(result, review(), 'the caller receives the original review or hold result')
      return result
    }
    const start = review()
    if (start.status !== 'ready') {
      const checkout = withGit ? { root: f.root, top: git(f.root, 'rev-parse', '--show-toplevel'),
        branch: git(f.root, 'symbolic-ref', '--quiet', '--short', 'HEAD') } : { root: f.root }
      assert.fail(JSON.stringify({ result: start, checkout }))
    }
    assert.equal(start.evidence.receiptDraft, undefined, 'review does not prepare a receipt')
    assert.equal(start.next, undefined, 'regular review does not receive verification-only guidance')
    const pending = scoped()
    assert.equal(pending.evidence.status, 'unknown')
    assert.match(pending.next, /invoke the Devflow skill.*Read its Resume stage file \(\.\.\/devflow-resume\/SKILL\.md\).*before running any check/)
    const draft = pending.evidence.receiptDraft
    assert.deepEqual(draft, { id: 'example', binding: start.evidence.binding,
      verificationBasis: start.evidence.verification.basis,
      checks: [{ id: verification.id, command: verification.command, node: process.version,
        platform: process.platform, arch: process.arch, inputs: verification.paths.map(name => checkInput(f.root, name)) }] })
    assert.equal(fs.existsSync(runs), false, 'preparing the draft does not execute the check')
    assert.equal(launch('verify.cjs').status, 0)
    const receiptFile = path.join(f.root, start.evidence.path)
    fs.mkdirSync(path.dirname(receiptFile), { recursive: true })
    const receipt = JSON.stringify({ id: 'example', binding: start.evidence.binding,
      verificationBasis: start.evidence.verification.basis,
      checks: [{ id: verification.id, command: verification.command, exitCode: 0,
        node: process.version, platform: process.platform, arch: process.arch,
        inputs: verification.paths.map(name => checkInput(f.root, name)) }] })
    fs.writeFileSync(receiptFile, receipt)
    const assignment = path.join(f.root, '.work', 'devflow', 'change.json')
    const approved = fs.readFileSync(assignment, 'utf8')

    const direct = { code: 0, status: 'reported', id: 'example', stage: 'test', reused: ['suite'], executed: [] }
    assert.deepEqual(scoped(), direct)
    assert.equal(fs.readFileSync(runs, 'utf8'), 'ran\n')
    assert.equal(fs.readFileSync(assignment, 'utf8'), approved)
    assert.equal(fs.readFileSync(receiptFile, 'utf8'), receipt)

    fs.appendFileSync(source, '// Changed input\n')
    assert.deepEqual(fallback().evidence.verification.run, ['suite'])
    fs.writeFileSync(source, original)
    fs.unlinkSync(receiptFile)
    const missing = fallback()
    assert.equal(missing.evidence.status, 'unknown')
    assert.deepEqual(missing.evidence.verification.run, ['suite'])
    fs.renameSync(source, source + '.missing')
    const incomplete = scoped()
    assert.equal(incomplete.evidence.receiptDraft, undefined, 'an incomplete input scope cannot prepare evidence')
    assert.equal(incomplete.next, undefined, 'an incomplete input scope does not signal execution')
    fs.renameSync(source + '.missing', source)
    fs.writeFileSync(receiptFile, receipt)
    fs.appendFileSync(f.contract, '\nUnapproved contract\n')
    assert.match(fallback().reason, /contract changed/)
    fs.writeFileSync(f.contract, 'shared requirement\n')
    const heldReview = (reason, expected = { reuse: ['suite'], run: [] }) => {
      const inspection = review()
      assert.equal(inspection.status, 'ready')
      assert.equal(inspection.verificationHold, reason)
      assert.match(inspection.next, /^verificationHold blocks verification-only reuse and runs: report it and run or reuse no checks\./)
      assert.equal(inspection.verificationAction, undefined)
      assert.equal(inspection.evidence.review.status, 'unknown')
      assert.deepEqual(inspection.evidence.verification.reuse, expected.reuse)
      assert.deepEqual(inspection.evidence.verification.run, expected.run)
    }
    f.record.audit.verdict = 'HOLD'
    f.persist()
    assert.equal(scoped().reason, 'independent document audit HOLD')
    heldReview('independent document audit HOLD')
    fs.appendFileSync(source, '// Changed input under audit HOLD\n')
    heldReview('independent document audit HOLD', { reuse: [], run: ['suite'] })
    fs.writeFileSync(source, original)
    f.record.audit.verdict = 'READY'
    f.record.revision = 'spec'
    f.persist()
    assert.equal(scoped().reason, 'document revision is still open')
    heldReview('document revision is still open')
    delete f.record.revision
    f.record.auditRequired = true
    f.persist()
    const plan = launch(command, 'change-check', 'design', 'example')
    assert.equal(plan.status, 0, plan.stderr)
    const currentAudit = { ...f.record.audit, binding: JSON.parse(plan.stdout).auditBinding }
    f.record.audit = currentAudit
    f.persist()
    assert.deepEqual(scoped(), direct)
    const expectedReason = 'missing or stale independent document audit'
    for (const audit of [undefined, { ...currentAudit, binding: '0'.repeat(64) }]) {
      f.record.audit = audit
      f.persist()
      assert.deepEqual(scoped(), { code: 1, status: 'hold', stage: 'test', reason: expectedReason })
      const build = launch(command, 'change-check', 'build', 'example')
      assert.equal(build.status, 1)
      assert.equal(JSON.parse(build.stderr).reason, expectedReason)
      heldReview(expectedReason)
    }
    f.record.audit = currentAudit
    f.persist()
    assert.deepEqual(scoped(), direct)
    assert.equal(fs.readFileSync(receiptFile, 'utf8'), receipt)

    const normal = review()
    assert.equal(normal.status, 'ready', 'a wider request uses the regular review command')
    assert.equal(normal.verificationHold, undefined)
    assert.equal(normal.evidence.review.status, 'unknown', 'test reuse does not settle independent review')
    assert.ok(normal.evidence.reviewBinding)
    assert.match(normal.next, /requested rerun/)
    assert.deepEqual(normal.evidence.verification.reuse, ['suite'])
    assert.equal(fs.readFileSync(runs, 'utf8'), 'ran\n', 'report and all fallbacks are read-only')
    assert.equal(launch('verify.cjs').status, 0, 'an explicitly requested rerun can use the original command')
    assert.equal(fs.readFileSync(runs, 'utf8'), 'ran\nran\n')
    for (const args of [['test', '--verification-only'], ['build', 'example', '--verification-only'],
      ['test', 'example', '--verification-only', '--verification-only']]) {
      assert.equal(launch(command, 'change-check', ...args).status, 2)
    }
    if (withGit) assert.equal(git(primary, 'status', '--short'), '')
  })
}

test('document HOLD overrides plan approval and only a current independent READY opens build', () => {
  const f = fixture()
  f.record.auditRequired = true
  f.persist()
  f.record.audit.binding = f.check('design').auditBinding
  f.record.audit.verdict = 'HOLD'
  f.persist()
  assert.match(f.check('build').reason, /document audit HOLD/)
  assert.equal(f.check('build').status, 'hold', 'status uses build and reports the hold')
  assert.equal(f.check('build').code, 1)
  assert.equal(f.check('design').auditBinding, f.record.audit.binding)
  delete f.record.audit
  f.persist()
  assert.match(f.check('build').reason, /missing or stale independent document audit/)
  const binding = f.check('design').auditBinding
  const spec = path.join(f.directory, 'spec.md')
  fs.appendFileSync(spec, 'updated specification\n')
  f.record.approvals.spec.sha256 = hashFile(spec).sha256
  f.record.audit = { by: 'reviewer', verdict: 'READY', binding }
  f.persist()
  assert.match(f.check('build').reason, /missing or stale independent document audit/)
  for (const [file, update] of [
    [path.join(f.directory, 'intent.md'), sha256 => { f.record.approvals.intent.sha256 = sha256 }],
    [path.join(f.directory, 'plan.md'), sha256 => { f.record.approvals.plan.sha256 = sha256 }],
    [f.contract, sha256 => { f.record.contracts[0].sha256 = sha256 }],
  ]) {
    f.record.audit.binding = f.check('design').auditBinding
    f.persist()
    assert.equal(f.check('build').status, 'ready')
    fs.appendFileSync(file, 'changed after audit\n')
    update(hashFile(file).sha256)
    f.persist()
    assert.match(f.check('build').reason, /missing or stale independent document audit/)
  }
  f.record.audit.binding = f.check('design').auditBinding
  f.persist()
  assert.equal(f.check('build').status, 'ready')
})

test('a single document revision is open at plan and gates build and review', () => {
  const f = fixture(false)
  for (const revision of ['intent', 'spec', 'plan']) {
    f.record.revision = revision
    f.persist()
    assert.equal(f.check('design').status, 'ready', revision + ' revision is allowed at plan')
    assert.match(f.check('build').reason, /revision is still open/)
  }
  f.record.revision = 'spec'
  f.persist()
  f.record.contracts = []
  delete f.record.audit
  delete f.record.revision
  f.persist()
  assert.equal(f.check('build').status, 'ready', 'simple non-contract assignment can use the existing approvals')
})

test('an explicit audit requirement applies without contracts and is bound to the reviewed plan', () => {
  const f = fixture(false)
  f.record.contracts = []
  f.persist()
  const old = f.check('design').auditBinding
  f.record.auditRequired = true
  f.record.audit.binding = old
  f.persist()
  assert.match(f.check('build').reason, /missing or stale independent document audit/)
  f.record.audit.binding = f.check('design').auditBinding
  assert.notEqual(f.record.audit.binding, old)
  f.persist()
  assert.equal(f.check('build').status, 'ready')
  f.record.auditRequired = 'true'
  f.persist()
  assert.match(f.check('build').reason, /invalid audit requirement/)
})

test('a recorded HOLD blocks build without contracts or an audit requirement', () => {
  const f = fixture()
  f.record.contracts = []
  delete f.record.auditRequired
  f.persist()
  f.record.audit = { by: 'reviewer', verdict: 'HOLD', binding: f.check('design').auditBinding }
  f.persist()
  assert.match(f.check('build').reason, /document audit HOLD/)
  const review = f.check('test')
  assert.match(review.verificationHold, /document audit HOLD/)
  assert.match(review.next, /run or reuse no checks/)
})

test('a local assignment returns its own paths and the required next read without tying approval to HEAD', () => {
  const f = fixture()
  const result = f.check('build')
  assert.equal(result.status, 'ready')
  assert.match(result.next, /read \.\.\/devflow-resume\/SKILL\.md from its folder before opening any returned work record or editing/)
  assert.match(result.next, /For status, report this result without opening records, rerunning checks or running anything else\.$/)
  assert.match(f.check('design').next, /read \.\.\/devflow-design\/SKILL\.md from its folder before opening any returned work record\. Read the file in a separate call\./)
  assert.equal(result.artifacts.plan, 'docs/changes/example/plan.md')
  assert.deepEqual(result.contracts, ['docs/specs/shared.md'])
  assert.equal(f.check('build','other-change').status, 'hold')
  f.record.git.branch = 'trial/other'
  f.persist()
  assert.match(f.check('build').reason, /repository or branch changed/)
})

test('finding history counts unique failed attempts across status checks and holds pending or conflicting results', () => {
  for (const gitMode of [true, false]) {
    const f = fixture(gitMode)
    const planSha256 = f.record.approvals.plan.sha256
    const failed = { id: 'retry-1', exitCode: 1, planSha256 }
    const pending = { id: 'timeout-2', exitCode: null, planSha256 }
    f.record.finding = { id: 'r-17', attempts: [failed, { ...failed }] }
    f.persist()
    assert.deepEqual(f.check('build').finding, { id: 'r-17', failedAttempts: 1, pending: [] })
    assert.equal(f.check('build').status, 'ready')
    f.record.finding.attempts.push(pending)
    f.persist()
    assert.equal(f.check('build').status, 'hold')
    assert.deepEqual(f.check('build').finding, { id: 'r-17', failedAttempts: 1, pending: ['timeout-2'] })
    assert.match(f.check('build').reason, /unresolved finding attempt/)
    f.record.finding.attempts.push({ ...pending, exitCode: 1 }, { ...pending })
    f.persist()
    assert.deepEqual(f.check('build').finding, { id: 'r-17', failedAttempts: 2, pending: [] })
    assert.match(f.check('build').reason, /two failed finding attempts/)
    assert.equal(f.check('build').status, 'hold')
    assert.equal(f.check('design').status, 'ready')
    f.record.finding.attempts.push({ ...pending, exitCode: 0 })
    f.persist()
    assert.match(f.check('build').reason, /conflicting finding attempt/)
    delete f.record.finding.attempts
    f.persist()
    assert.match(f.check('build').reason, /invalid finding history/)
  }
})

test('only an explicit finding reopen with a newly approved approach resets the active count', () => {
  const f = fixture(false)
  const planSha256 = f.record.approvals.plan.sha256
  f.record.finding = { id: 'r-17', attempts: [
    { id: 'one', exitCode: 1, planSha256 }, { id: 'two', exitCode: 1, planSha256 },
  ] }
  f.persist()
  f.record.finding.reopen = { after: 'two', planSha256 }
  f.persist()
  assert.match(f.check('build').reason, /invalid finding reopen/)
  const plan = path.join(f.directory, 'plan.md')
  fs.appendFileSync(plan, 'approved new approach\n')
  const newHash = hashFile(plan).sha256
  f.record.approvals.plan.sha256 = newHash
  f.record.audit.binding = f.check('design').auditBinding
  delete f.record.finding.reopen
  f.persist()
  assert.match(f.check('build').reason, /two failed finding attempts/)
  f.record.finding.reopen = { after: 'two', planSha256: newHash }
  f.persist()
  assert.deepEqual(f.check('build').finding, { id: 'r-17', failedAttempts: 0, pending: [] })
  assert.equal(f.check('build').status, 'ready')
  f.record.finding.attempts.push({ id: 'new-1', exitCode: 1, planSha256: newHash })
  f.persist()
  assert.equal(f.check('build').finding.failedAttempts, 1)
})

test('build status classifies missing, current and stale handoff evidence without running the checks', () => {
  const f = fixture()
  const relative = 'artifacts/handoff/example.json'
  const unknown = f.check('build').evidence
  assert.deepEqual(unknown, { path: relative, binding: unknown.binding, status: 'unknown' })
  assert.match(unknown.binding, /^[0-9a-f]{64}$/)
  assert.equal(f.check('design').evidence, undefined)
  const files = ['src/code.js', 'tests/check.js']
  const inputs = files.map(name => {
    const target = path.join(f.root, name)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, name + '\n')
    return checkInput(f.root, name)
  })
  const check = (id, values) => ({
    id, command: 'node --test ' + id, exitCode: 0, node: process.version,
    platform: process.platform, arch: process.arch, inputs: values,
  })
  f.record.reviewPaths = ['src/', 'tests/']
  f.persist()
  const { reviewBinding } = f.check('test').evidence
  assert.match(reviewBinding, /^[0-9a-f]{64}$/)
  const receipt = {
    id: 'example', binding: unknown.binding,
    checks: [check('code', [inputs[0]]), check('tests', [inputs[1]])],
    review: { binding: reviewBinding, verdict: 'no-findings', inputs },
  }
  const file = path.join(f.root, relative)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const save = () => fs.writeFileSync(file, JSON.stringify(receipt))
  save()
  const current = f.check('build').evidence
  assert.equal(current.status, 'recorded')
  assert.deepEqual(current.checks.map(entry => [entry.status, entry.exitCode]), [['current', 0], ['current', 0]])
  assert.deepEqual(current.review, { status: 'current', verdict: 'no-findings' })

  fs.appendFileSync(path.join(f.root, files[0]), 'changed\n')
  const selective = f.check('build').evidence
  assert.deepEqual(selective.checks.map(entry => entry.status), ['stale', 'current'])
  assert.deepEqual(selective.review, { status: 'stale' })
  receipt.checks[1].node = 'other'
  save()
  assert.equal(f.check('build').evidence.checks[1].status, 'stale')
  receipt.checks[1].inputs[0].path = '../outside'
  save()
  assert.equal(f.check('build').evidence.checks[1].status, 'unknown')
  const spec = path.join(f.directory, 'spec.md')
  fs.appendFileSync(spec, 'updated design\n')
  f.record.approvals.spec.sha256 = hashFile(spec).sha256
  f.record.audit.binding = f.check('design').auditBinding
  f.persist()
  const reapproved = f.check('build').evidence
  assert.equal(reapproved.status, 'stale')
  assert.notEqual(reapproved.binding, unknown.binding)
  receipt.binding = reapproved.binding
  save()
  assert.equal(f.check('build').evidence?.status, 'recorded', JSON.stringify(f.check('build')))
  fs.appendFileSync(f.contract, 'updated contract\n')
  f.record.contracts[0].sha256 = hashFile(f.contract).sha256
  f.persist()
  f.record.audit.binding = f.check('design').auditBinding
  f.persist()
  const contractChanged = f.check('build').evidence ?? assert.fail(JSON.stringify(f.check('build')))
  assert.equal(contractChanged.status, 'stale')
  assert.notEqual(contractChanged.binding, reapproved.binding)
  receipt.id = 'different-assignment'
  save()
  assert.deepEqual(f.check('build').evidence, { ...contractChanged, status: 'unknown' })
})

test('review evidence covers its declared file set independently of verification reuse', t => {
  for (const gitMode of [true, false]) {
    const f = fixture(gitMode)
    const source = 'src/code.js'
    const check = 'tests/check.js'
    const write = (file, content) => {
      const target = path.join(f.root, file)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.writeFileSync(target, content)
    }
    write(source, 'source\n')
    write(check, 'check\n')
    f.record.verification = [{ id: 'suite', command: 'node --test tests/check.js', paths: ['tests/'] }]
    f.persist()
    const before = f.check('test').evidence
    const receipt = {
      id: f.record.id,
      binding: before.binding,
      verificationBasis: before.verification.basis,
      checks: [{ id: 'suite', command: f.record.verification[0].command, exitCode: 0, node: process.version,
        platform: process.platform, arch: process.arch, inputs: [checkInput(f.root, check)] }],
      review: { verdict: 'no-findings', inputs: [checkInput(f.root, source), checkInput(f.root, check)] },
    }
    const save = () => write(before.path, JSON.stringify(receipt))
    const decide = () => f.check('test')
    save()
    assert.deepEqual(decide().evidence.review, { status: 'unknown' }, 'old receipts do not prove the file set')
    f.record.reviewPaths = ['src/', check]
    f.persist()
    const { reviewBinding } = decide().evidence
    assert.match(reviewBinding, /^[0-9a-f]{64}$/)
    assert.deepEqual(decide().evidence.review, { status: 'unknown' }, 'declaring a scope does not promote a legacy review')
    receipt.review.binding = reviewBinding
    save()
    const expectReview = (status, verdict) => {
      const result = decide()
      assert.deepEqual(result.evidence.review, verdict ? { status, verdict } : { status }, `${gitMode}: ${status}`)
      assert.deepEqual(result.evidence.verification.reuse, ['suite'])
      assert.deepEqual(result.evidence.verification.run, [])
      assert.match(result.next, /For a verification-only handoff/)
    }
    expectReview('current', 'no-findings')
    write('outside/other.js', 'outside review\n')
    expectReview('current', 'no-findings')
    f.record.reviewPaths.reverse()
    f.persist()
    expectReview('current', 'no-findings')
    write('src/added.js', 'unreviewed file\n')
    expectReview('stale')
    fs.unlinkSync(path.join(f.root, 'src/added.js'))
    fs.renameSync(path.join(f.root, source), path.join(f.root, 'src/moved.js'))
    expectReview('stale')
    fs.unlinkSync(path.join(f.root, 'src/moved.js'))
    expectReview('stale')
    write(source, 'source\n')
    expectReview('current', 'no-findings')
    let injected = false
    const open = fs.openSync
    const mock = t.mock.method(fs, 'openSync', (file, flags, ...args) => {
      if (!injected && file === path.join(f.root, source) && typeof flags === 'number') {
        injected = true
        write('src/during.js', 'added while hashing review inputs\n')
      }
      return open(file, flags, ...args)
    })
    try { expectReview('stale') } finally { mock.mock.restore() }
    assert.equal(injected, true)
    fs.unlinkSync(path.join(f.root, 'src/during.js'))
    injected = false
    const cross = t.mock.method(fs, 'openSync', (file, flags, ...args) => {
      if (!injected && file === path.join(f.root, source) && typeof flags === 'number') {
        injected = true
        write('tests/during.js', 'added while hashing the separate review scope\n')
      }
      return open(file, flags, ...args)
    })
    let result
    try { result = decide() } finally { cross.mock.restore() }
    assert.equal(injected, true)
    assert.deepEqual(result.evidence.review, { status: 'current', verdict: 'no-findings' })
    assert.deepEqual(result.evidence.verification.reuse, [])
    assert.deepEqual(result.evidence.verification.run, ['suite'])
    assert.equal(result.next, undefined, 'review reads must not hide check drift')
    fs.unlinkSync(path.join(f.root, 'tests/during.js'))
    f.record.reviewPaths = [source, check]
    f.persist()
    expectReview('stale')
    f.record.reviewPaths = ['../outside']
    f.persist()
    assert.equal(decide().evidence.reviewBinding, undefined)
    expectReview('unknown')
  }
})

test('plan needs no approvals while build and review hold a stale specification', () => {
  const f = fixture()
  fs.appendFileSync(path.join(f.directory, 'spec.md'), 'modified\n')
  assert.equal(f.check('design').status, 'ready')
  assert.match(f.check('build').reason, /stale spec approval/)
  assert.match(f.check('test').reason, /stale spec approval/)
})

test('assigned review reuses only complete matching successful checks after a contract is reapproved', () => {
  const f = fixture(false)
  const src = 'src/code.js'
  const spec = 'docs/specs/shared.md'
  const suite = 'tests/check.js'
  for (const name of [src, suite]) {
    const target = path.join(f.root, name)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, name)
  }
  f.record.verification = [
    { id: 'http', command: 'node --test tests/*.js', paths: ['src/', 'tests/', spec] },
    { id: 'syntax', command: 'node --check ' + src, paths: [src] },
  ]
  f.persist()
  const before = f.check('test').evidence
  const decide = () => f.check('test').evidence.verification
  assert.deepEqual(before.verification.run, ['http', 'syntax'])
  assert.equal(f.check('test').next, undefined, 'missing evidence cannot finish a handoff')
  assert.equal(f.check('test').verificationAction, undefined, 'missing evidence does not give a reuse shortcut')
  assert.deepEqual(f.check('build').evidence.verification, before.verification)
  const proof = { id: f.record.id, binding: before.binding, verificationBasis: before.verification.basis,
    checks: f.record.verification.map((policy, index) => ({
      id: policy.id, command: policy.command, exitCode: 0, node: process.version, platform: process.platform, arch: process.arch,
      inputs: (index ? [src] : [src, spec, suite]).map(name => checkInput(f.root, name)),
    })) }
  const target = path.join(f.root, before.path)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  const save = () => fs.writeFileSync(target, JSON.stringify(proof))
  save()
  assert.deepEqual(decide().reuse, ['http', 'syntax'])
  assert.match(f.check('test').next, /For a verification-only handoff, report the reused IDs and that no checks ran/)
  assert.match(f.check('test').next, /For independent review, read the Test stage file \(\.\.\/devflow-test\/SKILL\.md beside the devflow skill\) before opening work records or diff/)
  assert.match(f.check('test').next, /wider request, known check-input drift, or requested rerun/)
  fs.writeFileSync(path.join(f.root, 'tests/new.js'), 'another test')
  assert.deepEqual(decide().run, ['http'])
  assert.equal(f.check('test').next, undefined, 'a changed test requires normal routing')
  assert.match(f.check('test').verificationAction, /execute only authorized checks in evidence\.verification\.run/)
  assert.match(f.check('test').verificationAction, /independent review, drift outside declared inputs/)
  fs.unlinkSync(path.join(f.root, 'tests/new.js'))
  assert.deepEqual(decide().run, [])
  proof.checks[0].command += ' --test-only'
  save()
  assert.deepEqual(decide().run, ['http'])
  proof.checks[0].command = f.record.verification[0].command
  proof.checks[0].exitCode = 1
  save()
  assert.deepEqual(decide().run, ['http'])
  assert.deepEqual(f.check('build').evidence.checks[0], {
    id: 'http', command: f.record.verification[0].command, status: 'current', exitCode: 1,
  })
  proof.checks[0].exitCode = 0
  save()
  fs.appendFileSync(f.contract, 'approved requirement')
  assert.match(f.check('test').reason, /contract changed/)
  f.record.contracts[0].sha256 = hashFile(f.contract).sha256
  f.persist()
  assert.equal(f.check('test').evidence.status, 'stale')
  assert.match(f.check('test').next, /^verificationHold blocks verification-only reuse and runs/, 'a stale contract binding requires normal routing')
  assert.deepEqual(decide().run, ['http'])
  assert.deepEqual(decide().reuse, ['syntax'])
  f.record.approvals.intent.by = 'next approver'
  f.persist()
  assert.deepEqual(decide().run, ['http', 'syntax'])
  f.record.verification[0].paths = ['../tests/']
  f.persist()
  assert.deepEqual(decide(), { status: 'invalid' })
})

test('verification rechecks the affected inputs, execution options and environment only', () => {
  const f = fixture(false)
  const names = ['package-lock.json', 'test-config.json', 'lint-config.json']
  for (const name of names) fs.writeFileSync(path.join(f.root, name), '{}\n')
  f.record.verification = [
    { id: 'http', command: 'node --test tests/*.cjs', paths: names.slice(0, 2), environment: ['TZ', 'NODE_OPTIONS'] },
    { id: 'lint', command: 'node validate.cjs', paths: names.slice(2) },
  ]
  f.persist()
  const state = f.check('test').evidence
  const decide = () => f.check('test').evidence.verification
  const receipt = { id: f.record.id, binding: state.binding, verificationBasis: state.verification.basis,
    checks: f.record.verification.map(policy => ({
      id: policy.id, command: policy.command, exitCode: 0, node: process.version, platform: process.platform, arch: process.arch,
      inputs: policy.paths.map(name => checkInput(f.root, name)),
    })) }
  const target = path.join(f.root, state.path)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  const save = () => fs.writeFileSync(target, JSON.stringify(receipt))
  save()
  assert.deepEqual(decide().run, ['http'], 'legacy receipt without a required environment digest must rerun')
  receipt.checks[0].environmentSha256 = state.verification.environments.http
  save()
  assert.deepEqual(decide().reuse, ['http', 'lint'])
  const input = receipt.checks[0].inputs[0]
  const targetInput = path.join(f.root, input.path)
  try {
    fs.chmodSync(targetInput, input.mode & ~0o222)
    const changed = checkInput(f.root, input.path)
    assert.equal(changed.sha256, input.sha256)
    assert.notEqual(changed.mode, input.mode)
    assert.deepEqual(decide().run, ['http'])
    assert.deepEqual(decide().reuse, ['lint'])
    assert.equal(f.check('build').evidence.checks[0].status, 'stale')
  } finally {
    fs.chmodSync(targetInput, input.mode)
  }
  const oldMode = input.mode
  delete input.mode
  save()
  assert.deepEqual(decide().run, ['http'], 'legacy input without a mode cannot authorize reuse')
  assert.deepEqual(decide().reuse, ['lint'])
  assert.equal(f.check('build').evidence.checks[0].status, 'stale')
  input.mode = oldMode
  save()
  assert.deepEqual(decide().reuse, ['http', 'lint'])
  for (const name of names.slice(0, 2)) {
    fs.appendFileSync(path.join(f.root, name), '\n')
    assert.deepEqual(decide().run, ['http'])
    assert.deepEqual(decide().reuse, ['lint'])
    fs.writeFileSync(path.join(f.root, name), '{}\n')
  }
  f.env.vars.NODE_OPTIONS = '--no-warnings'
  assert.deepEqual(decide().run, ['http'])
  assert.equal(JSON.stringify(decide()).includes('--no-warnings'), false)
  for (const stage of ['build', 'test']) {
    const evidence = f.check(stage).evidence
    assert.deepEqual(evidence.verification.run, ['http'], stage)
    assert.deepEqual(evidence.verification.reuse, ['lint'], stage)
    assert.deepEqual(evidence.checks.map(check => [check.status, check.exitCode]), [
      ['stale', undefined], ['current', 0],
    ], stage)
  }
  delete f.env.vars.NODE_OPTIONS
  f.env.vars.TZ = ''
  assert.deepEqual(decide().run, ['http'], 'unset and empty are different inputs')
  delete f.env.vars.TZ
  assert.deepEqual(decide().reuse, ['http', 'lint'])
  f.record.verification[0].command += ' --test-only'
  f.persist()
  assert.deepEqual(decide().run, ['http'])
  assert.equal(f.check('build').evidence.checks[0].status, 'stale')
  f.record.verification[0].environment = ['GITHUB_TOKEN']
  f.persist()
  assert.deepEqual(decide(), { status: 'invalid' })
})

test('review checks publications again before reporting reusable evidence', t => {
  const f = fixture(false)
  const input = path.join(f.root, 'sample.cjs')
  const assignment = path.join(f.root, '.work', 'devflow', 'change.json')
  fs.writeFileSync(input, 'module.exports = true\n')
  f.record.verification = [{ id: 'sample', command: 'node --check sample.cjs', paths: ['sample.cjs'] }]
  f.persist()
  const evidence = f.check('test').evidence
  const receipt = path.join(f.root, evidence.path)
  fs.mkdirSync(path.dirname(receipt), { recursive: true })
  const check = { id: 'sample', command: 'node --check sample.cjs', exitCode: 0, node: process.version,
    platform: process.platform, arch: process.arch, inputs: [checkInput(f.root, 'sample.cjs')] }
  const passed = { id: f.record.id, binding: evidence.binding, verificationBasis: evidence.verification.basis, checks: [check] }
  const open = fs.openSync
  for (const [target, changed, reason] of [
    [assignment, { ...f.record, audit: { verdict: 'HOLD' } }, 'operator assignment changed during verification'],
    [receipt, { ...passed, checks: [{ ...check, exitCode: 1 }] }, 'verification receipt changed during verification'],
    [path.join(f.directory, 'plan.md'), 'modified plan', 'missing or stale plan approval'],
    [f.contract, 'modified contract', 'contract changed: docs/specs/shared.md'],
  ]) {
    for (const direct of [true, false]) {
      f.persist()
      fs.writeFileSync(receipt, JSON.stringify(passed))
      const original = fs.readFileSync(target)
      assert.equal(f.check('test', 'example', '--verification-only').status, 'reported')
      let published = false
      const mock = t.mock.method(fs, 'openSync', (file, flags, ...args) => {
        if (!published && file === input && typeof flags === 'number') {
          fs.writeFileSync(target + '.new', JSON.stringify(changed))
          fs.renameSync(target + '.new', target)
          published = true
        }
        return open(file, flags, ...args)
      })
      let result
      try { result = f.check('test', 'example', ...(direct ? ['--verification-only'] : [])) } finally {
        mock.mock.restore()
        fs.writeFileSync(target, original)
      }
      assert.ok(published)
      if (direct) assert.deepEqual(result, { code: 1, status: 'hold', stage: 'test', reason })
      else {
        assert.equal(result.verificationHold, reason)
        assert.deepEqual(result.evidence, { status: 'unknown' })
        assert.match(result.next, /^verificationHold blocks verification-only reuse and runs/)
        assert.equal(result.verificationAction, undefined)
      }
    }
  }
})

test('an input that changes while checking evidence moves its check back to run', t => {
  const f = fixture(false)
  const names = ['changed.js', 'unchanged.js']
  const original = 'const value = 1;\n'
  for (const name of names) fs.writeFileSync(path.join(f.root, name), original)
  f.record.verification = names.map(name => ({
    id: path.basename(name, '.js'), command: 'node --check ' + name, paths: [name],
  }))
  f.persist()
  const before = f.check('test').evidence
  const receipt = path.join(f.root, before.path)
  fs.mkdirSync(path.dirname(receipt), { recursive: true })
  fs.writeFileSync(receipt, JSON.stringify({
    id: f.record.id, binding: before.binding, verificationBasis: before.verification.basis,
    checks: f.record.verification.map(({ id, command, paths }) => ({
      id, command, exitCode: 0, node: process.version, platform: process.platform, arch: process.arch,
      inputs: paths.map(name => checkInput(f.root, name)),
    })),
  }))
  assert.match(f.check('test').next, /For a verification-only handoff/)

  const changed = path.join(f.root, names[0])
  const open = fs.openSync
  for (const stage of ['build', 'test']) {
    fs.writeFileSync(changed, original)
    let reads = 0
    const mock = t.mock.method(fs, 'openSync', (file, flags, ...args) => {
      if (file === changed && typeof flags === 'number' && ++reads === 2) {
        fs.writeFileSync(changed, 'const value = 2;\n')
      }
      return open(file, flags, ...args)
    })
    let result
    try { result = f.check(stage) } finally { mock.mock.restore() }
    assert.equal(reads, 2, stage)
    assert.equal(result.evidence.checks[0].status, 'stale', stage)
    assert.deepEqual(result.evidence.verification.reuse, ['unchanged'], stage)
    assert.deepEqual(result.evidence.verification.run, ['changed'], stage)
    if (stage === 'test') assert.equal(result.next, undefined, 'a stale check cannot finish a handoff')
  }
})

test('a new directory input during evidence checking invalidates only its check', t => {
  const f = fixture(false)
  const src = 'tests/existing.test.cjs'
  const added = path.join(f.root, 'tests/added.test.cjs')
  const stable = 'server.cjs'
  fs.mkdirSync(path.dirname(added))
  for (const name of [src, stable]) fs.writeFileSync(path.join(f.root, name), 'const value = 1;\n')
  f.record.verification = [
    { id: 'suite', command: 'node --test tests/*.test.cjs', paths: ['tests/'] },
    { id: 'syntax', command: 'node --check ' + stable, paths: [stable] },
  ]
  f.persist()
  const before = f.check('test').evidence
  const receipt = path.join(f.root, before.path)
  fs.mkdirSync(path.dirname(receipt), { recursive: true })
  fs.writeFileSync(receipt, JSON.stringify({
    id: f.record.id, binding: before.binding, verificationBasis: before.verification.basis,
    checks: f.record.verification.map(({ id, command }, index) => ({
      id, command, exitCode: 0, node: process.version, platform: process.platform, arch: process.arch,
      inputs: [checkInput(f.root, index ? stable : src)],
    })),
  }))
  assert.match(f.check('test').next, /For a verification-only handoff/)

  const open = fs.openSync
  const input = path.join(f.root, src)
  const checkDuringAddition = (stage, at) => {
    let reads = 0
    const mock = t.mock.method(fs, 'openSync', (file, flags, ...args) => {
      if (file === input && typeof flags === 'number' && ++reads === at) fs.writeFileSync(added, 'new test\n')
      return open(file, flags, ...args)
    })
    let result
    try { result = f.check(stage) } finally { mock.mock.restore() }
    assert.ok(reads >= at)
    assert.deepEqual(result.evidence.verification.reuse, ['syntax'], stage)
    assert.deepEqual(result.evidence.verification.run, ['suite'], stage)
    assert.match(result.evidence.verification.runReasons.suite, /input set changed/)
    fs.unlinkSync(added)
    return result
  }
  for (const stage of ['build', 'test']) {
    const result = checkDuringAddition(stage, 2)
    assert.deepEqual(result.evidence.checks.map(check => check.status), ['stale', 'current'])
    if (stage === 'test') assert.equal(result.next, undefined, 'a late directory entry prevents early completion')
  }

  fs.appendFileSync(f.contract, 'approved unrelated contract change\n')
  f.record.contracts[0].sha256 = hashFile(f.contract).sha256
  f.persist()
  assert.deepEqual(f.check('test').evidence.verification.reuse, ['suite', 'syntax'])
  assert.equal(checkDuringAddition('test', 1).evidence.status, 'stale')
})

test('a malformed receipt cannot authorize reuse and oversized scopes explain reruns', () => {
  const f = fixture(false)
  const p = 'inputs/check.js'
  fs.mkdirSync(path.join(f.root, 'inputs'))
  fs.writeFileSync(path.join(f.root, p), 'check')
  const command = 'node --check inputs/check.js'
  f.record.verification = [{ id: 'syntax', command, paths: ['inputs/'] }]
  f.persist()
  const before = f.check('build').evidence
  const filename = path.join(f.root, before.path)
  fs.mkdirSync(path.dirname(filename), { recursive: true })
  const check = { id: 'syntax', command, exitCode: 0, node: process.version, platform: process.platform, arch: process.arch,
    inputs: [checkInput(f.root, p)] }
  const save = checks => fs.writeFileSync(filename, JSON.stringify({ id: f.record.id, binding: before.binding,
    verificationBasis: before.verification.basis, checks }))
  save([check])
  assert.deepEqual(f.check('build').evidence.verification.reuse, ['syntax'])
  save([check, { id: 'incomplete' }])
  const invalid = f.check('build').evidence
  assert.equal(invalid.status, 'unknown')
  assert.deepEqual(invalid.verification.reuse, [])
  assert.deepEqual(invalid.verification.run, ['syntax'])
  save([{ ...check, inputs: [{ ...check.inputs[0], mode: 0o040755 }] }])
  assert.equal(f.check('build').evidence.status, 'unknown', 'a directory mode is invalid for a file receipt')
  assert.deepEqual(f.check('build').evidence.verification.run, ['syntax'])
  save([check])
  for (let i = 0; i < 32; i++) fs.writeFileSync(path.join(f.root, 'inputs', `${i}.js`), '')
  const oversized = f.check('build').evidence.verification
  assert.deepEqual(oversized.run, ['syntax'])
  assert.match(oversized.runReasons.syntax, /32 files/)
})

test('a linked receipt is refused without losing the required rerun plan', () => {
  const f = fixture(false)
  const name = 'app.js'
  fs.writeFileSync(path.join(f.root, name), 'module.exports = 1\n')
  const command = 'node --check app.js'
  f.record.verification = [{ id: 'syntax', command, paths: [name] }]
  f.persist()
  const before = f.check('build').evidence
  assert.deepEqual(before.verification.run, ['syntax'])
  const backing = tmpdir('linked-receipts-')
  fs.writeFileSync(path.join(backing, 'example.json'), JSON.stringify({ id: f.record.id, binding: before.binding,
    verificationBasis: before.verification.basis, checks: [{ id: 'syntax', command, exitCode: 0,
      node: process.version, platform: process.platform, arch: process.arch, inputs: [checkInput(f.root, name)] }] }))
  const directory = path.dirname(path.join(f.root, before.path))
  fs.mkdirSync(path.dirname(directory), { recursive: true })
  fs.symlinkSync(backing, directory, process.platform === 'win32' ? 'junction' : 'dir')
  for (const stage of ['build', 'test']) {
    assert.deepEqual(f.check(stage).evidence, { status: 'unknown', verification: before.verification }, stage)
  }
})

test('Git-free work confirms its hashes and declared shared contracts', () => {
  const f = fixture(false)
  assert.equal(f.check('test').status, 'ready')
  fs.appendFileSync(f.contract, 'new contract\n')
  assert.match(f.check('build').reason, /contract changed/)
})

test('Git-free assignments work without Git but hold for repository markers and stale approval', () => {
  const parent = tmpdir('change-check-parent-')
  const child = path.join(parent, 'work')
  fs.mkdirSync(child)
  const f = fixture(false, child)
  f.env.run = () => ({ code: 'ENOENT' })
  assert.equal(f.check('build').status, 'ready')
  fs.writeFileSync(path.join(parent, '.git'), 'gitdir: elsewhere')
  assert.match(f.check('build').reason, /Git-free assignment cannot be verified/)
  fs.unlinkSync(path.join(parent, '.git'))
  fs.writeFileSync(path.join(parent, 'HEAD'), 'ref: refs/heads/example')
  fs.mkdirSync(path.join(parent, 'objects'))
  assert.match(f.check('build').reason, /Git-free assignment cannot be verified/)
  fs.unlinkSync(path.join(parent, 'HEAD'))
  f.env.vars.GIT_DIR = 'elsewhere'
  assert.match(f.check('build').reason, /Git-free assignment cannot be verified/)
  delete f.env.vars.GIT_DIR
  fs.appendFileSync(path.join(f.directory, 'spec.md'), 'modified\n')
  assert.match(f.check('build').reason, /stale spec approval/)
})

test('nested stage checks keep the verified root and stop at a nested Git boundary', () => {
  for (const gitMode of [false, true]) {
    const f = fixture(gitMode)
    if (gitMode) fs.mkdirSync(path.join(f.root, '.git'))
    const env = { ...f.env, run(command, args, options) {
      assert.equal(options.cwd, f.root, 'Git identity is checked at the assignment root')
      return f.env.run(command, args)
    } }
    const checkAs = (stage, directory) => {
      const result = main(['change-check', stage, 'example'], () => assert.fail('No stdin'), env, directory)
      return { code: result.code, ...JSON.parse(result.out) }
    }
    const check = directory => checkAs('design', directory)
    const ready = check(f.directory)
    assert.equal(ready.status, 'ready')
    assert.equal(ready.assignmentRoot, path.relative(f.directory, f.root))
    assert.equal(path.resolve(f.directory, ready.assignmentRoot, ready.artifacts.spec), path.join(f.directory, 'spec.md'))
    assert.equal(check(f.root).assignmentRoot, undefined)
    fs.mkdirSync(path.join(f.directory, '.git'))
    assert.match(check(f.directory).reason, /missing or mismatched operator assignment/)
  }
})

test('plan returns an audit binding only when all three documents exist and needs no approvals', () => {
  const f = fixture(false)
  f.record.approvals = {}
  f.persist()
  const intent = path.join(f.directory, 'intent.md')
  const kept = fs.readFileSync(intent)
  fs.unlinkSync(intent)
  const missing = f.check('design')
  assert.equal(missing.status, 'ready')
  assert.equal(missing.auditBinding, undefined)
  assert.equal(missing.intentExists, undefined)
  assert.equal(missing.artifacts.intent, 'docs/changes/example/intent.md')
  fs.writeFileSync(intent, kept)
  assert.match(f.check('design').auditBinding, /^[0-9a-f]{64}$/)
  fs.writeFileSync(intent, 'draft waiting signal\n')
  assert.notEqual(f.check('design').auditBinding, f.record.audit.binding, 'the binding follows the current documents')
  assert.match(f.check('build').reason, /missing or stale intent approval/)
})

test('start, resume and spellings that are not a stage exit 2 with the plain usage (#331)', () => {
  const f = fixture(false)
  const usage = 'usage: devflow-state change-check <design|build|test> [change-id]'
  // #333: the old spellings plan and review are no longer read as design and test.
  for (const stage of ['start', 'resume', 'Design', 'PLAN', 'verify', 'qa', 'plan', 'review']) {
    const result = main(['change-check', stage, 'example'], () => assert.fail('No stdin'), f.env, f.root)
    assert.equal(result.code, 2, stage)
    assert.equal(result.out, usage, stage)
  }
  const unknown = main(['change-check', 'other', 'example'], () => assert.fail('No stdin'), f.env, f.root)
  assert.deepEqual(unknown, { code: 2, out: usage })
})

test('a plan binding equals the one build accepts after approval', () => {
  const f = fixture(false)
  const binding = f.check('design').auditBinding
  f.record.approvals = {}
  f.record.audit = { by: 'reviewer', verdict: 'READY', binding }
  f.persist()
  assert.match(f.check('build').reason, /missing or stale intent approval/)
  assert.equal(f.check('design').auditBinding, binding, 'unapproved drafts still bind the same documents')
  for (const kind of ['intent', 'spec', 'plan']) {
    f.record.approvals[kind] = { by: 'operator', sha256: hashFile(path.join(f.directory, kind + '.md')).sha256 }
  }
  f.persist()
  assert.equal(f.check('build').status, 'ready')
})

test('declared contracts alone need no audit, but a recorded READY must still match the binding', () => {
  const f = fixture(false)
  assert.equal(f.record.contracts.length, 1)
  delete f.record.audit
  f.persist()
  assert.equal(f.check('build').status, 'ready', 'contracts without auditRequired or audit proceed')
  assert.equal(f.check('test').status, 'ready')
  const before = f.check('design').auditBinding
  fs.appendFileSync(f.contract, 'changed contract\n')
  f.record.contracts[0].sha256 = hashFile(f.contract).sha256
  f.persist()
  assert.notEqual(f.check('design').auditBinding, before, 'contracts stay part of the binding')
  f.record.audit = { by: 'reviewer', verdict: 'READY', binding: before }
  f.persist()
  assert.equal(f.check('build').reason, 'missing or stale independent document audit')
  assert.equal(f.check('design').status, 'ready')
  f.record.audit.binding = f.check('design').auditBinding
  f.persist()
  assert.equal(f.check('build').status, 'ready')
})

test('commit approvals follow in-place revisions and line-ending conversion only', () => {
  const root = fs.realpathSync.native(tmpdir('commit-approval-'))
  function git(...args) {
    const result = spawnSync('git', ['-c', 'core.hooksPath=', '-c', 'commit.gpgsign=false',
      '-c', 'user.name=Trial', '-c', 'user.email=trial@example.invalid', ...args],
    { cwd: root, encoding: 'utf8', timeout: 15000, windowsHide: true })
    assert.equal(result.status, 0, result.stderr || result.error?.message)
    return result.stdout.trim()
  }
  git('init', '-q', '-b', 'trial/example')
  git('config', 'core.autocrlf', 'false')
  git('commit', '-qm', 'Empty', '--allow-empty')
  const empty = git('rev-parse', 'HEAD')
  const directory = path.join(root, 'docs', 'changes', 'example')
  fs.mkdirSync(directory, { recursive: true })
  for (const kind of ['intent', 'spec', 'plan']) fs.writeFileSync(path.join(directory, kind + '.md'), kind + '\n')
  git('add', 'docs')
  git('commit', '-qm', 'Draft')
  const first = git('rev-parse', 'HEAD')
  const record = { root, id: 'example', contracts: [], auditRequired: true,
    git: { branch: 'trial/example', common: git('rev-parse', '--path-format=absolute', '--git-common-dir') },
    approvals: Object.fromEntries(['intent', 'spec', 'plan'].map(kind => [kind, { by: 'operator', commit: first }])) }
  const recordFile = path.join(root, '.work', 'devflow', 'change.json')
  fs.mkdirSync(path.dirname(recordFile), { recursive: true })
  const persist = () => fs.writeFileSync(recordFile, JSON.stringify(record))
  const checkOnce = stage => {
    const result = spawnSync(process.execPath, [path.join(__dirname, '../bin/devflow-state'), 'change-check', stage, 'example'],
      { cwd: root, encoding: 'utf8', timeout: 15000, windowsHide: true })
    assert.ok([0, 1].includes(result.status), result.stderr || result.error?.message)
    return { code: result.status, ...JSON.parse(result.status === 0 ? result.stdout : result.stderr) }
  }
  // The exit code is left out of what the test reads.
  const check = stage => { const { code, ...result } = checkOnce(stage); return result }
  persist()
  record.audit = { by: 'reviewer', verdict: 'READY', binding: check('design').auditBinding }
  persist()
  assert.equal(check('build').status, 'ready')

  const plan = path.join(directory, 'plan.md')
  fs.writeFileSync(plan, 'plan\nrevised in place\n')
  assert.equal(check('build').reason, 'missing or stale plan approval', 'an uncommitted revision is not approved')
  git('add', 'docs')
  git('commit', '-qm', 'Revise plan')
  assert.equal(check('build').reason, 'missing or stale plan approval', 'a later commit is not approved by itself')
  git('replace', first, git('rev-parse', 'HEAD'))
  assert.equal(check('build').reason, 'missing or stale plan approval', 'replacement objects cannot redirect an approval')
  git('replace', '-d', first)
  record.approvals.plan.commit = git('rev-parse', 'HEAD')
  persist()
  assert.equal(check('build').reason, 'missing or stale independent document audit', 'READY stays bound to the reviewed plan')
  record.audit.binding = check('design').auditBinding
  persist()
  assert.equal(check('build').status, 'ready')
  assert.equal(check('test').status, 'ready', 'review compares the unchanged operator record')

  const intent = path.join(directory, 'intent.md')
  git('config', 'core.autocrlf', 'true')
  fs.writeFileSync(intent, 'intent\r\n')
  assert.equal(check('build').status, 'ready', 'line endings converted by Git keep the approved content')
  fs.writeFileSync(intent, 'intent changed\r\n')
  assert.equal(check('build').reason, 'missing or stale intent approval')
  fs.writeFileSync(intent, 'intent\n')
  for (const commit of ['0'.repeat(40), 'HEAD', first.toUpperCase(), first.slice(0, 12), empty, null]) {
    record.approvals.intent.commit = commit
    persist()
    assert.equal(check('build').reason, 'missing or stale intent approval', String(commit))
  }
  record.approvals.intent = { by: 'operator', sha256: hashFile(intent).sha256 }
  persist()
  assert.equal(check('build').status, 'ready', 'sha256 and commit approvals can be mixed')
})

test('audit binding reads CRLF as LF and equals the old formula for LF documents', () => {
  const crypto = require('node:crypto')
  const f = fixture(false)
  const sha = text => crypto.createHash('sha256').update(text).digest('hex')
  const old = () => {
    const h = Object.fromEntries(['intent', 'spec', 'plan'].map(k => [k, sha(fs.readFileSync(path.join(f.directory, k + '.md')))]))
    const contracts = f.record.contracts.map(({ path, sha256 }) => [path, sha256]).sort()
    return sha(JSON.stringify(['document-audit', f.record.id, h.intent, h.spec, h.plan, contracts]))
  }
  assert.equal(f.check('design').auditBinding, old(), 'LF bindings keep the raw sha256 formula')
  assert.equal(f.check('build').status, 'ready')
  const bound = f.check('design').auditBinding
  const intent = path.join(f.directory, 'intent.md')
  fs.writeFileSync(intent, 'intent\r\n')
  assert.equal(f.check('design').auditBinding, bound, 'CRLF bytes keep the binding')
  assert.equal(f.check('design').auditBinding, f.check('design').auditBinding, 'stable for unchanged bytes')
  f.record.approvals.intent.sha256 = hashFile(intent).sha256
  f.persist()
  assert.equal(f.check('build').status, 'ready', 'sha256 approval of CRLF bytes keeps the recorded READY')
  fs.writeFileSync(intent, 'intent changed\r\n')
  f.record.approvals.intent.sha256 = hashFile(intent).sha256
  f.persist()
  assert.equal(f.check('build').reason, 'missing or stale independent document audit')
  const { contentSha256 } = require('../hooks/local-state.js')
  assert.equal(contentSha256(intent, sha('other')), null, 'the binding reads only the approved bytes')
  assert.equal(contentSha256(intent, hashFile(intent).sha256), sha('intent changed\n'))
})

test('a READY bound to LF documents survives Git converting them to CRLF', () => {
  const root = fs.realpathSync.native(tmpdir('crlf-binding-'))
  function git(...args) {
    const result = spawnSync('git', ['-c', 'core.hooksPath=', '-c', 'commit.gpgsign=false',
      '-c', 'user.name=Trial', '-c', 'user.email=trial@example.invalid', ...args],
    { cwd: root, encoding: 'utf8', timeout: 15000, windowsHide: true })
    assert.equal(result.status, 0, result.stderr || result.error?.message)
    return result.stdout.trim()
  }
  git('init', '-q', '-b', 'trial/example')
  git('config', 'core.autocrlf', 'false')
  const directory = path.join(root, 'docs', 'changes', 'example')
  fs.mkdirSync(directory, { recursive: true })
  for (const kind of ['intent', 'spec', 'plan']) fs.writeFileSync(path.join(directory, kind + '.md'), kind + '\n')
  git('add', 'docs')
  git('commit', '-qm', 'Draft')
  const first = git('rev-parse', 'HEAD')
  const record = { root, id: 'example', contracts: [], auditRequired: true,
    git: { branch: 'trial/example', common: git('rev-parse', '--path-format=absolute', '--git-common-dir') },
    approvals: Object.fromEntries(['intent', 'spec', 'plan'].map(kind => [kind, { by: 'operator', commit: first }])) }
  const recordFile = path.join(root, '.work', 'devflow', 'change.json')
  fs.mkdirSync(path.dirname(recordFile), { recursive: true })
  const persist = () => fs.writeFileSync(recordFile, JSON.stringify(record))
  const checkOnce = stage => {
    const result = spawnSync(process.execPath, [path.join(__dirname, '../bin/devflow-state'), 'change-check', stage, 'example'],
      { cwd: root, encoding: 'utf8', timeout: 15000, windowsHide: true })
    assert.ok([0, 1].includes(result.status), result.stderr || result.error?.message)
    return { code: result.status, ...JSON.parse(result.status === 0 ? result.stdout : result.stderr) }
  }
  // The exit code is left out of what the test reads.
  const check = stage => { const { code, ...result } = checkOnce(stage); return result }
  persist()
  record.audit = { by: 'reviewer', verdict: 'READY', binding: check('design').auditBinding }
  persist()
  assert.equal(check('build').status, 'ready')
  git('config', 'core.autocrlf', 'true')
  for (const kind of ['intent', 'spec', 'plan']) fs.writeFileSync(path.join(directory, kind + '.md'), kind + '\r\n')
  assert.equal(check('build').status, 'ready', 'CRLF working copies keep approvals and the READY binding')
  assert.equal(check('test').status, 'ready')
  fs.writeFileSync(path.join(directory, 'spec.md'), 'spec changed\r\n')
  assert.equal(check('build').reason, 'missing or stale spec approval')
})

// The receipt and review bindings, and the finding history, identify an approved document by its content hash.
function crlfReceipt(f, name = 'src.js') {
  const crypto = require('node:crypto')
  const sha = text => crypto.createHash('sha256').update(text).digest('hex')
  fs.writeFileSync(path.join(f.root, name), 'source\n')
  f.record.reviewPaths = [name]
  f.persist()
  const raw = () => ['intent', 'spec', 'plan'].map(kind => [kind, 'operator',
    sha(fs.readFileSync(path.join(f.directory, kind + '.md')))])
  const contracts = f.record.contracts.map(({ path: file, sha256 }) => JSON.stringify([file, sha256])).sort()
  const old = () => {
    const binding = sha(JSON.stringify([raw(), contracts]))
    return { binding, reviewBinding: sha(JSON.stringify(['review', binding, [name]])) }
  }
  return { sha, old, input: () => checkInput(f.root, name) }
}

test('receipt and review bindings read CRLF as LF and equal the old formula for LF documents', () => {
  const f = fixture(false)
  const { sha, old, input } = crlfReceipt(f)
  const start = f.check('test').evidence
  assert.equal(start.binding, old().binding, 'LF bindings keep the raw sha256 formula')
  assert.equal(start.reviewBinding, old().reviewBinding)
  const relative = start.path
  const receipt = { id: 'example', binding: start.binding, checks: [],
    review: { binding: start.reviewBinding, verdict: 'no-findings', inputs: [input()] } }
  fs.mkdirSync(path.dirname(path.join(f.root, relative)), { recursive: true })
  fs.writeFileSync(path.join(f.root, relative), JSON.stringify(receipt))
  const settled = () => f.check('test').evidence
  assert.deepEqual([settled().status, settled().review.status], ['recorded', 'current'])

  const spec = path.join(f.directory, 'spec.md')
  fs.writeFileSync(spec, 'spec\r\n')
  f.record.approvals.spec.sha256 = hashFile(spec).sha256
  f.persist()
  assert.notEqual(f.record.approvals.spec.sha256, sha('spec\n'))
  assert.equal(settled().binding, start.binding, 'CRLF bytes keep the receipt binding')
  assert.equal(settled().reviewBinding, start.reviewBinding, 'CRLF bytes keep the review binding')
  assert.deepEqual([settled().status, settled().review.status], ['recorded', 'current'])

  fs.writeFileSync(spec, 'spec changed\r\n')
  f.record.approvals.spec.sha256 = hashFile(spec).sha256
  f.persist()
  assert.notEqual(settled().binding, start.binding)
  assert.notEqual(settled().reviewBinding, start.reviewBinding)
  assert.deepEqual([settled().status, settled().review?.status], ['stale', undefined])
})

test('a recorded receipt and review survive Git converting approved documents to CRLF', () => {
  const root = fs.realpathSync.native(tmpdir('crlf-receipt-'))
  function git(...args) {
    const result = spawnSync('git', ['-c', 'core.hooksPath=', '-c', 'commit.gpgsign=false',
      '-c', 'user.name=Trial', '-c', 'user.email=trial@example.invalid', ...args],
    { cwd: root, encoding: 'utf8', timeout: 15000, windowsHide: true })
    assert.equal(result.status, 0, result.stderr || result.error?.message)
    return result.stdout.trim()
  }
  git('init', '-q', '-b', 'trial/example')
  git('config', 'core.autocrlf', 'false')
  const directory = path.join(root, 'docs', 'changes', 'example')
  fs.mkdirSync(directory, { recursive: true })
  for (const kind of ['intent', 'spec', 'plan']) fs.writeFileSync(path.join(directory, kind + '.md'), kind + '\n')
  fs.writeFileSync(path.join(root, 'src.js'), 'source\n')
  git('add', 'docs')
  git('commit', '-qm', 'Draft')
  const first = git('rev-parse', 'HEAD')
  const record = { root, id: 'example', contracts: [], reviewPaths: ['src.js'],
    git: { branch: 'trial/example', common: git('rev-parse', '--path-format=absolute', '--git-common-dir') },
    approvals: Object.fromEntries(['intent', 'spec', 'plan'].map(kind => [kind, { by: 'operator', commit: first }])) }
  const recordFile = path.join(root, '.work', 'devflow', 'change.json')
  fs.mkdirSync(path.dirname(recordFile), { recursive: true })
  const persist = () => fs.writeFileSync(recordFile, JSON.stringify(record))
  const checkOnce = stage => {
    const result = spawnSync(process.execPath, [path.join(__dirname, '../bin/devflow-state'), 'change-check', stage, 'example'],
      { cwd: root, encoding: 'utf8', timeout: 15000, windowsHide: true })
    assert.ok([0, 1].includes(result.status), result.stderr || result.error?.message)
    return { code: result.status, ...JSON.parse(result.status === 0 ? result.stdout : result.stderr) }
  }
  // The exit code is left out of what the test reads.
  const check = stage => { const { code, ...result } = checkOnce(stage); return result }
  persist()
  const start = check('test').evidence
  const receiptFile = path.join(root, start.path)
  fs.mkdirSync(path.dirname(receiptFile), { recursive: true })
  fs.writeFileSync(receiptFile, JSON.stringify({ id: 'example', binding: start.binding, checks: [],
    review: { binding: start.reviewBinding, verdict: 'no-findings', inputs: [checkInput(root, 'src.js')] } }))
  const settled = () => check('test').evidence
  assert.deepEqual([settled().status, settled().review.status], ['recorded', 'current'])

  git('config', 'core.autocrlf', 'true')
  for (const kind of ['intent', 'spec', 'plan']) fs.writeFileSync(path.join(directory, kind + '.md'), kind + '\r\n')
  assert.equal(settled().binding, start.binding, 'the commit approval keeps the receipt binding')
  assert.equal(settled().reviewBinding, start.reviewBinding)
  assert.deepEqual([settled().status, settled().review.status], ['recorded', 'current'])
  fs.writeFileSync(path.join(directory, 'spec.md'), 'spec changed\r\n')
  assert.equal(check('test').reason, 'missing or stale spec approval')
})

test('finding history and reopen compare approved plans by content', () => {
  const crypto = require('node:crypto')
  const sha = text => crypto.createHash('sha256').update(text).digest('hex')
  const f = fixture(false)
  const planSha256 = sha('plan\n')
  assert.equal(planSha256, f.record.approvals.plan.sha256)
  f.record.finding = { id: 'r-17', attempts: [
    { id: 'one', exitCode: 1, planSha256 }, { id: 'two', exitCode: 1, planSha256 },
  ] }
  const plan = path.join(f.directory, 'plan.md')
  fs.writeFileSync(plan, 'plan\r\n')
  f.record.approvals.plan.sha256 = hashFile(plan).sha256
  f.persist()
  assert.match(f.check('build').reason, /two failed finding attempts/)
  f.record.finding.reopen = { after: 'two', planSha256 }
  f.persist()
  assert.match(f.check('build').reason, /invalid finding reopen/, 'CRLF conversion is not a new approach')
  fs.writeFileSync(plan, 'plan\r\nnew approach\r\n')
  f.record.approvals.plan.sha256 = hashFile(plan).sha256
  f.record.audit.binding = f.check('design').auditBinding
  f.record.finding.reopen = { after: 'two', planSha256: sha('plan\nnew approach\n') }
  f.persist()
  assert.deepEqual(f.check('build').finding, { id: 'r-17', failedAttempts: 0, pending: [] })
  assert.equal(f.check('build').status, 'ready')
})

test('bytes changing between approval and binding hold', t => {
  const f = fixture(false)
  const plan = path.join(f.directory, 'plan.md')
  const open = fs.openSync
  let changed = false
  const mock = t.mock.method(fs, 'openSync', (file, flags, ...args) => {
    if (!changed && file === f.contract && typeof flags === 'number') {
      changed = true
      fs.writeFileSync(plan, 'plan changed after approval\n')
    }
    return open(file, flags, ...args)
  })
  try { assert.equal(f.check('build').reason, 'approved document changed during check') } finally { mock.mock.restore() }
  assert.ok(changed)
})

test('Git-free assignments cannot use commit approvals', () => {
  const f = fixture(false)
  const calls = []
  const run = f.env.run
  f.env.run = (command, args, options) => { calls.push(args.join(' ')); return run(command, args, options) }
  f.record.approvals.plan = { ...f.record.approvals.plan, commit: 'a'.repeat(40) }
  f.persist()
  assert.equal(f.check('build').reason, 'missing or stale plan approval', 'a commit replaces even a matching sha256')
  assert.ok(!calls.some(call => call.includes('a'.repeat(40))), 'no Git lookup for a Git-free approval')
})

test('a symlinked change directory holds even when the draft is absent', () => {
  const f = fixture(false)
  const other = path.join(f.root, 'elsewhere')
  fs.mkdirSync(other)
  const relocated = path.join(f.root, 'relocated')
  fs.renameSync(f.directory, relocated)
  fs.symlinkSync(other, f.directory, process.platform === 'win32' ? 'junction' : 'dir')
  assert.match(f.check('design').reason, /unsafe change artifact path/)
})

const RETIRED = 'shared finding history is retired; migrate it into finding.attempts (https://github.com/wotjr1649/devflow/blob/f1a7d989ba8d89fd48ac55878d1d66565f4f428e/docs/specs/change-evidence.md#migrating-shared-finding-history)'
const ordinaryEntry = (root, id, name) => ({ id, command: 'node --check ' + name, exitCode: 0, node: process.version,
  platform: process.platform, arch: process.arch, inputs: [checkInput(root, name)] })

test('a retired shared finding holds build and verification-only review, and ordinary review never reports it as a pass', () => {
  const f = fixture()
  fs.writeFileSync(path.join(f.root, 'plain.cjs'), 'module.exports = true\n')
  f.record.verification = [{ id: 'plain', command: 'node --check plain.cjs', paths: ['plain.cjs'] }]
  f.record.finding = { id: 'f-1', attempts: [{ id: 'one', exitCode: 0, planSha256: f.record.approvals.plan.sha256 }] }
  f.persist()
  const { evidence } = f.check('test')
  const receipt = path.join(f.root, evidence.path)
  fs.mkdirSync(path.dirname(receipt), { recursive: true })
  fs.writeFileSync(receipt, JSON.stringify({ id: f.record.id, binding: evidence.binding,
    verificationBasis: evidence.verification.basis, checks: [ordinaryEntry(f.root, 'plain', 'plain.cjs')] }))
  const reported = { code: 0, status: 'reported', id: 'example', stage: 'test', reused: ['plain'], executed: [] }
  for (const shared of [undefined, false]) {
    f.record.finding.shared = shared
    f.persist()
    assert.equal(f.check('build').status, 'ready', `shared: ${shared} is inline history`)
    assert.deepEqual(f.check('test', 'example', '--verification-only'), reported)
  }
  for (const shared of [true, 'yes', 'true', 'false', 1, 0, {}, [], null]) {
    const label = `shared: ${JSON.stringify(shared)}`
    f.record.finding.shared = shared
    f.persist()
    assert.deepEqual(f.check('build'), { code: 1, status: 'hold', stage: 'build', reason: RETIRED }, label)
    assert.deepEqual(f.check('test', 'example', '--verification-only'),
      { code: 1, status: 'hold', stage: 'test', reason: RETIRED }, label)
    const inspection = f.check('test')
    assert.equal(inspection.verificationHold, RETIRED, label)
    assert.match(inspection.next, /^verificationHold blocks verification-only reuse and runs/, label)
    assert.equal(inspection.verificationAction, undefined, label)
    assert.equal(inspection.evidence.status, 'recorded', 'the evidence stays visible under the hold')
    assert.deepEqual(inspection.evidence.verification.reuse, ['plain'], label)
    assert.equal(f.check('design').status, 'ready', label)
  }
})

test('a receipt entry with a reproduction property is never evidence on either path, and ordinary entries stay reusable', () => {
  const f = fixture()
  for (const name of ['plain.cjs', 'legacy.cjs']) fs.writeFileSync(path.join(f.root, name), 'module.exports = true\n')
  const plain = ordinaryEntry(f.root, 'plain', 'plain.cjs')
  const legacy = ordinaryEntry(f.root, 'legacy', 'legacy.cjs')
  const verdicts = [{ binding: 'a'.repeat(64), finding: 'f-1', outcome: 'reproduced' },
    { binding: 'a'.repeat(64), finding: 'f-1', outcome: 'passed' }, null, 'passed', 1, {}]
  f.record.verification = ['plain', 'legacy'].map(id => ({ id, command: `node --check ${id}.cjs`, paths: [`${id}.cjs`] }))
  f.persist()
  const declared = f.check('test').evidence
  const file = path.join(f.root, declared.path)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const save = (checks, basis = declared.verification.basis) => fs.writeFileSync(file, JSON.stringify({
    id: f.record.id, binding: declared.binding, ...(basis ? { verificationBasis: basis } : {}), checks }))

  // A pending ordinary check prepares its draft, and fresh ordinary proof completes the evidence.
  const pending = f.check('test', 'example', '--verification-only')
  assert.deepEqual(pending.evidence.receiptDraft.checks.map(check => check.id), ['plain', 'legacy'])
  save([plain, legacy])
  const reported = { code: 0, status: 'reported', id: 'example', stage: 'test', reused: ['plain', 'legacy'], executed: [] }
  assert.deepEqual(f.check('test', 'example', '--verification-only'), reported)
  assert.deepEqual(f.check('test').evidence.checks.map(check => [check.id, check.status]), [['plain', 'current'], ['legacy', 'current']])

  for (const reproduction of verdicts) {
    const label = `reproduction: ${JSON.stringify(reproduction)}`
    save([plain, { ...legacy, reproduction }])
    const result = f.check('test', 'example', '--verification-only')
    assert.equal(result.status, 'ready', label)
    assert.deepEqual(result.evidence.verification.reuse, ['plain'], label)
    assert.deepEqual(result.evidence.verification.run, ['legacy'], label)
    assert.deepEqual(result.evidence.checks.map(check => check.id), ['plain'], label)
    assert.deepEqual(result.evidence.receiptDraft.checks.map(check => check.id), ['legacy'], 'fresh ordinary proof is prepared')
  }
  save([plain, legacy])
  assert.deepEqual(f.check('test', 'example', '--verification-only'), reported)

  delete f.record.verification
  f.persist()
  for (const reproduction of verdicts) {
    save([plain, { ...legacy, exitCode: 0, reproduction }], null)
    const { evidence } = f.check('build')
    assert.equal(evidence.status, 'recorded')
    assert.deepEqual(evidence.checks, [{ id: 'plain', command: plain.command, status: 'current', exitCode: 0 }],
      `reproduction: ${JSON.stringify(reproduction)}`)
  }
  save([plain, legacy], null)
  assert.deepEqual(f.check('build').evidence.checks.map(check => check.id), ['plain', 'legacy'])
})

test('a migrated inline history keeps its pending, two-failure and reopen rules and ignores leftover runner fields', () => {
  const f = fixture()
  const planSha256 = f.record.approvals.plan.sha256
  f.record.finding = { id: 'f-1', reproduction: { check: 'repro', sha256: 'a'.repeat(64) },
    recovery: { action: 'retry', by: 'operator', reason: 'migrated' },
    attempts: [{ id: 'one', exitCode: 1, planSha256 }, { id: 'two', exitCode: null, planSha256 }] }
  for (const shared of [undefined, false]) {
    f.record.finding.shared = shared
    f.persist()
    assert.deepEqual(f.check('build'), { code: 1, status: 'hold', stage: 'build', reason: 'unresolved finding attempt',
      finding: { id: 'f-1', failedAttempts: 1, pending: ['two'] } })
  }
  f.record.finding.attempts[1].exitCode = 1
  f.persist()
  assert.deepEqual(f.check('build'), { code: 1, status: 'hold', stage: 'build', reason: 'two failed finding attempts; replan or hold',
    finding: { id: 'f-1', failedAttempts: 2, pending: [] } })
  const plan = path.join(f.directory, 'plan.md')
  fs.appendFileSync(plan, 'approved new approach\n')
  f.record.approvals.plan.sha256 = hashFile(plan).sha256
  f.record.audit.binding = f.check('design').auditBinding
  f.record.finding.reopen = { after: 'two', planSha256: f.record.approvals.plan.sha256 }
  f.persist()
  const reopened = f.check('build')
  assert.equal(reopened.status, 'ready')
  assert.deepEqual(reopened.finding, { id: 'f-1', failedAttempts: 0, pending: [] })
})

test('a finding split across assignments holds once the coordinator carries its complete history', () => {
  const first = fixture()
  const second = fixture()
  const failed = (f, id) => ({ id, exitCode: 1, planSha256: f.record.approvals.plan.sha256 })
  first.record.finding = { id: 'f-1', attempts: [failed(first, 'one')] }
  second.record.finding = { id: 'f-1', attempts: [failed(second, 'two')] }
  for (const f of [first, second]) {
    f.persist()
    assert.equal(f.check('build').finding.failedAttempts, 1, 'one failure per assignment alone does not hold')
  }
  second.record.finding.attempts = [failed(second, 'one'), failed(second, 'two')]
  second.persist()
  assert.deepEqual(second.check('build'), { code: 1, status: 'hold', stage: 'build',
    reason: 'two failed finding attempts; replan or hold', finding: { id: 'f-1', failedAttempts: 2, pending: [] } })
})

test('finding-attempt is an unknown command that prints the general usage', () => {
  const f = fixture()
  const general = main(['no-such-command'], () => assert.fail('No stdin'), f.env, f.root)
  assert.equal(general.code, 2)
  assert.match(general.out, /^usage: devflow-state <command>/)
  assert.doesNotMatch(general.out, /finding-attempt/)
  for (const args of [['example', 'one', 'start'], ['example', 'one', 'check'], ['example', 'one', 'recover'], []]) {
    assert.deepEqual(main(['finding-attempt', ...args], () => assert.fail('No stdin'), f.env, f.root), general)
  }
})

// #311, narrowed by #334: the size advice stays; every other text file in the change folder is named whatever its length.
const OTHER_FILES = /^Other text files in docs\/changes\/example\/: (.*?)\. Its documents are intent\.md, spec\.md and plan\.md; progress goes to the Issue state block or \.work\/devflow\/, approvals to the assignment record, evidence to artifacts\/, history to Git and checkpoints, and the closing summary to the PR\.$/
// Entry reads per opened folder, so a bound is checked folder by folder.
function countDirReads() {
  const { opendirSync } = fs
  const reads = new Map()
  fs.opendirSync = function (p, ...rest) {
    const dir = opendirSync.call(this, p, ...rest)
    const key = path.resolve(String(p))
    const readSync = dir.readSync.bind(dir)
    dir.readSync = () => { reads.set(key, (reads.get(key) || 0) + 1); return readSync() }
    return dir
  }
  return { reads, restore: () => { fs.opendirSync = opendirSync } }
}

test('a ready result advises on oversized change documents and other text files without changing holds (#311, #334)', t => {
  const f = fixture()
  assert.equal(f.check('design').advisories, undefined, 'no advice for small documents')
  assert.equal(f.check('build').advisories, undefined)
  const lines = (n, eol = '\n') => Array.from({ length: n }, (_, i) => `- line ${i}`).join(eol) + eol
  // 6250 ASCII tokens; CRLF read as LF (4999, under the budget; 6249 if counted raw); one token per non-ASCII character.
  fs.writeFileSync(path.join(f.directory, 'spec.md'), 'word '.repeat(5000))
  fs.writeFileSync(path.join(f.directory, 'intent.md'), 'abc\r\n'.repeat(4999))
  fs.writeFileSync(path.join(f.directory, 'plan.md'), '가'.repeat(5000))
  fs.writeFileSync(path.join(f.directory, 'status.md'), lines(3))
  fs.writeFileSync(path.join(f.directory, 'notes.txt'), lines(15, '\r\n') + '\r\n\r\n')
  fs.writeFileSync(path.join(f.directory, 'draft.markdown'), 'big')
  fs.writeFileSync(path.join(f.directory, 'diagram.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  fs.mkdirSync(path.join(f.directory, 'notes'))
  fs.writeFileSync(path.join(f.directory, 'notes', 'log.md'), lines(40))
  const outside = path.join(f.root, 'outside.md')
  fs.writeFileSync(outside, lines(40))
  let linked = true
  try { fs.symlinkSync(outside, path.join(f.directory, 'linked.md')) } catch { linked = false }
  const plan = f.check('design')
  assert.equal(plan.status, 'ready')
  assert.equal(plan.advisories.length, 2, JSON.stringify(plan.advisories))
  assert.equal(plan.advisories[0].split('. ')[0],
    'Over the 5000-token budget: docs/changes/example/spec.md (about 6250 tokens), docs/changes/example/plan.md (about 5000 tokens)')
  assert.match(plan.advisories[0], /Before approval, narrow the draft.*docs\/specs\/.*IDs the operator opens/)
  assert.equal(OTHER_FILES.exec(plan.advisories[1])?.[1],
    'docs/changes/example/draft.markdown, docs/changes/example/notes.txt, docs/changes/example/status.md')
  assert.doesNotMatch(plan.advisories.join('\n'), /15 lines|diagram|notes\/|linked/)
  if (!linked) t.diagnostic('symlink not created; link skipping unchecked')
  // A stale approval still holds build exactly as before, with no advice.
  const held = f.check('build')
  assert.equal(held.code, 1)
  assert.equal(held.status, 'hold')
  assert.equal(held.advisories, undefined)
  for (const kind of ['intent', 'spec', 'plan']) f.record.approvals[kind].sha256 = hashFile(path.join(f.directory, kind + '.md')).sha256
  f.record.audit = undefined
  f.persist()
  const build = f.check('build')
  assert.equal(build.code, 0)
  assert.equal(build.status, 'ready')
  assert.deepEqual(build.advisories, plan.advisories)
})

test('advice stays bounded and skips unreadable entries (#311, #334)', () => {
  const f = fixture()
  for (let i = 0; i < 80; i++) fs.writeFileSync(path.join(f.directory, `log-${String(i).padStart(2, '0')}.md`), 'x\n'.repeat(20))
  fs.rmSync(path.join(f.directory, 'intent.md'))
  fs.mkdirSync(path.join(f.directory, 'intent.md'))
  const spy = countDirReads()
  let plan
  try { plan = f.check('design') } finally { spy.restore() }
  assert.equal(spy.reads.get(path.resolve(f.directory)), 65, 'the first 64 entries and one probe for more')
  assert.ok(Math.max(...spy.reads.values()) <= 65, 'no folder is read past 65 entries')
  assert.equal(plan.status, 'ready')
  assert.equal(plan.advisories.length, 1, 'a directory in place of a document gets no size advice')
  const listed = OTHER_FILES.exec(plan.advisories[0])?.[1]
  assert.match(listed, / \(first 64 entries examined\)$/)
  assert.equal(listed.match(/log-\d\d\.md/g).length, 8)
  const more = Number(listed.match(/and (\d+) more/)[1])
  assert.ok(8 + more <= 64, `at most 64 entries examined, got ${8 + more}`)
  assert.ok(plan.advisories[0].length < 900)
})

test('advice reads no other file in the change folder and never changes the result (#311, #334)', () => {
  const f = fixture()
  const big = path.join(f.directory, 'status.md')
  fs.writeFileSync(big, 'x')
  fs.truncateSync(big, 1024 * 1024 + 1)
  fs.writeFileSync(path.join(f.directory, 'image.bin'), Buffer.from('a\n\0'.repeat(40)))
  // Change-document names compare case-insensitively on every platform, so Spec.md is never another text file.
  fs.rmSync(path.join(f.directory, 'spec.md'))
  fs.writeFileSync(path.join(f.directory, 'Spec.md'), 'x\n'.repeat(20))
  fs.writeFileSync(path.join(f.directory, 'denied.md'), 'y\n'.repeat(20))
  const { openSync, readdirSync } = fs
  const opened = []
  fs.openSync = function (p, ...rest) {
    if (path.dirname(path.resolve(String(p))) === path.resolve(f.directory)) opened.push(path.basename(String(p)))
    return openSync.call(this, p, ...rest)
  }
  fs.readdirSync = () => assert.fail('the directory is read entry by entry, not listed whole')
  const spy = countDirReads()
  let plan
  try { plan = f.check('design') } finally { Object.assign(fs, { openSync, readdirSync }); spy.restore() }
  assert.equal(plan.status, 'ready')
  assert.equal(plan.advisories.length, 1, JSON.stringify(plan.advisories))
  assert.equal(OTHER_FILES.exec(plan.advisories[0])?.[1], 'docs/changes/example/denied.md, docs/changes/example/status.md')
  assert.ok(!opened.some(name => ['denied.md', 'status.md', 'image.bin'].includes(name)), `opened: ${opened}`)
  assert.ok(spy.reads.get(path.resolve(f.directory)) >= 6 && spy.reads.get(path.resolve(f.directory)) <= 7)
})

test('a directory of exactly 64 entries is not called truncated (#311)', () => {
  const f = fixture()
  for (let i = 0; i < 61; i++) fs.writeFileSync(path.join(f.directory, `log-${String(i).padStart(2, '0')}.md`), 'x\n'.repeat(20))
  assert.equal(fs.readdirSync(f.directory).length, 64)
  const [advice] = f.check('design').advisories
  assert.match(OTHER_FILES.exec(advice)?.[1], /, and 53 more$/)
})

// #323: a Git-free assignment pins REVIEW.md among its contracts so review holds when the rules that judge it drift.
test('a Git-free assignment without REVIEW.md needs no REVIEW.md contract (#323)', () => {
  const f = fixture(false)
  assert.ok(!fs.existsSync(path.join(f.root, 'REVIEW.md')))
  assert.deepEqual(f.check('test').contracts, ['docs/specs/shared.md'])
  for (const stage of ['design', 'build', 'test']) assert.equal(f.check(stage).status, 'ready', stage)
})

test('a Git-free assignment can declare REVIEW.md as a contract and holds when it changes (#323)', () => {
  const f = fixture(false)
  const review = path.join(f.root, 'REVIEW.md')
  fs.writeFileSync(review, '# Review instructions\n')
  f.record.contracts.push({ path: 'REVIEW.md', sha256: hashFile(review).sha256 })
  f.persist()
  f.record.audit.binding = f.check('design').auditBinding
  f.persist()
  assert.equal(f.check('test').status, 'ready')
  assert.ok(f.check('test').contracts.includes('REVIEW.md'))
  fs.appendFileSync(review, 'Report every nit.\n')
  for (const stage of ['build', 'test']) assert.match(f.check(stage).reason, /contract changed: REVIEW\.md/, stage)
  for (const bad of ['docs/REVIEW.md', 'review.md', 'README.md', './REVIEW.md', '../REVIEW.md']) {
    f.record.contracts = [{ path: bad, sha256: hashFile(review).sha256 }]
    f.persist()
    assert.match(f.check('test').reason, /invalid contract path/, bad)
  }
})

// #334: the project layout advice on ready results.
test('a ready result advises on layout deviations without changing holds (#334)', t => {
  const f = fixture()
  const approvals = f.record.approvals
  f.record.approvals = {}
  f.persist()
  const before = f.check('build')
  assert.equal(before.status, 'hold')
  fs.writeFileSync(path.join(f.root, 'AGENTS.md'), '# Project\n\n## Commands\n')
  fs.rmSync(path.join(f.root, '.devflow.json'))
  for (const dir of ['docs/adr', 'docs/specs/api', 'docs/changes/001-x', 'docs/changes/i3', 'spec', 'changes']) {
    fs.mkdirSync(path.join(f.root, dir), { recursive: true })
  }
  fs.writeFileSync(path.join(f.root, 'SPEC.md'), '# Spec\n')
  assert.deepEqual(f.check('build'), before, 'a hold is unchanged')
  f.record.approvals = approvals
  f.persist()
  const result = f.check('design')
  assert.equal(result.code, 0)
  assert.equal(result.status, 'ready')
  assert.deepEqual(result.advisories, [
    'AGENTS.md has no "## Language" section naming the language of committed documents.',
    'Outside the layout: SPEC.md (docs/specs/), docs/adr/ (docs/design/).',
    'docs/specs/ holds subfolders: docs/specs/api/; keep one flat file per contract.',
    'Not a change ID under docs/changes/: docs/changes/001-x/, docs/changes/i3/; use i<issue>-<slug> for Issue work, <slug> otherwise.',
    'No .devflow.json; the user can create it with devflow-state init, which writes it only when absent.',
  ])
  const all = result.advisories.join('\n')
  assert.doesNotMatch(all, /(?<![\w/])(?:spec|changes)\//, 'root folders are not checked')
  assert.doesNotMatch(all, /docs\/[^/\s]+\.md/, 'no docs/*.md path')

  // Bounds: 64 entries a folder, a large AGENTS.md never opened, a linked folder skipped.
  for (let i = 0; i < 70; i++) fs.mkdirSync(path.join(f.root, 'docs/changes', `${String(i).padStart(3, '0')}-odd`))
  fs.writeFileSync(path.join(f.root, 'AGENTS.md'), '## Language\n' + 'x'.repeat(2 << 20))
  const outside = tmpdir('layout-outside-')
  fs.mkdirSync(path.join(outside, 'api'))
  f.record.contracts = []
  f.persist()
  fs.rmSync(path.join(f.root, 'docs/specs'), { recursive: true })
  fs.symlinkSync(outside, path.join(f.root, 'docs/specs'), 'junction')
  const reads = new Map()
  const opened = []
  const { opendirSync, openSync, readFileSync } = fs
  t.mock.method(fs, 'opendirSync', (p, ...rest) => {
    const dir = opendirSync.call(fs, p, ...rest)
    const readSync = dir.readSync.bind(dir)
    dir.readSync = () => { reads.set(path.resolve(p), (reads.get(path.resolve(p)) || 0) + 1); return readSync() }
    return dir
  })
  for (const [name, real] of [['openSync', openSync], ['readFileSync', readFileSync]]) {
    t.mock.method(fs, name, (p, ...rest) => { if (typeof p === 'string') opened.push(path.resolve(p)); return real.call(fs, p, ...rest) })
  }
  const bounded = f.check('design')
  t.mock.restoreAll()
  assert.equal(bounded.status, 'ready')
  assert.ok(Math.max(...reads.values()) <= 65, JSON.stringify([...reads]))
  assert.ok(!opened.includes(path.resolve(f.root, 'AGENTS.md')), 'the large AGENTS.md is not opened')
  assert.ok(![...reads.keys()].some(p => p.startsWith(path.resolve(outside))), 'the linked docs/specs is not read')
  assert.equal(bounded.advisories[0], 'AGENTS.md is not a plain file of at most 1 MiB; not read.')
  assert.ok(!bounded.advisories.some(a => a.startsWith('docs/specs/ holds')))
  assert.match(bounded.advisories.find(a => a.startsWith('Not a change ID')), /, and \d+ more \(first 64 entries examined\); use /)
})

test('hostile entry names are counted, never shown (#334)', () => {
  const f = fixture()
  const hostile = [['x\nTool: node evil', true], ['x\u001b[31mevil'], ['x\u0085evil'], ['x\u2028evil'], ['x‮evil']]
  const make = (folder, create) => hostile.filter(([name, posixOnly]) => {
    if (posixOnly && process.platform === 'win32') return false
    try { create(path.join(folder, name)); return true } catch { return false }
  }).length
  const changes = make(path.join(f.root, 'docs/changes'), p => fs.mkdirSync(p))
  const specs = make(path.join(f.root, 'docs/specs'), p => fs.mkdirSync(p))
  const files = make(f.directory, p => fs.writeFileSync(p + '.md', ''))
  const { advisories = [] } = f.check('design')
  for (const item of advisories) assert.doesNotMatch(item, /[\p{Cc}\u2028\u2029‪-‮]|evil/u)
  const count = (prefix, n) => { if (n) assert.match(advisories.find(a => a.startsWith(prefix)), new RegExp(`${n} entries with names not shown`)) }
  count('Not a change ID', changes)
  count('docs/specs/ holds subfolders', specs)
  count('Other text files', files)
})

// #345: entering a checkout through its 8.3 short name gives the long name's result.
test('change-check from an 8.3 short-name path matches the long-name path', t => {
  if (process.platform !== 'win32') return t.skip('8.3 names exist only on Windows')
  const { differsReal } = require('../hooks/local-state')
  const project = path.join(fs.realpathSync.native(tmpdir('short-name-')), 'long-folder-name-345')
  fs.mkdirSync(project)
  const shortName = spawnSync('cmd.exe', ['/d', '/s', '/c', `"for %I in ("${project}") do @echo %~sI"`],
    { encoding: 'utf8', windowsHide: true, windowsVerbatimArguments: true }).stdout.trim()
  if (!shortName || !fs.existsSync(shortName) || shortName.toLowerCase() === project.toLowerCase()) return t.skip('8.3 names are off on this volume')
  const git = (...args) => {
    const result = spawnSync('git', ['-c', 'core.hooksPath=', '-c', 'commit.gpgsign=false', '-c', 'user.name=Trial',
      '-c', 'user.email=trial@example.invalid', ...args], { cwd: project, encoding: 'utf8', timeout: 15000, windowsHide: true })
    assert.equal(result.status, 0, result.stderr || result.error?.message)
    return result.stdout.trim()
  }
  git('init', '-q', '-b', 'trial/example')
  git('commit', '-qm', 'Fixture', '--allow-empty')
  const f = fixture(true, project)
  f.record.git.common = git('rev-parse', '--path-format=absolute', '--git-common-dir')
  f.persist()
  assert.equal(differsReal(shortName, project), false, 'the short and long names are one folder')
  assert.equal(differsReal(project, path.dirname(project)), true, 'another folder still differs')
  const share = String.raw`\\server\share\x`
  const native = fs.realpathSync.native
  const resolved = []
  fs.realpathSync.native = p => resolved.push(p) && native(p)
  try { assert.equal(differsReal(share, share.toUpperCase()), false, 'a network path compares by spelling') } finally {
    fs.realpathSync.native = native
  }
  assert.deepEqual(resolved, [], 'a network path is never resolved')
  const run = cwd => {
    const result = spawnSync(process.execPath, [path.join(__dirname, '../bin/devflow-state'), 'change-check', 'design', 'example'],
      { cwd, encoding: 'utf8', timeout: 15000, windowsHide: true })
    return JSON.parse(result.status === 0 ? result.stdout : result.stderr)
  }
  const long = run(project)
  assert.equal(long.status, 'ready', JSON.stringify(long))
  assert.deepEqual(run(shortName), long)
})

// #362: one hold names every missing or stale approval and changed contract, so the operator reapproves in one pass.
test('change-check reports every approval and contract drift in one reason', () => {
  const f = fixture()
  fs.writeFileSync(path.join(f.directory, 'spec.md'), 'spec changed\n')
  fs.writeFileSync(path.join(f.directory, 'plan.md'), 'plan changed\n')
  fs.writeFileSync(f.contract, 'changed requirement\n')
  const joined = 'missing or stale spec approval; missing or stale plan approval; contract changed: docs/specs/shared.md'
  for (const stage of ['build', 'test']) {
    const result = f.check(stage)
    assert.equal(result.status, 'hold')
    assert.equal(result.code, 1)
    assert.equal(result.reason, joined, stage)
  }
  const second = path.join(f.root, 'docs', 'specs', 'second.md')
  fs.writeFileSync(second, 'second requirement\n')
  const contracts = f.record.contracts
  f.record.contracts = [...contracts, { path: 'docs/specs/second.md', sha256: hashFile(second).sha256 }]
  f.persist()
  fs.writeFileSync(second, 'second changed\n')
  assert.equal(f.check('design').reason, 'contract changed: docs/specs/shared.md; contract changed: docs/specs/second.md',
    'design requires no approval, so it lists contracts only')
  f.record.approvals = Object.fromEntries(['intent', 'spec', 'plan'].map(kind =>
    [kind, { by: 'operator', sha256: hashFile(path.join(f.directory, kind + '.md')).sha256 }]))
  f.record.contracts = [{ path: 'src/outside.md', sha256: contracts[0].sha256 }, contracts[0]]
  f.persist()
  assert.equal(f.check('build').reason, 'invalid contract path; contract changed: docs/specs/shared.md',
    'an invalid entry does not stop the entries after it')
  f.record.contracts = [contracts[0], contracts[0]]
  f.persist()
  assert.equal(f.check('build').reason, 'contract changed: docs/specs/shared.md', 'a repeated problem appears once')
  fs.writeFileSync(path.join(f.directory, 'spec.md'), 'spec changed again\n')
  f.record.contracts = 'not a list'
  f.persist()
  assert.equal(f.check('build').reason, 'missing or stale spec approval; invalid contract entries',
    'entries that cannot be walked end the contract checks without hiding the approval')
})
