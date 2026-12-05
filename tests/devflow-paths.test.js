'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const tmpdir = require('./tmpdir')
const state = require('../bin/devflow-state')

test('isNetwork keeps existing UNC and local drive rules', () => {
  for (const target of ['\\\\h\\s', '//h/s', '\\\\?\\UNC\\h\\s', '//?/UNC/h/s']) {
    assert.equal(state.isNetwork(target), true, target)
  }
  for (const target of ['\\\\?\\C:\\x', '\\\\.\\c:\\x', '//?/C:/x', 'C:\\x', 'relative\\x']) {
    assert.equal(state.isNetwork(target), false, target)
  }
})

const windowsRefused = [
  ['NT UNC', '\\??\\UNC\\h\\s'],
  ['NT GLOBALROOT', '\\??\\GLOBALROOT\\Device\\Mup\\h\\s'],
  ['NT volume', '\\??\\Volume{g}\\x'],
  ['DosDevices UNC', '\\DosDevices\\UNC\\h\\s'],
  ['DosDevices drive alias', '\\DosDevices\\C:\\work\\redirect'],
  ['GLOBAL namespace UNC', '\\GLOBAL??\\UNC\\h\\s'],
  ['device Mup', '\\Device\\Mup\\h\\s'],
  ['session object directory', '\\Sessions\\0\\DosDevices\\x\\Global\\UNC\\h\\s'],
  ['backslash rooted', '\\Users\\x'],
  ['slash rooted', '/Users/x'],
  ['mixed UNC backslash first', '\\/h/s'],
  ['mixed UNC slash first', '/\\h\\s'],
  ['incomplete NT drive', '\\??\\C'],
  ['drive-relative NT path', '\\??\\C:x'],
  ['drive-relative long path', '\\\\?\\C:x'],
]

for (const [name, target] of windowsRefused) {
  test('isNetwork refuses Windows ' + name, { skip: process.platform !== 'win32' }, () => {
    assert.equal(state.isNetwork(target), true)
  })
}

test('isNetwork accepts Windows drive prefixes and relative paths', { skip: process.platform !== 'win32' }, () => {
  for (const target of ['\\??\\C:\\x', '\\??\\c:', '\\\\?\\C:\\x', '\\\\.\\C:\\x',
    '//?/C:/x', '\\/?/C:/x', 'C:\\x', 'C:x', 'relative\\x']) {
    assert.equal(state.isNetwork(target), false, target)
  }
})

test('isNetwork keeps POSIX backslash filenames local', { skip: process.platform === 'win32' }, () => {
  for (const target of ['\\Device\\local', '\\??\\UNC\\h\\s']) assert.equal(state.isNetwork(target), false)
})

const windowsLinkTexts = [
  ['NT GLOBALROOT', '\\??\\GLOBALROOT\\Device\\Mup\\h\\s'],
  ['device Mup', '\\Device\\Mup\\h\\s'],
  ['session object directory', '\\Sessions\\0\\DosDevices\\x\\Global\\UNC\\h\\s'],
  ['DosDevices drive alias', '\\DosDevices\\C:\\work\\redirect'],
]

for (const [name, text] of windowsLinkTexts) {
  for (const guard of ['localPath', 'strictLocalPath']) {
    test(guard + ' refuses Windows ' + name + ' link text', { skip: process.platform !== 'win32' }, t => {
      const link = path.join(fs.realpathSync.native(tmpdir('devflow-paths-')), 'nt-link')
      const lstat = fs.lstatSync
      const readlink = fs.readlinkSync
      let read = false
      t.mock.method(fs, 'lstatSync', (...args) => args[0] === link ? { isSymbolicLink: () => true } : lstat(...args))
      t.mock.method(fs, 'readlinkSync', (...args) => {
        if (args[0] !== link) return readlink(...args)
        read = true
        return text
      })
      const result = state[guard](path.join(link, 'file'))
      assert.equal(read, true, 'the mocked link was inspected')
      if (guard === 'localPath') assert.equal(result, false)
      else assert.deepEqual(result, { ok: false, why: 'network path' })
    })
  }
}

test('strictLocalPath accepts a POSIX link to a backslash filename', { skip: process.platform === 'win32' }, () => {
  const root = tmpdir('devflow-paths-')
  const target = '\\Device\\local'
  fs.writeFileSync(path.join(root, target), 'local')
  fs.symlinkSync(target, path.join(root, 'settings'))
  assert.deepEqual(state.strictLocalPath(path.join(root, 'settings')), { ok: true })
})

test('strictLocalPath distinguishes existing paths and the first missing component', t => {
  const root = tmpdir('devflow-paths-')
  const file = path.join(root, 'file')
  const missing = path.join(root, 'missing')
  fs.writeFileSync(file, 'local')
  assert.deepEqual(state.strictLocalPath(root), { ok: true })
  assert.deepEqual(state.strictLocalPath(file), { ok: true })
  const resolvedMissing = state.strictLocalPath(missing).absent
  assert.equal(path.basename(resolvedMissing), 'missing')
  assert.equal(fs.realpathSync(path.dirname(resolvedMissing)), fs.realpathSync(root))
  assert.deepEqual(state.strictLocalPath(missing), { ok: true, absent: resolvedMissing })
  const visited = []
  const lstat = fs.lstatSync
  t.mock.method(fs, 'lstatSync', (...args) => {
    visited.push(args[0])
    return lstat(...args)
  })
  assert.deepEqual(state.strictLocalPath(path.join(missing, 'child', 'file')), { ok: true, absent: resolvedMissing })
  assert.equal(visited.includes(path.join(resolvedMissing, 'child')), false)
  assert.deepEqual(state.strictLocalPath(missing + path.sep + '..' + path.sep + 'file'), { ok: true, absent: resolvedMissing })
})

test('strictLocalPath refuses network spellings before calling the filesystem', t => {
  let calls = 0
  const lstat = fs.lstatSync
  t.mock.method(fs, 'lstatSync', (...args) => {
    calls++
    return lstat(...args)
  })
  for (const target of ['\\\\h\\s\\x', '//h/s/x']) {
    const result = state.strictLocalPath(target)
    assert.equal(result.ok, false)
    assert.equal(typeof result.why, 'string')
  }
  assert.equal(calls, 0)
})

test('strictLocalPath fails closed when an ancestor cannot be inspected', t => {
  const root = tmpdir('devflow-paths-')
  const blocked = path.join(root, 'blocked')
  const resolvedBlocked = state.strictLocalPath(blocked).absent
  assert.equal(path.basename(resolvedBlocked), 'blocked')
  assert.equal(fs.realpathSync(path.dirname(resolvedBlocked)), fs.realpathSync(root))
  const lstat = fs.lstatSync
  t.mock.method(fs, 'lstatSync', (...args) => {
    if (args[0] === resolvedBlocked) throw Object.assign(new Error('access denied'), { code: 'EACCES' })
    return lstat(...args)
  })
  const result = state.strictLocalPath(path.join(blocked, 'child'))
  assert.equal(result.ok, false)
  assert.equal(result.why, `EACCES ${resolvedBlocked}`)
})

test('strictLocalPath refuses a link naming a network path', t => {
  const root = tmpdir('devflow-paths-')
  const link = path.join(root, 'network')
  try { fs.symlinkSync('\\\\h\\s\\x', link, 'dir') } catch { return t.skip('directory symlinks are unavailable') }
  const result = state.strictLocalPath(path.join(link, 'file'))
  assert.equal(result.ok, false)
  assert.equal(typeof result.why, 'string')
  assert.equal(state.strictLocalPath(link + path.sep + '..' + path.sep + 'file').ok, false)
  const sub = path.join(root, 'sub')
  fs.mkdirSync(sub)
  fs.symlinkSync('..' + path.sep + 'network' + path.sep + '..' + path.sep + 'target', path.join(sub, 'indirect'), 'dir')
  assert.equal(state.strictLocalPath(path.join(sub, 'indirect', 'file')).ok, false)
})

test('strictLocalPath follows local link text and refuses more than eight links', t => {
  const root = tmpdir('devflow-paths-')
  fs.mkdirSync(path.join(root, 'target'))
  try { fs.symlinkSync('target', path.join(root, 'link0'), 'dir') } catch { return t.skip('directory symlinks are unavailable') }
  for (let i = 1; i <= 8; i++) fs.symlinkSync('link' + (i - 1), path.join(root, 'link' + i), 'dir')
  assert.deepEqual(state.strictLocalPath(path.join(root, 'link1')), { ok: true })
  assert.equal(state.strictLocalPath(path.join(root, 'link8')).ok, false)
  assert.deepEqual(state.strictLocalPath(path.join(root, 'target') + path.sep + '..' + path.sep + 'target'), { ok: true })
  fs.mkdirSync(path.join(root, 'sub'))
  fs.symlinkSync('..' + path.sep + 'target', path.join(root, 'sub', 'parent'), 'dir')
  assert.deepEqual(state.strictLocalPath(path.join(root, 'sub', 'parent')), { ok: true })
})

test('provenMain accepts a .GIT common directory on Windows', { skip: process.platform !== 'win32' }, () => {
  const main = tmpdir('devflow-paths-')
  const common = path.join(main, '.GIT')
  const own = path.join(common, 'worktrees', 'slot')
  const root = path.join(main, 'linked')
  fs.mkdirSync(own, { recursive: true })
  fs.mkdirSync(root)
  fs.writeFileSync(path.join(own, 'gitdir'), path.join(root, '.git'))
  assert.equal(state.provenMain(root, own, common), main)
})

// Issue #285: mainTree and the hook share provenMain, so each check once on one side holds for both.
const layoutEnv = (own, common) => ({ run: () => ({ code: 0, stdout: `${own}\n${common}\n`, stderr: '' }) })
function linkedFixture(main = tmpdir('devflow-paths-'), common = path.join(main, '.git')) {
  const own = path.join(common, 'worktrees', 'slot')
  const root = path.join(main, 'linked')
  fs.mkdirSync(own, { recursive: true })
  fs.mkdirSync(root)
  fs.writeFileSync(path.join(own, 'gitdir'), path.join(root, '.git'))
  return { main, common, own, root }
}

test('mainTree, like the hook, refuses a network-shaped back link (#285)', () => {
  const { main, common, own, root } = linkedFixture()
  assert.deepEqual(state.mainTree(layoutEnv(own, common), root), { path: main, branch: '' })
  // The same .git, spelled from the drive root on Windows and with a doubled slash elsewhere.
  const dotGit = path.join(root, '.git')
  const shaped = process.platform === 'win32' ? dotGit.slice(path.parse(dotGit).root.length - 1) : '/' + dotGit
  assert.equal(state.isNetwork(shaped), true)
  assert.equal(path.resolve(own, shaped).toLowerCase(), dotGit.toLowerCase())
  fs.writeFileSync(path.join(own, 'gitdir'), shaped)
  assert.equal(state.provenMain(root, own, common), null)
  assert.equal(state.mainTree(layoutEnv(own, common), root), null)
})

test('mainTree, like the hook, refuses a .git common dir that is a link, not a directory (#285)', t => {
  const real = linkedFixture()
  const main = tmpdir('devflow-paths-')
  const common = path.join(main, '.git')
  try { fs.symlinkSync(real.common, common, 'junction') } catch { return t.skip('directory links are unavailable') }
  const own = path.join(common, 'worktrees', 'slot')
  assert.equal(fs.existsSync(path.join(own, 'gitdir')), true)
  assert.equal(state.provenMain(real.root, own, common), null)
  assert.equal(state.mainTree(layoutEnv(own, common), real.root), null)
})

test('a back link that cannot be opened throws in mainTree and is null for the hook (#285)', t => {
  const { common, own, root } = linkedFixture()
  const open = fs.openSync
  t.mock.method(fs, 'openSync', (p, ...rest) => {
    if (path.basename(String(p)) === 'gitdir') throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' })
    return open(p, ...rest)
  })
  assert.throws(() => state.mainTree(layoutEnv(own, common), root), /Git metadata lookup failed/)
  assert.equal(state.provenMain(root, own, common), null)
})

test('a back link removed after its lstat is not proven in mainTree, as an absent one (#285)', t => {
  const { common, own, root } = linkedFixture()
  const open = fs.openSync
  t.mock.method(fs, 'openSync', (p, ...rest) => {
    if (path.basename(String(p)) === 'gitdir') {
      fs.rmSync(p)
      throw Object.assign(new Error('ENOENT: no such file or directory'), { code: 'ENOENT' })
    }
    return open(p, ...rest)
  })
  assert.equal(state.mainTree(layoutEnv(own, common), root), null)
})

test('a back link too large at its lstat stays not proven even if a later read succeeds (#285)', t => {
  const { common, own, root } = linkedFixture()
  const lstat = fs.lstatSync
  let first = true
  t.mock.method(fs, 'lstatSync', (p, ...rest) => {
    const st = lstat(p, ...rest)
    if (first && path.basename(String(p)) === 'gitdir' && !rest.length) { first = false; return Object.assign(Object.create(Object.getPrototypeOf(st)), st, { size: 5000 }) }
    return st
  })
  assert.equal(state.mainTree(layoutEnv(own, common), root), null)
})

test('an unreadable back link throws in mainTree and is null for the hook (#285)', () => {
  const { common, root } = linkedFixture()
  const own = path.join(common, 'worktrees', 'bad\0name')
  assert.throws(() => state.mainTree(layoutEnv(own, common), root), /Git metadata lookup failed/)
  assert.equal(state.provenMain(root, own, common), null)
})

test('hashFile streams a regular file and refuses a symlink', t => {
  const root = tmpdir('devflow-paths-')
  const file = path.join(root, 'file')
  const data = Buffer.alloc(200000, 0x61)
  fs.writeFileSync(file, data)
  const st = fs.lstatSync(file)
  const reads = []
  const read = fs.readSync
  t.mock.method(fs, 'readSync', (...args) => {
    const n = read(...args)
    if (n) reads.push(n)
    return n
  })
  assert.deepEqual(state.hashFile(file), {
    sha256: crypto.createHash('sha256').update(data).digest('hex'),
    size: st.size,
    mode: st.mode,
  })
  assert.ok(reads.length > 1, 'large files are read in chunks')
  const link = path.join(root, 'link')
  try { fs.symlinkSync(file, link, 'file') } catch { return t.skip('file symlinks are unavailable') }
  assert.equal(state.hashFile(link), null)
})

test('hashFile rejects a file replaced during the read', t => {
  const root = tmpdir('devflow-paths-')
  const file = path.join(root, 'file')
  const old = path.join(root, 'old')
  fs.writeFileSync(file, Buffer.alloc(200000, 0x61))
  const read = fs.readSync
  let replacementError = null
  let replaced = false
  t.mock.method(fs, 'readSync', (...args) => {
    const n = read(...args)
    if (n && !replaced && !replacementError) {
      try {
        fs.renameSync(file, old)
        fs.writeFileSync(file, Buffer.alloc(200000, 0x62))
        replaced = true
      } catch (e) {
        if (!['EACCES', 'EPERM', 'EBUSY'].includes(e.code)) throw e
        replacementError = e
      }
    }
    return n
  })
  const result = state.hashFile(file)
  if (replacementError) return t.skip('this filesystem cannot replace an open file')
  assert.equal(replaced, true)
  assert.equal(result, null)
})

test('hashFile returns null on a read error or an opened identity mismatch', t => {
  const root = tmpdir('devflow-paths-')
  const file = path.join(root, 'file')
  fs.writeFileSync(file, 'local')
  const read = t.mock.method(fs, 'readSync', () => { throw Object.assign(new Error('read failed'), { code: 'EIO' }) })
  assert.equal(state.hashFile(file), null)
  read.mock.restore()
  const fstat = fs.fstatSync
  t.mock.method(fs, 'fstatSync', (...args) => {
    const st = fstat(...args)
    const exact = fstat(args[0], { bigint: true }).ino
    let other = exact + 1n
    if (Number(other) !== Number(exact)) other = exact - 1n
    st.ino = typeof st.ino === 'bigint' ? other : Number(other)
    return st
  })
  assert.equal(state.hashFile(file), null)
})

test('hashFile stops reading once the initial size is exceeded', t => {
  const root = tmpdir('devflow-paths-')
  const file = path.join(root, 'file')
  fs.writeFileSync(file, 'local')
  let reads = 0
  t.mock.method(fs, 'readSync', (_fd, buffer) => {
    if (++reads > 1) throw new Error('read past the original size')
    buffer.write('local!')
    return 6
  })
  assert.equal(state.hashFile(file), null)
  assert.equal(reads, 1)
})

test('hashFileInfo stops at its deadline, the argument a verification check passes it (#305)', () => {
  const { hashFileInfo } = require('../hooks/local-state.js')
  const p = path.join(tmpdir('hash-deadline-'), 'input.txt')
  fs.writeFileSync(p, 'x'.repeat(1024))
  assert.equal(hashFileInfo(p, Date.now() - 1).hash, null)
  assert.equal(hashFileInfo(p, Date.now() + 60000).hash.size, 1024)
  assert.equal(hashFileInfo(p).hash.size, 1024)
})

test('repoContext falls back to the top level and its own layout call when one answer cannot be trusted (#305)', () => {
  const root = tmpdir('ctx-fallback-')
  fs.writeFileSync(path.join(root, '.devflow.json'), '{}')
  const gitDir = path.join(root, '.git')
  const run = (combined, vars = {}) => {
    const calls = []
    const env = { vars, run(cmd, args) {
      const q = args.join(' ')
      calls.push(q)
      if (q === 'rev-parse --path-format=absolute --git-dir --git-common-dir --show-toplevel') return { code: 0, stdout: combined, stderr: '' }
      if (q === 'rev-parse --show-toplevel') return { code: 0, stdout: root + '\n', stderr: '' }
      if (q === 'rev-parse --path-format=absolute --git-dir --git-common-dir') return { code: 0, stdout: `${gitDir}\n${gitDir}\n`, stderr: '' }
      return { code: 0, stdout: '', stderr: '' }
    } }
    return { ctx: state.repoContext(env, root, { session: null }), calls }
  }
  const normal = run(`${gitDir}\n${gitDir}\n${root}\n`)
  assert.equal(normal.ctx.root, root)
  assert.equal(normal.calls.includes('rev-parse --show-toplevel'), false)
  // A top level holding a newline prints a fourth line: the separate calls answer instead.
  const newline = run(`${gitDir}\n${gitDir}\n${root}\nmore\n`)
  assert.equal(newline.ctx.root, root)
  assert.ok(newline.calls.includes('rev-parse --show-toplevel'))
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR']) {
    const inherited = run(`${gitDir}\n${gitDir}\n${root}\n`, { [name]: '../.git' })
    assert.equal(inherited.calls.some(q => q.endsWith('--show-toplevel') && q !== 'rev-parse --show-toplevel'), false, name)
    assert.equal(inherited.ctx.root, root, name)
  }
})
