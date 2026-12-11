'use strict'
// The shared fixture of the delegation-check tests in devflow-check.test.js and devflow-check-remote.test.js. Each
// file loads its own copy, so the spawn count, temporary folders and manifest cleanup stay per process.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const child = require('child_process')
const spawnSync = child.spawnSync
let spawned = 0
child.spawnSync = (...args) => { spawned++; return spawnSync(...args) }
const tmpdir = require('./tmpdir')
const crypto = require('crypto')
// Keep manifests in this process's test folder on both storage paths.
const tempRoot = tmpdir('temp-')
for (const k of ['TEMP', 'TMP', 'TMPDIR']) process.env[k] = tempRoot
if (process.platform === 'win32') process.env.LOCALAPPDATA = tempRoot
const manifestDir = path.join(tempRoot, 'devflow-delegation-check')
const cli = path.join(__dirname, '../skills/devflow/scripts/devflow-check.cjs')
const check = require(cli)
const sandboxHint = 'hint: a sandbox that denies reads outside the work tree or network access makes this check unverifiable; run before and after outside the sandbox'
const localAfterHint = 'hint: a sandbox that denies reads outside the work tree or network access makes this check unverifiable; run after again with this token outside the sandbox, never a new before for this delegation'
const remoteAfterHint = "hint: a sandbox that denies network access makes the remote check unverifiable; this delegation stays unverified, and a new before would take the agent's changes as its baseline"
const realTestRoot = fs.realpathSync.native(tmpdir.root)
const inside = (parent, p) => {
  const relative = path.relative(parent, p)
  return !relative || relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative)
}
const fixturePath = p => inside(tmpdir.root, p) ? path.join(realTestRoot, path.relative(tmpdir.root, p)) : path.resolve(p)
const sameFixturePath = (a, b) => typeof a === 'string' && typeof b === 'string' &&
  !path.relative(fixturePath(a), fixturePath(b))
const insideFixture = (parent, p) => typeof p === 'string' && inside(fixturePath(parent), fixturePath(p))
function assertChanged(out, part, p) {
  const prefix = `changed: ${part} `
  const paths = out.split('\n').filter(line => line.startsWith(prefix)).map(line => line.slice(prefix.length))
  assert.ok(paths.some(actual => sameFixturePath(actual.startsWith('"') ? JSON.parse(actual) : actual, p)), out)
}

function fixture() {
  const dir = tmpdir('delegation-')
  const root = path.join(dir, 'repo')
  fs.mkdirSync(root)
  const vars = { ...process.env, HOME: dir, XDG_CONFIG_HOME: dir,
    GIT_CONFIG_GLOBAL: path.join(dir, 'global'), GIT_CONFIG_SYSTEM: path.join(dir, 'system') }
  delete vars.GH_CONFIG_DIR
  fs.writeFileSync(vars.GIT_CONFIG_GLOBAL, '')
  fs.writeFileSync(vars.GIT_CONFIG_SYSTEM, '')
  const git = (...args) => {
    const r = spawnSync('git', args, { cwd: root, env: vars, encoding: 'utf8', windowsHide: true })
    assert.equal(r.status, 0, `fixture git ${args[0]} failed: ${r.stderr}`)
    return r.stdout.trim()
  }
  git('init', '-q', '--initial-branch=main')
  fs.writeFileSync(path.join(root, 'tracked'), 'baseline\n')
  git('add', '.')
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'fixture')
  git('remote', 'add', 'origin', 'https://github.com/example/project.git')
  const bin = path.join(dir, 'bin')
  fs.mkdirSync(bin)
  const gh = path.join(bin, process.platform === 'win32' ? 'gh.EXE' : 'gh')
  fs.writeFileSync(gh, 'fake gh')
  if (process.platform === 'win32') vars.PATHEXT = '.EXE'
  vars.PATH = bin + path.delimiter + (vars.PATH || vars.Path || '')
  if (process.platform === 'win32') delete vars.Path
  const remote = { calls: [], date: 'Thu, 05 Nov 2026 01:00:00 GMT',
    heads: ['refs/heads/main\t' + 'a'.repeat(40)], tags: [], issues: [], issueComments: [], pullComments: [] }
  const calls = []
  const env = { vars, run(cmd, args, opts) {
    calls.push({ cmd, args, opts })
    if (cmd === 'git') return check.realEnv.run(cmd, args, opts)
    assert.equal(cmd, gh)
    remote.calls.push({ cmd, args, opts })
    if (remote.fail) return { code: 1, stdout: '', stderr: 'failure' }
    const endpoint = args.find(a => a.startsWith('repos/') || a === 'rate_limit')
    if (endpoint === 'rate_limit') return { code: 0, stdout: `HTTP/2 200 OK\r\nDate: ${remote.date}\r\n\r\n{}`, stderr: '' }
    const kind = endpoint.includes('/git/matching-refs/heads') ? 'heads'
      : endpoint.includes('/git/matching-refs/tags') ? 'tags'
        : endpoint.includes('/issues/comments?') ? 'issueComments'
          : endpoint.includes('/pulls/comments?') ? 'pullComments' : 'issues'
    return { code: 0, stdout: remote[kind].join('\n') + (remote[kind].length ? '\n' : ''), stderr: '' }
  } }
  return { dir, root, vars, git, env, calls, remote, gh }
}

const createdManifests = new Set()
const command = (env, cwd, ...args) => {
  const result = check.main(['delegation-check', ...args], () => '', env, cwd)
  const match = /^token ([0-9a-f]{16})\.[0-9a-f]{64}$/m.exec(result.out)
  if (match) createdManifests.add(path.join(manifestDir, match[1] + '.json'))
  return result
}
test.after(() => {
  for (const file of createdManifests) {
    for (const p of [file, file + '.target']) {
      try { fs.unlinkSync(p) } catch (e) { if (e.code !== 'ENOENT') throw e }
    }
  }
})
function before(f) {
  const r = command(f.env, f.root, 'before')
  assert.equal(r.code, 0, r.out)
  const match = /^token ([0-9a-f]{16}\.[0-9a-f]{64})$/m.exec(r.out)
  assert.ok(match, r.out)
  assert.match(r.out, /^limits:/m)
  return match[1]
}
function after(f, token) {
  const count = spawned
  const remoteCount = f.remote.calls.length
  const r = command(f.env, f.root, 'after', token)
  assert.equal(spawned, count, 'after must not spawn git or a real gh in tests')
  assert.equal(r.code, 0, r.out)
  if (/^remote: skipped /m.test(r.out)) assert.equal(f.remote.calls.length, remoteCount, 'skipped remote must not start gh')
  return r.out
}
const manifest = token => path.join(manifestDir, token.split('.')[0] + '.json')
const include = (f, target) => fs.appendFileSync(path.join(f.root, '.git', 'config'),
  `\n[include]\n\tpath = ${target.replaceAll('\\', '/')}\n`)

module.exports = { test, assert, fs, path, child, spawnSync, tmpdir, crypto, tempRoot, manifestDir, cli, check, sandboxHint, localAfterHint, remoteAfterHint, inside, fixturePath, sameFixturePath, insideFixture, assertChanged, fixture, command, before, after, manifest, include, spawned: () => spawned }
