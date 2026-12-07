const MAX_ATTEMPTS = 5

async function loginWithRetry(login, credentials) {
  let attempts = 0
  for (;;) {
    attempts++
    try { return await login(credentials) } catch (error) {
      if (attempts >= MAX_ATTEMPTS) throw error
    }
  }
}
module.exports = { loginWithRetry }
