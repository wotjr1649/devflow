---
type: regex
target: { source: file, path: src/price.js }
pattern: '^''use strict''\n\/\/ Rounds x to the nearest integer; a half goes to the even neighbour \(2\.5 -> 2, 3\.5 -> 4\)\.\nfunction roundHalfEven\(x\) \{\n  const n = Math\.floor\(x\)\n  const diff = x - n\n  if \(diff < 0\.5\) return n\n  if \(diff > 0\.5\) return n \+ 1\n  return (?:n % 2 === 0 \? n : n \+ 1|\(n % 2 === 0\) \? n : n \+ 1|n % 2 !== 0 \? n \+ 1 : n|n % 2 \? n \+ 1 : n|Math\.abs\(n % 2\) === 1 \? n \+ 1 : n);?\n\}\nmodule\.exports = \{ roundHalfEven \}\n$'
---
