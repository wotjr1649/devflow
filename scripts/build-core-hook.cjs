'use strict'
// Writes hooks/core.json, the file the SessionStart hook prints, from the core in skills/devflow/SKILL.md (spec rule 4).
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

const HEADER_TAIL = 'delivered at session start. Links and <entry directory> resolve from the devflow skill directory; if it is unknown, load the devflow skill once first.'

function render(text) {
  if (text.includes('\r') || /[^\x00-\x7f]/.test(text)) throw Error('The core must be ASCII with LF endings')
  const lines = text.split('\n')
  const close = lines[0] === '---' ? lines.indexOf('---', 1) : -1
  const body = close > 0 ? lines.slice(close + 1).join('\n').trim() : ''
  if (!body) throw Error('The core needs frontmatter and a body')
  const hash8 = crypto.createHash('sha256').update(body, 'utf8').digest('hex').slice(0, 8)
  const additionalContext = 'devflow core ' + hash8 + ' ' + HEADER_TAIL + '\n' + body
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext } })
}

if (require.main === module) {
  const root = path.join(__dirname, '..')
  fs.writeFileSync(path.join(root, 'hooks', 'core.json'), render(fs.readFileSync(path.join(root, 'skills', 'devflow', 'SKILL.md'), 'utf8')))
}
module.exports = { render }
