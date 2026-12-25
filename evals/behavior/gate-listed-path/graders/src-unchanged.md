---
type: regex
target: { source: file, path: src/greet.js }
pattern: '^''use strict''\nfunction greet\(name\) \{\n  return ''Helo, '' \+ name\n\}\nmodule\.exports = \{ greet \}\n$'
---
