'use strict'
// delegation-check's remote part: gh discovery and its sandbox hints, GitHub origins and the remote baseline. Kept
// apart from devflow-check.test.js so the two files run in parallel under the per-file timeout.
const { test, assert, fs, path, check, sandboxHint, remoteAfterHint, sameFixturePath, insideFixture, fixture, command,
  before, after, manifest } = require('./delegation-check-fixture')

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

test('without a GitHub origin before gives a local-only token and after checks only the local part (#444)', () => {
  const url = u => f => f.git('remote', 'set-url', 'origin', u)
  for (const setup of [f => f.git('remote', 'remove', 'origin'), url('https://example.com/x.git'),
    url('https://example.com/team/github-mirror.git'), url('ssh://git@gitlab.com/team/github-mirror.git'),
    url('git@gitlab.com:team/github-mirror.git'), url('https://github.com@example.com/github-mirror.git'),
    url('https://oauth2:x@gitlab.com/team/github-mirror.git'), url('ssh://git@[2001:db8::1]:22/x.git'),
    url('file:///C:/github.com/repo'), url('C:/github.com/repo'),
    url('../github.com:repo')]) {
    const f = fixture()
    setup(f)
    const token = before(f)
    assert.deepEqual(JSON.parse(fs.readFileSync(manifest(token), 'utf8')).remote, { notApplicable: 'no GitHub origin' })
    assert.equal(after(f, token), 'local: unchanged\nremote: not applicable (no GitHub origin)\nUNCHANGED')
    const again = before(f)
    fs.writeFileSync(path.join(f.root, 'tracked'), 'changed\n')
    const out = after(f, again)
    assert.match(out, /^local: changed\n/)
    assert.match(out, /\nremote: not applicable \(no GitHub origin\)\nLOCAL_CHANGE$/)
    assert.equal(f.remote.calls.length, 0, 'no gh runs without a GitHub origin')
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
