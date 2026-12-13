'use strict'
// The helper skills/devflow/scripts/devflow-check.cjs. This file covers delegation-check remote checks.
// A fake gh stands in for GitHub, so no test uses the network. It checks origins, baselines, gh candidates and
// failures. Other cases are in devflow-check.test.js and devflow-local.test.js.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { sandboxHint, sameFixturePath, insideFixture, fixture, command, before, after,
  manifest } = require('./devflow-check-support.cjs')

const remoteAfterHint = "hint: a sandbox that denies network access makes the remote check unverifiable; this delegation stays unverified, and a new before would take the agent's changes as its baseline"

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

test('an origin URL that is a GitHub host without a readable slug, or not in a plain form, gives no token (#444)', () => {
  const cases = [
    ['ssh://git@github.com:22/example/project.git', 'unsupported GitHub origin'],
    ['https://github.com:443/example/project.git', 'unsupported GitHub origin'],
    ['git@ssh.github.com:example/project.git', 'unsupported GitHub origin'],
    ['https://GitHub.com/example/project/', 'unsupported GitHub origin'],
    ['https://github.com./example/project.git', 'unsupported GitHub origin'],
    ['https://oauth2:x@github.com:443/example/project.git', 'unsupported GitHub origin'],
    // Forms that Git, curl and URL parsers can read as different hosts.
    ['https://github.com?x=1', 'unsupported origin URL'],
    ['https://github.com#section', 'unsupported origin URL'],
    ['https://example.com\\@github.com/owner/repo.git', 'unsupported origin URL'],
    ['ssh://git@%67ithub.com/owner/repo.git', 'unsupported origin URL'],
    ['ssh://u%zz@%67ithub.com/owner/repo.git', 'unsupported origin URL'],
    ['ssh://example.com%2f@github.com/owner/repo.git', 'unsupported origin URL'],
    ['[git@github.com:22]:owner/repo.git', 'unsupported origin URL'],
    ['ssh://example.com?@github.com/owner/repo.git', 'unsupported origin URL'],
    ['https://example.com?next=@github.com', 'unsupported origin URL'],
    ['ftp://example.com/x.git', 'unsupported origin URL'],
    ['.git@github.com:owner/repo.git', 'unsupported GitHub origin'],
    // Git's helper form, and path text Git or ssh can read as the host.
    ['https::https://github.com/owner/repo.git', 'unsupported origin URL'],
    ['example.com::https://github.com/owner/repo.git', 'unsupported origin URL'],
    ['x::https://github.com/owner/repo.git', 'unsupported origin URL'],
    ['ssh://example.com/[git@github.com]/repo.git', 'unsupported origin URL'],
    ['ssh://example.com/%5Bgit@github.com%5D/repo.git', 'unsupported origin URL'],
    ['git@example.com:[git@github.com]:repo.git', 'unsupported origin URL'],
    ['https://example.com/%40github.com/x.git', 'unsupported origin URL'],
  ]
  for (const [url, reason] of cases) {
    const f = fixture()
    f.git('remote', 'set-url', 'origin', url)
    assert.equal(command(f.env, f.root, 'before').out, 'UNVERIFIED remote ' + reason, url)
    assert.equal(f.remote.calls.length, 0)
  }
})

test('an origin that cannot be read for another reason gives UNVERIFIED remote and no token (#444)', () => {
  const f = fixture()
  const env = { vars: f.env.vars, run(cmd, args, opts) {
    if (cmd === 'git' && args.includes('get-url')) return { code: 128, stdout: '', stderr: 'fatal: bad config line 1' }
    return f.env.run(cmd, args, opts)
  } }
  const out = command(env, f.root, 'before').out
  assert.match(out, /^UNVERIFIED remote origin unreadable$/)
  assert.doesNotMatch(out, /^token /m)
  assert.equal(f.remote.calls.length, 0)
})

test('remote refuses malformed records', () => {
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
