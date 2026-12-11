'use strict'
// The helper skills/devflow/scripts/devflow-check.cjs: delegation-check, merge-impact and file approval; folder approval
// is in folder-approval.test.js, delegation-check's remote part in devflow-check-remote.test.js and their shared fixture
// in delegation-check-fixture.js.
// The delegation-check and merge-impact scenarios were run against the retired state tool before the switch
// (docs/archive/i407-workflow-redesign/spec.md, rule 8). Scenarios changed by decoupling are marked where they stand:
// the helper reads no profile file and watches no work record.
const { test, assert, fs, path, child, spawnSync, tmpdir, crypto, tempRoot, manifestDir, cli, check, sandboxHint,
  localAfterHint, inside, fixturePath, sameFixturePath, insideFixture, assertChanged, fixture, command, before, after,
  manifest, include, spawned } = require('./delegation-check-fixture')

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
  const count = spawned()
  const out = command(f.env, alias, 'after', token).out
  assert.equal(spawned(), count)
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
  const count = spawned()
  const remoteCount = f.remote.calls.length
  const out = command(f.env, alias, 'after', token).out
  assert.match(out, /^local: changed\n[\s\S]*changed: tree .*caller-link[\s\S]*remote: skipped \(local change\)\nLOCAL_CHANGE$/)
  assert.equal(openedTarget, false)
  assert.equal(spawned(), count)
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
  const count = spawned()
  const remoteCount = f.remote.calls.length
  const out = command(f.env, alias, 'after', token).out
  assert.match(out, /^local: changed\n[\s\S]*changed: tree .*new-caller-link[\s\S]*remote: skipped \(local change\)\nLOCAL_CHANGE$/)
  assert.equal(openedTarget, false)
  assert.equal(spawned(), count)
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
  // A local-only manifest (no GitHub origin) expires the same way; one without the writer mark stays (#444).
  const local = fixture()
  local.git('remote', 'remove', 'origin')
  const old = tokenOf(command(local.env, local.root, 'before').out)
  const young = tokenOf(command(local.env, local.root, 'before').out)
  assert.ok(old && young)
  const file = token => path.join(manifestDir, token.split('.')[0] + '.json')
  const lookalike = path.join(manifestDir, 'f123456789abcdef.json')
  fs.writeFileSync(lookalike, JSON.stringify((({ writer, ...rest }) => rest)(JSON.parse(fs.readFileSync(file(young), 'utf8')))))
  for (const p of [file(old), lookalike]) fs.utimesSync(p, age, age)
  assert.ok(tokenOf(command(local.env, local.root, 'before').out))
  assert.equal(fs.existsSync(file(old)), false, 'the stale local-only manifest is removed')
  assert.equal(fs.existsSync(file(young)), true, 'a younger local-only manifest stays')
  assert.equal(fs.existsSync(lookalike), true, 'a look-alike without the writer mark stays')
  fs.unlinkSync(lookalike)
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
  const dir = path.join(__dirname, '../docs/archive/i407-workflow-redesign')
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

test('an archived intent still reports approved with approval <file> (archived files)', () => {
  const archived = path.join(__dirname, '../docs/archive/i407-workflow-redesign/intent.md')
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
})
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
  assert.match(r.out, /^token [0-9a-f]{16}\.[0-9a-f]{64}$/m, r.out)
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
  assert.match(r.out, /^token [0-9a-f]{16}\.[0-9a-f]{64}$/m, r.out)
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
  // Without an origin, a before that gets past the local part now prints a local-only token (#444).
  assert.match(r.stdout, /^(?:UNVERIFIED |token [0-9a-f]{16}\.)/)
})
