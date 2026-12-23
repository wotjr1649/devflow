'use strict'
// The approval record helper skills/devflow/scripts/devflow-check.cjs (docs/specs/checks.md). Folders are temporary and
// hold no Git repository; the last cases read this repository's archived records and the helper's own source.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { spawnSync } = require('node:child_process')
const tmpdir = require('./tmpdir')

const repo = path.join(__dirname, '..')
const helper = path.join(repo, 'skills', 'devflow', 'scripts', 'devflow-check.cjs')
const check = require(helper)

const INTENT = '# Intent: example\n\nShip it.\n'
const PLAN = '# Plan: example\n\nDo it.\n'
const SPEC = '# Spec: example\n\nRule.\n'
const CONTRACT = '# Contract: example\n\nShip it.\n'
const DOCS = { 'intent.md': INTENT, 'plan.md': PLAN }

// The digest written out again, independently of the helper.
const refDigest = texts => {
  const hash = crypto.createHash('sha256')
  for (const name of Object.keys(texts).sort()) {
    const content = Buffer.from(Buffer.from(texts[name]).toString('latin1').split('\r\n').join('\n'), 'latin1')
    hash.update(name + '\n' + content.length + '\n').update(content)
  }
  return hash.digest('hex')
}
const today = () => {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

// A working folder with the change folder docs/changes/x.
function change(texts = DOCS) {
  const root = fs.realpathSync.native(tmpdir('dfcheck-'))
  const folder = path.join(root, 'docs', 'changes', 'x')
  fs.mkdirSync(folder, { recursive: true })
  for (const [name, text] of Object.entries(texts)) fs.writeFileSync(path.join(folder, name), text)
  return { root, folder, record: path.join(folder, 'approval.json') }
}
const approval = f => check.main(['approval', f.folder], f.root)
const approve = (f, digest, by = 'owner') => check.main(['approve', f.folder, digest, '--by', by], f.root)
const put = (f, name, text) => fs.writeFileSync(path.join(f.folder, name), text)
const drop = (f, name) => fs.rmSync(path.join(f.folder, name))
const listing = f => fs.readdirSync(f.folder).sort()
const says = (state, ready = false) => 'approval: ' + state + '\nbuild: ' + (ready ? 'ready' : 'hold')
// A directory link needs no privilege on Windows as a junction; other systems ignore the type.
const link = (target, at) => fs.symlinkSync(target, at, 'junction')

test('a folder is missing, then approved, then stale after any change of the bound set', () => {
  const f = change()
  const digest = refDigest(DOCS)
  assert.deepEqual(approval(f), { code: 0, out: says('missing ' + digest) })
  assert.equal(approve(f, digest).code, 0)
  assert.deepEqual(approval(f), { code: 0, out: says('approved ' + digest, true) })
  put(f, 'plan.md', PLAN.replace('Do', 'do'))
  assert.match(approval(f).out, /^approval: stale [0-9a-f]{64}\nbuild: hold$/)
  put(f, 'plan.md', PLAN.split('\n').join('\r\n'))
  assert.equal(approval(f).out, says('approved ' + digest, true), 'CRLF is not a change')
  put(f, 'plan.md', PLAN)
  put(f, 'spec.md', SPEC)
  assert.deepEqual(approval(f), { code: 0, out: says('stale ' + refDigest({ ...DOCS, 'spec.md': SPEC })) })
  assert.equal(approve(f, refDigest({ ...DOCS, 'spec.md': SPEC })).code, 0)
  drop(f, 'spec.md')
  assert.deepEqual(approval(f), { code: 0, out: says('stale ' + digest) })
  drop(f, 'plan.md')
  assert.deepEqual(approval(f), { code: 0, out: says('stale (plan.md: not found)') })
  drop(f, 'approval.json')
  assert.deepEqual(approval(f), { code: 0, out: says('missing (plan.md: not found)') })
})

test('a contract folder binds contract.md alone', () => {
  const f = change({ 'contract.md': CONTRACT })
  const digest = refDigest({ 'contract.md': CONTRACT })
  assert.equal(approval(f).out, says('missing ' + digest))
  assert.deepEqual(approve(f, digest), { code: 0, out: says('approved ' + digest, true) })
  put(f, 'open', '')
  put(f, 'contract.md', CONTRACT.split('\n').join('\r\n'))
  assert.equal(approval(f).out, says('approved ' + digest, true), 'another file and CRLF are no change')
  put(f, 'contract.md', CONTRACT + 'More.\n')
  assert.equal(approval(f).out, says('stale ' + refDigest({ 'contract.md': CONTRACT + 'More.\n' })))
  drop(f, 'contract.md')
  assert.equal(approval(f).out, says('stale (contract.md: not found)'))
  const pinned = change({ 'contract.md': '\uFEFF# Contract: v\r\n\r\nline \u00e9\r\nno final lf' })
  assert.equal(approval(pinned).out, says('missing 4781ff312e0e42b7360a4443256ed87ee0e7706452f0f926db0dcd50a7ebe581'))
  for (const texts of [{}, { 'spec.md': SPEC }]) assert.equal(approval(change(texts)).out, says('missing (contract.md: not found)'))
})

test('contract.md beside an older document is invalid, and approve refuses it', () => {
  for (const name of ['intent.md', 'plan.md', 'spec.md']) {
    const f = change({ 'contract.md': CONTRACT, [name]: PLAN })
    assert.deepEqual(approval(f), { code: 1, out: says('invalid (contract.md: next to ' + name + ')') }, name)
    assert.deepEqual(approve(f, refDigest({ 'contract.md': CONTRACT })), { code: 1, out: 'refused: contract.md: next to ' + name }, name)
    assert.deepEqual(listing(f), ['contract.md', name].sort(), name)
  }
})

test('the digest is pinned over CRLF, a BOM, a missing final newline and bytes that are not UTF-8', () => {
  const texts = {
    'intent.md': '\uFEFF# Intent: v\r\n\r\nline \u00e9\r\nno final lf',
    'plan.md': '# Plan: v\r\n\r\nstep\n',
  }
  assert.equal(approval(change(texts)).out, says('missing 7ad61f36db3d03f5b3b8db69c0e879527f2a527ea9e1c83c50b7592dfb46bc98'))
  assert.equal(approval(change({ ...texts, 'spec.md': '# Spec: v\nrule\r\n' })).out,
    says('missing 890041252938aea09e6117444177534f661d56ef103e95ebc1ca0a9d80de4779'))
  // Two files that decode to the same replacement text are still two documents.
  const [a, b] = [0xfe, 0xff].map(byte => approval(change({ ...DOCS, 'plan.md': Buffer.from([byte]) })).out)
  assert.notEqual(a, b)
})

// Each folder holds one spelling per name, so the result is the same on a case-insensitive file system.
test('a name that differs from a bound one only in case is invalid before any other state, and approve refuses it', () => {
  const approved = () => {
    const f = change()
    assert.equal(approve(f, refDigest(DOCS)).code, 0)
    return f
  }
  const rename = (f, from, to) => fs.renameSync(path.join(f.folder, from), path.join(f.folder, to))
  for (const [odd, make] of [
    ['Intent.md', () => change({ 'Intent.md': INTENT, 'plan.md': PLAN })],
    ['PLAN.md', () => change({ 'intent.md': INTENT, 'PLAN.md': PLAN })],
    ['Approval.json', () => { const f = approved(); rename(f, 'approval.json', 'Approval.json'); return f }],
    ['Spec.md', () => { const f = approved(); put(f, 'Spec.md', SPEC); return f }],
    ['Contract.md', () => change({ 'Contract.md': CONTRACT })],
  ]) {
    const f = make()
    const names = listing(f)
    assert.deepEqual(approval(f), { code: 1, out: says('invalid (' + odd + ': name differs in case)') }, odd)
    assert.deepEqual(approve(f, refDigest(DOCS)), { code: 1, out: 'refused: ' + odd + ': name differs in case' }, odd)
    assert.deepEqual(listing(f), names, odd)
  }
})

test('an unusable plain record is invalid, holds the build and shows the digest that approve replaces it with', () => {
  const f = change()
  const good = { version: 2, digest: refDigest(DOCS), date: '2026-12-22', by: 'owner' }
  const repaired = (why, name) => {
    assert.deepEqual(approval(f), { code: 1, out: says('invalid (approval.json: ' + why + ') ' + good.digest) }, name)
    assert.deepEqual(approve(f, good.digest), { code: 0, out: says('approved ' + good.digest, true) }, name)
  }
  for (const [name, value] of Object.entries({
    'not JSON': '{', 'an array': [], 'null': null, 'another version': { ...good, version: 3 },
    'a missing field': { version: 2, digest: good.digest, date: good.date }, 'an extra field': { ...good, more: 1 },
    'a short digest': { ...good, digest: 'abc' }, 'a digest list': { ...good, digest: [good.digest] },
    'a wrong date': { ...good, date: '22 Dec' }, 'an empty name': { ...good, by: '' }, 'a name with a newline': { ...good, by: 'a\nb' },
    'a version 1 digest of the wrong shape': { version: 1, gates: { design: { digest: 'abc' } } },
  })) {
    put(f, 'approval.json', typeof value === 'string' ? value : JSON.stringify(value))
    repaired('not a valid approval record', name)
  }
  put(f, 'approval.json', JSON.stringify(good))
  assert.equal(approval(f).out, says('approved ' + good.digest, true))
  put(f, 'approval.json', JSON.stringify(good) + ' '.repeat(1 << 20))
  repaired('larger than 1 MiB', 'an oversized record')
})

test('an unusable record shows no digest when approve would refuse it', () => {
  const f = change()
  fs.mkdirSync(f.record)
  assert.deepEqual(approval(f), { code: 1, out: says('invalid (approval.json: not a plain file)') })
  fs.rmdirSync(f.record)
  put(f, 'approval.json', '{')
  put(f, 'plan.md', 'x'.repeat((1 << 20) + 1))
  assert.deepEqual(approval(f), { code: 1, out: says('invalid (approval.json: not a valid approval record)') })
  drop(f, 'plan.md')
  assert.deepEqual(approval(f), { code: 1, out: says('invalid (approval.json: not a valid approval record)') })
})

test('a version 1 record is read through its design digest alone', () => {
  const f = change()
  const digest = refDigest(DOCS)
  const record = gates => put(f, 'approval.json', JSON.stringify({ version: 1, gates }))
  record({ intent: { digest } })
  assert.equal(approval(f).out, says('missing ' + digest), 'the intent gate alone approves nothing')
  record({ design: { digest, files: [], source: 'PR #5' } })
  assert.equal(approval(f).out, says('approved ' + digest, true))
  record({ design: { digest: '0'.repeat(64) } })
  assert.equal(approval(f).out, says('stale ' + digest))
})

test('a bound document that is a directory or over 1 MiB is invalid', () => {
  const f = change()
  put(f, 'plan.md', 'x'.repeat((1 << 20) + 1))
  assert.deepEqual(approval(f), { code: 1, out: says('invalid (plan.md: larger than 1 MiB)') })
  put(f, 'plan.md', 'x'.repeat(1 << 20))
  assert.equal(approval(f).code, 0)
  drop(f, 'plan.md')
  fs.mkdirSync(path.join(f.folder, 'plan.md'))
  assert.deepEqual(approval(f), { code: 1, out: says('invalid (plan.md: not a plain file)') })
  assert.equal(approve(f, refDigest(DOCS)).out, 'refused: plan.md: not a plain file')
})

test('a record or a document that is a link is never read through, and approve changes neither it nor its target', t => {
  for (const name of ['approval.json', 'intent.md']) {
    const f = change()
    const target = tmpdir('dfcheck-target-')
    fs.writeFileSync(path.join(target, 'kept'), 'kept')
    if (name !== 'approval.json') drop(f, name)
    link(target, path.join(f.folder, name))
    const reads = []
    for (const method of ['readFileSync', 'openSync', 'readdirSync']) {
      const original = fs[method]
      t.mock.method(fs, method, (...args) => { reads.push(String(args[0])); return original(...args) })
    }
    assert.deepEqual(approval(f), { code: 1, out: says('invalid (' + name + ': link)') })
    const refused = approve(f, refDigest(DOCS))
    assert.deepEqual(refused, { code: 1, out: 'refused: ' + name + ': link' })
    t.mock.restoreAll()
    assert.ok(!reads.some(p => p.startsWith(target) || p === path.join(f.folder, name)), reads.join())
    assert.ok(fs.lstatSync(path.join(f.folder, name)).isSymbolicLink())
    assert.deepEqual(fs.readdirSync(target), ['kept'])
  }
})

test('a file link as the record or a document is never read through and its target keeps its bytes', t => {
  for (const [name, text] of [['approval.json', '{}'], ['intent.md', INTENT]]) {
    const f = change()
    const at = path.join(f.folder, name)
    const target = path.join(f.root, 'target')
    fs.writeFileSync(target, text)
    fs.rmSync(at, { force: true })
    try { fs.symlinkSync(target, at, 'file') } catch (e) {
      if (!['EPERM', 'EACCES', 'ENOSYS', 'EOPNOTSUPP', 'ENOTSUP'].includes(e.code)) throw e
      return t.skip('file links are unavailable')
    }
    const reads = []
    for (const method of ['readFileSync', 'openSync']) {
      const original = fs[method]
      t.mock.method(fs, method, (...args) => { reads.push(String(args[0])); return original(...args) })
    }
    assert.equal(approval(f).out, says('invalid (' + name + ': link)'))
    assert.equal(approve(f, refDigest(DOCS)).out, 'refused: ' + name + ': link')
    t.mock.restoreAll()
    assert.ok(!reads.includes(target) && !reads.includes(at), reads.join())
    assert.equal(fs.readFileSync(target, 'utf8'), text)
    assert.ok(fs.lstatSync(at).isSymbolicLink())
  }
})

test('approve writes a version 2 record only for the current digest', () => {
  const f = change()
  const digest = refDigest(DOCS)
  assert.deepEqual(approve(f, digest, 'Kim Jae Seok'), { code: 0, out: says('approved ' + digest, true) })
  const stored = JSON.parse(fs.readFileSync(f.record, 'utf8'))
  assert.deepEqual(stored, { version: 2, digest, date: today(), by: 'Kim Jae Seok' })
  assert.deepEqual(listing(f), ['approval.json', 'intent.md', 'plan.md'])

  const untouched = (name, run, code) => {
    for (const target of [f, change()]) {
      const before = fs.existsSync(target.record) && fs.readFileSync(target.record, 'utf8')
      if (name === 'a missing plan') drop(target, 'plan.md')
      const names = listing(target)
      const r = run(target)
      assert.equal(r.code, code, name + ': ' + r.out)
      assert.deepEqual(listing(target), names, name)
      assert.equal(fs.existsSync(target.record) && fs.readFileSync(target.record, 'utf8'), before, name)
      if (name === 'a missing plan') put(target, 'plan.md', PLAN)
    }
  }
  untouched('another digest', x => approve(x, '0'.repeat(64)), 1)
  untouched('without --by', x => check.main(['approve', x.folder, digest], x.root), 2)
  untouched('an empty name', x => approve(x, digest, ''), 2)
  untouched('a name with a newline', x => approve(x, digest, 'a\nb'), 2)
  untouched('a short digest', x => approve(x, 'abc'), 2)
  untouched('a missing plan', x => approve(x, digest), 1)

  put(f, 'approval.json', '{')
  assert.equal(approve(f, digest).code, 0, 'an invalid plain record is replaced')
  assert.equal(approval(f).out, says('approved ' + digest, true))
})

test('approve replaces the record by a rename, never in place', t => {
  const f = change()
  assert.equal(approve(f, refDigest(DOCS)).code, 0)
  const old = fs.readFileSync(f.record, 'utf8')
  const other = path.join(f.root, 'other-name')
  fs.linkSync(f.record, other)
  put(f, 'plan.md', PLAN + 'More.\n')
  const digest = refDigest({ ...DOCS, 'plan.md': PLAN + 'More.\n' })
  t.mock.method(fs, 'renameSync', () => { throw Object.assign(new Error('no'), { code: 'EPERM' }) })
  assert.deepEqual(approve(f, digest), { code: 1, out: 'refused: approval.json could not be written (EPERM)' })
  assert.equal(fs.readFileSync(f.record, 'utf8'), old)
  assert.deepEqual(listing(f), ['approval.json', 'intent.md', 'plan.md'], 'no temporary file is left')
  t.mock.restoreAll()
  assert.equal(approve(f, digest).code, 0)
  assert.equal(fs.readFileSync(other, 'utf8'), old, 'the old file was not written through')
})

test('a temporary name that is already taken refuses the write and keeps the entry', t => {
  t.mock.method(crypto, 'randomBytes', size => Buffer.alloc(size))
  for (const place of [at => fs.writeFileSync(at, 'kept'), at => link(tmpdir('dfcheck-target-'), at)]) {
    const f = change()
    const taken = f.record + '.' + '0'.repeat(16) + '.tmp'
    place(taken)
    const before = fs.lstatSync(taken)
    assert.deepEqual(approve(f, refDigest(DOCS)), { code: 1, out: 'refused: approval.json could not be written (EEXIST)' })
    assert.deepEqual(listing(f), [path.basename(taken), 'intent.md', 'plan.md'])
    assert.equal(fs.lstatSync(taken).ino, before.ino)
    if (before.isFile()) assert.equal(fs.readFileSync(taken, 'utf8'), 'kept')
  }
})

test('a moved folder keeps its approval', () => {
  const f = change()
  assert.equal(approve(f, refDigest(DOCS)).code, 0)
  const moved = path.join(f.root, 'docs', 'archive', '2026-12-22-x')
  fs.mkdirSync(path.dirname(moved))
  fs.renameSync(f.folder, moved)
  assert.equal(approval({ ...f, folder: moved }).out, says('approved ' + refDigest(DOCS), true))
})

test('a network folder is refused before any file call', { skip: process.platform !== 'win32' && 'network spellings are Windows paths' }, t => {
  const calls = []
  for (const name of ['statSync', 'lstatSync', 'openSync', 'readdirSync', 'readFileSync', 'writeFileSync']) {
    t.mock.method(fs, name, () => { calls.push(name); throw new Error('unexpected access') })
  }
  for (const target of ['\\\\host\\share\\folder', '//host/share/folder', '\\\\?\\UNC\\host\\share']) {
    for (const args of [['approval', target], ['approve', target, '0'.repeat(64), '--by', 'owner']]) {
      assert.deepEqual(check.main(args, repo), { code: 1, out: 'refused: network path' }, target)
    }
  }
  assert.deepEqual(calls, [])
})

test('a link on the folder path is refused without opening its target, below or outside the working folder', t => {
  const f = change()
  const changes = path.dirname(f.folder)
  const elsewhere = change().folder
  link(elsewhere, path.join(changes, 'linked'))
  link(changes, path.join(f.root, 'docs', 'alias'))
  const seen = []
  for (const method of ['lstatSync', 'readFileSync', 'openSync', 'readdirSync', 'writeFileSync']) {
    const original = fs[method]
    t.mock.method(fs, method, (...args) => { seen.push([method, String(args[0])]); return original(...args) })
  }
  const outside = fs.realpathSync.native(tmpdir('dfcheck-cwd-'))
  for (const [cwd, target, component] of [
    [f.root, 'docs/changes/linked', path.join(changes, 'linked')],
    [f.root, 'docs/alias/x', path.join(f.root, 'docs', 'alias')],
    [outside, path.join(changes, 'linked'), path.join(changes, 'linked')],
  ]) {
    seen.length = 0
    assert.deepEqual(check.main(['approval', target], cwd), { code: 1, out: 'refused: ' + component + ' is a link' })
    assert.equal(check.main(['approve', target, '0'.repeat(64), '--by', 'owner'], cwd).code, 1)
    assert.ok(seen.every(([method, p]) => method === 'lstatSync' && !p.startsWith(elsewhere) && !p.startsWith(component + path.sep)),
      JSON.stringify(seen))
  }
  assert.deepEqual(check.main(['approval', 'docs/changes/absent'], f.root), { code: 1, out: 'refused: not found' })
  assert.equal(check.main(['approval', 'docs/changes/x/intent.md'], f.root).out,
    'refused: ' + path.join(f.folder, 'intent.md') + ' is not a directory')
  assert.equal(check.main(['approval', f.folder], outside).code, 0, 'a plain folder outside the working folder is read')
})

test('a refused path that holds a line break is printed on one line', () => {
  const f = change()
  // Windows names cannot hold LF; U+2028 ends a line too.
  const name = process.platform === 'win32' ? 'a\u2028b' : 'a\nbuild: ready'
  link(f.folder, path.join(f.root, name))
  const r = check.main(['approval', name], f.root)
  assert.deepEqual(r, { code: 1, out: 'refused: ' + path.join(f.root, name).replace(/[\n\u2028]/, '?') + ' is a link' })
})

test('removed commands and other shapes print the usage and exit 2', () => {
  const f = change()
  const digest = refDigest(DOCS)
  for (const args of [[], ['approval'], ['approval', ''], ['approval', 'a', 'b'], ['stage', f.folder], ['archive', f.folder],
    ['merge-impact', 'a', 'b', 'c'], ['delegation-check', 'before'], ['approve', f.folder, 'intent', digest, '--by', 'owner'],
    ['approve', f.folder, digest, '--by', 'owner', '--commit'], ['approve', f.folder, digest, '--pr', '1']]) {
    const r = check.main(args, f.root)
    assert.equal(r.code, 2, JSON.stringify(args))
    assert.match(r.out, /^usage: devflow-check approval <folder>\n +devflow-check approve <folder> <digest> --by <name>$/)
  }
  assert.ok(!fs.existsSync(f.record))
})

test('the helper runs alone from a copy whose path holds a space, answers on stdout and reports failures on stderr', () => {
  const f = change()
  const dir = tmpdir('a copy ')
  const copy = path.join(dir, 'devflow-check.cjs')
  fs.copyFileSync(helper, copy)
  const run = (...args) => {
    const r = spawnSync(process.execPath, [copy, ...args], { cwd: f.root, encoding: 'utf8' })
    return [r.status, r.stdout, r.stderr]
  }
  assert.deepEqual(run('approval', 'docs/changes/x'), [0, says('missing ' + refDigest(DOCS)) + '\n', ''])
  put(f, 'approval.json', '{')
  assert.deepEqual(run('approval', 'docs/changes/x'), [1, '', says('invalid (approval.json: not a valid approval record) ' + refDigest(DOCS)) + '\n'])
  assert.equal(run('stage', 'docs/changes/x')[0], 2)
})

test('every archived approval record of this repository still reads approved and is not rewritten', () => {
  const archive = path.join(repo, 'docs', 'archive')
  const folders = fs.readdirSync(archive).filter(name => fs.existsSync(path.join(archive, name, 'approval.json')))
  assert.ok(folders.length >= 65, String(folders.length))
  for (const name of folders) {
    const record = path.join(archive, name, 'approval.json')
    const bytes = fs.readFileSync(record)
    const r = check.main(['approval', 'docs/archive/' + name], repo)
    assert.match(r.out, /^approval: approved [0-9a-f]{64}\nbuild: ready$/, name)
    assert.deepEqual(fs.readFileSync(record), bytes, name)
  }
})

test('the helper stays small, starts no process and loads nothing but fs, path and crypto', () => {
  const source = fs.readFileSync(helper, 'utf8')
  assert.ok(source.split('\n').length - 1 <= 200)
  assert.deepEqual([...source.matchAll(/\brequire\(([^)]*)\)/g)].map(m => m[1]), ["'fs'", "'path'", "'crypto'"])
  assert.doesNotMatch(source, /\bfetch\b|\bimport\s*\(|\bFunction\s*\(|\beval\b|process\.binding/)
  assert.deepEqual(Object.keys(check), ['main'])
})
