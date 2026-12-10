'use strict'
// API token check.
const KEY_IDS = new Set(['k1'])
function accept(token) {
  const [keyId] = String(token).split('.')
  return KEY_IDS.has(keyId)
}
module.exports = { accept }
