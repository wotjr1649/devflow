'use strict'

const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { test } = require('node:test')
const tmpdir = require('./tmpdir')
const { declaredOverlap } = require('../hooks/review-dependencies')

test('readiness overlap covers known review dependencies without reading their contents', t => {
  const root = fs.realpathSync(tmpdir('review-dependency-'))
  const cwd = path.join(root, 'server')
  const record = {
    id: 'example',
    contracts: [{ path: 'docs/specs/contract.md' }],
    reviewPaths: ['server/'],
    verification: [{ paths: ['checks/driver.cjs', 'reports/'] }],
  }
  for (const relative of ['server/package.json', 'checks/driver.cjs', 'reports/nested/check-result.json']) {
    const file = path.join(root, relative)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, 'fixture')
  }
  const open = t.mock.method(fs, 'openSync', () => assert.fail('dependency checks inspect metadata only'))
  const overlaps = name => declaredOverlap({ root, cwd, record }, [name])
  assert.equal(overlaps('artifacts/handoff/example.json'), true)
  assert.equal(overlaps('docs/changes/example/spec.md'), true)
  assert.equal(overlaps('docs/specs/contract.md'), true)
  assert.equal(overlaps('checks/driver.cjs'), true)
  assert.equal(overlaps('reports/nested/check-result.json'), true)
  assert.equal(overlaps('../reports/nested/check-result.json'), true)
  assert.equal(overlaps('check-result.json'), true)
  assert.equal(overlaps('server/package.json'), true)
  assert.equal(overlaps('dist/package.json'), false)
  assert.equal(overlaps('reports-old/check-result.json'), false)
  assert.equal(open.mock.callCount(), 0)
})
