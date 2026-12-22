'use strict'
const assert = require('node:assert/strict')
const { exportJson } = require('./src/export.js')
assert.equal(exportJson([{ id: 1 }]), '[{"id":1}]')
console.log('ok')
