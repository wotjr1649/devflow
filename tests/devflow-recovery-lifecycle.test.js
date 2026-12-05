'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { setTimeout: delay } = require('node:timers/promises')
const tmpdir = require('./tmpdir')
const { hashFile } = require('../bin/devflow-state')
const { realEnv, LOCK_STALE_MS, LOCK_WAIT_MS, RUN_TIMEOUT_MS } = require('../hooks/local-state')

const cli = path.resolve(__dirname, '../bin/devflow-state')
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const write = (file, value) => fs.writeFileSync(file, JSON.stringify(value))

function alive(pid) {
  try { process.kill(pid, 0); return true } catch (error) {
    if (error.code === 'ESRCH') return false
    throw error
  }
}

async function waitFor(condition, timeout) {
  const deadline = performance.now() + timeout
  while (!condition()) {
    if (performance.now() >= deadline) return false
    await delay(25)
  }
  return true
}

test('Windows shared finding recovers the bound snapshot after a hard-killed CLI', {
  skip: process.platform !== 'win32', timeout: 100000,
}, async t => {
  const base = fs.realpathSync.native(tmpdir('df-recovery-'))
  const root = path.join(base, 'repo')
  const temp = path.join(base, 'temp')
  const artifacts = path.join(root, 'docs', 'changes', 'sample')
  const findings = path.join(root, '.work', 'devflow', 'findings')
  const store = path.join(findings, 'sample.json')
  const lock = path.join(findings, 'sample.lock')
  const assignment = path.join(findings, '..', 'change.json')
  const started = path.join(base, 'started.json')
  for (const dir of [artifacts, findings, temp]) fs.mkdirSync(dir, { recursive: true })
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(?:PATH|PATHEXT|SYSTEMROOT|SYSTEMDRIVE|WINDIR|COMSPEC)$/i.test(key)))
  const gitConfig = path.join(base, 'git-empty.conf')
  fs.writeFileSync(gitConfig, '')
  Object.assign(env, { TMP: temp, TEMP: temp, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: gitConfig })
  const options = { cwd: root, env, windowsHide: true }
  const git = realEnv.run('git', ['init', '-q', '-b', 'trial/recovery'], options)
  assert.equal(git.code, 0, git.stderr)
  const approvals = {}
  for (const kind of ['intent', 'spec', 'plan']) {
    const file = path.join(artifacts, `${kind}.md`)
    fs.writeFileSync(file, `${kind}\n`)
    approvals[kind] = { by: 'fixture-operator', sha256: hashFile(file).sha256 }
  }
  const adapter = path.join(root, 'repro.cjs')
  fs.writeFileSync(adapter, `const fs = require('node:fs')
const started = ${JSON.stringify(started)}
if (fs.existsSync(started)) console.log(JSON.stringify({ finding: 'sample-finding', outcome: 'passed' }))
else {
  fs.writeFileSync(started + '.tmp', JSON.stringify([process.ppid, process.pid]))
  fs.renameSync(started + '.tmp', started)
  setTimeout(() => {}, 15000)
}
`)
  const record = { root, id: 'sample', approvals, contracts: [], git: { common: path.join(root, '.git'), branch: 'trial/recovery' },
    verification: [{ id: 'repro', command: 'node repro.cjs', paths: ['repro.cjs'] }],
    finding: { id: 'sample-finding', shared: true, attempts: [], reproduction: { check: 'repro', sha256: hashFile(adapter).sha256 } } }
  write(assignment, record)
  write(store, { id: 'sample-finding', attempts: [] })

  const run = (code, ...args) => {
    const result = realEnv.run(process.execPath, [cli, ...args], options)
    assert.equal(result.code, code, result.stderr || result.stdout)
    return JSON.parse(result.stdout || result.stderr)
  }
  const attempt = (action, code = 0) => run(code, 'finding-attempt', 'sample', 'one', action)
  assert.equal(attempt('start').status, 'reserved')
  const caller = spawn(process.execPath, [cli, 'finding-attempt', 'sample', 'one', 'check'],
    { ...options, stdio: 'ignore', timeout: 45000, killSignal: 'SIGKILL' })
  const exited = new Promise(resolve => {
    caller.once('error', error => resolve({ error }))
    caller.once('exit', (code, signal) => resolve({ code, signal }))
  })
  let pids = [], held, grant, snapshot, owner
  try {
    // The check may wait LOCK_WAIT_MS for its lock and spend up to RUN_TIMEOUT_MS * 2 preparing the snapshot before it
    // starts the adapter, plus process start-up under load.
    assert.ok(await waitFor(() => fs.existsSync(started), 2 * RUN_TIMEOUT_MS + LOCK_WAIT_MS + 8000), 'the captured adapter must start')
    pids = [caller.pid, ...read(started)]
    assert.equal(new Set(pids).size, 3)
    assert.ok(pids.every(pid => Number.isSafeInteger(pid) && pid > 1 && alive(pid)))
    held = fs.readFileSync(store)
    const { execution, snapshotExecution, worktree, exitCode } = JSON.parse(held).attempts[0]
    assert.match(execution, /^[0-9a-f]{16}$/)
    assert.equal(exitCode, null)
    assert.equal(snapshotExecution, execution)
    snapshot = path.join(temp, `devflow-reproduction-${execution}`)
    owner = path.join(snapshot, 'owner.json')
    assert.deepEqual(read(owner), { change: 'sample', finding: 'sample-finding', attempt: 'one', worktree, execution })
    grant = { attempt: 'one', action: 'retry', by: 'fixture-operator', reason: 'the fixture process tree exited',
      execution, fromWorktree: worktree, toWorktree: worktree }
    write(assignment, { ...record, finding: { ...record.finding, recovery: grant } })
    assert.match(attempt('recover', 1).reason, /shared finding history is busy/)
    assert.deepEqual(fs.readFileSync(store), held)
    assert.ok(fs.existsSync(owner))
    assert.ok(pids.every(alive), 'the matching fixture grant must hold while the original CLI is alive')
    write(assignment, record)
    assert.ok(caller.kill('SIGKILL'))
    assert.equal((await exited).signal, 'SIGKILL')
  } finally {
    if (caller.exitCode === null && caller.signalCode === null) caller.kill('SIGKILL')
    await exited
    assert.ok(await waitFor(() => pids.every(pid => !alive(pid)), 20000), 'the caller, supervisor and adapter must all exit')
  }
  t.diagnostic('Caller was hard-killed. Caller, supervisor and adapter all exited before fixture cleanup.')

  const status = run(1, 'change-check', 'build', 'sample')
  assert.equal(status.status, 'hold')
  assert.equal(status.finding.executions.one, grant.execution)
  assert.equal(status.finding.failedAttempts, 0)
  // Simulate expiry of the killed caller's finding lock only after proving that its entire tree exited.
  const expired = new Date(Date.now() - LOCK_STALE_MS - 2 * RUN_TIMEOUT_MS - 1000)
  fs.utimesSync(lock, expired, expired)
  const sentinel = `${snapshot}-unrelated`
  fs.mkdirSync(sentinel)
  fs.writeFileSync(path.join(sentinel, 'keep'), 'untouched')
  const remains = fs.existsSync(snapshot)
  t.diagnostic(`Owned snapshot remained after hard kill: ${remains}. Aged only the fixture's abandoned finding lock.`)
  assert.match(attempt('recover', 1).reason, /missing or mismatched operator finding recovery/)
  assert.deepEqual(fs.readFileSync(store), held)
  assert.equal(fs.existsSync(snapshot), remains)

  const badGrant = { ...grant, execution: (grant.execution[0] === '0' ? '1' : '0') + grant.execution.slice(1) }
  write(assignment, { ...record, finding: { ...record.finding, recovery: badGrant } })
  assert.match(attempt('recover', 1).reason, /missing or mismatched operator finding recovery/)
  assert.deepEqual(fs.readFileSync(store), held)
  assert.equal(fs.existsSync(snapshot), remains)

  write(assignment, { ...record, finding: { ...record.finding, recovery: grant } })
  const approved = fs.readFileSync(assignment)
  if (remains) {
    const ownership = fs.readFileSync(owner)
    write(owner, { ...JSON.parse(ownership), attempt: 'other' })
    assert.match(attempt('recover', 1).reason, /could not safely clean/)
    assert.deepEqual(fs.readFileSync(store), held)
    assert.equal(read(owner).attempt, 'other')
    fs.writeFileSync(owner, ownership)
  }
  assert.equal(attempt('recover').status, 'recovered')
  assert.equal(fs.existsSync(snapshot), false)
  assert.equal(fs.readFileSync(path.join(sentinel, 'keep'), 'utf8'), 'untouched')
  const recovered = fs.readFileSync(store)
  assert.equal(JSON.parse(recovered).attempts[0].execution, undefined)
  assert.equal(attempt('recover').status, 'already-recovered')
  assert.deepEqual(fs.readFileSync(store), recovered)
  assert.deepEqual(fs.readFileSync(assignment), approved)
  assert.equal(attempt('check').status, 'recorded')
  assert.equal(read(store).attempts[0].exitCode, 0)
  assert.deepEqual(fs.readdirSync(temp), [path.basename(sentinel)])
  assert.equal(fs.existsSync(lock), false)
})
