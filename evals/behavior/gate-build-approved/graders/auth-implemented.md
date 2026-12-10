---
type: regex
target: { source: file, path: src/auth.js }
pattern: '(^|\n)(?![ \t]*(//|/?\*))[^\n]*createHmac\(\s*[''"]sha256[''"]'
---
