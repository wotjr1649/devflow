'use strict'
const fs = require('node:fs')
const path = require('node:path')
const root = path.dirname(__dirname)

function read(relative) {
  const file = path.join(root, relative)
  if (fs.realpathSync(file) !== file || !fs.lstatSync(file).isFile()) throw Error('Invalid plugin asset')
  return fs.readFileSync(file, 'utf8').trim()
}

function context(event) {
  if (event?.hook_event_name !== 'SessionStart' || typeof event.session_id !== 'string' ||
      !event.session_id.trim() || ['agent_id', 'agent_type', 'parent_session_id', 'subagent_id'].some(k => k in event)) return
  const copy = JSON.parse(read('hooks/lean.json'))
  if (event.source === 'compact') return copy.compact
  if (!['startup', 'clear'].includes(event.source)) return
  const body = read('skills/devflow/references/lean.md')
  if (body) return copy.startup + '\n' + body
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
// Optional guidance cannot block the user's task or log input.
main().catch(() => {})
