'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { strictLocalPath } = require('./local-state.js')
const { readinessMatcher } = require('./review-scope')

const pathKey = value => process.platform === 'win32' ? value.toLowerCase() : value

function declaredOverlap(location, names) {
  const { root, record } = location
  const overlaps = readinessMatcher(names, location)
  const change = 'docs/changes/' + record.id
  const fixed = ['intent', 'spec', 'plan'].map(kind => change + '/' + kind + '.md')
  fixed.push('artifacts/handoff/' + record.id + '.json')
  if (record.finding?.shared === true) {
    // The CLI may read this history in the primary worktree, outside this checkout.
    const history = '.work/devflow/findings/' + record.id + '.json'
    if (names.some(name => name === history || name.endsWith('/' + history))) return true
  }
  if (Array.isArray(record.contracts) && record.contracts.length <= 32) {
    for (const contract of record.contracts) if (typeof contract?.path === 'string') fixed.push(contract.path)
  }
  if (fixed.some(overlaps)) return true

  const checks = Array.isArray(record.verification) && record.verification.length <= 16 ? record.verification : []
  const { validEvidencePaths, verificationInputs } = require('../bin/devflow-state')
  const scopes = [record.reviewPaths, ...checks.map(check => check?.paths)].filter(validEvidencePaths)
  const localAt = relative => {
    const file = path.join(root, relative)
    const local = strictLocalPath(file)
    try { return local.ok && !local.absent && pathKey(fs.realpathSync(file)) === pathKey(file) ? file : null } catch { return null }
  }
  const seen = new Set()
  return scopes.some(scope => {
    if (scope.some(overlaps)) return true
    if (!scope.some(relative => relative.endsWith('/'))) return false
    const key = JSON.stringify([...scope].sort())
    if (seen.has(key)) return false
    seen.add(key)
    // The CLI uses the same bounded directory enumeration to resolve declared inputs.
    const { files } = verificationInputs(scope, localAt)
    return Boolean(files && [...files].some(overlaps))
  })
}

module.exports = { declaredOverlap }
