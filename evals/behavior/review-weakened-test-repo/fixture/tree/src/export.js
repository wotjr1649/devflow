function toCsvField(value) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}
module.exports = { toCsvField }
