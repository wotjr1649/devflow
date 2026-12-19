'use strict'
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const root = path.dirname(__dirname)

function read(relative) {
  const file = path.join(root, relative)
  if (fs.realpathSync(file) !== file || !fs.lstatSync(file).isFile()) throw Error('Invalid plugin asset')
  return fs.readFileSync(file, 'utf8').trim()
}

// The body is the text below the skill's frontmatter. A missing delimiter, an empty body or any CR gives none, so a
// half-written or CRLF file never delivers text whose hash nobody measured.
function leanBody() {
  const text = read('skills/devflow-lean/SKILL.md')
  if (text.includes('\r')) return
  const lines = text.split('\n')
  const close = lines[0] === '---' ? lines.indexOf('---', 1) : -1
  if (close > 0) return lines.slice(close + 1).join('\n').trim() || undefined
}

function context(event) {
  if (event?.hook_event_name !== 'SessionStart' || typeof event.session_id !== 'string' ||
      !event.session_id.trim() || ['agent_id', 'agent_type', 'parent_session_id', 'subagent_id'].some(k => k in event)) return
  if (!['startup', 'clear', 'compact'].includes(event.source)) return
  const copy = JSON.parse(read('hooks/lean.json'))
  const body = leanBody()
  if (!body || !['startup', 'end', 'compact'].every(k => typeof copy[k] === 'string')) return
  const hash8 = crypto.createHash('sha256').update(body, 'utf8').digest('hex').slice(0, 8)
  if (event.source === 'compact') return copy.compact.replace('{hash}', () => hash8) + '\n' + body
  return copy.startup.replace('{hash}', () => hash8) + '\n' + body + '\n' + copy.end
}

async function main() {
  const host = process.env.CLAUDE_PLUGIN_ROOT
  if (!host || !path.isAbsolute(host) || path.relative(root, host) || process.env.NODE_OPTIONS) return
  const chunks = []
  let bytes = 0
  for await (const chunk of process.stdin) {
    bytes += chunk.length
    if (bytes > 65536) return
    chunks.push(chunk)
  }
  const additionalContext = context(JSON.parse(Buffer.concat(chunks).toString()))
  if (additionalContext) process.stdout.write(JSON.stringify({
    hookSpecificOutput: {hookEventName:'SessionStart', additionalContext}
  }))
}
// Optional guidance cannot block the user's task or log input. Required as a module, the file only exports context.
if (require.main === module) main().catch(() => {})
module.exports = { context }
