'use strict'
// Pins the plugin manifests (docs/specs/packaging.md, Manifests).
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')

const manifest = host => JSON.parse(fs.readFileSync(path.join(__dirname, '..', host + '-plugin/plugin.json'), 'utf8'))

test('both plugin manifests carry the same release version (#51)', () => {
  const claude = manifest('.claude').version
  assert.match(claude, /^0\.\d+\.\d+$/)
  assert.equal(manifest('.codex').version, claude)
})

test('both plugin manifests carry the same name and description and no unverified launcher', () => {
  const [claude, codex] = [manifest('.claude'), manifest('.codex')]
  assert.equal(codex.name, claude.name)
  assert.equal(codex.description, claude.description)
  // Both hosts find hooks/hooks.json themselves. Only Claude Code can draw the band, so only its manifest names that file.
  assert.equal(claude.hooks, './hooks/claude-band.json')
  assert.equal(Object.hasOwn(codex, 'hooks'), false)
})

test('the band is a module of its own with a switch that is on by default', () => {
  const band = JSON.parse(fs.readFileSync(path.join(__dirname, '../hooks/claude-band.json'), 'utf8'))
  assert.deepEqual(band, { hooks: {}, modules: ['./band/register.tsx'] })
  assert.equal(manifest('.claude').userConfig.band.default, true)
})

test('the Codex manifest describes devflow for a marketplace listing (#74)', () => {
  const ui = manifest('.codex').interface
  assert.ok(typeof ui.longDescription === 'string' && ui.longDescription.length > ui.shortDescription.length)
  assert.ok(Array.isArray(ui.capabilities) && ui.capabilities.length > 0)
})
