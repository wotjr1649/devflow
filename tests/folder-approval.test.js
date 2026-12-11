'use strict'
// Folder approval in skills/devflow/scripts/devflow-check.cjs: approve and approval <folder> (spec rules 1-7 of
// docs/archive/i420-folder-approval/spec.md). Each folder lives in a temporary Git repository; a fake gh stands in
// for GitHub, so no test uses the network. Kept apart from devflow-check.test.js so the two files run in parallel.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { spawnSync } = require('child_process')
const tmpdir = require('./tmpdir')
const check = require(path.join(__dirname, '../skills/devflow/scripts/devflow-check.cjs'))

const GITC = ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', '-c', 'user.name=t',
  '-c', 'user.email=t@example.com']
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))
const git = (cwd, ...args) => {
  const r = spawnSync('git', [...GITC, ...args], { cwd, encoding: 'utf8', env: cleanEnv })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}
const tmp = () => fs.realpathSync.native(tmpdir('dfapproval-'))
// A repository with a GitHub origin and a fake gh first on PATH; the tests replace the runner, so gh never starts.
function ghFixture() {
  const dir = tmp()
  const root = path.join(dir, 'repo')
  fs.mkdirSync(root)
  git(root, 'init', '-q')
  fs.writeFileSync(path.join(root, 'tracked'), 'baseline\n')
  git(root, 'add', '.')
  git(root, 'commit', '-qm', 'fixture')
  git(root, 'remote', 'add', 'origin', 'https://github.com/example/project.git')
  const vars = { ...cleanEnv, HOME: dir, XDG_CONFIG_HOME: dir }
  delete vars.GH_CONFIG_DIR
  const bin = path.join(dir, 'bin')
  fs.mkdirSync(bin)
  const gh = path.join(bin, process.platform === 'win32' ? 'gh.EXE' : 'gh')
  fs.writeFileSync(gh, 'fake gh')
  if (process.platform === 'win32') vars.PATHEXT = '.EXE'
  vars.PATH = bin + path.delimiter + (vars.PATH || vars.Path || '')
  if (process.platform === 'win32') delete vars.Path
  return { dir, root, vars, gh }
}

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
  // The design approved without a spec goes stale, not invalid, and the intent stays approved.
  assert.match(w.intent, /^approved /)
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

// A side branch with its own work and a record-only commit, merged --no-ff into main after main moved on.
function sideMerge({ bundle = false, afterRecord } = {}) {
  const f = change()
  git(f.root, 'checkout', '-q', '-b', 'side')
  fs.writeFileSync(path.join(f.root, 'side.txt'), 'side work\n')
  git(f.root, 'add', '.')
  git(f.root, 'commit', '-qm', 'side work')
  assert.equal(accept(f, 'intent').code, 0)
  if (bundle) fs.writeFileSync(path.join(f.root, 'side.txt'), 'side work, again\n')
  git(f.root, 'add', '-A')
  git(f.root, 'commit', '-qm', 'approve')
  const g = afterRecord ? afterRecord(f) : f
  git(f.root, 'checkout', '-q', 'main')
  fs.writeFileSync(path.join(f.root, 'main.txt'), 'main work\n')
  git(f.root, 'add', '.')
  git(f.root, 'commit', '-qm', 'main work')
  return g
}
test('a merge that brought other files is proven by a record-only commit on its second parent (#444)', () => {
  const f = sideMerge()
  git(f.root, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side')
  assert.equal(git(f.root, 'log', '--first-parent', '--format=%s', '--', recordPath(f)), 'merge side')
  const v = verdicts(f)
  assert.match(v.intent, /^approved /)
  assert.equal(v.build, 'hold', 'build follows the design gate, still missing')
})

test('a merge that changed the entry, an octopus merge, or a side commit that bundled the record is not proven (#444)', () => {
  const rewritten = sideMerge()
  git(rewritten.root, 'merge', '-q', '--no-ff', '--no-commit', 'side')
  const record = readRecord(rewritten)
  record.gates.intent.by = 'someone else'
  fs.writeFileSync(recordPath(rewritten), JSON.stringify(record, null, 2) + '\n')
  git(rewritten.root, 'add', '-A')
  git(rewritten.root, 'commit', '-qm', 'merge side, record rewritten')
  assert.match(verdicts(rewritten).intent, /^unverified [0-9a-f]{64} \(record not committed alone\)$/)

  const octopus = sideMerge()
  git(octopus.root, 'checkout', '-q', '-b', 'third', 'main~1')
  fs.writeFileSync(path.join(octopus.root, 'third.txt'), 'third work\n')
  git(octopus.root, 'add', '.')
  git(octopus.root, 'commit', '-qm', 'third work')
  git(octopus.root, 'checkout', '-q', 'main')
  git(octopus.root, 'merge', '-q', '--no-ff', '-m', 'octopus', 'side', 'third')
  assert.equal(git(octopus.root, 'rev-list', '--parents', '-n', '1', 'HEAD').split(' ').length, 4)
  assert.match(verdicts(octopus).intent, /^unverified [0-9a-f]{64} \(record not committed alone\)$/)

  const bundled = sideMerge({ bundle: true })
  git(bundled.root, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side')
  const v = verdicts(bundled)
  assert.match(v.intent, /^unverified [0-9a-f]{64} \(record not committed alone\)$/)
  assert.deepEqual([v.code, v.build], [1, 'hold'])
})

test('a shallow boundary is not taken for a root commit: a record it holds alone proves nothing (#444)', () => {
  const root = tmp()
  git(root, 'init', '-q')
  fs.writeFileSync(path.join(root, 'other.txt'), 'other\n')
  git(root, 'add', '.')
  git(root, 'commit', '-qm', 'root')
  const f = { root, folder: path.join(root, 'docs', 'changes', 'x'), env: check.realEnv }
  fs.mkdirSync(f.folder, { recursive: true })
  fs.writeFileSync(path.join(f.folder, 'intent.md'), INTENT)
  assert.equal(accept(f, 'intent').code, 0)
  // The real history commits the record with another change: other.txt removed, so the tree holds only the record.
  git(root, 'rm', '-q', 'other.txt')
  git(root, 'add', recordPath(f))
  git(root, 'commit', '-qm', 'record with another change')
  git(root, 'add', '.')
  git(root, 'commit', '-qm', 'documents')
  assert.match(verdicts(f).intent, /^unverified [0-9a-f]{64} \(record not committed alone\)$/, 'the full history')
  const clone = path.join(tmp(), 'clone')
  git(root, 'clone', '-q', '--depth', '2', 'file://' + (process.platform === 'win32' ? '/' : '') + root.replaceAll('\\', '/'), clone)
  assert.equal(git(clone, 'rev-parse', '--is-shallow-repository'), 'true')
  const shallow = { root: clone, folder: path.join(clone, 'docs', 'changes', 'x'), env: check.realEnv }
  assert.match(verdicts(shallow).intent, /^unverified [0-9a-f]{64} \(record not committed alone\)$/, 'the shallow clone')
})

test('a merge that brought only the record stays record-only, and a side-branch archive move stays proven (#444)', () => {
  const f = change()
  git(f.root, 'checkout', '-q', '-b', 'side')
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  git(f.root, 'checkout', '-q', 'main')
  git(f.root, 'merge', '-q', '--no-ff', '-m', 'merge record', 'side')
  assert.equal(git(f.root, 'diff', '--name-only', 'HEAD^1', 'HEAD'), 'docs/changes/x/approval.json')
  assert.match(verdicts(f).intent, /^approved /)

  const moved = sideMerge({ afterRecord: g => archive(g) })
  git(moved.root, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side')
  assert.ok(fs.existsSync(path.join(moved.folder, 'approval.json')))
  assert.match(verdicts(moved).intent, /^approved /)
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
  const f = ghFixture()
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

// Archiving moves the folder before the last implementing PR merges; the proof follows an exact move.
const archive = f => {
  const to = path.join(f.root, 'docs', 'changes', 'archive', 'x')
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.renameSync(f.folder, to)
  git(f.root, 'add', '-A')
  git(f.root, 'commit', '-qm', 'archive')
  return { ...f, folder: to }
}

test('archiving the folder keeps chat and PR proof, but not a record changed in the move', () => {
  const f = change()
  for (const gate of ['intent', 'design']) {
    assert.equal(accept(f, gate).code, 0)
    commitRecord(f)
  }
  let v = verdicts(archive(f))
  assert.match(v.intent, /^approved /)
  assert.deepEqual([v.code, v.build], [0, 'ready'])
  const pr = verdicts(archive(pullRequest()))
  assert.deepEqual([pr.code, pr.build], [0, 'ready'])
  // The same gates written differently: not an exact move, so the move commit is not record-only.
  const g = change()
  for (const gate of ['intent', 'design']) {
    assert.equal(accept(g, gate).code, 0)
    commitRecord(g)
  }
  const moved = archive({ ...g, folder: g.folder })
  const record = path.join(moved.folder, 'approval.json')
  fs.writeFileSync(record, JSON.stringify(JSON.parse(fs.readFileSync(record, 'utf8'))) + '\n')
  git(g.root, 'commit', '-qam', 'rewrite')
  v = verdicts(moved)
  assert.match(v.intent, /^approved /, 'a later rewrite of the same gates is not the first appearance')
  const h = change()
  for (const gate of ['intent', 'design']) {
    assert.equal(accept(h, gate).code, 0)
    commitRecord(h)
  }
  const to = path.join(h.root, 'docs', 'changes', 'archive', 'x')
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.renameSync(h.folder, to)
  const rec = path.join(to, 'approval.json')
  fs.writeFileSync(rec, JSON.stringify(JSON.parse(fs.readFileSync(rec, 'utf8'))) + '\n')
  git(h.root, 'add', '-A')
  git(h.root, 'commit', '-qm', 'archive and rewrite')
  v = verdicts({ ...h, folder: to })
  assert.equal(v.intent, 'unverified ' + refDigest({ 'intent.md': INTENT }) + ' (record not committed alone)')
  assert.deepEqual([v.code, v.build], [1, 'hold'])
})

test('the rename reader takes a status only where an entry starts, and only exact renames', () => {
  assert.deepEqual(check.exactRenames('A\0R100\0M\0docs/x/intent.md\0'), [])
  assert.deepEqual(check.exactRenames('C100\0a\0b\0M\0R100\0'), [])
  assert.deepEqual(check.exactRenames('R087\0a\0b\0R100\0c\0d\0M\0e\0'), [['c', 'd']])
  assert.deepEqual(check.exactRenames(''), [])
})

test('the folder before a move is the one intent.md came from, only from a file named intent.md', () => {
  assert.equal(check.folderBefore('R100\0docs/changes/x/intent.md\0docs/changes/archive/x/intent.md\0', 'docs/changes/archive/x/'),
    'docs/changes/x/')
  assert.equal(check.folderBefore('R100\0source/copy-intent.md\0docs/x/intent.md\0', 'docs/x/'), 'docs/x/')
  assert.equal(check.folderBefore('R100\0intent.md\0a/intent.md\0', 'a/'), '')
  assert.equal(check.folderBefore('R087\0b/intent.md\0a/intent.md\0', 'a/'), 'a/')
})

test('after an archive move the PR proof still sees a spec that the merge commit held', () => {
  const w = verdicts(archive(pullRequest({ variant: 'spec', pick: s => s.special })))
  assert.match(w.intent, /^approved /)
  assert.match(w.design, /^unverified [0-9a-f]{64} \(bound files at the merge commit differ from the record\)$/)
  assert.deepEqual([w.code, w.build], [1, 'hold'])
})

test('a commit that also moved a submodule is not record-only, whatever diff.ignoreSubmodules says', () => {
  const f = change()
  git(f.root, 'config', 'diff.ignoreSubmodules', 'all')
  assert.equal(accept(f, 'intent').code, 0)
  const head = git(f.root, 'rev-parse', 'HEAD')
  git(f.root, 'update-index', '--add', '--cacheinfo', '160000,' + head + ',sub')
  commitRecord(f)
  const v = verdicts(f)
  assert.equal(v.intent, 'unverified ' + refDigest({ 'intent.md': INTENT }) + ' (record not committed alone)')
})

test('a diff.relative setting does not change which file a record commit changed', () => {
  const f = change()
  git(f.root, 'config', 'diff.relative', 'true')
  for (const gate of ['intent', 'design']) {
    assert.equal(accept(f, gate).code, 0)
    commitRecord(f)
  }
  const v = verdicts(f)
  assert.deepEqual([v.code, v.build], [0, 'ready'])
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

test('a Git that cannot run is git failed in a repository and no git only where no repository is on disk', () => {
  const failing = { vars: check.realEnv.vars, run: (cmd, ...rest) => cmd === 'git' ? { code: 'ENOENT', stdout: '', stderr: '' } : check.realEnv.run(cmd, ...rest) }
  const f = change()
  assert.equal(accept(f, 'intent').code, 0)
  commitRecord(f)
  const v = verdicts({ ...f, env: failing })
  assert.equal(v.intent, 'unverified ' + refDigest({ 'intent.md': INTENT }) + ' (git failed)')
  assert.deepEqual([v.code, v.build], [1, 'hold'])
  const dir = tmp()
  fs.writeFileSync(path.join(dir, 'intent.md'), INTENT)
  const g = { root: dir, folder: dir, env: check.realEnv }
  assert.equal(accept(g, 'intent').code, 0)
  assert.equal(verdicts({ ...g, env: failing }).intent, 'unverified ' + refDigest({ 'intent.md': INTENT }) + ' (no git)')
  // A folder reached through a directory link from outside any repository is still inside one.
  const link = path.join(tmp(), 'linked')
  fs.symlinkSync(f.folder, link, process.platform === 'win32' ? 'junction' : 'dir')
  assert.equal(verdicts({ root: link, folder: link, env: failing }).intent, 'unverified ' + refDigest({ 'intent.md': INTENT }) + ' (git failed)')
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

// State directories are 0700, as before demands on POSIX, and no origin keeps gh and the network out of these tests.

test('approve usage errors exit 2 and write nothing', () => {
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
