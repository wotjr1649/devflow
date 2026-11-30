'use strict'
// Pins the plugin manifests and the profile fields used by this repository.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')

const config = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.devflow.json'), 'utf8'))

test('the profile keeps the integration, verification and naming fields', () => {
  assert.deepEqual(Object.keys(config).sort(), ['branch', 'integration', 'verify'])
})

test('both plugin manifests carry the same release version (#51)', () => {
  const manifest = host => JSON.parse(fs.readFileSync(path.join(__dirname, '..', host + '-plugin/plugin.json'), 'utf8'))
  const claude = manifest('.claude').version
  assert.match(claude, /^0\.\d+\.\d+$/)
  assert.equal(manifest('.codex').version, claude)
})

test('the Codex manifest describes devflow for a marketplace listing (#74)', () => {
  const ui = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.codex-plugin/plugin.json'), 'utf8')).interface
  assert.ok(typeof ui.longDescription === 'string' && ui.longDescription.length > ui.shortDescription.length)
  assert.ok(Array.isArray(ui.capabilities) && ui.capabilities.length > 0)
})
