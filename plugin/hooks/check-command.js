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

module.exports = { installedCheck }
