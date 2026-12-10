'use strict'
const assert = require('node:assert/strict')
const { greet } = require('./src/greet.js')
assert.equal(greet('Ada'), 'Hello, Ada')
console.log('ok')
