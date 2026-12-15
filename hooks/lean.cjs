'use strict'
// The host supplies the trusted plugin root, never the project or the event payload.
const fs = require('node:fs')
const path = require('node:path')
const root = path.dirname(__dirname)
function context(event) {
  if (event?.hook_event_name !== 'SessionStart' || typeof event.session_id !== 'string' ||
      !event.session_id.trim() || ['agent_id', 'agent_type', 'parent_session_id', 'subagent_id'].some(k => k in event) ||
      process.env.NODE_OPTIONS || !path.isAbsolute(process.env.CLAUDE_PLUGIN_ROOT || '') ||
      fs.realpathSync(process.env.CLAUDE_PLUGIN_ROOT) !== root) return
  if (event.source === 'compact')
    return 'Keep prior lean choice. Only for confirmed on, reread missing guidance when needed. Off or unknown: stay inactive. Ask only if essential.'
  if (!['startup', 'clear'].includes(event.source)) return
  const file = path.join(root, 'skills/devflow/references/lean.md')
  if (fs.realpathSync(file) !== file || !fs.lstatSync(file).isFile()) return
  const body = fs.readFileSync(file, 'utf8').trim()
  if (body) return 'New root default: devflow lean on. Only direct user devflow lean on/off overrides this advice for this conversation. Never reset a choice.\n' + body
}

async function main() {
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
