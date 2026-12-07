'use strict'
// GitHub closes an Issue when a merged PR's commit message, title or body uses a closing keyword, so this repository
// writes Refs #<n> instead (docs/specs/repository.md, #351). CI runs it on a PR's merge commit:
//   node tests/closing-keywords.cjs HEAD^1..HEAD^2    with the PR's title and body in PR_TITLE and PR_BODY
const { spawnSync } = require('node:child_process')

// GitHub's keywords, an optional colon, then an Issue reference: #1, owner/repo#1, GH-1 or an Issue URL.
const KEYWORD = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+(?:[\w.-]+\/[\w.-]+#\d+|#\d+|GH-\d+|https?:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+)/gi
const closingKeywords = text => String(text || '').match(KEYWORD) || []

module.exports = { closingKeywords }

if (require.main === module) {
  const range = process.argv[2]
  if (!range || process.argv.length > 3) {
    console.error('usage: node tests/closing-keywords.cjs <base>..<head>  (PR_TITLE and PR_BODY are checked when set)')
    process.exit(2)
  }
  // The range excludes the base, so commits already on main are not checked.
  const log = spawnSync('git', ['log', '--format=%h%n%B%x00', range], { encoding: 'utf8' })
  if (log.status !== 0) {
    console.error(`git log ${range} failed: ${log.stderr.trim()}`)
    process.exit(2)
  }
  const found = []
  for (const entry of log.stdout.split('\0')) {
    const [sha, ...body] = entry.trim().split('\n')
    for (const hit of closingKeywords(body.join('\n'))) found.push(`commit ${sha}: ${hit}`)
  }
  for (const [name, text] of [['PR title', process.env.PR_TITLE], ['PR body', process.env.PR_BODY]]) {
    for (const hit of closingKeywords(text)) found.push(`${name}: ${hit}`)
  }
  if (found.length) {
    console.log(found.join('\n'))
    console.log('GitHub would close these Issues at merge; reword them as Refs #<n> (docs/specs/repository.md).')
    process.exit(1)
  }
  console.log(`no Issue-closing keyword in ${range} or the PR title and body`)
}
