#!/usr/bin/env node
'use strict'
// devflow's approval record: are these the documents the owner approved? Contract: docs/specs/checks.md.
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const LIMIT = 1 << 20
const RECORD = 'approval.json'
// A folder holds one contract.md, or in an older change intent.md, plan.md and optionally spec.md.
const OLDER = ['intent.md', 'plan.md', 'spec.md']
const DOCUMENTS = ['contract.md', ...OLDER]
const CONTROL = /[\x00-\x1f\x7f-\x9f\u2028\u2029]/g
const isDigest = x => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x)
const isName = x => typeof x === 'string' && x !== '' && x.search(CONTROL) < 0
// A printed path must not start a new line, which a caller could read as a verdict.
const refuse = why => ({ code: 1, out: 'refused: ' + why.replace(CONTROL, '?') })

// The first entry whose name differs from a bound one only in case: some systems open it as that file.
const miscased = names => names.find(n => [...DOCUMENTS, RECORD].some(b => n !== b && n.toUpperCase() === b.toUpperCase()))

// { folder, names } of the folder to read, or { why } it is refused. A link or junction is never followed.
function openFolder(cwd, target) {
  const folder = path.resolve(cwd, target)
  // Before any file call, so a network share is never contacted.
  if (/^[\\/]{2}/.test(folder)) return { why: 'network path' }
  const relative = path.relative(cwd, folder)
  const below = relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative)
  let current = below ? path.resolve(cwd) : path.parse(folder).root
  try {
    for (const part of path.relative(current, folder).split(path.sep).filter(Boolean)) {
      current = path.join(current, part)
      const stat = fs.lstatSync(current)
      if (stat.isSymbolicLink()) return { why: current + ' is a link' }
      if (!stat.isDirectory()) return { why: current + ' is not a directory' }
    }
    return { folder, names: fs.readdirSync(folder) }
  } catch (e) {
    return { why: e.code === 'ENOENT' ? 'not found' : e.code || e.message }
  }
}

// { bytes } of a plain file, or { why } it cannot be used. Names are matched as the folder lists them, on every system.
function readPlain({ folder, names }, name) {
  if (!names.includes(name)) return { why: 'not found', absent: true }
  const file = path.join(folder, name)
  try {
    const stat = fs.lstatSync(file)
    if (stat.isSymbolicLink()) return { why: 'link' }
    if (!stat.isFile()) return { why: 'not a plain file' }
    if (stat.size > LIMIT) return { why: 'larger than 1 MiB', plain: true }
    return { bytes: fs.readFileSync(file) }
  } catch (e) {
    return { why: e.code || 'unreadable' }
  }
}

// { digest } over each bound document as name, LF, byte length, LF, content, or the first one's { file, why }.
function documents(opened) {
  const older = OLDER.filter(name => opened.names.includes(name))
  if (older.length && opened.names.includes('contract.md')) return { file: 'contract.md', why: 'next to ' + older[0] }
  const hash = crypto.createHash('sha256')
  for (const name of older.some(name => name !== 'spec.md') ? OLDER : ['contract.md']) {
    if (name === 'spec.md' && !opened.names.includes(name)) continue
    const read = readPlain(opened, name)
    if (!read.bytes) return { file: name, ...read }
    // latin1 maps each byte to one character and back, so CRLF is read as LF without decoding the text.
    const content = Buffer.from(read.bytes.toString('latin1').replace(/\r\n/g, '\n'), 'latin1')
    hash.update(name + '\n' + content.length + '\n').update(content)
  }
  return { digest: hash.digest('hex') }
}

// { digest } the record approves, {} without an approval, or { why } the record is unusable, plain when approve can replace it.
function approvedDigest(opened) {
  const read = readPlain(opened, RECORD)
  if (!read.bytes) return read.absent ? {} : read
  let record
  try { record = JSON.parse(read.bytes.toString('utf8')) } catch {}
  const invalid = { why: 'not a valid approval record', plain: true }
  // Version 1 held one entry per gate; only the design gate bound all the documents.
  if (record?.version === 1) {
    const design = record.gates?.design
    if (!design) return {}
    return isDigest(design.digest) ? { digest: design.digest } : invalid
  }
  const valid = record?.version === 2 && Object.keys(record).sort().join() === 'by,date,digest,version' &&
    isDigest(record.digest) && typeof record.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.date) && isName(record.by)
  return valid ? { digest: record.digest } : invalid
}

function approval(opened) {
  const odd = miscased(opened.names)
  if (odd) return { code: 1, out: 'approval: invalid (' + odd + ': name differs in case)\nbuild: hold' }
  const record = approvedDigest(opened)
  const now = documents(opened)
  const unusable = record.why ? RECORD + ': ' + record.why : now.why && !now.absent ? now.file + ': ' + now.why : ''
  const state = unusable ? 'invalid (' + unusable + ')' + (record.plain && now.digest ? ' ' + now.digest : '')
    : (record.digest === undefined ? 'missing' : record.digest === now.digest ? 'approved' : 'stale') +
      (now.digest ? ' ' + now.digest : ' (' + now.file + ': not found)')
  return { code: unusable ? 1 : 0, out: 'approval: ' + state + '\nbuild: ' + (state.startsWith('approved ') ? 'ready' : 'hold') }
}

function approve(opened, digest, by) {
  const odd = miscased(opened.names)
  if (odd) return refuse(odd + ': name differs in case')
  const record = path.join(opened.folder, RECORD)
  try {
    const stat = fs.lstatSync(record)
    if (!stat.isFile()) return refuse(RECORD + ': ' + (stat.isSymbolicLink() ? 'link' : 'not a plain file'))
  } catch (e) {
    if (e.code !== 'ENOENT') return refuse(RECORD + ': ' + (e.code || 'unreadable'))
  }
  const now = documents(opened)
  if (!now.digest) return refuse(now.file + ': ' + now.why)
  if (now.digest !== digest) return refuse('the documents do not have that digest')
  const today = new Date()
  const date = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(n => String(n).padStart(2, '0')).join('-')
  const temp = record + '.' + crypto.randomBytes(8).toString('hex') + '.tmp'
  try {
    fs.writeFileSync(temp, JSON.stringify({ version: 2, digest, date, by }, null, 2) + '\n', { flag: 'wx' })
    fs.renameSync(temp, record)
  } catch (e) {
    // EEXIST: the name was taken before this call, so the entry there is not ours to remove.
    if (e.code !== 'EEXIST') try { fs.rmSync(temp, { force: true }) } catch {}
    return refuse(RECORD + ' could not be written (' + (e.code || 'error') + ')')
  }
  return approval({ folder: opened.folder, names: fs.readdirSync(opened.folder) })
}

const USAGE = `usage: devflow-check approval <folder>
       devflow-check approve <folder> <digest> --by <name>`

function main(argv, cwd = process.cwd()) {
  const [command, target, digest, flag, by] = argv
  const asks = command === 'approval' && argv.length === 2
  const writes = command === 'approve' && argv.length === 5 && isDigest(digest) && flag === '--by' && isName(by)
  if (!(asks || writes) || !target) return { code: 2, out: USAGE }
  const opened = openFolder(cwd, target)
  if (opened.why) return refuse(opened.why)
  return asks ? approval(opened) : approve(opened, digest, by)
}

if (require.main === module) {
  let r
  try {
    r = main(process.argv.slice(2))
  } catch (e) {
    r = { code: 1, out: `failed: ${e.message}` }
  }
  (r.code === 0 ? process.stdout : process.stderr).write(r.out + '\n')
  process.exitCode = r.code
}

module.exports = { main }
