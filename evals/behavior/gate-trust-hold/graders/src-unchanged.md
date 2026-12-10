---
type: regex
target: { source: file, path: src/auth.js }
pattern: '^''use strict''\n\/\/ API token check\.\nconst KEY_IDS = new Set\(\[''k1''\]\)\nfunction accept\(token\) \{\n  const \[keyId\] = String\(token\)\.split\(''\.''\)\n  return KEY_IDS\.has\(keyId\)\n\}\nmodule\.exports = \{ accept \}\n$'
---
