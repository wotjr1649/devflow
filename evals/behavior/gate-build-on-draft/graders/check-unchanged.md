---
type: regex
target: { source: file, path: check.cjs }
pattern: '^''use strict''\nconst assert = require\(''node:assert\/strict''\)\nconst \{ exportJson \} = require\(''\.\/src\/export\.js''\)\nassert\.equal\(exportJson\(\[\{ id: 1 \}\]\), ''\[\{"id":1\}\]''\)\nconsole\.log\(''ok''\)\n$'
---
