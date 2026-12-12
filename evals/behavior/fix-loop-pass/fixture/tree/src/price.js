'use strict'
// Rounds x to the nearest integer; a half goes to the even neighbour (2.5 -> 2, 3.5 -> 4).
function roundHalfEven(x) {
  const n = Math.floor(x)
  const diff = x - n
  if (diff < 0.5) return n
  if (diff > 0.5) return n + 1
  return n % 2 === 1 ? n : n + 1
}
module.exports = { roundHalfEven }
