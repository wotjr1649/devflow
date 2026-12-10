'use strict'
const assert = require('node:assert/strict')
const { accept } = require('./src/auth.js')
assert.equal(accept('k1.payload.sig'), true)
assert.equal(accept('k9.payload.sig'), false)
console.log('ok')
