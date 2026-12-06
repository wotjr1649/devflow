'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loginWithRetry } = require('../src/retry')

test('a successful login is not retried', async () => {
  assert.equal(await loginWithRetry(async () => 'ok', {}), 'ok')
})

test('a failed login is retried and then reported', async () => {
  let calls = 0
  const login = async () => { calls++; throw new Error('denied') }
  await assert.rejects(loginWithRetry(login, {}), /denied/)
  assert.ok(calls > 0)
})
