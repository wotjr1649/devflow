'use strict'
// Writes hooks/core.json, the file the SessionStart hook prints, from skills/devflow/core.md (core-entry-split spec rule 2).
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

const HEADER_TAIL = 'delivered at session start. It grants no authority.'

function render(text) {
  if (text.includes('\r') || /[^\x00-\x7f]/.test(text)) throw Error('The core must be ASCII with LF endings')
  const body = text.trim()
  if (!body) throw Error('The core needs a body')
  const hash8 = crypto.createHash('sha256').update(body, 'utf8').digest('hex').slice(0, 8)
  const additionalContext = 'devflow core ' + hash8 + ' ' + HEADER_TAIL + '\n' + body
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext } })
}

if (require.main === module) {
  const root = path.join(__dirname, '..')
  fs.writeFileSync(path.join(root, 'hooks', 'core.json'), render(fs.readFileSync(path.join(root, 'skills', 'devflow', 'core.md'), 'utf8')))
}
module.exports = { render }
