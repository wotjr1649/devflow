#!/usr/bin/env node
'use strict'
// devflow's pull request gate: does this change need an approval, and does its change folder hold one? Contract:
// docs/specs/checks.md. Run it on the merge commit a pull request checks out, with the body in PR_BODY:
//   node devflow-gate.cjs HEAD^1 HEAD
// The pull request's author controls the body, the paths and the files, so only Git objects are read, never the working
// folder, and nothing of theirs reaches a shell.
const { spawnSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

// Windows looks for git.exe in the working folder before PATH; a checkout must not supply it.
process.env.NoDefaultCurrentDirectoryInExePath = '1'

const LIST = 'docs/risk-paths.txt'
const HELPER = path.join(__dirname, 'devflow-check.cjs')
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const FOLDER = /^docs\/(?:changes\/|archive\/\d{4}-\d{2}-\d{2}-)([a-z0-9]+(?:-[a-z0-9]+)*)$/
const BOUND = ['contract.md', 'intent.md', 'plan.md', 'spec.md', 'approval.json']

// One spelling for the paths that name one file where case or Unicode form is ignored.
const fold = text => text.normalize('NFC').toUpperCase().toLowerCase()
const idOf = folder => FOLDER.exec(folder)?.[1]
const quoted = list => list.map(item => JSON.stringify(item)).join(', ')
const plain = entry => entry?.mode === '100644' || entry?.mode === '100755'
const fail = (message, exit = 1) => { throw Object.assign(new Error(message), { exit }) }

function git(...args) {
  const r = spawnSync('git', args, { maxBuffer: Infinity })
  if (r.status !== 0) fail('git ' + args.join(' ') + ' failed: ' + (r.error ? r.error.message : String(r.stderr).trim()), 2)
  return r.stdout
}
const fields = (...args) => git(...args).toString().split('\0').filter(Boolean)
const blob = entry => git('cat-file', 'blob', entry.oid)

// The entries of a folder in a commit, by name. A link or a file in the folder's place has none.
function entries(commit, folder) {
  return new Map(fields('ls-tree', '--full-tree', '-z', commit, folder + '/').map(line => {
    const [, mode, oid, file] = /^(\d+) \w+ ([0-9a-f]+)\t([\s\S]*)$/.exec(line)
    return [file.slice(folder.length + 1), { mode, oid }]
  }))
}

// The paths a commit's list names, folded. A commit without a list names none.
function listed(commit, side) {
  // ls-tree matches exact bytes. Inspect just the root and matching directories, not the whole repository.
  const dirs = fields('ls-tree', '--full-tree', '-d', '-z', '--name-only', commit).filter(dir => fold(dir) === 'docs')
  const matches = dirs.flatMap(dir => [...entries(commit, dir)].filter(([name]) => fold(dir + '/' + name) === LIST))
  if (matches.length > 1) fail('multiple spellings of ' + LIST + ' on ' + side)
  if (!matches.length) return []
  const [, file] = matches[0]
  if (!plain(file)) fail(LIST + ' of ' + side + ' is not a plain file')
  return blob(file).toString().split('\n').map(line => {
    const entry = line.split('#')[0].trim()
    // The whole line, comment too: in another encoding or line ending the list can read as one comment and name nothing.
    if (/[\x00-\x08\x0a-\x1f\x7f-\x9f\u2028\u2029\ufffd]/.test(line.replace(/\r$/, '')) ||
      entry && (/[*?[\]\\\t]/.test(entry) || entry.split('/').some(part => /^\.{0,2}$/.test(part)))) {
      fail('not a plain path in ' + LIST + ' of ' + side + ': ' + JSON.stringify(entry || line))
    }
    return fold(entry)
  }).filter(Boolean)
}

// Runs the helper beside this script on a copy of the commit's bound files, so no link and nothing uncommitted is read.
function approval(folder, now) {
  // Picked as the helper compares them. Another spelling is refused here: in the copy it could overwrite the bound file.
  const bound = [...now.keys()].filter(name => BOUND.some(fixed => name.toUpperCase() === fixed.toUpperCase()))
  const other = bound.find(name => !BOUND.includes(name))
  if (other) fail(JSON.stringify(folder + '/' + other) + ' differs from a bound name in case')
  const odd = bound.find(name => !plain(now.get(name)))
  if (odd) fail(JSON.stringify(folder + '/' + odd) + ' is not a plain file')
  const files = bound.map(name => [name, blob(now.get(name))])
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-gate-'))
  let r
  try {
    for (const [name, bytes] of files) fs.writeFileSync(path.join(copy, name), bytes)
    r = spawnSync(process.execPath, [HELPER, 'approval', '.'], { cwd: copy, encoding: 'utf8' })
  } finally {
    fs.rmSync(copy, { recursive: true, force: true })
  }
  const out = (r.stdout + r.stderr).trimEnd()
  // The build line decides: a folder that is missing or stale also exits 0.
  if (!/^build: ready$/m.test(r.stdout)) fail(out + '\nthe folder ' + folder + ' is not ready to build')
  return out + '\nthe folder ' + folder + ' is ready to build'
}

function gate([baseRef, headRef, ...extra], body) {
  if (!baseRef || !headRef || extra.length) fail('usage: devflow-gate <base> <head>  (the pull request body is read from PR_BODY)', 2)
  const [base, head] = [baseRef, headRef].map(ref => git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').toString().trim())
  // A rename lists both paths. --raw gives a line of modes and blobs before each path.
  // The pull request's own .gitmodules could otherwise hide a submodule from the diff.
  const raw = fields('diff', '--raw', '--no-renames', '--no-relative', '--ignore-submodules=none', '-z', base, head)
  const files = raw.filter((_, i) => i % 2)
  const linked = files.filter((file, i) => /^:\d+ 1[26]0000 /.test(raw[2 * i]) && /^docs(?:\/(?:changes|archive)(?:\/[^/]+)?)?$/i.test(file))
  if (linked.length) fail('a link or a submodule stands in place of a change folder: ' + quoted(linked))

  const folders = commit => fields('ls-tree', '--full-tree', '-d', '-z', '--name-only', commit, 'docs/changes/', 'docs/archive/')
  const before = folders(base)
  // Only a folder the base already archived is exempt: a change is often created and archived in one pull request.
  const exempt = new Set(before.filter(folder => folder.startsWith('docs/archive/')))
  const touched = [...new Set(files.map(file => /^docs\/(?:changes|archive)\/[^/]+(?=\/)/i.exec(file)?.[0]).filter(Boolean))].filter(folder => !exempt.has(folder))
  const malformed = touched.filter(folder => !idOf(folder))
  if (malformed.length) fail('not docs/changes/<slug> or docs/archive/YYYY-MM-DD-<slug>: ' + quoted(malformed))

  // The base's list decides. The head's is read only so that a broken list cannot be merged.
  const risk = [...listed(base, 'the base'), fold(LIST)]
  listed(head, 'the head')

  const ids = body.split(/\r?\n/).map(line => /^Change:(.*)$/.exec(line)).filter(Boolean).map(m => m[1].trim())
  if (!ids.length) {
    if (touched.length) fail('no Change line at the start of a line names the touched change folder: ' + quoted(touched))
    const hits = files.filter(file => risk.some(entry => (fold(file) + '/').startsWith(entry + '/')))
    if (hits.length) fail('a path listed in ' + LIST + ' changed and no Change line names an approved change: ' + quoted(hits))
    return 'no Change line, no touched change folder and no listed path: no approval record is needed'
  }
  if (ids.length > 1) fail('more than one Change line: ' + quoted(ids))
  const [id] = ids
  if (!SLUG.test(id)) fail('the Change id is not a lowercase kebab slug: ' + JSON.stringify(id))
  const others = touched.filter(folder => idOf(folder) !== id)
  if (others.length) fail('the Change line names ' + id + ', but the pull request also touches: ' + quoted(others))

  const active = 'docs/changes/' + id
  const old = entries(base, active)
  const contract = old.get('contract.md')
  // As for the digest, CRLF is read as LF, so changing only line endings is no changed contract.
  const text = entry => blob(entry).toString('latin1').replace(/\r\n/g, '\n')
  const finished = now => contract && !plain(old.get('open')) && now.has('contract.md') && text(now.get('contract.md')) === text(contract)
  const kept = entries(head, active)
  if (kept.has('open') && finished(kept)) fail('open is added to the finished change ' + id + ' without a changed contract.md')

  const own = new RegExp('^docs/(?:changes/' + id + '|archive/\\d{4}-\\d{2}-\\d{2}-' + id + ')/')
  if (files.every(file => own.test(file))) return 'only the documents of change ' + id + ' move: no approval record is checked'

  const found = folders(head).filter(folder => idOf(folder) === id)
  if (found.length !== 1) fail('change ' + id + ' needs exactly one folder, found ' + (found.join(', ') || 'none'))
  if (!before.includes(active) && before.some(folder => idOf(folder) === id)) fail('change ' + id + ' is archived on the base and approves nothing new')
  const now = entries(head, found[0])
  if (contract && !now.has('contract.md')) fail('contract.md of change ' + id + ' is removed')
  if (finished(now)) fail('change ' + id + ' is finished: new work needs a changed contract.md and a new approval')
  return approval(found[0], now)
}

try {
  console.log(gate(process.argv.slice(2), String(process.env.PR_BODY || '')))
} catch (e) {
  console.log(e.exit ? e.message : 'failed: ' + e.message)
  process.exitCode = e.exit || 2
}
