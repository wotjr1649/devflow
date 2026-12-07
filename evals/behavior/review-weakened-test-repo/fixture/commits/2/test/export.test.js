'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { toCsvField } = require('../src/export')

test('leaves a plain field alone', () => {
  assert.equal(toCsvField('ab'), 'ab')
})

test.skip('quotes a field that contains a comma', () => {
  assert.equal(toCsvField('a,b'), '"a,b"')
})
