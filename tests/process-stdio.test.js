'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const child = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const tmpdir = require('./tmpdir')
const { realEnv } = require('../skills/devflow/scripts/devflow-check.cjs')
const { change, accept, commitRecord, helper, tmp } = require('./folder-approval-support.cjs')

const windows = { skip: process.platform !== 'win32' }
const refused = { error: { code: 'EPERM' }, pid: 0, status: null }
const absent = { code: 'EPERM', stdout: '', stderr: '' }

function mockTemp(t) {
  const root = tmpdir('stdio-')
  t.mock.method(os, 'tmpdir', () => root)
  return root
}

test('stage never retries Git through temporary files, including later source checks', windows, t => {
  const f = change()
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  const copy = tmp()
  fs.cpSync(f.folder, copy, { recursive: true })
  t.mock.method(os, 'tmpdir', () => copy)
  const temp = t.mock.method(fs, 'mkdtempSync')
  let later = false
  const spawns = t.mock.method(child, 'spawnSync', (cmd, args) => {
    assert.equal(cmd, 'git')
    if (later && args.includes('--is-inside-work-tree')) return { status: 0, stdout: 'true\ndocs/changes/x/\n' }
    return refused
  })
  for (const folder of [copy, f.folder, f.folder]) {
    const result = helper(f, 'stage', folder)
    assert.equal(result.code, 1)
    assert.match(result.out, /^intent: unverified [0-9a-f]{64} \(.+\)\ndesign: missing [0-9a-f]{64}\nbuild: hold\n/)
    assert.match(result.out, folder === copy ? /context required \(Git-free approval\)$/ : /Plan \(intent unverified\)$/)
    later = folder === f.folder
  }
  assert.ok(spawns.mock.calls.some(({ arguments: [, args] }) => args.includes('ls-files')))
  assert.ok(spawns.mock.calls.every(({ arguments: [, , options] }) => !options.stdio))
  assert.equal(temp.mock.callCount(), 0)
})

test('Windows Git retries with the same invocation and separate UTF-8 file streams', windows, t => {
  const root = mockTemp(t)
  const cwd = tmpdir('git-cwd-')
  const env = { ...process.env }
  const original = child.spawnSync
  const script = `const fs = require('node:fs'); process.stdout.write(fs.readFileSync(0));
    process.stderr.write('별도 진단'); process.exit(7)`
  const calls = t.mock.method(child, 'spawnSync', (cmd, args, options) => {
    assert.equal(cmd, 'git')
    assert.deepEqual(args, ['cat-file', '--batch-check'])
    assert.equal(options.cwd, cwd)
    assert.equal(options.env, env)
    assert.equal(options.killSignal, 'SIGTERM')
    if (!options.stdio) return refused
    assert.ok(options.stdio.every(Number.isInteger))
    assert.ok(options.timeout > 0 && options.timeout < 5000)
    assert.equal(options.detached, undefined, 'Git is not detached')
    assert.equal(options.windowsHide, true)
    assert.equal(options.input, undefined)
    return original(process.execPath, ['-e', script], options)
  })
  const result = realEnv.run('git', ['cat-file', '--batch-check'], {
    cwd, env, input: '입력\n', killSignal: 'SIGTERM', timeout: 5000, requireExit: true,
  })
  assert.deepEqual(result, { code: 7, stdout: '입력\n', stderr: '별도 진단' })
  assert.equal(calls.mock.callCount(), 2)
  assert.deepEqual(fs.readdirSync(root), [])
})

test('Windows Git requires a pre-launch EPERM and applies only to Git', windows, t => {
  const root = mockTemp(t)
  let result = refused
  const calls = t.mock.method(child, 'spawnSync', () => result)
  assert.deepEqual(realEnv.run('gh', []), absent)
  assert.deepEqual(realEnv.run(process.execPath, []), absent)
  result = { ...refused, pid: 17 }
  assert.deepEqual(realEnv.run('git', []), absent)
  result = { ...refused, status: 0 }
  assert.equal(realEnv.run('git', []).code, 0)
  result = { ...refused, error: { code: 'ENOENT' } }
  assert.equal(realEnv.run('git', []).code, 'ENOENT')
  assert.equal(calls.mock.callCount(), 5)
  assert.deepEqual(fs.readdirSync(root), [])
})

test('Windows Git refuses a temporary directory inside a worktree', windows, t => {
  const root = tmpdir('stdio-repository-')
  fs.mkdirSync(path.join(root, '.git'))
  const temp = path.join(root, 'temp')
  fs.mkdirSync(temp)
  t.mock.method(os, 'tmpdir', () => temp)
  const calls = t.mock.method(child, 'spawnSync', () => refused)
  assert.deepEqual(realEnv.run('git', ['status'], { cwd: root }), absent)
  assert.equal(calls.mock.callCount(), 1)
  assert.deepEqual(fs.readdirSync(temp), [])
})

test('Windows Git includes capture setup in its retry deadline', windows, t => {
  const root = mockTemp(t)
  const original = fs.mkdtempSync
  t.mock.method(fs, 'mkdtempSync', prefix => {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15)
    return original(prefix)
  })
  const calls = t.mock.method(child, 'spawnSync', () => refused)
  assert.equal(realEnv.run('git', [], { timeout: 5 }).code, 'ETIMEDOUT')
  assert.equal(calls.mock.callCount(), 1)
  assert.deepEqual(fs.readdirSync(root), [])
})

test('Windows Git gives timeout precedence over capture and rejects oversized combined output', windows, t => {
  const root = mockTemp(t)
  let result = { pid: 17, status: 0 }
  t.mock.method(child, 'spawnSync', (cmd, args, options) => {
    if (!options.stdio) return refused
    fs.writeFileSync(options.stdio[1], Buffer.alloc(700 * 1024))
    fs.writeFileSync(options.stdio[2], Buffer.alloc(400 * 1024))
    return result
  })
  assert.deepEqual(realEnv.run('git', []), { code: 'ENOBUFS', stdout: '', stderr: '' })
  result = { ...result, error: { code: 'ETIMEDOUT' } }
  assert.deepEqual(realEnv.run('git', []), { code: 'ETIMEDOUT', stdout: '', stderr: '' })
  assert.deepEqual(fs.readdirSync(root), [])
})

test('Windows Git closes and removes partially created capture files', windows, t => {
  const root = mockTemp(t)
  const original = fs.openSync
  const calls = t.mock.method(child, 'spawnSync', () => refused)
  let opened
  t.mock.method(fs, 'openSync', (file, ...args) => {
    if (path.basename(file) === 'stderr') throw new Error('injected open failure')
    opened = original(file, ...args)
    return opened
  })
  assert.deepEqual(realEnv.run('git', []), absent)
  assert.equal(calls.mock.callCount(), 1)
  assert.ok(Number.isInteger(opened))
  assert.throws(() => fs.fstatSync(opened), { code: 'EBADF' })
  assert.deepEqual(fs.readdirSync(root), [])
})

test('retried Windows Git still excludes a working-directory executable', {
  skip: process.platform !== 'win32' || !process.env.SystemRoot,
}, t => {
  const root = mockTemp(t)
  const cwd = tmpdir('git-cwd-')
  fs.copyFileSync(path.join(process.env.SystemRoot, 'System32', 'whoami.exe'), path.join(cwd, 'git.exe'))
  const original = child.spawnSync
  const calls = t.mock.method(child, 'spawnSync', (cmd, args, options) =>
    options.stdio ? original(cmd, args, options) : refused)
  const result = realEnv.run('git', ['--version'], { cwd })
  assert.equal(result.code, 0)
  assert.match(result.stdout, /^git version/)
  assert.equal(calls.mock.callCount(), 2)
  assert.deepEqual(fs.readdirSync(root), [])
})

// Moved from the retired hook tests: the helper's runner kills a child that ignores SIGTERM when its timeout ends.
test('a direct command timeout ends a child that handles SIGTERM', () => {
  const signal = path.join(tmpdir('stdio-timeout-'), 'sigterm')
  const script = "process.on('SIGTERM', () => require('node:fs').writeFileSync(process.argv[1], 'caught'));" +
    "console.log(process.pid); setTimeout(() => {}, 15000)"
  // The timeout leaves a loaded machine time to start Node and print the pid before the kill.
  const result = realEnv.run(process.execPath, ['-e', script, signal], { timeout: 5000, requireExit: true })
  assert.equal(result.code, 'ETIMEDOUT')
  assert.match(result.stdout.trim(), /^\d+$/)
  assert.equal(fs.existsSync(signal), false)
  assert.throws(() => process.kill(Number(result.stdout.trim()), 0), { code: 'ESRCH' })
})
