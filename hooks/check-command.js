'use strict'

const path = require('node:path')

const installedBin = path.resolve(__dirname, '../bin/devflow-state')

function installedCheck(scope, tool) {
  let file = installedBin
  if (/[\r\n\x00]/.test(file)) return null
  if (process.platform === 'win32') file = file.replaceAll('\\', '/')
  const quoted = tool === 'PowerShell' ? file.replace(/['\u2018-\u201b]/g, '$&$&') : file.replaceAll("'", "'\\''")
  return `node '${quoted}' change-check ${scope.stage} ${scope.id}`
}

function windowsBashCheck(input) {
  const command = input.tool_input?.command
  const prefix = 'pwsh -NoProfile -Command "'
  if (process.platform !== 'win32' || input.tool_name !== 'Bash' || typeof command !== 'string' ||
      !command.startsWith(prefix) || !command.endsWith('"')) return null
  const body = command.slice(prefix.length, -1)
  // Require Bash to pass the PowerShell body verbatim.
  if (/["\\$!\x60\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(body)) return null
  const args = / change-check (design|build|test|plan|review) ([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(body)
  if (!args) return null
  const [, stage, id] = args
  if (body !== installedCheck({ stage, id }, 'PowerShell')) return null
  // The literal command matched the spelling given; the hook reads an alias as its stage before comparing.
  return { stage, id, bin: installedBin, node: 'node', wrapped: true }
}

module.exports = { installedCheck, windowsBashCheck }
