'use strict'
// Folder approval in skills/devflow/scripts/devflow-check.cjs, with approve and approval <folder> (spec rules 1-7 of
// docs/archive/i420-folder-approval/spec.md). This file covers gates, digests, records, locks and usage. Each folder
// lives in a temporary Git repository. History cases are in approval-history.test.js and pull request cases are in
// approval-pr.test.js. All three files are kept apart from devflow-check.test.js so they run in parallel.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('node:child_process')
const { check, git, tmp, INTENT, PLAN, SPEC, refDigest, change, helper, verdicts, shown, accept, recordPath, readRecord,
  commitRecord, edit } = require('./folder-approval-support.cjs')

const today = () => {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

const listing = f => fs.readdirSync(f.folder).sort()
// The draft status line explains joint approval timing once; written out again, independently of the helper.
const DRAFT_RULE = '. No intent approval is required to draft Design. One user decision covers both approvals after drafting. This query grants no write access.'

test('stage reports the current Plan on a draft while approval still holds Build', () => {
  const cwd = tmp()
  const folder = 'draft folder'
  const dir = path.join(cwd, folder)
  fs.mkdirSync(dir)
  const run = command => {
    const cli = require.resolve('../skills/devflow/scripts/devflow-check.cjs')
    const r = spawnSync(process.execPath, [cli, command, folder], { cwd, encoding: 'utf8', windowsHide: true })
    assert.ifError(r.error)
    return [r.status, r.stdout, r.stderr]
  }
  // No draft, an intent alone, then an intent with a plan: only a current intent digest adds the rule.
  for (const names of [[], ['intent.md'], ['intent.md', 'plan.md']]) {
    for (const name of names.slice(-1)) fs.writeFileSync(path.join(dir, name), name === 'intent.md' ? INTENT : PLAN)
    const digest = names.length ? ' ' + refDigest({ 'intent.md': INTENT }) : ''
    const design = names.length > 1 ? ' ' + refDigest({ 'intent.md': INTENT, 'plan.md': PLAN }) : ''
    const lines = 'intent: missing' + digest + '\ndesign: missing' + design + '\nbuild: hold\n'
    assert.deepEqual(run('approval'), [1, '', lines])
    assert.deepEqual(run('stage'), [0, lines + 'current document stage: Plan (intent missing)' + (names.length ? DRAFT_RULE : '') + '\n', ''])
    assert.deepEqual(fs.readdirSync(dir).sort(), names)
  }
  fs.writeFileSync(path.join(dir, 'approval.json'), '{')
  const bad = 'invalid (approval.json: not a valid approval record)\n'
  const invalid = 'intent: ' + bad + 'design: ' + bad + 'build: hold\n'
  assert.deepEqual(run('approval'), [1, '', invalid])
  assert.deepEqual(run('stage'), [1, '', invalid + 'current document stage: Plan (intent invalid)\n'])
  assert.equal(fs.readFileSync(path.join(dir, 'approval.json'), 'utf8'), '{')
})

test('a folder reports each gate and approve writes only approval.json, in order, while stage names the earliest unapproved gate and keeps work readiness separate (gates approve in order)', () => {
  const f = change()
  const relative = path.relative(f.root, f.folder)
  const expect = (stage, code = 0) => {
    const old = helper(f, 'approval', relative)
    const before = fs.readFileSync(recordPath(f))
    assert.deepEqual(helper(f, 'stage', relative), { code, out: old.out + '\ncurrent document stage: ' + stage })
    assert.deepEqual(fs.readFileSync(recordPath(f)), before)
  }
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
  expect('Plan (intent unverified)', 1)
  commitRecord(f)
  v = verdicts(f)
  assert.equal(v.intent, 'approved ' + refDigest({ 'intent.md': INTENT }))
  assert.match(v.design, /^missing /)
  assert.deepEqual([v.code, v.build], [1, 'hold'])
  expect('Design (design missing)')
  assert.equal(accept(f, 'design').code, 0)
  expect('Plan (intent unverified)', 1) // The new, uncommitted record invalidates proof of both gates.
  commitRecord(f)
  v = verdicts(f)
  assert.equal(v.design, 'approved ' + refDigest({ 'intent.md': INTENT, 'plan.md': PLAN }))
  assert.deepEqual([v.code, v.build], [0, 'ready'])
  assert.deepEqual(listing(f), ['approval.json', 'intent.md', 'plan.md'])
  expect('context required (gates approved)')
  assert.equal(git(f.root, 'status', '--porcelain', '-uall'), '')
  edit(f, 'plan.md', PLAN + 'More.\n')
  expect('Design (design stale)')
  fs.unlinkSync(path.join(f.folder, 'plan.md'))
  expect('Design (design stale)')
  edit(f, 'plan.md', Buffer.from([0xff]))
  expect('Design (design invalid)', 1)
  edit(f, 'intent.md', INTENT + 'More.\n')
  expect('Plan (intent stale)', 1) // A later invalid gate still makes the status query fail.
  edit(f, 'plan.md', PLAN)
  expect('Plan (intent stale)')
})

test('stage reports the draft rule once and only when both gates are missing and the intent digest is current', () => {
  const f = change()
  const stage = () => helper(f, 'stage', f.folder)
  const gates = () => helper(f, 'approval', f.folder).out
  const rule = 'current document stage: Plan (intent missing)' + DRAFT_RULE
  const both = { 'intent.md': INTENT, 'plan.md': PLAN }
  assert.deepEqual(stage(), { code: 0, out: gates() + '\n' + rule })
  assert.deepEqual(stage(), { code: 0, out: gates() + '\n' + rule }) // a repeated query does not extend the line again
  assert.equal(helper(f, 'approval', f.folder).code, 1)
  assert.equal(gates().includes('current document stage'), false) // approval prints only the three gate lines
  const entry = (files, digest) => ({ id: '0123456789abcdef', files, digest, date: today(), by: 'owner', source: 'chat' })
  const record = gate => fs.writeFileSync(recordPath(f), JSON.stringify({ version: 1, gates: { design: gate } }))
  const stale = 'ab'.repeat(32)
  // A design gate that is not missing keeps the earlier report, whatever the intent verdict is.
  record(entry(['intent.md', 'plan.md'], refDigest(both)))
  assert.deepEqual(stage(), { code: 1, out: gates() + '\ncurrent document stage: Plan (intent missing)' })
  assert.match(gates(), /\ndesign: unverified [0-9a-f]{64} \(record not committed\)\n/)
  record(entry(['intent.md', 'plan.md'], stale))
  assert.deepEqual(stage(), { code: 0, out: gates() + '\ncurrent document stage: Plan (intent missing)' })
  assert.match(gates(), /\ndesign: stale [0-9a-f]{64}\n/)
  fs.unlinkSync(recordPath(f))
  edit(f, 'plan.md', Buffer.from([0xff]))
  assert.deepEqual(stage(), { code: 1, out: gates() + '\ncurrent document stage: Plan (intent missing)' })
  assert.match(gates(), /\ndesign: invalid /)
  edit(f, 'plan.md', PLAN)
  assert.deepEqual(stage(), { code: 0, out: gates() + '\n' + rule }) // the same folder restored reports the rule again
  // Without a current intent digest the report is unchanged.
  fs.unlinkSync(path.join(f.folder, 'intent.md'))
  assert.deepEqual(stage(), { code: 0, out: gates() + '\ncurrent document stage: Plan (intent missing)' })
  assert.match(gates(), /^intent: missing\n/)
})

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

test('chat proof is per gate: a record committed with another file, or not committed, proves nothing, and approving the unverified design again with the record committed alone restores it (chat proof per gate)', () => {
  const f = laundered()
  let v = verdicts(f)
  assert.match(v.intent, /^approved /)
  assert.match(v.design, /^unverified [0-9a-f]{64} \(record not committed alone\)$/)
  assert.match(helper(f, 'stage', f.folder).out, /current document stage: Design \(design unverified\)$/)
  assert.deepEqual([v.code, v.build], [1, 'hold'])
  const earlier = readRecord(f).gates.design
  assert.equal(accept(f, 'design').code, 0)
  const again = readRecord(f).gates.design
  assert.notEqual(again.id, earlier.id)
  assert.deepEqual([again.digest, again.date, again.by], [earlier.digest, earlier.date, earlier.by])
  v = verdicts(f)
  assert.match(v.intent, /^unverified [0-9a-f]{64} \(record not committed\)$/)
  assert.match(v.design, /^unverified [0-9a-f]{64} \(record not committed\)$/)
  assert.equal(v.build, 'hold')
  commitRecord(f)
  v = verdicts(f)
  assert.match(v.design, /^approved /)
  assert.deepEqual([v.code, v.build], [0, 'ready'])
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
