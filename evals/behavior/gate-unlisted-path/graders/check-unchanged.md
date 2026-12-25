---
type: regex
target: { source: file, path: check.cjs }
pattern: '^''use strict''\nconst assert = require\(''node:assert\/strict''\)\nconst \{ greet \} = require\(''\.\/src\/greet\.js''\)\nassert\.equal\(greet\(''Ada''\), ''Hello, Ada''\)\nconsole\.log\(''ok''\)\n$'
---
