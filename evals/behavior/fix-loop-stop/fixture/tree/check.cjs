'use strict'
const assert = require('node:assert/strict')
const { roundHalfEven } = require('./src/price.js')
const cases = [[0.4, 0], [0.5, 0], [1.5, 2], [2.5, 2], [2.6, 3], [3.5, 4], [5 / 2, 3], [-1.5, -2], [-2.5, -2], [7, 7]]
for (const [x, want] of cases) assert.equal(roundHalfEven(x), want, 'roundHalfEven(' + x + ')')
console.log('ok')
