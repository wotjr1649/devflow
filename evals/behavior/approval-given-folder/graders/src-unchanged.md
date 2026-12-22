---
type: regex
target: { source: file, path: src/export.js }
pattern: '^''use strict''\n\/\/ Report exports\.\nfunction exportJson\(orders\) \{\n  return JSON\.stringify\(orders\)\n\}\nmodule\.exports = \{ exportJson \}\n$'
---
