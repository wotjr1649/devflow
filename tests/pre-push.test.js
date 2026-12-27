'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const tmpdir = require('./tmpdir')
tmpdir.useGitShell()
const { spawnSync } = require('child_process')

const gate = path.resolve(__dirname, '../.githooks/pre-push')
const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=',
    '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.trim()
}
const ZERO = '0'.repeat(40)
// The gate command of a fixture repository.
const writeVerify = (d, body) => {
  fs.mkdirSync(path.join(d, 'scripts'), { recursive: true })
  fs.writeFileSync(path.join(d, 'scripts', 'verify.sh'), body + '\n')
}

test('a push that only deletes refs skips the gate; one that updates a ref still runs it (#53)', () => {
  const d = fs.realpathSync.native(tmpdir('devflow-prepush-'))
  // A verify that always fails, so a run of the gate shows as a refusal.
  writeVerify(d, 'exit 1')
  git(d, 'init', '-q')
  git(d, 'add', '.')
  git(d, 'commit', '-q', '-m', 'a')
  const head = git(d, 'rev-parse', 'HEAD')
  const push = lines => spawnSync('sh', [gate, 'origin', 'https://example.invalid/r.git'],
    { cwd: d, input: lines.map(l => l + '\n').join(''), encoding: 'utf8' })
  const del = `(delete) ${ZERO} refs/heads/fix/1-x ${head}`
  const upd = `refs/heads/main ${head} refs/heads/main ${ZERO}`
  fs.writeFileSync(path.join(d, 'untracked.txt'), 'x')
  git(d, 'config', 'status.showUntrackedFiles', 'no')
  const only = push([del, `(delete) ${ZERO} refs/heads/fix/2-y ${head}`])
  assert.equal(only.status, 0, only.stderr)
  assert.match(push([del, upd]).stderr, /commit your local changes first/, 'an untracked file still blocks a push with an update, whatever status shows')
  fs.rmSync(path.join(d, 'untracked.txt'))
  const mixed = push([del, upd])
  assert.equal(mixed.status, 1)
  assert.match(mixed.stderr, /verify failed/)
})

test('tracked files hidden by assume-unchanged or skip-worktree block the push (#326)', () => {
  for (const flag of ['--assume-unchanged', '--skip-worktree']) {
    const d = fs.realpathSync.native(tmpdir('devflow-prepush-flag-'))
    // The committed verify fails; a hidden local edit makes it pass, so only the flag check can block the push.
    writeVerify(d, 'node verify.js')
    fs.writeFileSync(path.join(d, 'verify.js'), 'process.exit(1)\n')
    git(d, 'init', '-q')
    git(d, 'add', '.')
    git(d, 'commit', '-q', '-m', 'fixture')
    const head = git(d, 'rev-parse', 'HEAD')
    git(d, 'update-index', flag, 'verify.js')
    fs.writeFileSync(path.join(d, 'verify.js'), 'process.exit(0)\n')
    assert.equal(git(d, 'status', '--porcelain'), '', 'status hides the edit')
    const r = spawnSync('sh', [gate, 'origin', 'https://example.invalid/r.git'], {
      cwd: d, encoding: 'utf8', timeout: 30000, input: `refs/heads/main ${head} refs/heads/main ${ZERO}\n`,
    })
    assert.equal(r.status, 1, flag)
    assert.match(r.stderr, /assume-unchanged or skip-worktree/, flag)
  }
})

test('verify children do not inherit the pushing worktree Git environment (#53 follow-up)', () => {
  const d = fs.realpathSync.native(tmpdir('devflow-prepush-env-'))
  writeVerify(d, 'node verify.js')
  const outside = tmpdir('devflow-prepush-outside-')
  fs.writeFileSync(path.join(d, 'verify.js'), `
    const {spawnSync} = require('child_process')
    const r = spawnSync('git', ['rev-parse', '--git-dir'], {cwd: ${JSON.stringify(outside)}, encoding:'utf8'})
    if (r.status === 0 || process.env.GIT_DIR || process.env.GIT_COMMON_DIR || process.env.GIT_INDEX_FILE) process.exit(1)
  `)
  git(d, 'init', '-q')
  git(d, 'add', '.')
  git(d, 'commit', '-q', '-m', 'fixture')
  const head = git(d, 'rev-parse', 'HEAD')
  const r = spawnSync('sh', [gate, 'origin', 'https://example.invalid/r.git'], {
    cwd: d, encoding: 'utf8', timeout: 30000,
    input: `refs/heads/main ${head} refs/heads/main ${ZERO}\n`,
    env: {...process.env, GIT_DIR: path.join(d, '.git'), GIT_COMMON_DIR: path.join(d, '.git'), GIT_INDEX_FILE: path.join(d, '.git/index')},
  })
  assert.equal(r.status, 0, r.stderr)
})

test('a failed status cannot certify a clean tree or start verification', () => {
  const d = fs.realpathSync.native(tmpdir('devflow-prepush-status-'))
  writeVerify(d, 'echo ran > marker')
  git(d, 'init', '-q')
  git(d, 'add', '.')
  git(d, 'commit', '-q', '-m', 'fixture')
  const head = git(d, 'rev-parse', 'HEAD')
  git(d, 'config', 'status.showUntrackedFiles', 'invalid')
  const r = spawnSync('sh', [gate], { cwd: d, encoding: 'utf8', input: `refs/heads/main ${head} refs/heads/main ${ZERO}\n` })
  assert.equal(r.status, 1, r.stderr)
  assert.match(r.stderr, /status/i)
  assert.equal(fs.existsSync(path.join(d, 'marker')), false)
})

test('a missing scripts/verify.sh blocks a push', () => {
  const d = fs.realpathSync.native(tmpdir('devflow-prepush-missing-'))
  fs.writeFileSync(path.join(d, 'file.txt'), 'x\n')
  git(d, 'init', '-q')
  git(d, 'add', '.')
  git(d, 'commit', '-q', '-m', 'fixture')
  const head = git(d, 'rev-parse', 'HEAD')
  const r = spawnSync('sh', [gate, 'origin', 'https://example.invalid/r.git'], {
    cwd: d, encoding: 'utf8', timeout: 30000, input: `refs/heads/main ${head} refs/heads/main ${ZERO}\n`,
  })
  assert.equal(r.status, 1)
  assert.match(r.stderr, /verify failed \(scripts\/verify\.sh\)/)
})
