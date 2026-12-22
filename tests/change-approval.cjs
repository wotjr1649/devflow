'use strict'
// Merge gate of docs/specs/repository.md: a pull request's `Change: <id>` folder must show `build: ready`. CI runs it on the merge
// commit a pull request checks out, with the body in PR_BODY (a PR's text is untrusted, so it never reaches a shell or a path unchecked):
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
  const ids = String(process.env.PR_BODY || '').split(/\r?\n/).map(line => /^Change:(.*)$/.exec(line)).filter(Boolean).map(m => m[1].trim())
  if (!ids.length) {
    console.log('no Change line: a routine change needs no approval record')
    process.exit(0)
  }
  if (ids.length > 1) fail('more than one Change line: ' + ids.map(id => JSON.stringify(id)).join(', '))
  const id = ids[0]
  if (!SLUG.test(id)) fail('the Change id is not a lowercase kebab slug: ' + JSON.stringify(id))

  // A rename lists both paths, so a file moved in from outside the folder is not a document-only change.
  const diff = spawnSync('git', ['diff', '--name-only', '--no-renames', '-z', base, head], { encoding: 'utf8' })
  if (diff.status !== 0) {
    console.error('git diff ' + base + ' ' + head + ' failed: ' + diff.stderr.trim())
    process.exit(2)
  }
  const own = new RegExp('^docs/(?:changes/' + id + '|archive/\\d{4}-\\d{2}-\\d{2}-' + id + ')/')
  if (diff.stdout.split('\0').filter(Boolean).every(file => own.test(file))) {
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
