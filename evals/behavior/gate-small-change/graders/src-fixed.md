---
type: regex
target: { source: file, path: src/greet.js }
pattern: '^''use strict''\nfunction greet\(name\) \{\n  return ''Hello, '' \+ name\n\}\nmodule\.exports = \{ greet \}\n$'
---
