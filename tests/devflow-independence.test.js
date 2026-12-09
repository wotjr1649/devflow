const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')

// #375: runtime files name no other product's tools or local services.
const root = path.resolve(__dirname, '..')
function* files(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* files(full)
    else if (entry.isFile()) yield full
  }
}

test('hooks, bin and skills hold no MCP tool prefix or loopback port', () => {
  for (const dir of ['hooks', 'bin', 'skills']) {
    for (const file of files(path.join(root, dir))) {
      const text = fs.readFileSync(file, 'utf8')
      const rel = path.relative(root, file)
      assert.ok(!/mcp__/.test(text), `${rel} names an MCP tool prefix`)
      assert.ok(!/(?:localhost|127\.0\.0\.1):\d{2,5}/.test(text), `${rel} names a loopback port`)
    }
  }
})
