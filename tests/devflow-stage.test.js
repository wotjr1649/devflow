'use strict'

const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const tmpdir = require('./tmpdir')

const cli = path.resolve(__dirname, '../scripts/devflow-stage')
const tracked = 'sentinel.txt'
const ignored = 'private.txt'

function run(cwd, command, args) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' })
  if (result.error) throw result.error
  assert.equal(result.signal, null, result.stderr)
  return result
}

function git(cwd, ...args) {
  const result = run(cwd, 'git', args)
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trimEnd()
}

function fixture() {
  const root = fs.realpathSync.native(tmpdir('stage-'))
  const source = path.join(root, 'feature')
  const dest = path.join(root, 'install source')
  fs.mkdirSync(source)
  git(source, 'init', '--quiet')
  git(source, 'config', 'user.name', 'Devflow Test')
  git(source, 'config', 'user.email', 'devflow@example.invalid')
  git(source, 'config', 'commit.gpgsign', 'false')
  git(source, 'config', 'core.hooksPath', path.join(root, 'disabled-hooks'))
  fs.writeFileSync(path.join(source, '.gitignore'), ignored + '\n')
  fs.writeFileSync(path.join(source, tracked), 'reviewed')
  git(source, 'add', '--force', '.gitignore', tracked)
  git(source, 'commit', '--quiet', '-m', 'Reviewed commit')
  const sha = git(source, 'rev-parse', 'HEAD')
  return { source, dest, sha }
}

function stage({ source, dest, sha }) {
  return run(source, process.execPath, [cli, sha, path.relative(source, dest)])
}

function worktrees(source) {
  return git(source, 'worktree', 'list', '--porcelain')
}

function status(source) {
  return git(source, 'status', '--porcelain', '--untracked-files=all', '--ignore-submodules=none')
}

function assertRefused(f, diagnostic) {
  const before = worktrees(f.source)
  const result = stage(f)
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stderr, diagnostic)
  assert.equal(worktrees(f.source), before)
}

test('stages the reviewed commit as a clean detached worktree', () => {
  const f = fixture()
  fs.writeFileSync(path.join(f.source, ignored), 'local only')
  assert.equal(git(f.source, 'ls-files', '--others', '--ignored', '--exclude-standard'), ignored)
  const result = stage(f)
  assert.equal(result.status, 0, result.stderr)
  assert.ok(result.stdout.includes(f.sha))
  assert.ok(result.stdout.includes(f.dest))
  const destEntry = 'worktree ' + f.dest.split(path.sep).join('/')
  const destRecord = worktrees(f.source).split(/\r?\n\r?\n/)
    .map(record => record.split(/\r?\n/))
    .find(([entry]) => entry === destEntry)
  assert.ok(destRecord, 'destination must be registered')
  assert.ok(destRecord.includes('detached'))
  assert.equal(run(f.dest, 'git', ['symbolic-ref', '-q', 'HEAD']).status, 1)
  assert.equal(git(f.dest, 'rev-parse', 'HEAD'), f.sha)
  assert.equal(fs.readFileSync(path.join(f.dest, tracked), 'utf8'), 'reviewed')
  assert.equal(status(f.dest), '')
  assert.equal(git(f.dest, 'ls-files', '--others', '--ignored', '--exclude-standard'), '')
  assert.equal(fs.existsSync(path.join(f.dest, ignored)), false)
})

test('refuses a reviewed commit after feature HEAD advances', () => {
  const f = fixture()
  git(f.source, 'commit', '--quiet', '--allow-empty', '-m', 'Advance feature')
  const actual = git(f.source, 'rev-parse', 'HEAD')
  assertRefused(f, new RegExp('revision mismatch: expected ' + f.sha + ', actual HEAD ' + actual))
  assert.equal(fs.existsSync(f.dest), false)
})

test('refuses an incomplete sparse source before worktree registration', () => {
  const f = fixture()
  const skill = path.join(f.source, 'skills', 'main.cjs')
  fs.mkdirSync(path.dirname(skill))
  fs.writeFileSync(skill, 'reviewed\n')
  git(f.source, 'add', 'skills')
  git(f.source, 'commit', '--quiet', '-m', 'Include the skill')
  f.sha = git(f.source, 'rev-parse', 'HEAD')
  git(f.source, 'sparse-checkout', 'set', '--cone', 'docs')
  assert.equal(fs.existsSync(skill), false)
  assertRefused(f, /skip-worktree entries/)
  assert.equal(fs.existsSync(f.dest), false)
})

for (const modified of [false, true]) {
  test(`refuses a source with an assume-unchanged ${modified ? 'modified' : 'unmodified'} file`, () => {
    const f = fixture()
    const file = path.join(f.source, tracked)
    const index = path.join(f.source, '.git', 'index')
    const content = modified ? 'local change' : 'reviewed'
    git(f.source, 'update-index', '--assume-unchanged', '--', tracked)
    if (modified) fs.writeFileSync(file, content)
    assert.equal(status(f.source), '')
    assert.equal(git(f.source, 'ls-files', '-v', '--', tracked), 'h ' + tracked)
    const before = fs.readFileSync(index)

    assertRefused(f, /feature worktree has assume-unchanged entries/)
    assert.equal(fs.existsSync(f.dest), false)
    assert.equal(fs.readFileSync(file, 'utf8'), content)
    assert.deepEqual(fs.readFileSync(index), before)
  })
}

test('preserves a staged install source when its review becomes stale', () => {
  const f = fixture()
  const firstStage = stage(f)
  assert.equal(firstStage.status, 0, firstStage.stderr)
  const stagedFile = path.join(f.dest, tracked)
  const stagedBytes = fs.readFileSync(stagedFile)

  git(f.source, 'commit', '--quiet', '--allow-empty', '-m', 'Advance feature')
  const actual = git(f.source, 'rev-parse', 'HEAD')
  assertRefused(f, new RegExp('revision mismatch: expected ' + f.sha + ', actual HEAD ' + actual))

  assert.equal(run(f.dest, 'git', ['symbolic-ref', '-q', 'HEAD']).status, 1)
  assert.equal(git(f.dest, 'rev-parse', 'HEAD'), f.sha)
  assert.deepEqual(fs.readFileSync(stagedFile), stagedBytes)
  assert.equal(status(f.dest), '')
})

test('refuses destinations under Git metadata or an unignored source directory', () => {
  const f = fixture()
  for (const [relative, diagnostic] of [
    ['.git/staging', /destination is inside Git metadata/],
    ['staging', /destination inside the feature worktree must be Git-ignored/],
  ]) {
    const dest = path.join(f.source, relative)
    assertRefused({ ...f, dest }, diagnostic)
    assert.equal(fs.existsSync(dest), false)
  }
})

for (const kind of ['staged', 'unstaged', 'untracked']) {
  test('refuses a source with ' + kind + ' changes', () => {
    const f = fixture()
    const file = kind === 'untracked' ? 'untracked.txt' : tracked
    const changed = path.join(f.source, file)
    fs.writeFileSync(changed, 'local change')
    if (kind === 'staged') git(f.source, 'add', file)
    const before = status(f.source)
    assertRefused(f, /feature worktree has uncommitted changes/)
    assert.equal(fs.existsSync(f.dest), false)
    assert.equal(status(f.source), before)
    assert.equal(fs.readFileSync(changed, 'utf8'), 'local change')
  })
}

for (const populated of [false, true]) {
  test('preserves an existing ' + (populated ? 'populated' : 'empty') + ' destination', () => {
    const f = fixture()
    fs.mkdirSync(f.dest)
    if (populated) fs.writeFileSync(path.join(f.dest, tracked), 'existing')
    assertRefused(f, /destination already exists/)
    assert.deepEqual(fs.readdirSync(f.dest), populated ? [tracked] : [])
    if (populated) assert.equal(fs.readFileSync(path.join(f.dest, tracked), 'utf8'), 'existing')
  })
}

const { isNetwork, isLocal } = require('../scripts/devflow-stage')

test('isNetwork keeps existing UNC and local drive rules', () => {
  for (const target of ['\\\\h\\s', '//h/s', '\\\\?\\UNC\\h\\s', '//?/UNC/h/s']) assert.equal(isNetwork(target), true, target)
  for (const target of ['\\\\?\\C:\\x', '\\\\.\\c:\\x', '//?/C:/x', 'C:\\x', 'relative\\x']) assert.equal(isNetwork(target), false, target)
})

test('isNetwork refuses Windows NT object paths and rooted paths without a drive', { skip: process.platform !== 'win32' }, () => {
  for (const target of ['\\??\\UNC\\h\\s', '\\??\\GLOBALROOT\\Device\\Mup\\h\\s', '\\??\\Volume{g}\\x', '\\DosDevices\\UNC\\h\\s',
    '\\DosDevices\\C:\\work\\redirect', '\\GLOBAL??\\UNC\\h\\s', '\\Device\\Mup\\h\\s', '\\Sessions\\0\\DosDevices\\x\\Global\\UNC\\h\\s',
    '\\Users\\x', '/Users/x', '\\/h/s', '/\\h\\s', '\\??\\C', '\\??\\C:x', '\\\\?\\C:x']) assert.equal(isNetwork(target), true, target)
  for (const target of ['\\??\\C:\\x', '\\??\\c:', '\\/?/C:/x', 'C:x']) assert.equal(isNetwork(target), false, target)
})

test('isNetwork keeps POSIX backslash filenames local', { skip: process.platform === 'win32' }, () => {
  for (const target of ['\\Device\\local', '\\??\\UNC\\h\\s']) assert.equal(isNetwork(target), false)
})

test('isLocal refuses network link text before reading beneath it', { skip: process.platform !== 'win32' }, t => {
  const link = path.join(fs.realpathSync.native(tmpdir('stage-link-')), 'nt-link')
  const lstat = fs.lstatSync
  const readlink = fs.readlinkSync
  let text
  t.mock.method(fs, 'lstatSync', (...args) => args[0] === link ? { isSymbolicLink: () => true } : lstat(...args))
  t.mock.method(fs, 'readlinkSync', (...args) => args[0] === link ? text : readlink(...args))
  for (text of ['\\\\h\\s\\x', '\\??\\GLOBALROOT\\Device\\Mup\\h\\s', '\\Device\\Mup\\h\\s',
    '\\Sessions\\0\\DosDevices\\x\\Global\\UNC\\h\\s', '\\DosDevices\\C:\\work\\redirect']) {
    assert.equal(isLocal(path.join(link, 'file')), false, text)
  }
})

test('isLocal follows local links, counts eight at most and takes a missing path as local', t => {
  const root = fs.realpathSync.native(tmpdir('stage-links-'))
  fs.mkdirSync(path.join(root, 'target'))
  assert.equal(isLocal(path.join(root, 'target', 'absent', 'file')), true)
  try { fs.symlinkSync(path.join(root, 'target'), path.join(root, 'link0'), 'junction') } catch { return t.skip('directory links are unavailable') }
  for (let i = 1; i <= 8; i++) fs.symlinkSync(path.join(root, 'link' + (i - 1)), path.join(root, 'link' + i), 'junction')
  assert.equal(isLocal(path.join(root, 'link7')), true)
  assert.equal(isLocal(path.join(root, 'link8')), false)
})
