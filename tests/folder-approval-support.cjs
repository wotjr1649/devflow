'use strict'
// Shared by folder-approval.test.js, approval-history.test.js and approval-pr.test.js. It holds the temporary Git
// repository helpers, the change folder builders and the approval record helpers.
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

const edit = (f, name, text) => fs.writeFileSync(path.join(f.folder, name), text)

// Archiving moves the folder before the last implementing PR merges; the proof follows an exact move.
const archive = f => {
  const to = path.join(f.root, 'docs', 'changes', 'archive', 'x')
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.renameSync(f.folder, to)
  git(f.root, 'add', '-A')
  git(f.root, 'commit', '-qm', 'archive')
  return { ...f, folder: to }
}

module.exports = { check, GITC, cleanEnv, git, tmp, INTENT, PLAN, SPEC, refDigest, change, helper, verdicts, shown,
  accept, recordPath, readRecord, commitRecord, edit, archive }
