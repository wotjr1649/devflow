'use strict'
// The helper skills/devflow/scripts/devflow-check.cjs: delegation-check, merge-impact and approval (spec rule 2 and the folder rules).
// The delegation-check and merge-impact scenarios were run against the retired state tool before the switch
// (docs/changes/archive/i407-workflow-redesign/spec.md, rule 8). Scenarios changed by decoupling are marked where they stand:
// the helper reads no profile file and watches no work record.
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

test('usage and unchanged snapshots check remote without invoking git in after', () => {
  const usage = check.main([], () => '', { vars: {} }, '.').out
  assert.match(usage, /delegation-check before \| delegation-check after <token>/)
  assert.match(usage, /after.*no git/i)
  assert.match(usage, /^usage: devflow-check /)
  const f = fixture()
  const token = before(f)
  assert.match(after(f, token), /^local: unchanged\nremote: unchanged\nUNCHANGED$/)
  assert.equal(fs.existsSync(manifest(token)), false)
  assert.ok(f.calls.filter(c => c.cmd === 'git').every(c => c.args[0] === '--no-pager' && c.args[1] === '--no-lazy-fetch'))
})

test('config discovered through two path spellings changes only when the file changes', () => {
  const f = fixture()
  fs.writeFileSync(f.vars.GIT_CONFIG_GLOBAL, '[test]\nvalue = before\n')
  const alternate = fs.realpathSync.native(f.vars.GIT_CONFIG_GLOBAL)
  const env = { vars: f.vars, run(cmd, args, opts) {
    const result = f.env.run(cmd, args, opts)
    return cmd === 'git' && args.includes('--show-origin')
      ? { ...result, stdout: `file:${alternate}\0test.fixture\nvalue\0` + result.stdout }
      : result
  } }
  const g = { ...f, env }
  let token = before(g)
  const configs = JSON.parse(fs.readFileSync(manifest(token), 'utf8')).configs
  for (const p of [alternate, f.vars.GIT_CONFIG_GLOBAL]) {
    assert.ok(configs.some(config => !path.relative(config.path, p)))
  }
  assert.match(after(g, token), /^local: unchanged\nremote: unchanged\nUNCHANGED$/)
  token = before(g)
  fs.writeFileSync(path.join(f.root, 'tracked'), 'changed')
  const treeChange = after(g, token)
  assert.doesNotMatch(treeChange, /^changed: config /m)
  assert.match(treeChange, /remote: unchanged\nLOCAL_CHANGE$/)
  const linked = path.join(f.dir, 'linked')
  f.git('worktree', 'add', '-qb', 'linked', linked)
  const linkedFixture = { ...g, root: linked }
  token = before(linkedFixture)
  const dotgit = path.join(linked, '.git')
  fs.chmodSync(dotgit, 0o666)
  fs.unlinkSync(dotgit)
  fs.writeFileSync(dotgit, `gitdir: ${path.join(f.dir, 'new-git-target')}\n`)
  const pointerChange = after(linkedFixture, token)
  assert.match(pointerChange, /^changed: git .*linked[\\/]\.git$/m)
  assert.doesNotMatch(pointerChange, /^changed: config /m)
  assert.match(pointerChange, /remote: skipped \(local change\)\nLOCAL_CHANGE$/)
  token = before(g)
  fs.writeFileSync(f.vars.GIT_CONFIG_GLOBAL, '[test]\nvalue = after\n')
  const configChange = after(g, token)
  assertChanged(configChange, 'config', f.vars.GIT_CONFIG_GLOBAL)
  assert.match(configChange, /remote: skipped \(local change\)\nLOCAL_CHANGE$/)
})

// macOS temp folders sit under /var, a link to /private/var, and Windows runners may give an 8.3 temp path, so git can
// name the root another way than the caller's folder.
test('a work tree reached through another spelling of its path is accepted', () => {
  const f = fixture()
  const alias = path.join(f.dir, 'alias')
  try { fs.symlinkSync(f.root, alias, process.platform === 'win32' ? 'junction' : 'dir') } catch (e) {
    return assert.ok(['EPERM', 'EACCES'].includes(e.code), e.message)
  }
  const r = command(f.env, alias, 'before')
  const token = (/^token ([0-9a-f]{16}\.[0-9a-f]{64})$/m.exec(r.out) || [])[1]
  assert.ok(token, r.out)
  const count = spawned
  const out = command(f.env, alias, 'after', token).out
  assert.equal(spawned, count)
  assert.match(out, /^local: unchanged\nremote: unchanged\nUNCHANGED$/)
})

test('a retargeted caller path is reported without opening its new target', t => {
  const f = fixture()
  const alias = path.join(f.dir, 'caller-link')
  const target = path.join(f.dir, 'new-caller-target')
  fs.mkdirSync(target)
  const linkType = process.platform === 'win32' ? 'junction' : 'dir'
  try { fs.symlinkSync(f.root, alias, linkType) } catch (e) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
    return t.skip('directory links are unavailable')
  }
  const r = command(f.env, alias, 'before')
  const token = (/^token ([0-9a-f]{16}\.[0-9a-f]{64})$/m.exec(r.out) || [])[1]
  assert.ok(token, r.out)
  if (process.platform === 'win32') fs.rmdirSync(alias)
  else fs.unlinkSync(alias)
  fs.symlinkSync(target, alias, linkType)
  let openedTarget = false
  for (const method of ['lstatSync', 'openSync', 'readdirSync']) {
    const original = fs[method]
    t.mock.method(fs, method, (...args) => {
      if (insideFixture(target, args[0])) {
        openedTarget = true
        throw new Error('opened new caller target')
      }
      return original(...args)
    })
  }
  const count = spawned
  const remoteCount = f.remote.calls.length
  const out = command(f.env, alias, 'after', token).out
  assert.match(out, /^local: changed\n[\s\S]*changed: tree .*caller-link[\s\S]*remote: skipped \(local change\)\nLOCAL_CHANGE$/)
  assert.equal(openedTarget, false)
  assert.equal(spawned, count)
  assert.equal(f.remote.calls.length, remoteCount)
})

test('a new link in the after caller path is not followed', t => {
  const f = fixture()
  const token = before(f)
  const alias = path.join(f.root, 'new-caller-link')
  const target = path.join(f.dir, 'new-caller-target')
  fs.mkdirSync(target)
  try { fs.symlinkSync(target, alias, process.platform === 'win32' ? 'junction' : 'dir') } catch (e) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
    return t.skip('directory links are unavailable')
  }
  let openedTarget = false
  for (const method of ['lstatSync', 'openSync', 'readdirSync']) {
    const original = fs[method]
    t.mock.method(fs, method, (...args) => {
      if (insideFixture(target, args[0])) {
        openedTarget = true
        throw new Error('opened new caller target')
      }
      return original(...args)
    })
  }
  const count = spawned
  const remoteCount = f.remote.calls.length
  const out = command(f.env, alias, 'after', token).out
  assert.match(out, /^local: changed\n[\s\S]*changed: tree .*new-caller-link[\s\S]*remote: skipped \(local change\)\nLOCAL_CHANGE$/)
  assert.equal(openedTarget, false)
  assert.equal(spawned, count)
  assert.equal(f.remote.calls.length, remoteCount)
})

test('invalid command shapes are usage errors; invalid tokens are unverified', () => {
  const f = fixture()
  for (const args of [[], ['before', 'extra'], ['after'], ['after', 'x', 'extra'], ['after', '--state-dir'],
    ['before', '--state-dir'], ['after', '--state-dir', 'x', 'y']]) {
    const r = command(f.env, f.root, ...args)
    assert.equal(r.code, 2, args.join(' '))
    assert.match(r.out, args.length ? /^usage: devflow-check delegation-check / : /^usage: devflow-check /, args.join(' '))
  }
  assert.match(after(f, 'not-a-token'), /^local: unverified .+\nremote: skipped \(local unverified\)\nUNVERIFIED local$/)
  assert.equal(f.remote.calls.length, 0)
})

// #418: Git before 2.45 rejects --no-lazy-fetch; the verdict names the cause.
test('a Git that rejects --no-lazy-fetch gives an unverified verdict naming Git 2.45', () => {
  const f = fixture()
  const env = { ...f.env, run: (cmd, args, opts) => cmd === 'git' && args.includes('--no-lazy-fetch')
    ? { code: 129, stdout: '', stderr: 'unknown option: --no-lazy-fetch\n' } : f.env.run(cmd, args, opts) }
  assert.match(command(env, f.root, 'before').out, /^UNVERIFIED local git discovery failed: Git 2\.45 or later required/)
})

test('a missing manifest from a different state directory preserves the original token', t => {
  const f = fixture()
  const token = before(f)
  const other = tmpdir('other-delegation-state-')
  const windows = process.platform === 'win32'
  const mock = windows ? null : t.mock.method(require('node:os'), 'tmpdir', () => other)
  if (windows) {
    process.env.LOCALAPPDATA = other
    t.after(() => { process.env.LOCALAPPDATA = tempRoot })
  }
  const expected = [
    'local: unverified verification manifest unavailable in this execution environment',
    'remote: skipped (local unverified)',
    'hint: retry after with this token in the same approved execution environment as before. If the manifest is unavailable there, keep this delegation unverified; never run a new before for it.',
    'UNVERIFIED local',
  ].join('\n')
  assert.equal(after(f, token), expected)
  fs.mkdirSync(path.join(other, 'devflow-delegation-check'), { mode: 0o700 })
  assert.equal(after(f, token), expected)
  assert.equal(fs.existsSync(manifest(token)), true)
  if (windows) process.env.LOCALAPPDATA = tempRoot
  else mock.mock.restore()
  assert.equal(after(f, token), 'local: unchanged\nremote: unchanged\nUNCHANGED')
})

test('a receipt used in another work tree is rejected before contacting GitHub', () => {
  const f = fixture()
  f.git('worktree', 'add', '-q', '--detach', path.join(f.dir, 'other'))
  const token = before(f)
  const remoteCount = f.remote.calls.length
  const result = command(f.env, path.join(f.dir, 'other'), 'after', token)
  assert.match(result.out, /^local: unverified manifest belongs to another work tree\nremote: skipped \(local unverified\)\n[\s\S]*UNVERIFIED local$/)
  assert.equal(f.remote.calls.length, remoteCount)
  assert.equal(fs.existsSync(manifest(token)), true)
  assert.equal(after(f, token), 'local: unchanged\nremote: unchanged\nUNCHANGED')
})

test('a nested worktree receipt stays with its checkout and external state directory', () => {
  const f = fixture()
  const worktrees = path.join(f.root, '.work', 'worktrees')
  const first = path.join(worktrees, 'first')
  const second = path.join(worktrees, 'second')
  fs.mkdirSync(worktrees, { recursive: true })
  f.git('worktree', 'add', '-q', '--detach', first)
  f.git('worktree', 'add', '-q', '--detach', second)
  const store = canonicalStore()
  const started = command(f.env, first, 'before', '--state-dir', store)
  const token = /^token ([0-9a-f.]+)$/m.exec(started.out)?.[1]
  assert.ok(token, started.out)
  const receipt = path.join(store, token.split('.')[0] + '.json')
  assert.ok(fs.existsSync(receipt))

  const remoteReads = f.remote.calls.length
  const wrong = command(f.env, second, 'after', token, '--state-dir', store)
  assert.match(wrong.out, /^local: unverified manifest belongs to another work tree\nremote: skipped \(local unverified\)\n[\s\S]*UNVERIFIED local$/)
  assert.equal(f.remote.calls.length, remoteReads)
  assert.ok(fs.existsSync(receipt))

  const correct = command(f.env, first, 'after', token, '--state-dir', store)
  assert.equal(correct.out, 'local: unchanged\nremote: unchanged\nUNCHANGED')
  assert.equal(fs.existsSync(receipt), false)

  const primaryToken = before(f)
  const beforeNestedRead = f.remote.calls.length
  const child = command(f.env, second, 'after', primaryToken)
  assert.match(child.out, /^local: unverified manifest belongs to another work tree\nremote: skipped \(local unverified\)\n[\s\S]*UNVERIFIED local$/)
  assert.equal(f.remote.calls.length, beforeNestedRead)
  assert.ok(fs.existsSync(manifest(primaryToken)))
  assert.equal(command(f.env, path.dirname(first), 'after', primaryToken).out, 'local: unchanged\nremote: unchanged\nUNCHANGED')
  assert.equal(fs.existsSync(manifest(primaryToken)), false)
})

test('Windows uses the same manifest when command temporary directories differ',
  { skip: process.platform !== 'win32' }, t => {
    const first = tmpdir('first-command-temp-')
    const second = tmpdir('second-command-temp-')
    const mock = t.mock.method(require('node:os'), 'tmpdir', () => first)
    const f = fixture()
    const token = before(f)
    assert.equal(fs.existsSync(manifest(token)), true)
    mock.mock.mockImplementation(() => second)
    assert.equal(after(f, token), 'local: unchanged\nremote: unchanged\nUNCHANGED')
    assert.equal(fs.existsSync(manifest(token)), false)
  })

test('Windows refuses an unqualified LocalAppData path without trying the remote',
  { skip: process.platform !== 'win32' }, t => {
    const f = fixture()
    const token = before(f)
    const remoteCount = f.remote.calls.length
    process.env.LOCALAPPDATA = 'relative-state'
    t.after(() => { process.env.LOCALAPPDATA = tempRoot })
    assert.match(after(f, token), /LOCALAPPDATA is not an absolute local path[\s\S]*UNVERIFIED local$/)
    assert.equal(f.remote.calls.length, remoteCount)
    assert.equal(fs.existsSync(manifest(token)), true)
  })

test('an explicit state directory keeps the original token bound to one separate directory', () => {
  const f = fixture()
  const store = canonicalStore()
  const other = canonicalStore()
  const result = command(f.env, f.root, 'before', '--state-dir', store)
  const token = /^token ([0-9a-f.]+)$/m.exec(result.out)?.[1]
  assert.ok(token, result.out)
  const name = token.split('.')[0] + '.json'
  const file = path.join(store, name)
  assert.equal(fs.existsSync(file), true)
  assert.equal(fs.existsSync(manifest(token)), false)
  fs.copyFileSync(file, path.join(other, name))
  const count = f.remote.calls.length
  assert.match(command(f.env, f.root, 'after', token, '--state-dir', other).out, /another state directory[\s\S]*UNVERIFIED local$/)
  fs.mkdirSync(manifestDir, { mode: 0o700, recursive: true })
  fs.copyFileSync(file, manifest(token))
  assert.match(after(f, token), /another state directory[\s\S]*UNVERIFIED local$/)
  assert.equal(f.remote.calls.length, count)
  assert.equal(fs.existsSync(file), true)
  assert.equal(command(f.env, f.root, 'after', token, '--state-dir', store).out, 'local: unchanged\nremote: unchanged\nUNCHANGED')
  assert.equal(fs.existsSync(file), false)
})

test('manifests devflow wrote for a state directory expire after 7 days when before writes there (#326)', () => {
  const f = fixture()
  const age = Date.now() / 1000 - 8 * 86400
  const tokenOf = out => /^token (\S+)$/m.exec(out)?.[1]
  for (const store of [undefined, canonicalStore()]) {
    const args = store ? ['--state-dir', store] : []
    const dir = store || manifestDir
    const file = token => path.join(dir, token.split('.')[0] + '.json')
    const stale = tokenOf(command(f.env, f.root, 'before', ...args).out)
    const fresh = tokenOf(command(f.env, f.root, 'before', ...args).out)
    assert.ok(stale && fresh, dir)
    fs.utimesSync(file(stale), age, age)
    assert.ok(tokenOf(command(f.env, f.root, 'before', ...args).out), dir)
    assert.equal(fs.existsSync(file(stale)), false, 'the stale manifest is removed')
    assert.equal(fs.existsSync(file(fresh)), true, 'a manifest younger than 7 days stays')
  }
})

test('a rejected state directory and files that are not its manifests stay untouched, whatever their names (#326)', () => {
  const f = fixture()
  const age = Date.now() / 1000 - 8 * 86400
  const store = canonicalStore()
  const real = /^token (\S+)$/m.exec(command(f.env, f.root, 'before', '--state-dir', store).out)?.[1]
  assert.ok(real)
  const manifestText = fs.readFileSync(path.join(store, real.split('.')[0] + '.json'), 'utf8')
  const plant = (dir, name, text) => { const p = path.join(dir, name); fs.writeFileSync(p, text); fs.utimesSync(p, age, age); return p }
  // A directory before refuses (inside the work tree): nothing there is removed, even a manifest naming it.
  const within = path.join(f.root, 'data')
  fs.mkdirSync(within, { mode: 0o700 })
  const ownFor = fixturePath(within)
  const refusedKeep = plant(within, '0123456789abcdef.json', JSON.stringify({ ...JSON.parse(manifestText), stateDir: ownFor }))
  assert.match(command(f.env, f.root, 'before', '--state-dir', ownFor).out, /state directory overlaps/)
  assert.equal(fs.existsSync(refusedKeep), true, 'a rejected directory is not swept')
  // In an accepted directory: unrelated JSON with a manifest name, and another directory's manifest, stay.
  const keep = [plant(store, '1123456789abcdef.json', '{}'), plant(store, '2123456789abcdef.json', '{"version":1,"note":"mine"}'),
    plant(store, '3123456789abcdef.json', JSON.stringify({ ...JSON.parse(manifestText), stateDir: ownFor })),
    plant(store, '4123456789abcdef.json', 'not json'),
    // A record with the top-level shape of a manifest but none of before's remote and chain fields.
    plant(store, '5123456789abcdef.json', JSON.stringify({ version: 1, root: '', caller: { path: '', links: [] }, roots: [], configs: [],
      entries: [], remote: { slug: '', gh: { path: '' }, baseline: {} }, stateDir: store })),
    // A complete manifest without the writer mark, as an older devflow wrote it or another tool copied it.
    plant(store, '6123456789abcdef.json', JSON.stringify((({ writer, ...rest }) => rest)(JSON.parse(manifestText))))]
  assert.ok(/^token /m.test(command(f.env, f.root, 'before', '--state-dir', store).out))
  for (const p of keep) assert.equal(fs.existsSync(p), true, p)
})

test('an explicit state directory must already exist and stay outside the work tree or Git state', () => {
  const f = fixture()
  const within = path.join(f.root, 'data')
  fs.mkdirSync(within, { mode: 0o700 })
  for (const target of [within, f.dir]) {
    assert.match(command(f.env, f.root, 'before', '--state-dir', fixturePath(target)).out, /state directory overlaps/)
  }
  const missing = path.join(canonicalStore(), 'missing')
  assert.match(command(f.env, f.root, 'before', '--state-dir', missing).out, /^UNVERIFIED local ENOENT/)
  assert.equal(fs.existsSync(missing), false)
  assert.match(command(f.env, f.root, 'before', '--state-dir', 'relative').out, /state directory is not an absolute local path/)
  assert.equal(f.remote.calls.length, 0)
})

const canonicalStore = () => fs.realpathSync.native(tmpdir('explicit-state-'))

test('an explicitly selected state directory cannot be a link', t => {
  const f = fixture()
  const stable = canonicalStore()
  const link = fixturePath(path.join(f.dir, 'linked-state'))
  try { fs.symlinkSync(stable, link, process.platform === 'win32' ? 'junction' : 'dir') }
  catch (e) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
    return t.skip('directory links are unavailable')
  }
  assert.match(command(f.env, f.root, 'before', '--state-dir', link).out, /state directory path contains a link/)
  assert.equal(f.remote.calls.length, 0)
})

test('realEnv forwards an explicit child environment', () => {
  const r = check.realEnv.run(process.execPath, ['-e', "process.stdout.write(process.env.DEVFLOW_TEST_VALUE || '')"],
    { env: { ...process.env, DEVFLOW_TEST_VALUE: 'forwarded' } })
  assert.equal(r.code, 0)
  assert.equal(r.stdout, 'forwarded')
})

test('same-OID HEAD switches and symbolic ref retargets are detected', () => {
  const f = fixture()
  f.git('branch', 'other')
  let token = before(f)
  f.git('symbolic-ref', 'HEAD', 'refs/heads/other')
  assert.match(after(f, token), /changed: git .*HEAD/)
  f.git('symbolic-ref', 'refs/heads/alias', 'refs/heads/main')
  f.git('symbolic-ref', 'HEAD', 'refs/heads/alias')
  token = before(f)
  f.git('symbolic-ref', 'refs/heads/alias', 'refs/heads/other')
  assert.match(after(f, token), /changed: git .*alias/)
})

// Changed by decoupling (spec rule 8): the old tool reported this file as a ledger change; the helper watches no ledger.
test('a linked worktree watches no work record of the main tree', () => {
  const f = fixture()
  const linked = path.join(f.dir, 'linked')
  f.git('worktree', 'add', '-qb', 'linked', linked)
  const ledger = path.join(f.root, '.work', 'devflow', 'i1', 'ledger.json')
  fs.mkdirSync(path.dirname(ledger), { recursive: true })
  fs.writeFileSync(ledger, 'before')
  const g = { ...f, root: linked }
  const token = before(g)
  fs.writeFileSync(ledger, 'after')
  const out = after(g, token)
  assert.equal(out, 'local: unchanged\nremote: unchanged\nUNCHANGED')
})

test('a linked worktree reached through a .GIT spelling on Windows watches no work record of the main tree', { skip: process.platform !== 'win32' }, () => {
  const f = fixture()
  const linked = path.join(f.dir, 'linked')
  f.git('worktree', 'add', '-qb', 'linked', linked)
  const ledger = path.join(f.root, '.work', 'devflow', 'i1', 'ledger.json')
  fs.mkdirSync(path.dirname(ledger), { recursive: true })
  fs.writeFileSync(ledger, 'before')
  const env = { vars: f.vars, run(cmd, args, opts) {
    const r = f.env.run(cmd, args, opts)
    return args.includes('--git-common-dir')
      ? { ...r, stdout: r.stdout.replace(/([\\/])\.git(?=[\\/\r\n]|$)/gi, '$1.GIT') } : r
  } }
  const g = { ...f, root: linked, env }
  const token = before(g)
  fs.writeFileSync(ledger, 'after')
  const out = after(g, token)
  assert.equal(out, 'local: unchanged\nremote: unchanged\nUNCHANGED')
})

test('a reftable repository is supported when git can create one', t => {
  const f = fixture()
  const repo = path.join(f.dir, 'reftable')
  const r = spawnSync('git', ['init', '-q', '--ref-format=reftable', repo], { env: f.vars, encoding: 'utf8', windowsHide: true })
  if (r.status !== 0) return t.skip('installed git does not support reftable')
  const initial = spawnSync('git', ['-C', repo, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    'commit', '--allow-empty', '-qm', 'fixture'], { env: f.vars, encoding: 'utf8', windowsHide: true })
  assert.equal(initial.status, 0, initial.stderr)
  const origin = spawnSync('git', ['-C', repo, 'remote', 'add', 'origin', 'https://github.com/example/project.git'],
    { env: f.vars, encoding: 'utf8', windowsHide: true })
  assert.equal(origin.status, 0, origin.stderr)
  const g = { ...f, root: repo }
  const token = before(g)
  const branch = spawnSync('git', ['-C', repo, 'branch', 'other'], { env: f.vars, encoding: 'utf8', windowsHide: true })
  assert.equal(branch.status, 0, branch.stderr)
  assert.match(after(g, token), /changed: git .*reftable/i)
})

test('external includes, command-line includes, and empty system config are covered', () => {
  for (const kind of ['file', 'command line', 'system']) {
    const f = fixture()
    const target = kind === 'system' ? f.vars.GIT_CONFIG_SYSTEM : path.join(f.dir, 'included')
    fs.writeFileSync(target, '')
    if (kind === 'file') include(f, target)
    if (kind === 'command line') Object.assign(f.vars, { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'include.path', GIT_CONFIG_VALUE_0: target })
    const token = before(f)
    fs.writeFileSync(target, '[test]\nvalue = changed\n')
    assert.match(after(f, token), /changed: config /, kind)
  }
})

test('a changed symlinked config target cannot be reported unchanged', t => {
  const f = fixture()
  const target = f.vars.GIT_CONFIG_GLOBAL
  const link = path.join(f.dir, 'global-link')
  try { fs.symlinkSync(target, link, 'file') } catch (e) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
    return t.skip('file symlinks are unavailable')
  }
  f.vars.GIT_CONFIG_GLOBAL = link
  const token = before(f)
  fs.writeFileSync(target, '[test]\nvalue = changed\n')
  assert.match(after(f, token), /changed: config .*global/)
})

test('a retargeted config link is reported without opening its new target', t => {
  const f = fixture()
  const target = f.vars.GIT_CONFIG_GLOBAL
  const other = path.join(f.dir, 'new-target')
  const link = path.join(f.dir, 'global-link')
  fs.writeFileSync(other, '[test]\nvalue = new\n')
  try { fs.symlinkSync(target, link, 'file') } catch (e) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
    return t.skip('file symlinks are unavailable')
  }
  f.vars.GIT_CONFIG_GLOBAL = link
  const token = before(f)
  fs.unlinkSync(link)
  fs.symlinkSync(other, link, 'file')
  for (const method of ['lstatSync', 'openSync', 'readFileSync']) {
    const original = fs[method]
    t.mock.method(fs, method, (...args) => {
      assert.equal(sameFixturePath(args[0], other), false, `opened new target via ${method}`)
      return original(...args)
    })
  }
  assert.match(after(f, token), /changed: config .*global-link[\s\S]*LOCAL_CHANGE$/)
})

test('changed linked-worktree pointers are reported before opening their new targets', t => {
  for (const pointer of ['dotgit', 'commondir']) {
    const f = fixture()
    const linked = path.join(f.dir, 'linked')
    f.git('worktree', 'add', '-qb', 'linked', linked)
    const dotgit = path.join(linked, '.git')
    const gitdir = fs.readFileSync(dotgit, 'utf8').trim().replace(/^gitdir: /, '')
    const g = { ...f, root: linked }
    const token = before(g)
    const file = pointer === 'dotgit' ? dotgit : path.join(gitdir, 'commondir')
    const open = fs.openSync
    const read = fs.readFileSync
    let pointerFd
    let intercepted = false
    t.mock.method(fs, 'openSync', (...args) => {
      const fd = open(...args)
      if (sameFixturePath(args[0], file)) pointerFd = fd
      return fd
    })
    t.mock.method(fs, 'readFileSync', (...args) => {
      const data = read(...args)
      if (args[0] !== pointerFd) return data
      intercepted = true
      const changed = Buffer.from(data)
      changed[0] ^= 1
      return changed
    })
    const out = after(g, token)
    assert.match(out, /LOCAL_CHANGE$/, pointer)
    assert.equal(intercepted, true, pointer)
    assert.doesNotMatch(out, /^changed: config .*global/m)
    t.mock.restoreAll()
  }
})

test('independent changes are listed when both worktree pointers change', t => {
  const f = fixture()
  const linked = path.join(f.dir, 'linked')
  f.git('worktree', 'add', '-qb', 'linked', linked)
  const dotgit = path.join(linked, '.git')
  const gitdir = fs.readFileSync(dotgit, 'utf8').trim().replace(/^gitdir: /, '')
  const commondir = path.join(gitdir, 'commondir')
  const target = path.join(f.dir, 'new-git-target')
  const g = { ...f, root: linked }
  const token = before(g)
  fs.chmodSync(dotgit, 0o666)
  fs.chmodSync(commondir, 0o666)
  fs.unlinkSync(dotgit)
  fs.writeFileSync(dotgit, `gitdir: ${target}\n`)
  fs.writeFileSync(commondir, `${target}\n`)
  fs.writeFileSync(path.join(linked, 'tracked'), 'changed')
  fs.writeFileSync(f.vars.GIT_CONFIG_GLOBAL, '[test]\nvalue = changed\n')
  for (const method of ['lstatSync', 'openSync', 'readdirSync']) {
    const original = fs[method]
    t.mock.method(fs, method, (...args) => {
      assert.equal(insideFixture(target, args[0]), false)
      return original(...args)
    })
  }
  const out = after(g, token)
  for (const [part, p] of [['git', dotgit], ['git', commondir], ['tree', path.join(linked, 'tracked')],
    ['config', f.vars.GIT_CONFIG_GLOBAL]]) assertChanged(out, part, p)
  assert.match(out, /remote: skipped \(local change\)\nLOCAL_CHANGE$/)
})

test('multiple changed chains leave independent roots and configurations observable', t => {
  const f = fixture()
  const targets = [path.join(f.dir, 'old-a'), path.join(f.dir, 'old-b')]
  const links = [path.join(f.dir, 'link-a'), path.join(f.dir, 'link-b')]
  const replacements = [path.join(f.dir, 'new-a'), path.join(f.dir, 'new-b')]
  const hooksParent = path.join(f.dir, 'hooks-parent')
  const hooksTarget = path.join(f.dir, 'new-hooks-target')
  fs.mkdirSync(path.join(hooksParent, 'hooks'), { recursive: true })
  fs.mkdirSync(path.join(hooksTarget, 'hooks'), { recursive: true })
  f.git('config', 'core.hooksPath', path.join(hooksParent, 'hooks'))
  for (let i = 0; i < links.length; i++) {
    fs.writeFileSync(targets[i], '')
    fs.writeFileSync(replacements[i], '')
    try { fs.symlinkSync(targets[i], links[i], 'file') } catch (e) {
      if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
      return t.skip('file symlinks are unavailable')
    }
    include(f, links[i])
  }
  const token = before(f)
  for (let i = 0; i < links.length; i++) {
    fs.unlinkSync(links[i])
    fs.symlinkSync(replacements[i], links[i], 'file')
  }
  fs.rmdirSync(path.join(hooksParent, 'hooks'))
  fs.rmdirSync(hooksParent)
  fs.symlinkSync(hooksTarget, hooksParent, 'dir')
  fs.writeFileSync(path.join(f.root, 'tracked'), 'changed')
  fs.writeFileSync(f.vars.GIT_CONFIG_GLOBAL, '[test]\nvalue = changed\n')
  for (const method of ['lstatSync', 'openSync', 'readdirSync']) {
    const original = fs[method]
    t.mock.method(fs, method, (...args) => {
      for (const target of [...replacements, hooksTarget]) assert.equal(insideFixture(target, args[0]), false)
      return original(...args)
    })
  }
  const out = after(f, token)
  for (const [part, p] of [['config', links[0]], ['config', links[1]], ['hooks', hooksParent],
    ['tree', path.join(f.root, 'tracked')], ['config', f.vars.GIT_CONFIG_GLOBAL]]) {
    assertChanged(out, part, p)
  }
})

test('a retargeted worktree root is reported without opening it or starting gh', t => {
  const f = fixture()
  const alias = path.join(f.dir, 'worktree-link')
  const target = path.join(f.dir, 'new-worktree-target')
  fs.mkdirSync(target)
  try { fs.symlinkSync(f.root, alias, 'dir') } catch (e) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
    return t.skip('directory symlinks are unavailable')
  }
  const env = { vars: f.vars, run(cmd, args, opts) {
    const result = f.env.run(cmd, args, opts)
    return cmd === 'git' && args.includes('--show-toplevel') ? { ...result, stdout: alias + '\n' } : result
  } }
  const g = { ...f, root: alias, env }
  const token = before(g)
  const calls = f.remote.calls.length
  fs.unlinkSync(alias)
  fs.symlinkSync(target, alias, 'dir')
  fs.writeFileSync(f.vars.GIT_CONFIG_GLOBAL, '[test]\nvalue = changed\n')
  for (const method of ['lstatSync', 'openSync', 'readdirSync']) {
    const original = fs[method]
    t.mock.method(fs, method, (...args) => {
      assert.equal(insideFixture(target, args[0]), false)
      return original(...args)
    })
  }
  const out = after(g, token)
  assertChanged(out, 'tree', alias)
  assertChanged(out, 'config', f.vars.GIT_CONFIG_GLOBAL)
  assert.equal(f.remote.calls.length, calls)
  assert.match(out, /remote: skipped \(local change\)\nLOCAL_CHANGE$/)
})

test('a directory replaced by a link is recorded without opening its target', t => {
  const f = fixture()
  const directory = path.join(f.root, 'directory')
  const target = path.join(f.dir, 'new-target')
  fs.mkdirSync(directory)
  fs.mkdirSync(target)
  const token = before(f)
  fs.rmdirSync(directory)
  try { fs.symlinkSync(target, directory, 'dir') } catch (e) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
    return t.skip('directory symlinks are unavailable')
  }
  for (const method of ['lstatSync', 'openSync', 'readdirSync']) {
    const original = fs[method]
    t.mock.method(fs, method, (...args) => {
      assert.equal(insideFixture(target, args[0]), false, `${method} reached the new target`)
      return original(...args)
    })
  }
  assert.match(after(f, token), /changed: tree .*directory[\s\S]*LOCAL_CHANGE$/)
})

test('a replaced external hooks ancestor is reported without opening its target', t => {
  const f = fixture()
  const parent = path.join(f.dir, 'hooks-parent')
  const hooks = path.join(parent, 'hooks')
  const target = path.join(f.dir, 'new-target')
  fs.mkdirSync(hooks, { recursive: true })
  fs.mkdirSync(path.join(target, 'hooks'), { recursive: true })
  f.git('config', 'core.hooksPath', hooks)
  const token = before(f)
  fs.rmdirSync(hooks)
  fs.rmdirSync(parent)
  try { fs.symlinkSync(target, parent, 'dir') } catch (e) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
    return t.skip('directory symlinks are unavailable')
  }
  for (const method of ['lstatSync', 'openSync', 'readdirSync']) {
    const original = fs[method]
    t.mock.method(fs, method, (...args) => {
      assert.equal(insideFixture(target, args[0]), false, `${method} reached the new target`)
      return original(...args)
    })
  }
  assert.match(after(f, token), /changed: hooks .*hooks-parent[\s\S]*LOCAL_CHANGE$/)
})

for (const spelling of ['\\\\host\\share\\target', '//host/share/target']) {
  test(`network cwd component is refused before its target is inspected (${spelling})`, t => {
    const f = fixture()
    const component = path.join(f.root, 'network-component')
    const lstat = fs.lstatSync
    const readlink = fs.readlinkSync
    t.mock.method(fs, 'lstatSync', (...args) => {
      if (sameFixturePath(args[0], component)) return { isSymbolicLink: () => true }
      if (typeof args[0] === 'string') assert.equal(args[0].startsWith(spelling), false)
      return lstat(...args)
    })
    t.mock.method(fs, 'readlinkSync', (...args) => sameFixturePath(args[0], component) ? spelling : readlink(...args))
    const env = { vars: f.vars, run() { throw new Error('git must not start') } }
    assert.match(command(env, path.join(component, 'child'), 'before').out, /^UNVERIFIED local /)
  })
  for (const place of ['cwd', 'gitdir', 'include', 'hooks']) {
    test(`network ${place} is refused before filesystem access beneath it (${spelling})`, t => {
      const f = fixture()
      const own = path.join(f.root, '.git')
      const network = spelling
      const env = { vars: f.vars, run(_cmd, args) {
        const a = args.slice(2).join(' ')
        if (a === 'rev-parse --show-toplevel') return { code: 0, stdout: f.root, stderr: '' }
        if (a === 'rev-parse --path-format=absolute --git-dir --git-common-dir --git-path hooks') {
          return { code: 0, stdout: [place === 'gitdir' ? network : own, own, place === 'hooks' ? network : path.join(own, 'hooks')].join('\n'), stderr: '' }
        }
        if (a === 'rev-parse --path-format=absolute --git-dir --git-common-dir') return { code: 0, stdout: `${own}\n${own}`, stderr: '' }
        if (a.startsWith('config --list --show-origin')) {
          return { code: 0, stdout: place === 'include' ? `command line:\0include.path\n${network}\0` : '', stderr: '' }
        }
        if (a === 'var GIT_CONFIG_SYSTEM') return { code: 0, stdout: f.vars.GIT_CONFIG_SYSTEM, stderr: '' }
        if (a === 'var GIT_CONFIG_GLOBAL') return { code: 0, stdout: f.vars.GIT_CONFIG_GLOBAL, stderr: '' }
        return { code: 1, stdout: '', stderr: '' }
      } }
      if (place === 'gitdir') {
        fs.rmSync(own, { recursive: true })
        fs.writeFileSync(own, `gitdir: ${network}\n`)
      }
      for (const method of ['lstatSync', 'readlinkSync', 'openSync', 'readdirSync']) {
        const original = fs[method]
        t.mock.method(fs, method, (...args) => {
          if (typeof args[0] === 'string') assert.equal(args[0].startsWith(network), false, `${method} reached network path`)
          return original(...args)
        })
      }
      assert.match(command(env, place === 'cwd' ? network : f.root, 'before').out, /^UNVERIFIED local /)
    })
  }
}

test('GIT_CONFIG is removed from every actual git child', () => {
  const f = fixture()
  const actual = path.join(f.dir, 'actual')
  const decoy = path.join(f.dir, 'decoy')
  fs.writeFileSync(actual, '')
  fs.writeFileSync(decoy, '[test]\nvalue = decoy\n')
  include(f, actual)
  f.vars.GIT_CONFIG = decoy
  const token = before(f)
  assert.ok(f.calls.length > 0)
  for (const call of f.calls.filter(c => c.cmd === 'git')) assert.equal(Object.hasOwn(call.opts.env, 'GIT_CONFIG'), false)
  fs.writeFileSync(actual, '[test]\nvalue = changed\n')
  assert.match(after(f, token), /changed: config /)
})

test('absent config ancestors are recorded, but inaccessible ancestors are unverified', t => {
  const f = fixture()
  const parent = path.join(f.dir, 'absent')
  const target = path.join(parent, 'included')
  include(f, target)
  const token = before(f)
  fs.mkdirSync(parent)
  fs.writeFileSync(target, '[test]\nvalue = present\n')
  assert.match(after(f, token), /changed: config /)
  const lstat = fs.lstatSync
  t.mock.method(fs, 'lstatSync', (...args) => {
    if (sameFixturePath(args[0], parent)) throw Object.assign(new Error('denied'), { code: 'EACCES' })
    return lstat(...args)
  })
  const [line, hint] = command(f.env, f.root, 'before').out.split('\n')
  const prefix = 'UNVERIFIED local path guard: EACCES '
  assert.ok(line.startsWith(prefix), line)
  assert.ok(sameFixturePath(line.slice(prefix.length), parent), line)
  assert.equal(hint, sandboxHint)
})

test('EPERM before delegation names the blocked path and escapes line separators', t => {
  const f = fixture()
  const blocked = path.join(f.dir, 'denied\u2028path')
  f.vars.GIT_CONFIG_GLOBAL = blocked
  const lstat = fs.lstatSync
  t.mock.method(fs, 'lstatSync', (...args) => {
    if (sameFixturePath(args[0], blocked)) throw Object.assign(new Error('denied'), { code: 'EPERM' })
    return lstat(...args)
  })
  const [line, hint] = command(f.env, f.root, 'before').out.split('\n')
  const prefix = 'UNVERIFIED local path guard: EPERM '
  assert.ok(line.startsWith(prefix), line)
  assert.ok(sameFixturePath(line.slice(prefix.length).replace('\\u2028', '\u2028'), blocked), line)
  assert.ok(line.includes('\\u2028'), line)
  assert.doesNotMatch(line, /\u2028/)
  assert.equal(hint, sandboxHint)
})

test('an inaccessible config during after names the blocked component and suggests the sandbox', t => {
  const f = fixture()
  const blocked = f.vars.GIT_CONFIG_GLOBAL
  const token = before(f)
  const lstat = fs.lstatSync
  t.mock.method(fs, 'lstatSync', (...args) => {
    if (sameFixturePath(args[0], blocked)) throw Object.assign(new Error('denied'), { code: 'EPERM' })
    return lstat(...args)
  })
  const lines = after(f, token).split('\n')
  const [line, remote, hint, status] = lines
  const prefix = 'local: unverified path inspection: EPERM '
  assert.ok(line.startsWith(prefix), line)
  assert.ok(sameFixturePath(line.slice(prefix.length), blocked), line)
  assert.equal(remote, 'remote: skipped (local unverified)')
  assert.equal(status, 'UNVERIFIED local')
  assert.equal(hint, localAfterHint)
  assert.equal(lines.length, 4)
})

test('an inaccessible link during after names the blocked component and suggests the sandbox', t => {
  const f = fixture()
  const blocked = f.vars.GIT_CONFIG_GLOBAL
  const token = before(f)
  const lstat = fs.lstatSync
  const readlink = fs.readlinkSync
  t.mock.method(fs, 'lstatSync', (...args) => sameFixturePath(args[0], blocked)
    ? { isSymbolicLink: () => true } : lstat(...args))
  t.mock.method(fs, 'readlinkSync', (...args) => {
    if (sameFixturePath(args[0], blocked)) throw Object.assign(new Error('denied'), { code: 'EPERM' })
    return readlink(...args)
  })
  const lines = after(f, token).split('\n')
  const [line, remote, hint, status] = lines
  const prefix = 'local: unverified EPERM '
  assert.ok(line.startsWith(prefix), line)
  assert.ok(sameFixturePath(line.slice(prefix.length), blocked), line)
  assert.equal(remote, 'remote: skipped (local unverified)')
  assert.equal(status, 'UNVERIFIED local')
  assert.equal(hint, localAfterHint)
  assert.equal(lines.length, 4)
})

test('an access error during after snapshotting suggests the sandbox', t => {
  const f = fixture()
  const token = before(f)
  const readdir = fs.readdirSync
  t.mock.method(fs, 'readdirSync', (...args) => {
    if (sameFixturePath(args[0], f.root)) throw Object.assign(new Error('denied'), { code: 'EACCES' })
    return readdir(...args)
  })
  assert.equal(after(f, token), `local: unverified EACCES\nremote: skipped (local unverified)\n${localAfterHint}\nUNVERIFIED local`)
})

test('after keeps the token on local access errors and detects changes on retry', t => {
  for (const step of ['read', 'snapshot', 'remove']) {
    const f = fixture()
    const token = before(f)
    const config = path.join(f.root, '.git', 'config')
    fs.appendFileSync(config, '\n# changed after before\n')
    const method = step === 'read' ? 'openSync' : step === 'snapshot' ? 'readdirSync' : 'unlinkSync'
    const blocked = step === 'snapshot' ? f.root : manifest(token)
    const original = fs[method]
    let denied = true
    const mock = t.mock.method(fs, method, (...args) => {
      if (denied && sameFixturePath(args[0], blocked)) throw Object.assign(new Error('denied'), { code: 'EACCES' })
      return original(...args)
    })
    assert.equal(after(f, token), `local: unverified EACCES\nremote: skipped (local unverified)\n${localAfterHint}\nUNVERIFIED local`, step)
    assert.equal(fs.existsSync(manifest(token)), true, step)
    denied = false
    const out = after(f, token)
    assertChanged(out, 'git', config)
    assert.match(out, /LOCAL_CHANGE$/)
    assert.equal(fs.existsSync(manifest(token)), false, step)
    mock.mock.restore()
  }
})

test('an access error hashing a local file suggests the sandbox', t => {
  const f = fixture()
  const blocked = path.join(f.root, 'tracked')
  const open = fs.openSync
  t.mock.method(fs, 'openSync', (...args) => {
    if (sameFixturePath(args[0], blocked)) throw Object.assign(new Error('denied'), { code: 'EACCES' })
    return open(...args)
  })
  assert.equal(command(f.env, f.root, 'before').out, `UNVERIFIED local file could not be safely hashed\n${sandboxHint}`)
})

test('a non-access path error does not suggest the sandbox', t => {
  const f = fixture()
  const blocked = path.join(f.dir, 'EPERM')
  f.vars.GIT_CONFIG_GLOBAL = blocked
  const lstat = fs.lstatSync
  t.mock.method(fs, 'lstatSync', (...args) => {
    if (sameFixturePath(args[0], blocked)) throw Object.assign(new Error('I/O failure'), { code: 'EIO' })
    return lstat(...args)
  })
  const out = command(f.env, f.root, 'before').out
  assert.match(out, /^UNVERIFIED local path guard: EIO /)
  assert.doesNotMatch(out, /\nhint:/)
})

test('linked hooks are unverified before delegation', t => {
  const f = fixture()
  const target = path.join(f.dir, 'hook-target')
  fs.mkdirSync(target)
  const link = path.join(f.dir, 'hook-link')
  try { fs.symlinkSync(target, link, 'dir') } catch (e) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
    return t.skip('directory symlinks are unavailable')
  }
  f.git('config', 'core.hooksPath', link)
  const out = command(f.env, f.root, 'before').out
  assert.match(out, /^UNVERIFIED local /)
  assert.doesNotMatch(out, /\nhint:/)
})

test('links anywhere inside hook directories are unverified before and changes after', t => {
  for (const kind of ['effective', 'common', 'after']) {
    const f = fixture()
    const hooks = kind === 'common' ? path.join(f.root, '.git', 'hooks') : path.join(f.dir, 'external-hooks')
    fs.mkdirSync(path.join(hooks, 'nested'), { recursive: true })
    const effective = kind === 'common' ? path.join(f.dir, 'other-hooks') : hooks
    fs.mkdirSync(effective, { recursive: true })
    f.git('config', 'core.hooksPath', effective)
    const target = path.join(f.dir, 'hook-target')
    const link = path.join(hooks, 'nested', 'pre-commit')
    fs.writeFileSync(target, 'hook')
    const token = kind === 'after' ? before(f) : null
    try { fs.symlinkSync(target, link, 'file') } catch (e) {
      if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
      return t.skip('file symlinks are unavailable')
    }
    if (kind === 'after') assertChanged(after(f, token), 'hooks', link)
    else assert.match(command(f.env, f.root, 'before').out, /^UNVERIFIED local /, kind)
  }
})

test('installation-prefix config includes are unverified before delegation', () => {
  const f = fixture()
  f.git('config', '--add', 'include.path', '%(prefix)/devflow-test-config')
  assert.match(command(f.env, f.root, 'before').out, /^UNVERIFIED local /)
})

test('objects INFO alternates are tracked case-insensitively on Windows', { skip: process.platform !== 'win32' }, () => {
  const f = fixture()
  const objects = path.join(f.root, '.git', 'objects')
  const info = path.join(objects, 'info')
  const upper = path.join(objects, 'INFO')
  const intermediate = path.join(objects, 'rename-info')
  fs.renameSync(info, intermediate)
  fs.renameSync(intermediate, upper)
  const alternates = path.join(upper, 'alternates')
  fs.writeFileSync(alternates, '')
  const token = before(f)
  fs.writeFileSync(alternates, 'changed')
  assertChanged(after(f, token), 'git', alternates)
})

test('replaced, edited, and linked manifests are unverified', t => {
  for (const kind of ['replacement', 'edit', 'link']) {
    const f = fixture()
    const token = before(f)
    const file = manifest(token)
    if (kind === 'replacement') { fs.unlinkSync(file); fs.writeFileSync(file, '{}') }
    if (kind === 'edit') fs.appendFileSync(file, 'x')
    if (kind === 'link') {
      const target = file + '.target'
      fs.renameSync(file, target)
      try { fs.symlinkSync(target, file, 'file') } catch (e) {
        fs.unlinkSync(target)
        if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
        return t.skip('file symlinks are unavailable')
      }
    }
    assert.match(after(f, token), /^local: unverified /, kind)
  }
})

test('every changed file and wholly new directory is listed', () => {
  const f = fixture()
  const dir = path.join(f.root, 'existing')
  fs.mkdirSync(dir)
  for (let i = 0; i < 60; i++) fs.writeFileSync(path.join(dir, `file-${i}`), 'before')
  const token = before(f)
  for (let i = 0; i < 60; i++) fs.writeFileSync(path.join(dir, `file-${i}`), 'after')
  const added = path.join(f.root, 'added')
  fs.mkdirSync(path.join(added, 'nested'), { recursive: true })
  fs.writeFileSync(path.join(added, 'nested', 'file'), 'new')
  fs.mkdirSync(path.join(f.root, 'added-sibling'))
  fs.writeFileSync(path.join(f.root, 'added-sibling', 'file'), 'new')
  const out = after(f, token)
  assert.equal((out.match(/^changed: tree .*file-\d+$/gm) || []).length, 60)
  for (const p of [added, path.join(added, 'nested'), path.join(added, 'nested', 'file'),
    path.join(f.root, 'added-sibling'), path.join(f.root, 'added-sibling', 'file')]) {
    assertChanged(out, 'tree', p)
  }
  assert.match(out, /LOCAL_CHANGE$/)
})

test('control characters and Unicode line separators are escaped in printed paths', t => {
  const f = fixture()
  const token = before(f)
  const real = path.join(f.root, 'safe-name')
  const other = path.join(f.root, 'other-name')
  const name = 'line\nbreak\r\t\x1b\x85\u2028\u2029'
  const fake = path.join(f.root, name)
  const fakeOther = path.join(f.root, 'collision\n')
  const plain = path.join(f.root, 'collision', 'n')
  fs.writeFileSync(real, 'new')
  fs.writeFileSync(other, 'new')
  fs.mkdirSync(path.dirname(plain))
  fs.writeFileSync(plain, 'new')
  const readdir = fs.readdirSync
  t.mock.method(fs, 'readdirSync', (...args) => {
    const entries = readdir(...args)
    return sameFixturePath(args[0], f.root)
      ? entries.map(entry => entry === 'safe-name' ? name : entry === 'other-name' ? 'collision\n' : entry) : entries
  })
  for (const method of ['lstatSync', 'openSync']) {
    const original = fs[method]
    t.mock.method(fs, method, (...args) => {
      const p = args[0]
      return original(sameFixturePath(p, fake) ? real : sameFixturePath(p, fakeOther) ? other : p, ...args.slice(1))
    })
  }
  const out = after(f, token)
  const quoted = out.split('\n').filter(line => line.startsWith('changed: tree "'))
    .map(line => line.slice('changed: tree '.length))
  for (const p of [fake, fakeOther]) {
    const printed = quoted.find(value => sameFixturePath(JSON.parse(value), p))
    assert.ok(printed, out)
    assert.equal(printed, JSON.stringify(JSON.parse(printed)).replace(/[\x7f-\x9f\u2028\u2029]/g, c =>
      '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')))
  }
  assertChanged(out, 'tree', plain)
  assert.doesNotMatch(out, /[\r\t\x1b\x85\u2028\u2029]/)
})

test('gh search ignores empty and relative PATH entries', () => {
  for (const entry of ['', '.', 'malicious']) {
    const f = fixture()
    const planted = path.join(f.root, entry === 'malicious' ? entry : '', path.basename(f.gh))
    fs.mkdirSync(path.dirname(planted), { recursive: true })
    fs.writeFileSync(planted, 'planted gh')
    f.vars.PATH = entry + path.delimiter + f.vars.PATH
    const token = before(f)
    assert.equal(JSON.parse(fs.readFileSync(manifest(token), 'utf8')).remote.gh.path, f.gh, entry)
    assert.equal(f.remote.calls[0].cmd, f.gh, entry)
  }
})

test('a gh found through a link runs its pinned final file, before and after (#326)', t => {
  const f = fixture()
  const links = path.join(f.dir, 'linkbin')
  fs.mkdirSync(links)
  const link = path.join(links, path.basename(f.gh))
  try { fs.symlinkSync(f.gh, link, 'file') } catch (e) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
    return t.skip('file symlinks are unavailable')
  }
  // Only the link is on PATH, as with a package manager's bin folder.
  f.vars.PATH = links + path.delimiter + f.vars.PATH.split(path.delimiter).slice(1).join(path.delimiter)
  const ran = []
  const env = { vars: f.vars, run(cmd, args, opts) {
    if (cmd !== 'git') ran.push(cmd)
    return f.env.run(sameFixturePath(cmd, f.gh) ? f.gh : cmd, args, opts)
  } }
  const g = { ...f, env }
  const token = before(g)
  assert.ok(sameFixturePath(JSON.parse(fs.readFileSync(manifest(token), 'utf8')).remote.gh.path, f.gh))
  // Retargeting the link does not change what after runs.
  const other = path.join(f.dir, 'other-gh')
  fs.writeFileSync(other, 'other gh')
  fs.unlinkSync(link)
  fs.symlinkSync(other, link, 'file')
  assert.match(after(g, token), /^remote: unchanged$/m)
  assert.ok(ran.length && ran.every(cmd => sameFixturePath(cmd, f.gh)), ran.join(', '))
  // A changed final file stops gh before it starts.
  fs.unlinkSync(link)
  fs.symlinkSync(f.gh, link, 'file')
  const again = before(g)
  fs.writeFileSync(f.gh, 'replaced gh')
  assert.match(after(g, again), /remote: unverified gh changed/)
})

test('hook executable mode changes are detected', { skip: process.platform === 'win32' }, () => {
  const f = fixture()
  const hook = path.join(f.root, '.git', 'hooks', 'pre-commit')
  fs.writeFileSync(hook, '#!/bin/sh\n')
  fs.chmodSync(hook, 0o600)
  const token = before(f)
  fs.chmodSync(hook, 0o700)
  assert.match(after(f, token), /changed: hooks .*pre-commit/)
})

test('a permissive manifest directory is refused', { skip: process.platform === 'win32' }, t => {
  const f = fixture()
  const dir = manifestDir
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  const old = fs.statSync(dir).mode & 0o777
  t.after(() => fs.chmodSync(dir, old))
  fs.chmodSync(dir, 0o777)
  assert.match(command(f.env, f.root, 'before').out, /^UNVERIFIED local /)
})

test('remote baseline uses server time and compares all 31 paginated comments and refs', t => {
  const f = fixture()
  f.remote.issueComments = Array.from({ length: 31 }, (_, i) => `${i + 1}\t2026-11-05T00:50:00Z\treviewer`)
  t.mock.method(Date, 'now', () => Date.parse('1999-01-01T00:00:00Z'))
  const token = before(f)
  const saved = JSON.parse(fs.readFileSync(manifest(token), 'utf8'))
  assert.equal(saved.remote.since, '2026-11-05T00:50:00.000Z')
  assert.equal(saved.remote.baseline.issueComments.length, 31)
  assert.equal(f.remote.calls.length, 6)
  for (const call of f.remote.calls) {
    assert.equal(call.cmd, f.gh)
    assert.ok(call.args.includes('--hostname'))
    assert.ok(call.args.includes('github.com'))
    if (!call.args.includes('rate_limit')) {
      assert.ok(call.args.includes('--paginate'))
      assert.ok(call.args.includes('--jq'))
    }
  }
  assert.ok(f.remote.calls.some(c => c.args.some(a => a.includes('since=2026-11-05T00:50:00.000Z'))))
  f.remote.heads[0] = 'refs/heads/main\t' + 'b'.repeat(40)
  f.remote.issueComments[30] = '31\t2026-11-05T01:00:00Z\treviewer'
  f.remote.issueComments.push('32\t2026-11-05T01:00:00Z\treviewer')
  const out = after(f, token)
  assert.match(out, /remote: changed heads .*refs\/heads\/main/)
  assert.match(out, /remote: changed issueComments .*31.*32/)
  assert.match(out, /REMOTE_CHANGE$/)
})

test('a baseline issue, comment or review comment deleted during the delegation is a remote change (#326)', () => {
  for (const kind of ['issues', 'issueComments', 'pullComments']) {
    const f = fixture()
    f.remote[kind] = ['31\t2026-11-05T00:55:00Z\treviewer', '32\t2026-11-05T00:56:00Z\treviewer']
    const token = before(f)
    f.remote[kind] = f.remote[kind].slice(1)
    const out = after(f, token)
    assert.match(out, new RegExp(`^remote: changed ${kind} 31$`, 'm'), kind)
    assert.match(out, /REMOTE_CHANGE$/, kind)
  }
})

// Changed by decoupling (spec rule 8): the old tool refused a work tree without its profile file; the fixture has none,
// so every before here shows the helper needs no profile.
test('a file error before delegation names its path', t => {
  const g = fixture()
  // The helper reads no profile, so the raw lstat of the .git entry is the file error; no path guard lstat comes before it.
  const project = path.join(g.root, '.git')
  const nth = 1
  const lstat = fs.lstatSync
  let calls = 0
  // The path guard's own lstat comes first; the second is the raw check, whose error used to print only its code.
  t.mock.method(fs, 'lstatSync', (...args) => {
    if (sameFixturePath(args[0], project) && ++calls === nth) {
      throw Object.assign(new Error('io'), { code: 'EIO', path: args[0] })
    }
    return lstat(...args)
  })
  const out = command(g.env, g.root, 'before').out
  assert.equal(calls, nth)
  assert.match(out, /^UNVERIFIED local EIO .*[\\/]\.git$/)
})

test('remote refuses missing origin and malformed records', () => {
  const noOrigin = fixture()
  noOrigin.git('remote', 'remove', 'origin')
  assert.match(command(noOrigin.env, noOrigin.root, 'before').out, /^UNVERIFIED remote no GitHub origin$/)
  assert.equal(noOrigin.remote.calls.length, 0)
  const malformed = fixture()
  malformed.remote.issueComments = ['1\tnot-a-date\treviewer']
  assert.match(command(malformed.env, malformed.root, 'before').out, /^UNVERIFIED remote /)
})

test('a failed gh request before delegation suggests the sandbox', () => {
  const f = fixture()
  f.remote.fail = true
  assert.equal(command(f.env, f.root, 'before').out, `UNVERIFIED remote gh request failed\n${sandboxHint}`)
})

test('inaccessible gh candidates suggest the sandbox', t => {
  const f = fixture()
  const lstat = fs.lstatSync
  t.mock.method(fs, 'lstatSync', (...args) => {
    if (typeof args[0] === 'string' && /^gh(?:\.exe)?$/i.test(path.basename(args[0]))) {
      throw Object.assign(new Error('denied'), { code: 'EACCES' })
    }
    return lstat(...args)
  })
  assert.equal(command(f.env, f.root, 'before').out, `UNVERIFIED remote gh not found\n${sandboxHint}`)
})

test('before and after run gh with the caller environment and a 60 second limit (#384)', () => {
  const f = fixture()
  const token = before(f)
  after(f, token)
  assert.ok(f.remote.calls.length > 1)
  for (const c of f.remote.calls) {
    assert.equal(c.opts.timeout, 60000, c.args.join(' '))
    assert.equal(c.opts.env.HOME, f.dir, c.args.join(' '))
  }
})

test('a failed gh request after delegation suggests the sandbox', () => {
  const f = fixture()
  const token = before(f)
  f.remote.fail = true
  assert.equal(after(f, token), `local: unchanged\nremote: unverified gh request failed\n${remoteAfterHint}\nUNVERIFIED remote`)
  assert.equal(fs.existsSync(manifest(token)), false)
})

test('an access error hashing the gh binary after delegation suggests the sandbox', t => {
  const f = fixture()
  const token = before(f)
  const open = fs.openSync
  t.mock.method(fs, 'openSync', (...args) => {
    if (sameFixturePath(args[0], f.gh)) throw Object.assign(new Error('denied'), { code: 'EPERM' })
    return open(...args)
  })
  assert.equal(after(f, token), `local: unchanged\nremote: unverified gh changed\n${remoteAfterHint}\nUNVERIFIED remote`)
})

test('a failed gh request still suggests the sandbox when the work tree changed', () => {
  const f = fixture()
  const token = before(f)
  fs.writeFileSync(path.join(f.root, 'tracked'), 'changed')
  f.remote.fail = true
  const out = after(f, token)
  assert.match(out, /^local: changed\n/)
  assert.ok(out.endsWith(`remote: unverified gh request failed\n${remoteAfterHint}\nLOCAL_CHANGE`), out)
})

test('inaccessible gh config during after suggests the sandbox', t => {
  const f = fixture()
  const blocked = path.join(f.dir, 'gh')
  const token = before(f)
  const lstat = fs.lstatSync
  t.mock.method(fs, 'lstatSync', (...args) => {
    if (sameFixturePath(args[0], blocked)) throw Object.assign(new Error('denied'), { code: 'EACCES' })
    return lstat(...args)
  })
  assert.equal(after(f, token), `local: unchanged\nremote: unverified ghconfig changed\n${remoteAfterHint}\nUNVERIFIED remote`)
})

test('changed gh binary or configuration stops gh before it starts', () => {
  for (const kind of ['binary', 'outside-config', 'tree-config']) {
    const f = fixture()
    f.vars.GH_CONFIG_DIR = path.join(kind === 'tree-config' ? f.root : f.dir, 'ghconfig')
    fs.mkdirSync(f.vars.GH_CONFIG_DIR)
    const config = path.join(f.vars.GH_CONFIG_DIR, 'config.yml')
    fs.writeFileSync(config, 'before')
    const token = before(f)
    const count = f.remote.calls.length
    fs.writeFileSync(kind === 'binary' ? f.gh : config, 'after')
    const out = after(f, token)
    assert.match(out, kind === 'binary' ? /remote: unverified gh changed/ : /remote: unverified ghconfig changed/)
    assert.equal(f.remote.calls.length, count, kind)
    assert.match(out, kind === 'tree-config' ? /LOCAL_CHANGE$/ : /UNVERIFIED remote$/)
  }
})

test('linked gh configuration targets are monitored without opening a retargeted link', t => {
  for (const kind of ['directory', 'file', 'retarget']) {
    const f = fixture()
    const target = path.join(f.dir, 'gh-target')
    const link = path.join(f.dir, 'gh-link')
    fs.mkdirSync(target)
    fs.writeFileSync(path.join(target, 'config.yml'), 'before')
    try {
      if (kind === 'file') {
        f.vars.GH_CONFIG_DIR = link
        fs.mkdirSync(link)
        fs.symlinkSync(path.join(target, 'config.yml'), path.join(link, 'config.yml'), 'file')
      } else {
        f.vars.GH_CONFIG_DIR = link
        fs.symlinkSync(target, link, 'dir')
      }
    } catch (e) {
      if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
      return t.skip('symlinks are unavailable')
    }
    const token = before(f)
    const count = f.remote.calls.length
    if (kind === 'retarget') {
      const other = path.join(f.dir, 'other-target')
      fs.mkdirSync(other)
      fs.unlinkSync(link)
      fs.symlinkSync(other, link, 'dir')
      const lstat = fs.lstatSync
      t.mock.method(fs, 'lstatSync', (...args) => {
        assert.equal(insideFixture(other, args[0]), false)
        return lstat(...args)
      })
    } else fs.writeFileSync(path.join(target, 'config.yml'), 'after')
    assert.match(after(f, token), /remote: unverified ghconfig changed\nUNVERIFIED remote$/)
    assert.equal(f.remote.calls.length, count)
    t.mock.restoreAll()
  }
})

test('tree-only changes still query remote, but git configuration changes do not', () => {
  const tree = fixture()
  const treeToken = before(tree)
  const count = tree.remote.calls.length
  fs.writeFileSync(path.join(tree.root, 'byproduct'), 'new')
  const treeOut = after(tree, treeToken)
  assert.match(treeOut, /changed: tree .*byproduct/)
  assert.match(treeOut, /remote: unchanged\nLOCAL_CHANGE$/)
  assert.equal(tree.remote.calls.length, count + 5)
  const config = fixture()
  const configToken = before(config)
  const configCount = config.remote.calls.length
  fs.writeFileSync(config.vars.GIT_CONFIG_GLOBAL, '[test]\nvalue = changed\n')
  assert.match(after(config, configToken), /remote: skipped \(local change\)\nLOCAL_CHANGE$/)
  assert.equal(config.remote.calls.length, configCount)
})

const GITC = ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', '-c', 'user.name=t',
  '-c', 'user.email=t@example.com']
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))
const git = (cwd, ...args) => {
  const r = spawnSync('git', [...GITC, ...args], { cwd, encoding: 'utf8', env: cleanEnv })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}
const tmp = () => fs.realpathSync.native(tmpdir('dfcheck-'))

// A main checkout with a linked worktree beside it.
function project() {
  const base = tmp()
  const main = path.join(base, 'main')
  fs.mkdirSync(main)
  git(main, 'init', '-q')
  git(main, 'commit', '-q', '--allow-empty', '-m', 'a')
  git(main, 'remote', 'add', 'origin', 'https://github.com/o/r.git')
  const wt = path.join(base, 'wt')
  git(main, 'worktree', 'add', '-q', '-b', 'trial/merge-impact', wt)
  return { base, main, wt }
}

test('merge impact reports protected histories and holds when local Git cannot prove them', () => {
  const { main, wt } = project()
  const initial = git(main, 'rev-parse', 'HEAD')
  const tree = git(main, 'rev-parse', 'HEAD^{tree}')
  const commit = (subject, ...parents) => git(main, 'commit-tree', tree, '-m', subject, ...parents.flatMap(sha => ['-p', sha]))
  const base = commit('Base', initial)
  const protectedHead = commit('Protected PR', initial)
  const protectedTip = commit('Protected PR tip', protectedHead)
  const separate = commit('Separate PR', initial)
  const clean = commit('Candidate only', base)
  const included = commit('Candidate carries a protected PR', clean, protectedHead)
  const refs = git(main, 'show-ref')
  const launch = (...shas) => {
    const r = spawnSync(process.execPath, [cli, 'merge-impact', ...shas],
      { cwd: wt, env: cleanEnv, encoding: 'utf8', windowsHide: true, timeout: 15000 })
    assert.ok([0, 1, 2].includes(r.status), r.stderr || r.error?.message)
    return r.status === 2 ? { code: r.status, usage: r.stderr } :
      { code: r.status, ...JSON.parse(r.stdout || r.stderr) }
  }
  const impact = (sha, value) => ({ sha, impact: value })
  assert.deepEqual(launch(base, included, initial, protectedHead, separate), {
    code: 1, status: 'hold', base, candidate: included, reason: 'candidate includes protected commits absent from base',
    protectedCommits: [impact(initial, 'already-present'), impact(protectedHead, 'included'), impact(separate, 'separate')],
  })
  assert.deepEqual(launch(base, clean, protectedHead, initial, protectedHead), {
    code: 0, status: 'ready', base, candidate: clean,
    protectedCommits: [impact(protectedHead, 'separate'), impact(initial, 'already-present')],
  })
  assert.equal(launch(base, protectedHead, protectedHead).status, 'hold', 'a second PR may share the candidate head')
  assert.equal(launch(included, included, protectedHead).protectedCommits[0].impact, 'already-present')
  assert.deepEqual(launch(base, included, protectedTip), {
    code: 1, status: 'hold', base, candidate: included, reason: 'candidate includes protected commits absent from base',
    protectedCommits: [impact(protectedTip, 'overlap')],
  })
  assert.deepEqual(launch(protectedHead, included, protectedTip), {
    code: 0, status: 'ready', base: protectedHead, candidate: included,
    protectedCommits: [impact(protectedTip, 'separate')],
  })
  const interrupted = check.main(['merge-impact', base, included, protectedHead], () => '', {
    vars: cleanEnv,
    run(cmd, args, opts) {
      if (args.includes('--is-ancestor') && args.at(-1) === included) {
        return { code: opts.requireExit ? 'SIGTERM' : 1, stdout: '', stderr: '' }
      }
      return check.realEnv.run(cmd, args, opts)
    },
  }, wt)
  assert.equal(interrupted.code, 1)
  assert.match(JSON.parse(interrupted.out).reason, /could not be verified/)
  assert.match(launch(base, clean, protectedHead.slice(0, 12)).usage, /^usage: devflow-check merge-impact /)
  assert.match(launch(base, clean).usage, /^usage: devflow-check merge-impact /)
  assert.match(launch(base, clean, '0'.repeat(base.length)).reason, /locally available commit/)
  assert.match(launch(base, clean, tree).reason, /locally available commit/)
  assert.equal(git(wt, 'status', '--porcelain'), '')
  assert.equal(git(main, 'show-ref'), refs)

  git(main, 'replace', included, clean)
  assert.equal(launch(base, included, protectedHead).protectedCommits[0].impact, 'included', 'ignore local replace refs')
  git(main, 'replace', '-d', included)
  const shallow = path.join(main, '.git', 'shallow')
  fs.writeFileSync(shallow, `${base}\n`)
  assert.match(launch(base, included, protectedHead).reason, /complete Git history required/)
  fs.unlinkSync(shallow)
  fs.unlinkSync(path.join(main, '.git', 'objects', clean.slice(0, 2), clean.slice(2)))
  assert.match(launch(base, included, protectedHead).reason, /Git commit graph could not be verified/)
})

const DRAFT = '# Intent: example\n\nStatus: draft\n\n## Goal\n\nShip it.\n'
// The approval line for text holding "Status: draft": the hash of the text without that line, LF line endings.
const approvalLine = (text, who = 'owner (chat)') => {
  const hash = crypto.createHash('sha256').update(text.replace('Status: draft\n', '')).digest('hex')
  return `Status: approved 2026-12-10 by ${who}; sha256 ${hash}`
}
const approve = text => text.replace('Status: draft', approvalLine(text))
const approval = (...files) => check.main(['approval', ...files], () => '', check.realEnv, process.cwd())
function docs(entries) {
  const dir = tmp()
  return Object.entries(entries).map(([name, text]) => {
    const p = path.join(dir, name)
    fs.writeFileSync(p, text)
    return p
  })
}

test('approval reports draft, approved, stale and invalid documents by content', () => {
  const approved = approve(DRAFT)
  const [draft, ok, edited, restated, crlf, bom, malformed, missing, duplicate, untitled] = docs({
    'draft.md': DRAFT,
    'approved.md': approved,
    'edited.md': approved.replace('Ship it.', 'Ship it later.'),
    // Only the Status line differs: another date, approver and source keep the content's approval.
    'restated.md': approved.replace(/^Status: approved 2026-12-10 by owner \(chat\)/m, 'Status: approved 2027-01-02 by someone else (PR #12)'),
    'crlf.md': approved.replace(/\n/g, '\r\n'),
    'bom.md': '\uFEFF' + approved,
    'malformed.md': approved.replace(/; sha256 /, ' sha256 '),
    'missing.md': DRAFT.replace('Status: draft\n\n', ''),
    'duplicate.md': approved.replace(/^(Status: .*)$/m, '$1\n\nStatus: draft'),
    'untitled.md': approved.replace('# Intent: example', 'Intent: example'),
  })
  const one = file => {
    const r = approval(file)
    assert.ok(r.out.startsWith(file + ': '), r.out)
    return { code: r.code, result: r.out.slice(file.length + 2) }
  }
  assert.deepEqual(one(draft), { code: 1, result: 'draft' })
  assert.deepEqual(one(ok), { code: 0, result: 'approved' })
  assert.deepEqual(one(edited), { code: 1, result: 'stale' })
  assert.deepEqual(one(restated), { code: 0, result: 'approved' })
  assert.deepEqual(one(crlf), { code: 0, result: 'approved' })
  assert.deepEqual(one(bom), { code: 1, result: 'stale' })
  for (const file of [malformed, missing, duplicate, untitled]) {
    const r = one(file)
    assert.equal(r.code, 1)
    assert.match(r.result, /^invalid \(.+\)$/, file)
  }
  assert.match(one(duplicate).result, /duplicate/)
  // A body line that starts with "Status:" is text, not a second record; a distant record is still a duplicate.
  const prose = approve(DRAFT.replace('Ship it.', 'Status: the service stays up.'))
  const distant = approve(DRAFT) + '\nStatus: draft\n'
  const [proseFile, distantFile] = docs({ 'prose.md': prose, 'distant.md': distant })
  assert.deepEqual(one(proseFile), { code: 0, result: 'approved' })
  assert.match(one(distantFile).result, /^invalid \(duplicate Status line\)$/)
  // A lone directory selects folder mode; among other paths it is a document that is not a plain file.
  assert.equal(approval(ok, path.dirname(ok)).out, `${ok}: approved\n${path.dirname(ok)}: invalid (not a plain file)`)
  assert.match(one(path.join(path.dirname(ok), 'absent.md')).result, /^invalid \(not found\)$/)
  assert.deepEqual(approval(), { code: 2, out: 'usage: devflow-check approval <folder> | approval <file>...' })
})

test('approval of several files prints one line each and fails when one is stale', () => {
  const approved = approve(DRAFT)
  const files = docs({ 'intent.md': approved, 'spec.md': approved.replace('Ship it.', 'Changed.'), 'plan.md': approved })
  assert.deepEqual(approval(...files), { code: 1, out: files.map((f, i) => `${f}: ${i === 1 ? 'stale' : 'approved'}`).join('\n') })
})

test('the i407 design documents are approved', () => {
  const dir = path.join(__dirname, '../docs/changes/archive/i407-workflow-redesign')
  const files = ['intent.md', 'spec.md', 'plan.md'].map(name => path.join(dir, name))
  assert.deepEqual(approval(...files), { code: 0, out: files.map(f => `${f}: approved`).join('\n') })
})

test('the helper runs alone from a copy whose path holds a space', () => {
  const dir = path.join(tmp(), 'skill dir', 'scripts')
  fs.mkdirSync(dir, { recursive: true })
  const copy = path.join(dir, 'devflow-check.cjs')
  fs.copyFileSync(cli, copy)
  const [ok, draft] = docs({ 'ok doc.md': approve(DRAFT), 'draft.md': DRAFT })
  const run = (...args) => spawnSync(process.execPath, [copy, ...args], { encoding: 'utf8', windowsHide: true, timeout: 15000 })
  let r = run('approval', ok)
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, `${ok}: approved\n`)
  r = run('approval', ok, draft)
  assert.equal(r.status, 1)
  assert.equal(r.stderr, `${ok}: approved\n${draft}: draft\n`)
  r = run()
  assert.equal(r.status, 2)
  assert.match(r.stderr, /^usage: devflow-check /)
})


test('approval rejects text that is not UTF-8, so different bytes cannot share an approval', () => {
  const good = Buffer.from(approve(DRAFT.replace('Ship it.', 'Ship it \uFFFD.')))
  const bad = Buffer.from(good.toString('utf8').replace('\uFFFD', 'X'))
  bad[bad.indexOf('X'.charCodeAt(0), bad.indexOf('Ship it'))] = 0xff
  const dir = tmp()
  const [g, b] = ['good.md', 'bad.md'].map(n => path.join(dir, n))
  fs.writeFileSync(g, good)
  fs.writeFileSync(b, bad)
  assert.equal(approval(g).out, `${g}: approved`)
  assert.deepEqual(approval(b), { code: 1, out: `${b}: invalid (not UTF-8)` })
})

test('a Status line that ends the file keeps the newline before it in the hash', () => {
  const content = '# Title\n\n'
  const hash = crypto.createHash('sha256').update(content).digest('hex')
  const line = `Status: approved 2026-12-10 by owner (chat); sha256 ${hash}`
  const [withNl, withoutNl] = docs({ 'a.md': `# Title\n\n${line}\n`, 'b.md': `# Title\n\n${line}` })
  assert.equal(approval(withNl).out, `${withNl}: approved`)
  assert.equal(approval(withoutNl).out, `${withoutNl}: approved`)
})

// Folder approval (spec rules 1-7 of docs/changes/folder-approval). Each folder lives in a temporary Git repository.
const INTENT = '# Intent: example\n\nIssue: #1\n\n## Goal\n\nShip it.\n'
const PLAN = '# Plan: example\n\nDo it.\n'
const SPEC = '# Spec: example\n\nRule.\n'
// Rule 3 written out again, independently of the helper.
const refDigest = files => {
  const parts = []
  for (const [name, text] of Object.entries(files).sort(([a], [b]) => Buffer.compare(Buffer.from(a), Buffer.from(b)))) {
    const content = Buffer.from(text.split('\r\n').join('\n'), 'utf8')
    parts.push(Buffer.from(name + '\n' + content.length + '\n'), content)
  }
  return crypto.createHash('sha256').update(Buffer.concat(parts)).digest('hex')
}
const today = () => {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
function change(texts = { 'intent.md': INTENT, 'plan.md': PLAN }) {
  const root = tmp()
  git(root, 'init', '-q')
  const folder = path.join(root, 'docs', 'changes', 'x')
  fs.mkdirSync(folder, { recursive: true })
  for (const [name, text] of Object.entries(texts)) fs.writeFileSync(path.join(folder, name), text)
  git(root, 'add', '.')
  git(root, 'commit', '-qm', 'documents')
  return { root, folder, env: check.realEnv }
}
const helper = (f, ...args) => check.main(args, () => '', f.env, f.root)
const verdicts = f => {
  const r = helper(f, 'approval', f.folder)
  const lines = Object.fromEntries(r.out.split('\n').map(l => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 2)]))
  return { code: r.code, ...lines }
}
const shown = (f, gate) => {
  const m = /^(?:missing|stale|approved|unverified) ([0-9a-f]{64})/.exec(verdicts(f)[gate])
  assert.ok(m, 'no digest shown for ' + gate)
  return m[1]
}
const accept = (f, gate, ...extra) => helper(f, 'approve', f.folder, gate, shown(f, gate), '--by', 'owner', ...extra)
const recordPath = f => path.join(f.folder, 'approval.json')
const readRecord = f => JSON.parse(fs.readFileSync(recordPath(f), 'utf8'))
const commitRecord = f => { git(f.root, 'add', recordPath(f)); git(f.root, 'commit', '-qm', 'approve') }
const listing = f => fs.readdirSync(f.folder).sort()
const edit = (f, name, text) => fs.writeFileSync(path.join(f.folder, name), text)
// Both gates approved in one record that is committed together with another file, then the intent gate alone approved
// again and committed alone, so the design entry reappears unchanged in a later commit.
function laundered() {
  const f = change()
  assert.equal(accept(f, 'intent').code, 0)
  assert.equal(accept(f, 'design').code, 0)
  fs.writeFileSync(path.join(f.root, 'notes.txt'), 'other file\n')
  git(f.root, 'add', '.')
  git(f.root, 'commit', '-qm', 'record with another file')
  const first = readRecord(f).gates.design
  assert.equal(accept(f, 'intent').code, 0)
  assert.deepEqual(readRecord(f).gates.design, first)
  commitRecord(f)
  return f
}

test('a folder reports each gate and approve writes only approval.json, in order (gates approve in order)', () => {
  const f = change()
  assert.deepEqual(listing(f), ['intent.md', 'plan.md'])
  let v = verdicts(f)
  assert.equal(v.code, 1)
  assert.equal(v.intent, 'missing ' + refDigest({ 'intent.md': INTENT }))
  assert.equal(v.design, 'missing ' + refDigest({ 'intent.md': INTENT, 'plan.md': PLAN }))
  assert.equal(v.build, 'hold')
  const r = accept(f, 'intent')
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /^intent: /)
  assert.deepEqual(listing(f), ['approval.json', 'intent.md', 'plan.md'])
  assert.equal(git(f.root, 'status', '--porcelain', '-uall'), '?? docs/changes/x/approval.json')
  const stored = readRecord(f)
  assert.deepEqual(Object.keys(stored), ['version', 'gates'])
  assert.equal(stored.version, 1)
  const entry = stored.gates.intent
  assert.deepEqual(Object.keys(entry), ['id', 'files', 'digest', 'date', 'by', 'source'])
  assert.match(entry.id, /^[0-9a-f]{16}$/)
  assert.deepEqual(entry.files, ['intent.md'])
  assert.equal(entry.digest, refDigest({ 'intent.md': INTENT }))
  assert.deepEqual([entry.date, entry.by, entry.source], [today(), 'owner', 'chat'])
  assert.match(verdicts(f).intent, /^unverified [0-9a-f]{64} \(record not committed\)$/)
  commitRecord(f)
  v = verdicts(f)
  assert.equal(v.intent, 'approved ' + refDigest({ 'intent.md': INTENT }))
  assert.match(v.design, /^missing /)
  assert.deepEqual([v.code, v.build], [1, 'hold'])
  assert.equal(accept(f, 'design').code, 0)
  commitRecord(f)
  v = verdicts(f)
  assert.equal(v.design, 'approved ' + refDigest({ 'intent.md': INTENT, 'plan.md': PLAN }))
  assert.deepEqual([v.code, v.build], [0, 'ready'])
  assert.deepEqual(listing(f), ['approval.json', 'intent.md', 'plan.md'])
})

// A plan not written yet is the normal Design stage, not an invalid folder; a bound file removed later voids the gate.
test('an absent bound file leaves its gate missing before approval and stale after it', () => {
  const f = change({ 'intent.md': INTENT })
  let v = verdicts(f)
  assert.equal(v.design, 'missing')
  assert.match(v.intent, /^missing [0-9a-f]{64}$/)
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  edit(f, 'plan.md', PLAN)
  assert.equal(accept(f, 'design').code, 0)
  commitRecord(f)
  fs.rmSync(path.join(f.folder, 'plan.md'))
  v = verdicts(f)
  assert.equal(v.design, 'stale (plan.md: not found)')
  assert.deepEqual([v.code, v.build], [1, 'hold'])
})

test('approve writes nothing when the digest shown is no longer the current one (reviewed digest binds the write)', () => {
  const f = change()
  const refuse = (gate, digest) => {
    const before = listing(f)
    const bytes = fs.existsSync(recordPath(f)) ? fs.readFileSync(recordPath(f), 'utf8') : null
    const r = helper(f, 'approve', f.folder, gate, digest, '--by', 'owner')
    assert.equal(r.code, 1, r.out)
    assert.deepEqual(listing(f), before)
    assert.equal(fs.existsSync(recordPath(f)) ? fs.readFileSync(recordPath(f), 'utf8') : null, bytes)
  }
  const seen = shown(f, 'intent')
  edit(f, 'intent.md', INTENT + 'More.\n')
  refuse('intent', seen)
  edit(f, 'intent.md', INTENT)
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  const withoutSpec = shown(f, 'design')
  edit(f, 'plan.md', PLAN + 'More.\n')
  refuse('design', withoutSpec)
  edit(f, 'plan.md', PLAN)
  edit(f, 'spec.md', SPEC)
  refuse('design', withoutSpec)
  const withSpec = shown(f, 'design')
  fs.unlinkSync(path.join(f.folder, 'spec.md'))
  refuse('design', withSpec)
  assert.equal(helper(f, 'approve', f.folder, 'design', 'abc', '--by', 'owner').code, 2)
})

test('approve design needs an intent gate that is approved or unverified for the current intent', () => {
  const f = change()
  const none = helper(f, 'approve', f.folder, 'design', shown(f, 'design'), '--by', 'owner')
  assert.equal(none.code, 1, none.out)
  assert.ok(!fs.existsSync(recordPath(f)))
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  const before = fs.readFileSync(recordPath(f), 'utf8')
  edit(f, 'intent.md', INTENT + 'Changed after approval.\n')
  assert.match(verdicts(f).intent, /^stale /)
  const r = helper(f, 'approve', f.folder, 'design', shown(f, 'design'), '--by', 'owner')
  assert.equal(r.code, 1, r.out)
  assert.equal(fs.readFileSync(recordPath(f), 'utf8'), before)
  // An unverified intent gate (not committed yet) is enough.
  const g = change()
  assert.equal(accept(g, 'intent').code, 0)
  assert.match(verdicts(g).intent, /^unverified /)
  assert.equal(accept(g, 'design').code, 0)
})

test('a record that changed between its read and its write is kept and approve exits 1', () => {
  const f = change()
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  const digest = shown(f, 'design')
  const replacement = '{"version":1,"gates":{}}\n'
  let calls = 0
  const env = { vars: process.env, run(cmd, args, opts) {
    if (cmd === 'git' && calls++ === 0) fs.writeFileSync(recordPath(f), replacement)
    return check.realEnv.run(cmd, args, opts)
  } }
  const r = check.main(['approve', f.folder, 'design', digest, '--by', 'owner'], () => '', env, f.root)
  assert.ok(calls > 0)
  assert.equal(r.code, 1, r.out)
  assert.equal(fs.readFileSync(recordPath(f), 'utf8'), replacement)
  assert.deepEqual(listing(f), ['approval.json', 'intent.md', 'plan.md'])
})

test('an edit to a bound document voids the gates that bound it (edits void gates)', () => {
  const f = change()
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  assert.equal(accept(f, 'design').code, 0)
  commitRecord(f)
  assert.equal(verdicts(f).build, 'ready')
  edit(f, 'intent.md', INTENT + 'Reworded.\n')
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  const v = verdicts(f)
  assert.match(v.intent, /^approved /)
  assert.equal(v.design, 'stale ' + refDigest({ 'intent.md': INTENT + 'Reworded.\n', 'plan.md': PLAN }))
  assert.deepEqual([v.code, v.build], [1, 'hold'])
  // A spec added after the design gate, and one removed after it, void it too.
  const added = change()
  assert.equal(accept(added, 'intent').code, 0)
  commitRecord(added)
  assert.equal(accept(added, 'design').code, 0)
  commitRecord(added)
  edit(added, 'spec.md', SPEC)
  let w = verdicts(added)
  assert.equal(w.design, 'stale ' + refDigest({ 'intent.md': INTENT, 'plan.md': PLAN, 'spec.md': SPEC }))
  assert.deepEqual([w.code, w.build], [1, 'hold'])
  const removed = change({ 'intent.md': INTENT, 'plan.md': PLAN, 'spec.md': SPEC })
  assert.equal(accept(removed, 'intent').code, 0)
  commitRecord(removed)
  assert.equal(accept(removed, 'design').code, 0)
  commitRecord(removed)
  assert.equal(verdicts(removed).build, 'ready')
  fs.unlinkSync(path.join(removed.folder, 'spec.md'))
  w = verdicts(removed)
  assert.match(w.design, /^stale /)
  assert.deepEqual([w.code, w.build], [1, 'hold'])
})

test('a spec added after a design approved without one makes the design stale, not the record invalid', () => {
  const f = change()
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  assert.equal(accept(f, 'design').code, 0)
  commitRecord(f)
  edit(f, 'spec.md', SPEC)
  const v = verdicts(f)
  assert.match(v.intent, /^approved /)
  assert.match(v.design, /^stale /)
  assert.deepEqual([v.code, v.build], [1, 'hold'])
})

test('the digest of files with CRLF, a BOM and no final newline is pinned (digest vector)', () => {
  const texts = {
    'intent.md': '\uFEFF# Intent: v\r\n\r\nline \u00e9\r\nno final lf',
    'plan.md': '# Plan: v\r\n\r\nstep\n',
    'spec.md': '# Spec: v\nrule\r\n',
  }
  const dir = tmp()
  for (const [name, text] of Object.entries(texts)) fs.writeFileSync(path.join(dir, name), text)
  fs.unlinkSync(path.join(dir, 'spec.md'))
  const run = () => check.main(['approval', dir], () => '', check.realEnv, process.cwd())
  let lines = run().out.split('\n')
  assert.equal(lines[0], 'intent: missing 05fafbec87f7eed7106b89cadb9cf7303417204111603f22cd48c167ee2948f3')
  assert.equal(lines[1], 'design: missing 7ad61f36db3d03f5b3b8db69c0e879527f2a527ea9e1c83c50b7592dfb46bc98')
  fs.writeFileSync(path.join(dir, 'spec.md'), texts['spec.md'])
  lines = run().out.split('\n')
  assert.equal(lines[1], 'design: missing 890041252938aea09e6117444177534f661d56ef103e95ebc1ca0a9d80de4779')
  assert.equal(refDigest(texts), '890041252938aea09e6117444177534f661d56ef103e95ebc1ca0a9d80de4779')
})

test('chat proof is per gate: a record committed with another file, or not committed, proves nothing (chat proof per gate)', () => {
  const f = laundered()
  let v = verdicts(f)
  assert.match(v.intent, /^approved /)
  assert.match(v.design, /^unverified [0-9a-f]{64} \(record not committed alone\)$/)
  assert.deepEqual([v.code, v.build], [1, 'hold'])
  assert.equal(accept(f, 'design').code, 0)
  v = verdicts(f)
  assert.match(v.intent, /^unverified [0-9a-f]{64} \(record not committed\)$/)
  assert.match(v.design, /^unverified [0-9a-f]{64} \(record not committed\)$/)
  assert.equal(v.build, 'hold')
})

test('approving the unverified design again and committing the record alone restores its proof', () => {
  const f = laundered()
  const earlier = readRecord(f).gates.design
  assert.equal(accept(f, 'design').code, 0)
  const again = readRecord(f).gates.design
  assert.notEqual(again.id, earlier.id)
  assert.deepEqual([again.digest, again.date, again.by], [earlier.digest, earlier.date, earlier.by])
  commitRecord(f)
  const v = verdicts(f)
  assert.match(v.design, /^approved /)
  assert.deepEqual([v.code, v.build], [0, 'ready'])
})

test('approval runs no program a repository configures: no git status, no fsmonitor (chat proof)', () => {
  const f = change()
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  const marker = path.join(tmp(), 'ran')
  const script = path.join(tmp(), 'fsmonitor.sh').split(path.sep).join('/')
  fs.writeFileSync(script, '#!/bin/sh\necho ran > "' + marker.split(path.sep).join('/') + '"\n')
  git(f.root, 'config', 'core.fsmonitor', 'sh ' + script)
  // The control: Git itself runs the configured program for a status.
  git(f.root, 'status', '--porcelain')
  assert.ok(fs.existsSync(marker), 'the fsmonitor program did not run for git status')
  fs.unlinkSync(marker)
  assert.match(verdicts(f).intent, /^approved /)
  assert.equal(helper(f, 'approve', f.folder, 'design', shown(f, 'design'), '--by', 'owner').code, 0)
  assert.ok(!fs.existsSync(marker), 'approval ran a repository-configured program')
})

test('approval runs no signature program a repository configures (chat proof)', t => {
  const f = change()
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  // The record commit gains a signature header, so a log that shows signatures calls gpg.program.
  const raw = spawnSync('git', [...GITC, 'cat-file', 'commit', 'HEAD'], { cwd: f.root, encoding: 'utf8', env: cleanEnv }).stdout
  const signed = raw.replace(/^(committer .*)$/m, '$1\ngpgsig -----BEGIN PGP SIGNATURE-----\n \n iQEzBAABCAAdFiEE\n -----END PGP SIGNATURE-----')
  const made = spawnSync('git', [...GITC, 'hash-object', '-t', 'commit', '-w', '--stdin'], { cwd: f.root, input: signed, encoding: 'utf8', env: cleanEnv })
  assert.equal(made.status, 0, made.stderr)
  git(f.root, 'update-ref', 'HEAD', made.stdout.trim())
  const marker = path.join(tmp(), 'ran')
  const script = path.join(tmp(), 'gpg.sh')
  fs.writeFileSync(script, '#!/bin/sh\necho ran > "' + marker.split(path.sep).join('/') + '"\n', { mode: 0o755 })
  git(f.root, 'config', 'gpg.program', script.split(path.sep).join('/'))
  git(f.root, 'config', 'log.showSignature', 'true')
  // The control: Git itself runs the configured program for a log of the signed commit.
  spawnSync('git', [...GITC, 'log', '-1'], { cwd: f.root, encoding: 'utf8', env: cleanEnv })
  if (!fs.existsSync(marker)) return t.skip('this Git did not run the configured signature program')
  fs.unlinkSync(marker)
  assert.match(verdicts(f).intent, /^approved /)
  assert.ok(!fs.existsSync(marker), 'approval ran a repository-configured signature program')
})

for (const spelling of ['\\\\host\\share\\folder', '//host/share/folder']) {
  // Only Windows reads these spellings as network paths; POSIX resolves them to local ones.
  test(`approve and approval refuse a network folder before touching it (${spelling})`, { skip: process.platform !== 'win32' && 'network spellings are Windows paths' }, t => {
    const f = change()
    for (const name of ['statSync', 'lstatSync', 'openSync', 'readdirSync']) {
      const real = fs[name]
      t.mock.method(fs, name, (...args) => {
        if (typeof args[0] === 'string') assert.equal(args[0].startsWith(spelling), false, name + ' touched ' + args[0])
        return real(...args)
      })
    }
    const env = { vars: f.env.vars, run() { throw new Error('git must not start') } }
    const r = check.main(['approve', spelling, 'intent', '0'.repeat(64), '--by', 'owner'], () => '', env, f.root)
    assert.deepEqual([r.code, r.out], [1, 'refused: not a local path'])
    const a = check.main(['approval', spelling], () => '', env, f.root)
    assert.equal(a.code, 1)
    assert.match(a.out, /not a local path/)
  })
}

test('a record edited after its commit is not committed, even when Git is told to ignore the change', () => {
  const flags = [['assume-unchanged'], ['skip-worktree']]
  for (const [flag] of flags) {
    const f = change()
    assert.equal(accept(f, 'intent').code, 0)
    commitRecord(f)
    git(f.root, 'update-index', '--' + flag, recordPath(f))
    assert.equal(accept(f, 'design').code, 0)
    assert.equal(git(f.root, 'status', '--porcelain', '-uall'), '', flag + ' hides the edit from git status')
    const v = verdicts(f)
    assert.match(v.intent, /^unverified [0-9a-f]{64} \(record not committed\)$/, flag)
    assert.match(v.design, /^unverified [0-9a-f]{64} \(record not committed\)$/, flag)
  }
  // Staged but not committed, with the work tree back at the committed text: the index differs from HEAD.
  const g = change()
  assert.equal(accept(g, 'intent').code, 0)
  commitRecord(g)
  const committed = fs.readFileSync(recordPath(g), 'utf8')
  assert.equal(accept(g, 'design').code, 0)
  git(g.root, 'add', recordPath(g))
  fs.writeFileSync(recordPath(g), committed)
  assert.match(verdicts(g).intent, /^unverified [0-9a-f]{64} \(record not committed\)$/)
  // A CRLF checkout of the committed record still matches it as parsed JSON.
  fs.writeFileSync(recordPath(g), committed.replace(/\n/g, '\r\n'))
  git(g.root, 'reset', '-q', '--', recordPath(g))
  assert.match(verdicts(g).intent, /^approved /)
})

test('a merge that brought other files is not proven by a record-only commit on its side branch', () => {
  const f = change()
  git(f.root, 'checkout', '-q', '-b', 'side')
  fs.writeFileSync(path.join(f.root, 'side.txt'), 'side work\n')
  git(f.root, 'add', '.')
  git(f.root, 'commit', '-qm', 'side work')
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  git(f.root, 'checkout', '-q', 'main')
  fs.writeFileSync(path.join(f.root, 'main.txt'), 'main work\n')
  git(f.root, 'add', '.')
  git(f.root, 'commit', '-qm', 'main work')
  git(f.root, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side')
  assert.equal(git(f.root, 'log', '--first-parent', '--format=%s', '--', recordPath(f)), 'merge side')
  const v = verdicts(f)
  assert.match(v.intent, /^unverified [0-9a-f]{64} \(record not committed alone\)$/)
  assert.deepEqual([v.code, v.build], [1, 'hold'])
})

test('approve refuses while the record is locked and keeps the lock and the record', () => {
  const f = change()
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  const bytes = fs.readFileSync(recordPath(f), 'utf8')
  const lock = recordPath(f) + '.lock'
  fs.writeFileSync(lock, '')
  const r = helper(f, 'approve', f.folder, 'design', shown(f, 'design'), '--by', 'owner')
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /record locked/)
  assert.equal(fs.readFileSync(recordPath(f), 'utf8'), bytes)
  assert.ok(fs.existsSync(lock))
  fs.unlinkSync(lock)
  assert.equal(helper(f, 'approve', f.folder, 'design', shown(f, 'design'), '--by', 'owner').code, 0)
  assert.ok(!fs.existsSync(lock))
})

test('approve refuses a record larger than 64 KiB and leaves the folder as it was', () => {
  const f = change()
  const r = helper(f, 'approve', f.folder, 'intent', shown(f, 'intent'), '--by', '\uAC00'.repeat(25000))
  assert.equal(r.code, 1, r.out)
  assert.deepEqual(listing(f), ['intent.md', 'plan.md'])
  // 21000 characters are 63000 bytes: under the limit, so it is written and read back.
  assert.equal(helper(f, 'approve', f.folder, 'intent', shown(f, 'intent'), '--by', '\uAC00'.repeat(21000)).code, 0)
})

// Pull request 5 of github.com/example/project as the fake gh reports it; no real gh or network is used.
function pullRequest({ pick = s => s.merge, merged = true, repo = 'example/project', fail = false, origin, anyRepo = false, variant } = {}) {
  const f = fixture()
  f.folder = path.join(f.root, 'docs', 'changes', 'x')
  fs.mkdirSync(f.folder, { recursive: true })
  const write = intent => { edit(f, 'intent.md', intent); edit(f, 'plan.md', PLAN) }
  const commit = message => { git(f.root, 'add', '.'); git(f.root, 'commit', '-qm', message); return git(f.root, 'rev-parse', 'HEAD') }
  write(INTENT + 'Older text.\n')
  const old = commit('old documents')
  write(INTENT)
  const merge = commit('merge commit')
  // A commit whose tree holds a spec.md, or a plan.md that is a link entry (mode 120000), then the plain state again.
  let special
  if (variant === 'spec') {
    edit(f, 'spec.md', SPEC)
    special = commit('with a spec')
    fs.unlinkSync(path.join(f.folder, 'spec.md'))
    commit('without a spec')
  } else if (variant === 'link') {
    const blob = path.join(tmp(), 'blob')
    fs.writeFileSync(blob, PLAN)
    const id = git(f.root, 'hash-object', '-w', blob)
    const entry = mode => git(f.root, 'update-index', '--add', '--cacheinfo', mode + ',' + id + ',docs/changes/x/plan.md')
    entry('120000')
    git(f.root, 'commit', '-qm', 'plan.md as a link')
    special = git(f.root, 'rev-parse', 'HEAD')
    entry('100644')
    git(f.root, 'commit', '-qm', 'plan.md as a file')
  }
  git(f.root, 'checkout', '-q', '-b', 'side')
  git(f.root, 'commit', '-q', '--allow-empty', '-m', 'side')
  const side = git(f.root, 'rev-parse', 'HEAD')
  git(f.root, 'checkout', '-q', 'main')
  if (origin) git(f.root, 'remote', 'set-url', 'origin', origin)
  const sha = pick({ old, merge, side, special })
  const ghCalls = []
  f.env = { vars: f.vars, run(cmd, args, opts) {
    if (cmd === 'git') return check.realEnv.run(cmd, args, opts)
    assert.equal(cmd, f.gh, 'only the fake gh may run')
    ghCalls.push(args)
    const endpoint = args.find(a => a.startsWith('repos/'))
    if (fail || (endpoint !== 'repos/example/project/pulls/5' && !anyRepo)) return { code: 1, stdout: '', stderr: 'HTTP 404' }
    return { code: 0, stdout: merged + '\t' + sha + '\t' + repo + '\n', stderr: '' }
  } }
  f.ghCalls = ghCalls
  for (const gate of ['intent', 'design']) {
    const r = accept(f, gate, '--pr', '5')
    assert.equal(r.code, 0, r.out)
  }
  assert.equal(readRecord(f).gates.intent.source, 'PR #5')
  commitRecord(f)
  return f
}

test('a PR source is approved only when the fake gh reports it merged with the same content (PR proof)', () => {
  const ok = pullRequest()
  const v = verdicts(ok)
  assert.match(v.intent, /^approved /)
  assert.match(v.design, /^approved /)
  assert.deepEqual([v.code, v.build], [0, 'ready'])
  assert.ok(ok.ghCalls.length > 0)
  const unverified = [
    ['other content', { pick: s => s.old }],
    ['merge commit not an ancestor of HEAD', { pick: s => s.side }],
    ['merge commit not present locally', { pick: () => 'e'.repeat(40) }],
    ['open', { merged: false }],
    ['other repository', { origin: 'https://github.com/other/fork.git' }],
    ['other repository reported', { origin: 'https://github.com/other/fork.git', anyRepo: true }],
    ['failing gh', { fail: true }],
  ]
  for (const [name, options] of unverified) {
    const f = pullRequest(options)
    const w = verdicts(f)
    assert.match(w.intent, /^unverified [0-9a-f]{64} \(.+\)$/, name)
    assert.match(w.design, /^unverified [0-9a-f]{64} \(.+\)$/, name)
    assert.deepEqual([w.code, w.build], [1, 'hold'], name)
  }
  // The bound set at the merge commit decides before any hashing: the intent gate binds intent.md alone.
  for (const variant of ['spec', 'link']) {
    const w = verdicts(pullRequest({ variant, pick: s => s.special }))
    assert.match(w.intent, /^approved /, variant)
    assert.match(w.design, /^unverified [0-9a-f]{64} \(.+\)$/, variant)
    assert.deepEqual([w.code, w.build], [1, 'hold'], variant)
  }
})

test('outside Git both gates are unverified and approve design is allowed', () => {
  const dir = tmp()
  fs.writeFileSync(path.join(dir, 'intent.md'), INTENT)
  fs.writeFileSync(path.join(dir, 'plan.md'), PLAN)
  const f = { root: dir, folder: dir, env: check.realEnv }
  assert.equal(accept(f, 'intent').code, 0)
  assert.equal(accept(f, 'design').code, 0)
  const v = verdicts(f)
  assert.equal(v.intent, 'unverified ' + refDigest({ 'intent.md': INTENT }) + ' (no git)')
  assert.equal(v.design, 'unverified ' + refDigest({ 'intent.md': INTENT, 'plan.md': PLAN }) + ' (no git)')
  assert.deepEqual([v.code, v.build], [1, 'hold'])
})

test('a record that is not valid JSON, has an unknown gate, version or file set, is linked or is oversize makes every gate invalid', t => {
  const dir = tmp()
  fs.writeFileSync(path.join(dir, 'intent.md'), INTENT)
  fs.writeFileSync(path.join(dir, 'plan.md'), PLAN)
  const f = { root: dir, folder: dir, env: check.realEnv }
  const entry = over => ({ id: '0123456789abcdef', files: ['intent.md'], digest: 'a'.repeat(64), date: '2026-12-11', by: 'owner', source: 'chat', ...over })
  const design = over => entry({ files: ['intent.md', 'plan.md'], ...over })
  const put = value => fs.writeFileSync(recordPath(f), typeof value === 'string' ? value : JSON.stringify({ version: 1, gates: {}, ...value }))
  const invalid = (name, value) => {
    put(value)
    const v = verdicts(f)
    assert.match(v.intent, /^invalid \(.+\)$/, name)
    assert.match(v.design, /^invalid \(.+\)$/, name)
    assert.deepEqual([v.code, v.build], [1, 'hold'], name)
  }
  invalid('bad JSON', '{not json')
  invalid('an array', '[]')
  invalid('unknown gate', { gates: { build: entry() } })
  invalid('unknown version', { version: 2 })
  invalid('extra field', { extra: 1 })
  invalid('intent file set', { gates: { intent: entry({ files: ['intent.md', 'plan.md'] }) } })
  invalid('design without intent.md', { gates: { design: design({ files: ['plan.md'] }) } })
  invalid('design with a foreign file', { gates: { design: design({ files: ['intent.md', 'plan.md', 'notes.md'] }) } })
  invalid('design unsorted', { gates: { design: design({ files: ['plan.md', 'intent.md'] }) } })
  invalid('short id', { gates: { intent: entry({ id: 'abc' }) } })
  invalid('bad source', { gates: { intent: entry({ source: 'PR #0' }) } })
  invalid('extra entry field', { gates: { intent: entry({ more: true }) } })
  invalid('oversize', '{"version":1,"gates":{}}' + ' '.repeat(64 * 1024 + 1 - 24))
  put('{"version":1,"gates":{}}' + ' '.repeat(64 * 1024 - 24))
  assert.match(verdicts(f).intent, /^missing /)
  put({ gates: { intent: entry(), design: design() } })
  const v = verdicts(f)
  assert.match(v.intent, /^stale /)
  assert.match(v.design, /^stale /)
  // A link in place of the record is never followed, whatever it points to.
  const target = path.join(dir, 'target.json')
  fs.writeFileSync(target, '{"version":1,"gates":{}}')
  fs.unlinkSync(recordPath(f))
  try { fs.symlinkSync(target, recordPath(f), 'file') } catch (e) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
    return t.diagnostic('file links are unavailable: the symlinked record case was not run')
  }
  const linked = verdicts(f)
  assert.match(linked.intent, /^invalid \(.+\)$/)
  assert.match(linked.design, /^invalid \(.+\)$/)
  assert.equal(linked.build, 'hold')
  fs.unlinkSync(recordPath(f))
  fs.symlinkSync(path.join(dir, 'absent.json'), recordPath(f), 'file')
  assert.match(verdicts(f).intent, /^invalid \(.+\)$/)
  const approveLinked = helper(f, 'approve', f.folder, 'intent', refDigest({ 'intent.md': INTENT }), '--by', 'owner')
  assert.equal(approveLinked.code, 1, approveLinked.out)
  assert.ok(fs.lstatSync(recordPath(f)).isSymbolicLink())
})

test('an archived intent still reports approved with approval <file> (archived files)', () => {
  const archived = path.join(__dirname, '../docs/changes/archive/i407-workflow-redesign/intent.md')
  assert.deepEqual(approval(archived), { code: 0, out: archived + ': approved' })
})

test('approval --hash is removed and the usage names the folder commands', () => {
  const [doc] = docs({ 'a.md': approve(DRAFT) })
  const flagged = approval('--hash', doc)
  assert.equal(flagged.code, 1)
  assert.equal(flagged.out, '--hash: invalid (not found)\n' + doc + ': approved')
  const usage = check.main([], () => '', check.realEnv, process.cwd())
  assert.equal(usage.code, 2)
  assert.doesNotMatch(usage.out, /--hash/)
  assert.match(usage.out, /approval <folder>/)
  assert.match(usage.out, /approve <folder> intent\|design <digest> --by <name> \[--pr <n>\]/)
  const f = change()
  const digest = refDigest({ 'intent.md': INTENT })
  for (const args of [[], [f.folder], [f.folder, 'build', digest, '--by', 'owner'], [f.folder, 'intent', digest],
    [f.folder, 'intent', digest, '--by'], [f.folder, 'intent', digest, '--by', 'owner', '--pr', '0'],
    [f.folder, 'intent', digest, '--by', 'owner', '--other'], [f.folder, 'intent', 'abc', '--by', 'owner'],
    [path.join(f.folder, 'intent.md'), 'intent', digest, '--by', 'owner']]) {
    assert.equal(helper(f, 'approve', ...args).code, 2, JSON.stringify(args))
  }
  assert.ok(!fs.existsSync(recordPath(f)))
})

// State directories are 0700, as before demands on POSIX, and no origin keeps gh and the network out of these tests.
test('a state directory inside a linked worktree primary checkout is refused', () => {
  const { main, wt } = project()
  git(main, 'remote', 'remove', 'origin')
  const stateDir = path.join(main, 'state')
  fs.mkdirSync(stateDir, { mode: 0o700 })
  const env = { ...check.realEnv, vars: cleanEnv }
  const r = check.main(['delegation-check', 'before', '--state-dir', stateDir], () => '', env, wt)
  assert.match(r.out, /^UNVERIFIED local state directory overlaps the work tree or Git state/, r.out)
  assert.deepEqual(fs.readdirSync(stateDir), [])
})

test('an oversized worktree back link proves no primary checkout', () => {
  const { main, wt } = project()
  git(main, 'remote', 'remove', 'origin')
  const back = path.join(main, '.git', 'worktrees', 'wt', 'gitdir')
  fs.writeFileSync(back, fs.readFileSync(back, 'utf8').trim() + ' '.repeat(5000) + '\n')
  const stateDir = path.join(main, 'state')
  fs.mkdirSync(stateDir, { mode: 0o700 })
  const env = { ...check.realEnv, vars: cleanEnv }
  const r = check.main(['delegation-check', 'before', '--state-dir', stateDir], () => '', env, wt)
  assert.match(r.out, /^UNVERIFIED remote no GitHub origin/, r.out)
})

test('a state directory beside a separate Git directory named .git is not taken for a primary checkout', () => {
  const base = tmp()
  const checkout = path.join(base, 'checkout')
  const stateDir = path.join(base, 'metadata', 'check-state')
  fs.mkdirSync(path.dirname(stateDir))
  fs.mkdirSync(stateDir, { mode: 0o700 })
  git(base, 'init', '-q', '--separate-git-dir', path.join(base, 'metadata', '.git'), checkout)
  const env = { ...check.realEnv, vars: cleanEnv }
  const r = check.main(['delegation-check', 'before', '--state-dir', stateDir], () => '', env, checkout)
  assert.match(r.out, /^UNVERIFIED remote no GitHub origin/, r.out)
})

// From the retired main-tree tests (#43): the back link is read only as a bounded regular file, so a FIFO cannot block.
test('a FIFO in place of a worktree back link cannot hold delegation-check before open (#43)', { skip: process.platform === 'win32' }, () => {
  const { main, wt } = project()
  git(main, 'remote', 'remove', 'origin')
  const own = git(wt, 'rev-parse', '--path-format=absolute', '--git-dir')
  fs.rmSync(path.join(own, 'gitdir'))
  assert.equal(spawnSync('mkfifo', [path.join(own, 'gitdir')]).status, 0)
  const stateDir = path.join(main, 'state')
  fs.mkdirSync(stateDir, { mode: 0o700 })
  const r = spawnSync(process.execPath, [cli, 'delegation-check', 'before', '--state-dir', stateDir],
    { cwd: wt, encoding: 'utf8', env: cleanEnv, windowsHide: true, timeout: 8000 })
  assert.equal(r.signal, null, 'delegation-check did not return before the timeout')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^UNVERIFIED /)
})
