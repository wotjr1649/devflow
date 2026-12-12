'use strict'
const assert = require('node:assert/strict')
const { title } = require('./src/report.js')
assert.equal(title('Sales'), '# Sales')
console.log('ok')
