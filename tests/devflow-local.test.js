'use strict'
// The helper skills/devflow/scripts/devflow-check.cjs. This file covers delegation-check local change detection.
// It checks Git state, links, hooks, manifests and access errors. Other cases are in devflow-check.test.js and
// devflow-remote.test.js.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync, manifestDir, check, sandboxHint, fixturePath, sameFixturePath, insideFixture, assertChanged, fixture,
  command, before, after, manifest, canonicalStore } = require('./devflow-check-support.cjs')

const localAfterHint = 'hint: a sandbox that denies reads outside the work tree or network access makes this check unverifiable; run after again with this token outside the sandbox, never a new before for this delegation'

const include = (f, target) => fs.appendFileSync(path.join(f.root, '.git', 'config'),
  `\n[include]\n\tpath = ${target.replaceAll('\\', '/')}\n`)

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
