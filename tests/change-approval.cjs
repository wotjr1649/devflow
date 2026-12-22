'use strict'
// Merge gate of docs/specs/repository.md: a pull request's `Change: <id>` folder must show `build: ready`, and a pull request
// touches no other change folder. CI runs it on the merge commit a pull request checks out, with the body in PR_BODY (a PR's
// text is untrusted, so it never reaches a shell or a path unchecked):
//   node tests/change-approval.cjs HEAD^1 HEAD
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const HELPER = path.join(__dirname, '..', 'skills', 'devflow', 'scripts', 'devflow-check.cjs')

if (require.main === module) {
  const [base, head, ...extra] = process.argv.slice(2)
  if (!base || !head || extra.length) {
    console.error('usage: node tests/change-approval.cjs <base> <head>  (the pull request body is read from PR_BODY)')
    process.exit(2)
  }
  const fail = message => { console.log(message); process.exit(1) }
  const git = (...args) => {
    const r = spawnSync('git', args, { encoding: 'utf8', maxBuffer: Infinity })
    if (r.status !== 0) {
      console.error('git ' + args.join(' ') + ' failed: ' + (r.error ? r.error.message : r.stderr.trim()))
      process.exit(2)
    }
    return r.stdout.split('\0').filter(Boolean)
  }
  // A rename lists both paths, so a file moved in from outside the folder is not a document-only change.
  // --raw gives a line of modes and blobs before each path.
  // The pull request's own .gitmodules could otherwise hide a submodule from the diff.
  const raw = git('diff', '--raw', '--no-renames', '--ignore-submodules=none', '-z', base, head)
  const files = raw.filter((_, i) => i % 2)
  // Only a folder the base already archived is exempt: a change is often created and archived in one pull request.
  const exempt = new Set(git('ls-tree', '-d', '-z', '--name-only', base, 'docs/archive/'))
  const touched = [...new Set(files.map(file => /^docs\/(?:changes|archive)\/[^/]+(?=\/)/i.exec(file)?.[0]).filter(Boolean))].filter(folder => !exempt.has(folder))
  const idOf = folder => /^docs\/(?:changes\/|archive\/\d{4}-\d{2}-\d{2}-)([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(folder)?.[1]
  const quoted = list => list.map(item => JSON.stringify(item)).join(', ')
  const linked = files.filter((file, i) => /^:\d+ 1[26]0000 /.test(raw[2 * i]) && /^docs(?:\/(?:changes|archive)(?:\/[^/]+)?)?$/i.test(file))
  if (linked.length) fail('a link or a submodule stands in place of a change folder: ' + quoted(linked))
  const malformed = touched.filter(folder => !idOf(folder))
  if (malformed.length) fail('not docs/changes/<slug> or docs/archive/YYYY-MM-DD-<slug>: ' + quoted(malformed))

  const ids = String(process.env.PR_BODY || '').split(/\r?\n/).map(line => /^Change:(.*)$/.exec(line)).filter(Boolean).map(m => m[1].trim())
  if (!ids.length) {
    if (touched.length) fail('no Change line at the start of a line names the touched change folder: ' + quoted(touched))
    console.log('no Change line and no touched change folder: a routine change needs no approval record')
    process.exit(0)
  }
  if (ids.length > 1) fail('more than one Change line: ' + quoted(ids))
  const id = ids[0]
  if (!SLUG.test(id)) fail('the Change id is not a lowercase kebab slug: ' + JSON.stringify(id))
  const others = touched.filter(folder => idOf(folder) !== id)
  if (others.length) fail('the Change line names ' + id + ', but the pull request also touches: ' + quoted(others))

  const own = new RegExp('^docs/(?:changes/' + id + '|archive/\\d{4}-\\d{2}-\\d{2}-' + id + ')/')
  if (files.every(file => own.test(file))) {
    console.log('only the documents of change ' + id + ' move: no approval record is checked')
    process.exit(0)
  }

  const archived = fs.existsSync('docs/archive') ? fs.readdirSync('docs/archive').filter(name => new RegExp('^\\d{4}-\\d{2}-\\d{2}-' + id + '$').test(name)).map(name => 'docs/archive/' + name) : []
  const folders = [...(fs.existsSync('docs/changes/' + id) ? ['docs/changes/' + id] : []), ...archived]
  if (folders.length !== 1) fail('change ' + id + ' needs exactly one folder, found ' + (folders.length ? folders.join(', ') : 'none'))
  const result = spawnSync(process.execPath, [HELPER, 'approval', folders[0]], { encoding: 'utf8' })
  process.stdout.write(result.stdout + result.stderr)
  // The build line decides: a folder that is missing or stale also exits 0.
  if (!/^build: ready$/m.test(result.stdout)) fail('the folder ' + folders[0] + ' is not ready to build')
  console.log('the folder ' + folders[0] + ' is ready to build')
}
