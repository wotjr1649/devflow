'use strict'
// The host supplies the trusted plugin root, never the project or the event payload.
const fs = require('node:fs')
const path = require('node:path')
const root = path.dirname(__dirname)
const copy = require('./lean.json')

// The operator supplies independently verified host evidence, never model or project input.
// No executable registration is shipped in an unverified profile.
function registration(proof) {
  if (process.platform !== 'win32' || process.env.NODE_OPTIONS ||
      !['claude','codex'].includes(proof?.host) || !/^\d+\.\d+\.\d+$/.test(proof.version) ||
      proof.rootOnly !== true || proof.once !== true || proof.isolated !== true ||
      proof.packageRoot !== root || proof.node !== process.execPath) throw Error('Unverified lean host')
  const paths = [process.execPath, __filename, path.join(__dirname, 'lean.json'),
    path.join(root, 'skills/devflow/references/lean.md')]
  for (const file of paths) {
    if (!/^[A-Za-z]:[\\\/][A-Za-z0-9 ._\\\/-]+$/.test(file) ||
        fs.realpathSync(file) !== file || !fs.lstatSync(file).isFile()) throw Error('Untrusted lean path')
  }
  const shell = path.join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe')
  if (!/^[A-Za-z]:\\Windows\\/i.test(shell) || !fs.statSync(shell).isFile()) throw Error('Untrusted shell')
  const literal = file => file.replaceAll('\\','/')
  const command = literal(shell) + ' -NoLogo -NoProfile -NonInteractive -Command "' +
    "if (-not [Environment]::GetEnvironmentVariable('NODE_OPTIONS')) { & '" +
    literal(process.execPath) + "' '" + literal(__filename) + "' }" + '"'
  return { hooks: { SessionStart: [{ matcher: '^(startup|clear|compact)$',
    hooks: [{type:'command', command, timeout:5}] }] } }
}

function context(event) {
  if (event?.hook_event_name !== 'SessionStart' || typeof event.session_id !== 'string' ||
      !event.session_id.trim() || ['agent_id', 'agent_type', 'parent_session_id', 'subagent_id'].some(k => k in event) ||
      process.env.NODE_OPTIONS) return
  if (event.source === 'compact') return copy.compact
  if (!['startup', 'clear'].includes(event.source)) return
  const file = path.join(root, 'skills/devflow/references/lean.md')
  if (fs.realpathSync(file) !== file || !fs.lstatSync(file).isFile()) return
  const body = fs.readFileSync(file, 'utf8').trim()
  if (body) return copy.startup + '\n' + body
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
if (require.main === module) main().catch(() => {})
module.exports = { registration }
