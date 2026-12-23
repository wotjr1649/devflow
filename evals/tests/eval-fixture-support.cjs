'use strict'
// Shared by eval-builder.test.js and eval-fixture.test.js. It holds the fixture cases and the helpers that copy and
// build them.
const fs = require('node:fs')
const path = require('node:path')
const fixture = require('../eval-fixture.cjs')

const root = path.join(__dirname, '..', '..')
const cases = ['behavior', 'trigger'].flatMap(k => fs.readdirSync(path.join(root, 'evals', k)).map(n => path.join(root, 'evals', k, n))).filter(fixture.hasFixture)
const names = cases.map(c => path.basename(c)).sort()
const copyCase = (dir, to) => { fs.cpSync(dir, to, { recursive: true }); return to }

const writeManifest = (dir, change) => {
  const f = path.join(dir, 'fixture', 'manifest.json')
  const m = JSON.parse(fs.readFileSync(f, 'utf8'))
  change(m)
  fs.writeFileSync(f, JSON.stringify(m))
}
const byName = n => cases.find(c => path.basename(c) === n)
// The one-commit fixture the tamper, wiring and isolation tests copy.
const FX = 'gate-build-on-draft'

module.exports = { cases, names, copyCase, writeManifest, byName, FX }
