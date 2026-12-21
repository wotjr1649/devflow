#!/usr/bin/env node
'use strict'
// devflow's self-contained checks: document approval, the delegation before-and-after check and merge impact.
// Contract: docs/specs/checks.md. The delegation and merge-impact code is copied
// from the retired state tool and its local-state library without the profile, work-record and session coupling.
const fs = require('fs')
const path = require('path')
const os = require('os')
const crypto = require('crypto')
// Windows looks for git.exe and gh.exe in the working folder before PATH; a cloned repository must not supply them.
if (process.platform === 'win32') process.env.NoDefaultCurrentDirectoryInExePath = '1'

// Check path and link text without following it, so a path check does not open a network share.
const NETWORK_PATH = /^(\\\\|\/\/)/
// On Windows, text rooted without a drive is an NT object path when a reparse point holds it ("\Device\Mup\h\s",
// "\??\GLOBALROOT\...", "\Sessions\0\DosDevices\<luid>\Global\UNC\h\s"), which the walk would read on the current
// drive instead (Issue #165); only a long-path ("\\?\", "\\.\") or "\??\" prefix before a drive letter is local.
// shortcut: raw \??\X: input is walked on the current drive, upgrade if raw NT input must be resolved correctly.
const WIN_LOCAL_PREFIX = /^(?:[\\/]{2}[?.][\\/]|\\\?\?\\)[A-Za-z]:(?:[\\/]|$)/
const isNetwork = s => process.platform === 'win32'
  ? /^[\\/]/.test(s) && !WIN_LOCAL_PREFIX.test(s)
  : NETWORK_PATH.test(s) && !/^(\\\\|\/\/)[?.][\\/][A-Za-z]:/.test(s)
// Network-shaped paths and folder-link text are not local. A link is judged by its own text, and a link to a link the
// same way along the chain (Issue #53), each link counting once; past MAX_LINKS links in all, the path counts as remote.
// The hook's localPath takes an lstat error as local; strictLocalPath (#163) reports it, and an absent component apart.
const MAX_LINKS = 8
function walkLocalPath(p, strict) {
  if (isNetwork(p)) return { ok: false, why: 'network path' }
  const resolved = path.resolve(p)
  if (strict && isNetwork(resolved)) return { ok: false, why: 'network path' }
  const parts = s => s.split(strict && process.platform !== 'win32' ? /\// : /[\\/]/).filter(Boolean)
  let root = path.parse(resolved).root
  let done = root
  let rest = parts(resolved.slice(root.length))
  if (strict) {
    const inputRoot = path.parse(p).root
    const base = path.isAbsolute(p) ? path.resolve(inputRoot)
      : inputRoot ? path.resolve(inputRoot + '.') : process.cwd()
    if (isNetwork(base)) return { ok: false, why: 'network path' }
    root = path.parse(base).root
    done = ''
    // Walk parent components before applying "..", or a link could disappear before it is checked.
    rest = [root, ...parts(base.slice(root.length)), ...parts(p.slice(inputRoot.length))]
  }
  let links = 0
  while (rest.length) {
    const part = rest.shift()
    if (strict && part === '.') continue
    if (strict && part === '..') { done = path.dirname(done); continue }
    const q = done ? path.join(done, part) : part
    let st
    try { st = fs.lstatSync(q) } catch (e) {
      if (!strict) return { ok: true }
      return e.code === 'ENOENT' ? { ok: true, absent: q } : { ok: false, why: `${e.code || 'lstat failed'} ${q}` }
    }
    if (!st.isSymbolicLink()) {
      if (strict && rest.length && !st.isDirectory()) return { ok: false, why: 'ENOTDIR' }
      done = q
      continue
    }
    let to
    try { to = fs.readlinkSync(q) } catch (e) { return { ok: false, why: e.code || 'readlink failed' } }
    if (++links > MAX_LINKS) return { ok: false, why: 'too many links' }
    if (isNetwork(to)) return { ok: false, why: 'network path' }
    if (strict) {
      const targetRoot = path.parse(to).root
      if (targetRoot) {
        const base = path.isAbsolute(to) ? path.resolve(done, targetRoot) : path.resolve(done, targetRoot + '.')
        if (isNetwork(base)) return { ok: false, why: 'network path' }
        root = path.parse(base).root
        done = ''
        rest = [root, ...parts(base.slice(root.length)), ...parts(to.slice(targetRoot.length)), ...rest]
      } else {
        rest = [...parts(to), ...rest]
      }
    } else {
      const next = path.resolve(done, to)
      if (isNetwork(next)) return { ok: false, why: 'network path' }
      done = path.parse(next).root
      rest = [...parts(next.slice(done.length)), ...rest]
    }
  }
  return { ok: true }
}
const strictLocalPath = p => walkLocalPath(p, true)
// Windows can omit the volume ID from a pathname stat while supplying it on the open file.
const matchesDevice = (atPath, opened) => atPath.dev === opened.dev ||
  (process.platform === 'win32' && atPath.dev === 0n && atPath.ino !== 0n)

// Reads a plain file of at most maxBytes through the one descriptor its checks inspected, so a path swapped after the
// lstat, a FIFO or a file grown past the limit is never read (#304). The first lstat's error passes through, so a caller
// can tell a missing file; every later refusal throws an Error whose why is 'type', 'size' or 'changed'.
function boundedRead(p, maxBytes, bytes = false) {
  const refuse = why => { throw Object.assign(new Error(`${p} is not a small plain file (${why})`), { why }) }
  const st = fs.lstatSync(p, { bigint: true })
  if (!st.isFile()) refuse('type')
  if (st.size > maxBytes) refuse('size')
  const { O_RDONLY, O_NONBLOCK = 0, O_NOFOLLOW = 0 } = fs.constants
  let fd
  try {
    try { fd = fs.openSync(p, O_RDONLY | O_NONBLOCK | O_NOFOLLOW) } catch (e) {
      // Gone, or a link under O_NOFOLLOW (ELOOP on Linux, EMLINK on BSD): the path changed after its lstat.
      if (['ENOENT', 'ENOTDIR', 'ELOOP', 'EMLINK'].includes(e.code)) refuse('changed')
      throw e
    }
    const opened = fs.fstatSync(fd, { bigint: true })
    if (!opened.isFile()) refuse('type')
    if (!matchesDevice(st, opened) || opened.ino !== st.ino) refuse('changed')
    if (opened.size > maxBytes) refuse('size')
    // Windows has no O_NOFOLLOW: also reject a path replaced by a link to the same inode before reading the fd.
    let current
    try { current = fs.lstatSync(p, { bigint: true }) } catch { refuse('changed') }
    if (!current.isFile() || !matchesDevice(current, opened) || current.ino !== opened.ino) refuse('changed')
    const buf = Buffer.alloc(maxBytes + 1)
    let size = 0
    while (size < buf.length) {
      const n = fs.readSync(fd, buf, size, buf.length - size, null)
      if (!n) break
      size += n
    }
    if (size > maxBytes) refuse('size')
    return bytes ? buf.subarray(0, size) : buf.toString('utf8', 0, size)
  } finally {
    if (fd !== undefined) fs.closeSync(fd)
  }
}

const fileStamp = (stat, device = stat.dev) => [device, stat.ino, stat.size, stat.mode, stat.mtimeNs, stat.ctimeNs].join(':')

function hashFileInfo(p, deadline = Infinity) {
  let fd
  const result = { hash: null, error: undefined }
  try {
    const local = strictLocalPath(p)
    if (!local.ok || local.absent) { result.error = local.why; return result }
    const st = fs.lstatSync(p, { bigint: true })
    if (!st.isFile()) return result
    const stamp = fileStamp(st)
    const { O_RDONLY, O_NONBLOCK = 0, O_NOFOLLOW = 0 } = fs.constants
    fd = fs.openSync(p, O_RDONLY | O_NONBLOCK | O_NOFOLLOW)
    const opened = fs.fstatSync(fd, { bigint: true })
    if (!opened.isFile() || !matchesDevice(st, opened) || fileStamp(opened, st.dev) !== stamp) return result
    const hash = crypto.createHash('sha256')
    const buf = Buffer.alloc(64 * 1024)
    let size = 0n
    for (;;) {
      if (deadline !== Infinity && Date.now() >= deadline) return result
      const n = fs.readSync(fd, buf, 0, buf.length, null)
      if (!n) break
      size += BigInt(n)
      if (size > st.size) return result
      hash.update(buf.subarray(0, n))
    }
    const current = fs.lstatSync(p, { bigint: true })
    const final = fs.fstatSync(fd, { bigint: true })
    if (size !== st.size || !current.isFile() || fileStamp(current) !== stamp ||
        !final.isFile() || fileStamp(final) !== fileStamp(opened)) return result
    result.hash = { sha256: hash.digest('hex'), size: Number(size), mode: Number(st.mode) }
  } catch (e) {
    result.error = e?.code
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd) } catch (e) {
      result.hash = null
      if (!result.error || ['EACCES', 'EPERM'].includes(e?.code)) result.error = e?.code
    }
  }
  return result
}

const samePathKey = p => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p))
const differs = (a, b) => samePathKey(a) !== samePathKey(b)
const caseKey = s => (process.platform === 'win32' ? s.toLowerCase() : s)

function gitBoundary(dir) {
  const exists = name => {
    try { fs.lstatSync(path.join(dir, name)); return true } catch (error) {
      if (error.code !== 'ENOENT') throw error
      return false
    }
  }
  return exists('.git') || (exists('HEAD') && exists('objects'))
}

function noGitRepositoryOnDisk(root, vars = {}) {
  if (vars.GIT_DIR || vars.GIT_WORK_TREE || vars.GIT_COMMON_DIR) return false
  try {
    for (let dir = root; ; dir = path.dirname(dir)) {
      if (gitBoundary(dir)) return false
      if (path.dirname(dir) === dir) return true
    }
  } catch { return false }
}

// Creates p, which must not exist, and writes data. A write that fails part way (a full disk) removes only the file this
// call created, so no partial temporary file is left behind (#326).
function writeNewFile(p, data, mode = 0o666) {
  const fd = fs.openSync(p, 'wx', mode)
  try {
    fs.writeFileSync(fd, data)
    fs.closeSync(fd)
  } catch (error) {
    try { fs.closeSync(fd) } catch {}
    try { fs.unlinkSync(p) } catch {}
    throw error
  }
}

const RUN_TIMEOUT_MS = 10000
const MAX_CAPTURE_BYTES = 1024 * 1024

function readCapture(fd, size) {
  const bytes = Buffer.allocUnsafe(size)
  let offset = 0
  while (offset < size) {
    const count = fs.readSync(fd, bytes, offset, size - offset, offset)
    if (!count) throw new Error('Git capture file shortened')
    offset += count
  }
  return bytes.toString('utf8')
}

function retryGitWithFiles(spawnSync, args, options, deadline, original) {
  const failure = code => ({ error: { code }, status: null })
  const handles = []
  const files = []
  let directory
  let result
  try {
    const base = os.tmpdir()
    if (!path.isAbsolute(base)) return original
    const local = strictLocalPath(base)
    if (!local.ok || local.absent) return original
    const temp = fs.realpathSync.native(base)
    if (isNetwork(temp) || !noGitRepositoryOnDisk(temp)) return original
    directory = fs.mkdtempSync(path.join(temp, 'devflow-git-'))
    const create = name => {
      const file = path.join(directory, name)
      const fd = fs.openSync(file, 'wx+', 0o600)
      files.push(file)
      handles.push(fd)
      return fd
    }
    const { input, ...retry } = options
    let stdin = 'ignore'
    if (input) {
      fs.writeFileSync(create('stdin'), input, options.encoding)
      stdin = fs.openSync(path.join(directory, 'stdin'), 'r')
      handles.push(stdin)
    }
    const stdout = create('stdout')
    const stderr = create('stderr')
    const timeout = Math.floor(deadline - performance.now())
    if (timeout <= 0) return failure('ETIMEDOUT')
    result = spawnSync('git', args, { ...retry, timeout, stdio: [stdin, stdout, stderr] })
    if (result.error) return { ...result, status: null }
    // shortcut: the timeout bounds spool lifetime and the limit bounds returned bytes; monitor the child if disk growth needs a live cap.
    const outSize = fs.fstatSync(stdout).size
    const errSize = fs.fstatSync(stderr).size
    if (outSize + errSize > MAX_CAPTURE_BYTES) return failure('ENOBUFS')
    return { ...result, stdout: readCapture(stdout, outSize), stderr: readCapture(stderr, errSize) }
  } catch {
    return result ? failure('EIO') : original
  } finally {
    for (const fd of handles) try { fs.closeSync(fd) } catch {}
    for (const file of files) try { fs.unlinkSync(file) } catch {}
    if (directory) try { fs.rmdirSync(directory) } catch {}
  }
}

const realEnv = {
  vars: process.env,
  run(cmd, args, opts = {}) {
    const windows = process.platform === 'win32'
    if (windows) process.env.NoDefaultCurrentDirectoryInExePath = '1'
    const options = {
      cwd: opts.cwd, input: opts.input, env: opts.env, encoding: 'utf8', timeout: opts.timeout || RUN_TIMEOUT_MS,
      killSignal: opts.killSignal ?? 'SIGKILL', windowsHide: true,
    }
    const { spawnSync } = require('node:child_process')
    const deadline = windows && cmd === 'git' && !opts.noFileRetry ? performance.now() + options.timeout : 0
    let r = spawnSync(cmd, args, options)
    if (deadline && r.error?.code === 'EPERM' && r.pid === 0 && r.status === null) {
      // The Windows sandbox can refuse Node's pipe setup before Git starts.
      r = retryGitWithFiles(spawnSync, args, options, deadline, r)
    }
    const code = opts.requireExit && r.error ? (r.error.code || 'NO_EXIT') :
      r.status ?? (r.error ? r.error.code : opts.requireExit ? (r.signal || 'NO_EXIT') : 1)
    return { code, stdout: r.stdout || '', stderr: r.stderr || '' }
  },
}

const GH_TIMEOUT_MS = 60000
const GITHUB_ORIGIN = /^(?:https?:\/\/github\.com\/|(?:ssh|git):\/\/(?:git@)?github\.com\/|git@github\.com:)([\w.-]+\/[\w.-]+?)(?:\.git)?$/i

// Approval (spec rule 2): the hash covers the LF-normalized text without its one Status line and that line's newline.
// A BOM is content, so it stays in the hash; only the title check looks past it. Text must be valid UTF-8, so no two
// files decode to the same text.
const APPROVAL_BYTES = 1 << 20
const APPROVED = /^Status: approved (\d{4}-\d{2}-\d{2}) by (.+) \((chat|PR #[1-9]\d*)\); sha256 ([0-9a-f]{64})$/
// The parsed document: an invalid result, or its approved match (null for draft) and its content hash.
// A plain local file of at most limit bytes as UTF-8 text with its BOM kept: { text } or { why }.
function readText(file, limit, limitName) {
  let bytes
  try {
    const local = strictLocalPath(file)
    if (!local.ok || local.absent) return { why: local.absent ? 'not found' : 'not a local path' }
    bytes = boundedRead(file, limit, true)
  } catch (e) {
    return { why: e.why === 'size' ? `larger than ${limitName}` : e.why ? 'not a plain file' : e.code || 'unreadable' }
  }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) }
  } catch {
    return { why: 'not UTF-8' }
  }
}
function approvalRead(file) {
  const read = readText(file, APPROVAL_BYTES, '1 MiB')
  if (read.why) return `invalid (${read.why})`
  const text = read.text
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  if (!/^\uFEFF?# /.test(lines[0])) return 'invalid (line 1 is not a "# " title)'
  const next = from => { let i = from; while (i < lines.length && !lines[i].trim()) i++; return i }
  const at = next(1)
  const line = lines[at]
  const approved = APPROVED.exec(line || '')
  if (line !== 'Status: draft' && !approved) return 'invalid (no valid Status line after the title)'
  const record = s => s === 'Status: draft' || APPROVED.test(s)
  if (lines.some((s, i) => i !== at && record(s))) return 'invalid (duplicate Status line)'
  // Without a newline after it, the Status line ends the file and the newline before it is content.
  const rest = at === lines.length - 1 ? lines.slice(0, at).join('\n') + '\n' : lines.filter((_, i) => i !== at).join('\n')
  return { approved, hash: crypto.createHash('sha256').update(rest, 'utf8').digest('hex') }
}
function approvalOf(file) {
  const r = approvalRead(file)
  if (typeof r === 'string') return r
  return !r.approved ? 'draft' : r.hash === r.approved[4] ? 'approved' : 'stale'
}
// Folder approval (spec rules 1-6 of docs/changes/folder-approval; contract: docs/specs/checks.md).
const RECORD_BYTES = 64 * 1024
const GATE_NAMES = ['intent', 'design']
const GATE_FILES = { intent: [['intent.md']], design: [['intent.md', 'plan.md'], ['intent.md', 'plan.md', 'spec.md']] }
const ENTRY_KEYS = ['id', 'files', 'digest', 'date', 'by', 'source']
const plainObject = x => !!x && typeof x === 'object' && !Array.isArray(x)
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
// An entry with exactly the recorded fields, or null.
function recordEntry(gate, e) {
  const ok = plainObject(e) && sameList(Object.keys(e).sort(), [...ENTRY_KEYS].sort()) &&
    typeof e.id === 'string' && /^[0-9a-f]{16}$/.test(e.id) &&
    Array.isArray(e.files) && e.files.every(n => typeof n === 'string') && GATE_FILES[gate].some(names => sameList(names, e.files)) &&
    typeof e.digest === 'string' && /^[0-9a-f]{64}$/.test(e.digest) &&
    typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date) &&
    typeof e.by === 'string' && /^[^\x00-\x1f\x7f-\x9f\u2028\u2029]+$/.test(e.by) &&
    typeof e.source === 'string' && /^(?:chat|PR #[1-9]\d*)$/.test(e.source)
  return ok ? e : null
}
// The gates of a record text, or null when its shape is not the record of rule 1.
function recordGates(text) {
  let value
  try { value = JSON.parse(text) } catch { return null }
  if (!plainObject(value) || !sameList(Object.keys(value).sort(), ['gates', 'version']) || value.version !== 1 || !plainObject(value.gates)) return null
  const gates = {}
  for (const [gate, entry] of Object.entries(value.gates)) {
    if (!GATE_NAMES.includes(gate) || !recordEntry(gate, entry)) return null
    gates[gate] = entry
  }
  return gates
}
// { text: null } when the folder holds no record; { why } when it is unusable; else { text, gates }.
function recordRead(folder) {
  const file = path.join(folder, 'approval.json')
  let st
  try { st = fs.lstatSync(file) } catch (e) {
    return e.code === 'ENOENT' ? { text: null, gates: {} } : { why: e.code || 'unreadable' }
  }
  if (st.isSymbolicLink()) return { why: 'not a plain file' }
  const read = readText(file, RECORD_BYTES, '64 KiB')
  if (read.why) return read
  const gates = recordGates(read.text)
  return gates ? { text: read.text, gates } : { why: 'not a valid approval record' }
}
// Rule 3: the digest of [name, text] pairs given in byte order of the name.
function gateDigest(files) {
  const hash = crypto.createHash('sha256')
  for (const [name, text] of files) {
    const content = Buffer.from(text.replace(/\r\n/g, '\n'), 'utf8')
    hash.update(Buffer.concat([Buffer.from(name + '\n' + content.length + '\n'), content]))
  }
  return hash.digest('hex')
}
// Rule 2: { names, files } of the gate's bound files as now on disk, or { why }.
function boundFiles(folder, gate) {
  let names = GATE_FILES[gate].at(-1)
  try { fs.lstatSync(path.join(folder, 'spec.md')) } catch (e) {
    if (e.code !== 'ENOENT') return { why: 'spec.md: ' + (e.code || 'unreadable') }
    names = GATE_FILES[gate][0]
  }
  const files = []
  for (const name of names) {
    const read = readText(path.join(folder, name), APPROVAL_BYTES, '1 MiB')
    if (read.why) return { why: name + ': ' + read.why, absent: read.why === 'not found' }
    files.push([name, read.text])
  }
  return { names, files }
}

// Git for source proof: the safe environment of merge-impact (no inherited GIT_* settings, no replacement history, no
// lazy fetch, no pager), run in the folder. null outside a work tree.
function folderGit({ env, folder, stageOnly }) {
  const vars = Object.fromEntries(Object.entries(env.vars || process.env).filter(([key]) => !/^GIT_/i.test(key)))
  Object.assign(vars, { GIT_NO_REPLACE_OBJECTS: '1', GIT_GRAFT_FILE: os.devNull, GIT_NO_LAZY_FETCH: '1',
    GIT_ALLOW_PROTOCOL: '', GIT_OPTIONAL_LOCKS: '0' })
  const run = args => env.run('git', ['--no-pager', '-c', 'core.commitGraph=false', '-c', 'core.fsmonitor=false',
    '-c', 'log.showSignature=false', '-c', 'diff.relative=false',
    '-c', 'diff.ignoreSubmodules=none', ...args],
    { cwd: folder, env: vars, requireExit: true, noFileRetry: stageOnly })
  const top = run(['rev-parse', '--is-inside-work-tree', '--show-prefix'])
  // Only a folder with no repository on disk is Git-free; a Git that fails to run or read one proves nothing.
  if (top.code !== 0) {
    // Git runs in the folder's real directory, so a link to a folder inside a repository must not read as Git-free.
    let gitFree = false
    try { gitFree = noGitRepositoryOnDisk(folder) && noGitRepositoryOnDisk(fs.realpathSync.native(folder)) } catch {}
    return gitFree ? null : 'git failed'
  }
  const [inside, prefix = ''] = top.stdout.split(/\r?\n/)
  return inside === 'true' ? { run, vars, prefix } : 'not in a work tree'
}
const COMMIT_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/
// The folder prefix that held the folder now at prefix: where its intent.md came from by an exact rename from a file
// also named intent.md, else prefix itself.
function folderBefore(out, prefix) {
  const move = exactRenames(out).find(([old, now]) => now === prefix + 'intent.md' && path.posix.basename(old) === 'intent.md')
  return move ? move[0].slice(0, -'intent.md'.length) : prefix
}
// Exact renames in `git diff --name-status -z` output as [old, new] pairs: a rename or copy entry has two paths, any
// other entry one, so a path that reads like a status is never taken for one.
function exactRenames(out) {
  const fields = out.split('\0')
  const pairs = []
  for (let i = 0; i < fields.length && fields[i];) {
    const status = fields[i]
    if (/^[RC]\d*$/.test(status)) {
      if (status === 'R100') pairs.push([fields[i + 1], fields[i + 2]])
      i += 3
    } else i += 2
  }
  return pairs
}
const sameEntry = (a, b) => !!a && !!b && ENTRY_KEYS.every(key => JSON.stringify(a[key]) === JSON.stringify(b[key]))
const sameGates = (a, b) => !!a && !!b && GATE_NAMES.every(n => !a[n] === !b[n] && (!a[n] || sameEntry(a[n], b[n])))
// The reason the chat entry is not proven (rule 6), or null. Without git status (it can run configured programs): the
// work-tree record and the index entry must equal the one in HEAD, as parsed records and as a blob id.
function chatProof(g, gate, entry, text) {
  const head = g.run(['rev-parse', '--verify', '--quiet', 'HEAD:./approval.json'])
  const index = g.run(['ls-files', '-s', '-z', '--', 'approval.json'])
  if (index.code !== 0) return 'git failed'
  const staged = /^\d+ ([0-9a-f]+) 0\tapproval\.json\0$/.exec(index.stdout)
  const committed = head.code === 0 && g.run(['cat-file', 'blob', head.stdout.trim()])
  if (!staged || !committed || committed.code !== 0 || staged[1] !== head.stdout.trim() ||
      !sameGates(recordGates(text), recordGates(committed.stdout))) return 'record not committed'
  // First-parent history lists a merge that brought the record, which a path-limited default log can leave out. A
  // commit that only moved the record unchanged, as archiving the folder does, hands the search to the old path; a merge
  // that brought the record unchanged hands it to the merge's second parent.
  let file = g.prefix + 'approval.json'
  let from = 'HEAD'
  for (let hop = 0; hop < 10; hop++) {
    const log = g.run(['log', '--no-show-signature', '--first-parent', '-n', '100', '--format=%H', from, '--',
      ':(top,literal)' + file])
    if (log.code !== 0) return 'git failed'
    const at = (rev, p = file) => {
      const shown = g.run(['cat-file', 'blob', rev + ':' + p])
      return shown.code === 0 ? recordGates(shown.stdout)?.[gate] : undefined
    }
    let moved = null
    for (const commit of log.stdout.split(/\r?\n/).filter(Boolean)) {
      if (!COMMIT_ID.test(commit) || !sameEntry(at(commit), entry) || sameEntry(at(commit + '^1'), entry)) continue
      const parent = g.run(['rev-parse', '--verify', '--quiet', commit + '^1^{commit}']).code === 0
      if (!parent) {
        // A shallow boundary hides parents its commit object still names; only an object without parents is a root.
        const raw = g.run(['cat-file', 'commit', commit])
        if (raw.code !== 0) return 'git failed'
        if (/^parent /m.test(raw.stdout.split(/\r?\n\r?\n/)[0])) return 'record not committed alone'
      }
      const changed = parent
        ? g.run(['diff', '--name-only', '-z', '--no-renames', '--no-ext-diff', '--ignore-submodules=none', commit + '^1', commit])
        : g.run(['diff-tree', '--no-commit-id', '--name-only', '-r', '-z', '--no-renames', '--ignore-submodules=none', '--root',
          commit])
      if (changed.code !== 0) return 'git failed'
      const names = changed.stdout.split('\0').filter(Boolean)
      if (names.length === 1 && names[0] === file) return null
      if (!parent) return 'record not committed alone'
      // An exact rename of the record into this path: its proof is where it came from.
      const renames = g.run(['diff', '--name-status', '-z', '-M100%', '--no-ext-diff', commit + '^1', commit])
      if (renames.code !== 0) return 'git failed'
      for (const [old, now] of exactRenames(renames.stdout)) {
        if (now === file && sameEntry(at(commit + '^1', old), entry)) moved = { file: old, from: commit + '^1' }
      }
      // A two-parent merge that brought the record unchanged from its second parent: the proof is on that side (#444).
      // An octopus merge, or one whose entry differs from its second parent's, proves nothing.
      if (!moved) {
        const parents = g.run(['rev-list', '--no-walk', '--parents', commit])
        if (parents.code !== 0) return 'git failed'
        if (parents.stdout.trim().split(/\s+/).length === 3 && sameEntry(at(commit + '^2'), entry)) {
          moved = { file, from: commit + '^2' }
        }
      }
      if (!moved) return 'record not committed alone'
      break
    }
    if (!moved) return 'record not committed'
    ;({ file, from } = moved)
  }
  return 'record not committed'
}
// The reason pull request n is not proven merged with the recorded content (rule 6), or null. shortcut: a merge
// commit whose bound file holds U+FFFD is refused, because the runner decodes Git's output as text.
function prProof(env, g, folder, gate, entry, n) {
  const origin = g.run(['remote', 'get-url', 'origin'])
  const slug = origin.code === 0 && GITHUB_ORIGIN.exec(origin.stdout.trim())
  if (!slug) return 'no GitHub origin'
  let fields
  try {
    const vars = env.vars || process.env
    const remote = { root: folder, slug: slug[1], gh: delegationGh(vars, folder), ghconfig: delegationGhConfig(vars, folder) }
    const jq = '[.merged, .merge_commit_sha, .base.repo.full_name] | @tsv'
    fields = delegationGhRun((...call) => env.run(...call), remote, vars,
      ['api', '--hostname', 'github.com', 'repos/' + slug[1] + '/pulls/' + n, '--jq', jq]).trim().split('\t')
  } catch (e) {
    return delegationEscape(delegationReason(e))
  }
  const [merged, sha = '', repo = ''] = fields
  if (repo.toLowerCase() !== slug[1].toLowerCase()) return 'pull request of another repository'
  if (merged !== 'true') return 'pull request not merged'
  if (!COMMIT_ID.test(sha)) return 'no merge commit'
  if (g.run(['cat-file', '-e', sha + '^{commit}']).code !== 0) return 'merge commit not present locally'
  const ancestor = g.run(['merge-base', '--is-ancestor', sha, 'HEAD']).code
  if (ancestor !== 0) return ancestor === 1 ? 'merge commit not an ancestor of HEAD' : 'git failed'
  // The bound files at the merge commit must be the recorded set, each a plain blob within the size limit.
  // A folder moved since then, as archiving does, is read where it was: the folder intent.md came from by an exact
  // rename, for every bound file, so the set at the merge commit is the whole folder's.
  const candidates = GATE_FILES[gate].at(-1)
  const renames = g.run(['diff', '--name-status', '-z', '-M100%', '--no-ext-diff', sha, 'HEAD'])
  if (renames.code !== 0) return 'git failed'
  const prefixThen = folderBefore(renames.stdout, g.prefix)
  const then = Object.fromEntries(candidates.map(name => [name, prefixThen + name]))
  const tree = g.run(['ls-tree', '-l', '-z', '--full-tree', sha, '--', ...candidates.map(name => then[name])])
  if (tree.code !== 0) return 'git failed'
  const found = {}
  for (const line of tree.stdout.split('\0').filter(Boolean)) {
    const m = /^(\d+) (\w+) [0-9a-f]+ +(\d+|-)\t(.*)$/s.exec(line)
    const name = m && candidates.find(n => then[n] === m[4])
    if (name) found[name] = m
  }
  const present = candidates.filter(name => found[name])
  if (!sameList(present, entry.files)) return 'bound files at the merge commit differ from the record'
  for (const name of present) {
    const [, mode, type, size] = found[name]
    if (type !== 'blob' || !['100644', '100755'].includes(mode) || !(Number(size) <= APPROVAL_BYTES)) {
      return name + ' not a plain file within 1 MiB at the merge commit'
    }
  }
  const files = []
  for (const name of entry.files) {
    const blob = g.run(['cat-file', 'blob', sha + ':' + then[name]])
    if (blob.code !== 0) return name + ' missing at the merge commit'
    if (blob.stdout.includes('\uFFFD')) return name + ' not valid UTF-8 at the merge commit'
    files.push([name, blob.stdout])
  }
  return gateDigest(files) === entry.digest ? null : 'content differs at the merge commit'
}
// One gate against the record: { state, digest, text } with text the verdict as printed after the gate name.
function gateVerdict(c, gate) {
  const bound = boundFiles(c.folder, gate)
  // A bound file not written yet leaves the gate missing; one removed after approval makes it stale.
  if (bound.absent) return c.gates[gate] ? { state: 'stale', text: 'stale (' + delegationEscape(bound.why) + ')' }
    : { state: 'missing', text: 'missing' }
  if (bound.why) return { state: 'invalid', text: 'invalid (' + delegationEscape(bound.why) + ')' }
  const digest = gateDigest(bound.files)
  const entry = c.gates[gate]
  if (!entry) return { state: 'missing', digest, text: 'missing ' + digest }
  if (entry.digest !== digest || !sameList(entry.files, bound.names)) return { state: 'stale', digest, text: 'stale ' + digest }
  if (c.git === undefined) c.git = folderGit(c)
  let reason
  if (!c.git) reason = 'no git'
  else if (typeof c.git === 'string') reason = c.git
  else if (entry.source === 'chat') reason = chatProof(c.git, gate, entry, c.record.text)
  else if (c.stageOnly) return { state: 'deferred', digest, text: 'deferred ' + digest + ' (PR proof)' }
  else reason = prProof(c.env, c.git, c.folder, gate, entry, entry.source.slice(4))
  return reason ? { state: 'unverified', digest, text: 'unverified ' + digest + ' (' + reason + ')' }
    : { state: 'approved', digest, text: 'approved ' + digest }
}
function folderContext(env, folder, stageOnly = false) {
  const record = recordRead(folder)
  return { env, folder, record, stageOnly, gates: record.gates || {} }
}
const gateLine = (c, gate) => c.record.why ? { state: 'invalid', text: 'invalid (approval.json: ' + c.record.why + ')' } : gateVerdict(c, gate)

function documentStage(first, git) {
  if (!first) return 'context required (gates approved)'
  const [gate, { state }] = first
  if (state === 'unverified' && git === null) return 'context required (Git-free approval)'
  if (state === 'deferred') return 'context required (PR proof)'
  return (gate === 'intent' ? 'Plan' : 'Design') + ' (' + gate + ' ' + state + ')'
}

const DRAFT_RULE = '. No intent approval is required to draft Design. One user decision covers both approvals after drafting. This query grants no write access.'

function approvalFolder(env, folder, stageOnly) {
  const c = folderContext(env, folder, stageOnly)
  const verdicts = GATE_NAMES.map(gate => [gate, gateLine(c, gate)])
  const first = verdicts.find(([, v]) => v.state !== 'approved')
  const lines = verdicts.map(([gate, v]) => gate + ': ' + v.text)
  lines.push(first ? 'build: hold' : 'build: ready')
  if (!stageOnly) return { code: first ? 1 : 0, out: lines.join('\n') }
  // Missing or stale documents are normal status results. Only approval can check readiness.
  const draft = verdicts.every(([, v]) => v.state === 'missing') && verdicts[0][1].digest
  lines.push('current document stage: ' + documentStage(first, c.git) + (draft ? DRAFT_RULE : ''))
  const complete = verdicts.every(([, v]) => ['approved', 'missing', 'stale'].includes(v.state))
  return { code: complete ? 0 : 1, out: lines.join('\n') }
}

const APPROVE_USAGE = 'usage: devflow-check approve <folder> intent|design <digest> --by <name> [--pr <n>] [--commit]'
function approve(args, env, cwd) {
  const usage = { code: 2, out: APPROVE_USAGE }
  const positional = []
  let by, pr, commit = false
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--by' && by === undefined && i + 1 < args.length) by = args[++i]
    else if (args[i] === '--pr' && pr === undefined && i + 1 < args.length) pr = args[++i]
    else if (args[i] === '--commit' && !commit) commit = true
    else if (args[i].startsWith('--')) return usage
    else positional.push(args[i])
  }
  const [target, gate, digest] = positional
  if (positional.length !== 3 || !GATE_NAMES.includes(gate) || !/^[0-9a-f]{64}$/.test(digest) ||
      !by || !/^[^\x00-\x1f\x7f-\x9f\u2028\u2029]+$/.test(by) || (pr !== undefined && !/^[1-9]\d*$/.test(pr))) return usage
  const folder = path.resolve(cwd, target)
  // Checked before any stat or lock, so a network folder is never touched.
  const local = strictLocalPath(folder)
  if (!local.ok) return { code: 1, out: 'refused: not a local path' }
  if (local.absent) return usage
  try { if (!fs.statSync(folder).isDirectory()) return usage } catch { return usage }
  const lockFile = path.join(folder, 'approval.json.lock')
  let lock
  try { lock = fs.openSync(lockFile, 'wx') } catch (e) {
    return { code: 1, out: 'refused: ' + (e.code === 'EEXIST' ? 'record locked (remove ' + lockFile + ' if no approve runs)' : 'approval.json.lock: ' + (e.code || 'error')) }
  }
  try {
    return approveLocked(env, folder, gate, digest, by, pr, commit)
  } finally {
    fs.closeSync(lock)
    try { fs.unlinkSync(lockFile) } catch {}
  }
}
// The write of approve, with the folder's lock held.
function approveLocked(env, folder, gate, digest, by, pr, commit) {
  const refuse = why => ({ code: 1, out: 'refused: ' + why })
  const c = folderContext(env, folder)
  if (c.record.why) return refuse('approval.json: ' + c.record.why)
  const bound = boundFiles(folder, gate)
  if (bound.why) return refuse(bound.why)
  if (gateDigest(bound.files) !== digest) return refuse('the ' + gate + ' content is not the digest shown')
  if (gate === 'design' && !['approved', 'unverified'].includes(gateVerdict(c, 'intent').state)) {
    return refuse('the intent gate is not approved for the current intent')
  }
  const today = new Date()
  const date = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-')
  const entry = { id: crypto.randomBytes(8).toString('hex'), files: bound.names, digest, date, by, source: pr ? 'PR #' + pr : 'chat' }
  const gates = {}
  for (const name of GATE_NAMES) if (name === gate || c.gates[name]) gates[name] = name === gate ? entry : c.gates[name]
  const record = path.join(folder, 'approval.json')
  const temp = path.join(folder, 'approval.json.' + crypto.randomBytes(8).toString('hex') + '.tmp')
  const text = JSON.stringify({ version: 1, gates }, null, 2) + '\n'
  if (Buffer.byteLength(text, 'utf8') > RECORD_BYTES) return refuse('the record would be larger than 64 KiB')
  writeNewFile(temp, text)
  try {
    // shortcut: a writer other than approve changing the record between this comparison and the rename is not seen,
    // upgrade if another tool writes approval.json.
    const now = recordRead(folder)
    if (now.why || now.text !== c.record.text) {
      fs.unlinkSync(temp)
      return refuse('approval.json changed while approving')
    }
    fs.renameSync(temp, record)
  } catch (e) {
    try { fs.unlinkSync(temp) } catch {}
    return refuse('approval.json could not be written (' + (e.code || 'error') + ')')
  }
  // The commit line is computed first: the gate line then reads the Git state the commit left.
  const committed = commit ? commitRecord(env, folder) : null
  const after = folderContext(env, folder)
  return { code: 0, out: gate + ': ' + gateLine(after, gate).text + (committed ? '\n' + committed : '') }
}

// approve --commit: commits the record alone, and only when nothing else could ride along. Returns the line printed
// after the gate line; a written record exits 0 whatever it says. Contract: docs/specs/checks.md, approve.
const COMMIT_HOOKS = ['pre-commit', 'prepare-commit-msg', 'commit-msg', 'post-commit', 'post-index-change', 'reference-transaction']
const RECORD_SPEC = ':(literal)approval.json'
const commitSkipped = why => 'commit: skipped (' + why + ')'
// The first stderr line of a Git call that exited nonzero, made safe to print.
const gitWhy = r => delegationEscape((r.stderr.split(/\r?\n/).find(Boolean) || 'git exited ' + r.code).slice(0, 200))
function commitRecord(env, folder) {
  const g = folderGit({ env, folder })
  if (!g || typeof g === 'string') return commitSkipped('no git')
  const { run } = g
  const record = g.prefix + 'approval.json'
  const head = run(['symbolic-ref', '-q', 'HEAD'])
  if (head.code === 1) return commitSkipped('detached HEAD')
  const origin = run(['symbolic-ref', '-q', 'refs/remotes/origin/HEAD'])
  if (head.code !== 0 || (origin.code !== 0 && origin.code !== 1)) return commitSkipped('git failed')
  const branch = /^refs\/heads\/(.+)\r?\n$/s.exec(head.stdout)
  const base = origin.code === 0 && /^refs\/remotes\/origin\/(.+)\r?\n$/s.exec(origin.stdout)
  if (!branch) return commitSkipped('git failed')
  if (!base) return commitSkipped('default branch unknown')
  if (branch[1] === base[1]) return commitSkipped('default branch')
  const staged = run(['diff', '--cached', '--name-only', '-z', '--no-renames', '--no-ext-diff', '--ignore-submodules=none', 'HEAD'])
  if (staged.code !== 0) return commitSkipped('git failed')
  if (staged.stdout.split('\0').some(name => name && name !== record)) return commitSkipped('other staged changes')
  const hooks = run(['rev-parse', '--git-path', 'hooks'])
  const configured = run(['config', '--name-only', '--get-regexp', '^hook\\.'])
  if (hooks.code !== 0 || (configured.code !== 0 && configured.code !== 1)) return commitSkipped('git failed')
  const hookDir = path.resolve(folder, hooks.stdout.replace(/\r?\n$/, ''))
  const hookFile = name => { try { fs.lstatSync(path.join(hookDir, name)); return true } catch (e) { return e.code !== 'ENOENT' && e.code !== 'ENOTDIR' } }
  if (configured.code === 0 || COMMIT_HOOKS.some(hookFile)) return commitSkipped('commit hooks')
  const readHead = () => {
    const r = run(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'])
    return r.code === 0 && COMMIT_ID.test(r.stdout.trim()) ? r.stdout.trim() : null
  }
  const before = readHead()
  if (!before) return commitSkipped('git failed')
  const add = run(['add', '--', RECORD_SPEC])
  if (typeof add.code !== 'number') return 'commit: unknown (git add ' + add.code + ')'
  if (add.code !== 0) return 'commit: failed (' + gitWhy(add) + ')'
  const id = delegationEscape(path.basename(folder))
  const commit = run(['commit', '--only', '-m', 'Record devflow approval for ' + id, '--', RECORD_SPEC])
  if (typeof commit.code !== 'number') return 'commit: unknown (git commit ' + commit.code + ')'
  const after = readHead()
  if (!after) return 'commit: unknown (HEAD could not be read)'
  const short = after.slice(0, 12)
  if (after === before) {
    return commit.code === 0 ? 'commit: unknown (HEAD unchanged after a successful commit)' : 'commit: failed (' + gitWhy(commit) + ')'
  }
  // HEAD moved: only a single-parent commit on the recorded HEAD that changed the record alone is the commit asked for.
  const parents = run(['rev-list', '--no-walk', '--parents', after])
  const changed = run(['diff', '--name-only', '-z', '--no-renames', '--no-ext-diff', '--ignore-submodules=none', before, after])
  if (parents.code !== 0 || changed.code !== 0) return 'commit: unknown (the new commit could not be checked)'
  const names = changed.stdout.split('\0').filter(Boolean)
  const ok = commit.code === 0 && parents.stdout.trim() === after + ' ' + before && names.length === 1 && names[0] === record
  return ok ? 'commit: ' + short : 'commit: unexpected ' + short
}

// Resolve only after checking the spelling. Normalizing first can erase a network prefix or a link before "..".
function unsafeSpelling(raw) {
  const parts = raw.split(process.platform === 'win32' ? /[\\/]/ : /\//)
  return isNetwork(raw) || (path.parse(raw).root && !path.isAbsolute(raw)) || parts.includes('..')
}
function approval(files, env, cwd, stageOnly) {
  const usage = { code: 2, out: 'usage: devflow-check stage <folder>' }
  const refused = { code: 1, out: 'refused: not a local path' }
  if (stageOnly) {
    if (files.length !== 1 || !files[0]) return usage
    if (unsafeSpelling(files[0])) return refused
  }
  if (!files.length) return { code: 2, out: 'usage: devflow-check approval <folder> | approval <file>...' }
  if (files.length === 1) {
    const folder = path.resolve(cwd, files[0])
    let directory = false
    const local = strictLocalPath(folder)
    if (stageOnly && !local.ok) return local.why === 'ENOTDIR' ? usage : refused
    if (local.ok && !local.absent) try { directory = fs.statSync(folder).isDirectory() } catch {}
    if (directory) return approvalFolder(env, folder, stageOnly)
    if (stageOnly) return usage
  }
  const results = files.map(file => [file, approvalOf(file)])
  return { code: results.every(([, r]) => r === 'approved') ? 0 : 1, out: results.map(([f, r]) => `${f}: ${r}`).join('\n') }
}

// A link or junction at any existing component of p, which strictLocalPath follows rather than refuses.
function linkOnPath(p) {
  const abs = path.resolve(p)
  let current = path.parse(abs).root
  for (const part of abs.slice(current.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, part)
    try { if (fs.lstatSync(current).isSymbolicLink()) return true } catch (e) { return e.code !== 'ENOENT' }
  }
  return false
}
// archive <folder>: moves docs/changes/<id> to docs/archive/<local date>-<id>, never committing. Contract:
// docs/specs/checks.md, archive. Every refusal comes before anything is created or moved.
const ARCHIVE_USAGE = 'usage: devflow-check archive <folder>'
function archive(args, env, cwd) {
  const usage = { code: 2, out: ARCHIVE_USAGE }
  const refuse = why => ({ code: 1, out: 'refused: ' + why })
  if (args.length !== 1 || !args[0]) return usage
  if (unsafeSpelling(args[0])) return refuse('not a local path')
  const folder = path.resolve(cwd, args[0])
  const local = strictLocalPath(folder)
  if (!local.ok) return local.why === 'ENOTDIR' ? usage : refuse('not a local path')
  if (local.absent) return usage
  const changes = path.dirname(folder)
  const docs = path.dirname(changes)
  const id = path.basename(folder)
  if (path.basename(changes) !== 'changes' || path.basename(docs) !== 'docs' || /^\d{4}-\d{2}-\d{2}-/.test(id)) return usage
  // 'dir' is a plain directory; a link or junction reads as 'link', and null is absent.
  const kind = p => {
    try { const st = fs.lstatSync(p); return st.isSymbolicLink() ? 'link' : st.isDirectory() ? 'dir' : 'other' } catch (e) { return e.code === 'ENOENT' ? null : 'link' }
  }
  const folderKind = kind(folder)
  if (folderKind === 'other') return usage
  const archiveDir = path.join(docs, 'archive')
  const archiveKind = kind(archiveDir)
  // The folder's path holds docs and every component above it; the target's parent is docs/archive or docs.
  if (linkOnPath(folder) || linkOnPath(archiveDir)) return refuse('not a local path')
  if (folderKind !== 'dir' || kind(changes) !== 'dir' || kind(docs) !== 'dir' || (archiveKind && archiveKind !== 'dir')) return refuse('not a local path')
  const today = new Date()
  const date = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-')
  const target = path.join(archiveDir, date + '-' + id)
  const inside = strictLocalPath(target)
  if (!inside.ok) return refuse('not a local path')
  try {
    const parent = fs.realpathSync.native(archiveKind === 'dir' ? archiveDir : docs)
    const root = fs.realpathSync.native(docs)
    if (parent !== root && !delegationContains(root, parent)) return refuse('not a local path')
  } catch { return refuse('not a local path') }
  try { fs.lstatSync(target); return refuse('target exists') } catch (e) { if (e.code !== 'ENOENT') return refuse('target exists') }
  try { fs.lstatSync(path.join(folder, 'approval.json.lock')); return refuse('record locked') } catch (e) { if (e.code !== 'ENOENT') return refuse('record locked') }
  const g = folderGit({ env, folder: docs })
  if (typeof g === 'string') return refuse(g)
  const from = 'changes/' + id
  if (g) {
    const spec = ':(literal)' + from
    const diff = (...rest) => g.run(['diff', '--quiet', '--no-ext-diff', '--ignore-submodules=none', ...rest])
    const checks = [
      diff('--cached', 'HEAD', '--', spec),
      diff('--', spec),
      g.run(['ls-files', '--others', '-z', '--', spec]),
      g.run(['ls-files', '-v', '-z', '--', spec]),
    ]
    const bad = checks.find((r, i) => i < 2 ? r.code !== 0 && r.code !== 1 : r.code !== 0)
    if (bad) return refuse('git failed')
    // ls-files -v tags an assume-unchanged entry in lower case and a skip-worktree one with S: both hide edits from diff.
    const hidden = checks[3].stdout.split('\0').filter(Boolean).some(entry => /^[a-zS]/.test(entry))
    if (checks[0].code === 1 || checks[1].code === 1 || checks[2].stdout || hidden) return refuse('uncommitted changes')
  }
  if (!archiveKind) try { fs.mkdirSync(archiveDir) } catch { return refuse('not a local path') }
  const undo = () => { if (!archiveKind) try { fs.rmdirSync(archiveDir) } catch {} }
  if (g) {
    const moved = g.run(['mv', '--', from, 'archive/' + date + '-' + id])
    if (moved.code !== 0) {
      // A failed or timed-out git mv may still have moved the folder or staged the rename: read the state again.
      const gone = p => { try { fs.lstatSync(p); return false } catch (e) { return e.code === 'ENOENT' } }
      const why = gitWhy(moved)
      if (kind(folder) === 'dir' && gone(target)) { undo(); return refuse('git mv failed (' + why + ')') }
      return { code: 1, out: 'archive: unknown (git mv failed (' + why + ') and the folder or target changed; nothing was undone)' }
    }
  } else {
    try { fs.renameSync(folder, target) } catch (e) { undo(); return refuse('move failed (' + (e.code || 'error') + ')') }
  }
  return { code: 0, out: 'archived: ' + path.relative(cwd, target).split(path.sep).join('/') }
}

// Delegation checks keep the before paths and never ask git to interpret a changed repository afterward.
const DELEGATION_LIMIT = 200000
const delegationKey = (part, p) => part + '\0' + samePathKey(p)
const delegationFail = (reason, accessError) => {
  const error = new Error(reason)
  error.accessError = accessError
  throw error
}
const delegationContains = (parent, p) => {
  const relative = path.relative(parent, p)
  return !relative || relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative)
}
const delegationEscape = s => String(s).replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g, c => {
  const short = { '\b': '\\b', '\t': '\\t', '\n': '\\n', '\f': '\\f', '\r': '\\r' }
  return short[c] || '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')
})
const delegationAccess = s => /^(?:(?:path guard|path inspection): )?(?:EACCES|EPERM)(?: |$)/.test(s || '')
const delegationHint = (e, hint = 'a sandbox that denies reads outside the work tree or network access makes this check unverifiable; run before and after outside the sandbox') =>
  delegationAccess(e.accessError) || delegationAccess(e.code || e.message) || e.message === 'gh request failed' ? `\nhint: ${hint}` : ''
const delegationRemoteHint = "a sandbox that denies network access makes the remote check unverifiable; this delegation stays unverified, and a new before would take the agent's changes as its baseline"
// A file error names its path, so an UNVERIFIED line says what could not be read.
const delegationReason = e => e.code ? (e.path ? `${e.code} ${e.path}` : e.code) : e.message || 'check failed'
const delegationChange = (part, p) => `changed: ${part} ${delegationEscape(
  /[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(p) ? JSON.stringify(p) : p)}`
function delegationLocal(p) {
  const result = strictLocalPath(p)
  if (!result.ok) delegationFail(`path guard: ${result.why}`)
  return result
}

// Resolve one recorded path without following a changed link in after. Components are expanded one at a time.
function delegationResolve(p, previous) {
  if (isNetwork(p) || !path.isAbsolute(p)) delegationFail('config or layout path is not local and absolute')
  if (!previous) delegationLocal(p)
  const parts = s => s.split(process.platform === 'win32' ? /[\\/]/ : /\//).filter(Boolean)
  const inputRoot = path.parse(p).root
  let rest = [inputRoot, ...parts(p.slice(inputRoot.length))]
  let done = ''
  const links = []
  const expected = new Map((previous || []).map(link => [samePathKey(link.path), link.text]))
  while (rest.length) {
    const part = rest.shift()
    if (part === '.') continue
    if (part === '..') { done = path.dirname(done); continue }
    const q = done ? path.join(done, part) : part
    if (done) delegationLocal(done)
    let st
    try { st = fs.lstatSync(q) } catch (e) {
      if (e.code !== 'ENOENT') delegationFail(`path inspection: ${e.code || 'failed'} ${q}`)
      if (previous && links.length !== previous.length) return { changed: q }
      return { path: path.resolve(q, ...rest), links }
    }
    const key = samePathKey(q)
    if (!st.isSymbolicLink()) {
      if (expected.has(key)) return { changed: q }
      if (rest.length && !st.isDirectory()) delegationFail('path component is not a directory')
      done = q
      continue
    }
    let text
    try { text = fs.readlinkSync(q) } catch (e) { delegationFail(`${e.code || e.message || 'check failed'} ${q}`) }
    if (previous && (!expected.has(key) || expected.get(key) !== text)) return { changed: q }
    if (isNetwork(text) || links.length >= MAX_LINKS) delegationFail('network or excessive path links')
    links.push({ path: q, text })
    const targetRoot = path.parse(text).root
    if (targetRoot) {
      const base = path.isAbsolute(text) ? path.resolve(done, targetRoot) : path.resolve(done, targetRoot + '.')
      if (isNetwork(base)) delegationFail('network path link')
      const root = path.parse(base).root
      done = ''
      rest = [root, ...parts(base.slice(root.length)), ...parts(text.slice(targetRoot.length)), ...rest]
    } else {
      rest = [...parts(text), ...rest]
    }
  }
  if (previous && links.length !== previous.length) return { changed: p }
  return { path: path.resolve(done), links }
}

function delegationRead(p) {
  delegationLocal(path.dirname(p))
  let fd
  try {
    const st = fs.lstatSync(p, { bigint: true })
    if (!st.isFile()) delegationFail('expected a plain file')
    delegationLocal(p)
    const { O_RDONLY, O_NONBLOCK = 0, O_NOFOLLOW = 0 } = fs.constants
    fd = fs.openSync(p, O_RDONLY | O_NONBLOCK | O_NOFOLLOW)
    const opened = fs.fstatSync(fd, { bigint: true })
    const same = s => s.isFile() && s.dev === st.dev && s.ino === st.ino && s.size === st.size && s.mode === st.mode
    if (!same(opened) || !same(fs.lstatSync(p, { bigint: true }))) delegationFail('file changed while opening')
    const data = fs.readFileSync(fd)
    if (BigInt(data.length) !== st.size || !same(fs.fstatSync(fd, { bigint: true })) ||
        !same(fs.lstatSync(p, { bigint: true }))) delegationFail('file changed while reading')
    return data
  } finally {
    if (fd !== undefined) fs.closeSync(fd)
  }
}

function delegationPointer(p) {
  delegationLocal(path.dirname(p))
  let st
  try { st = fs.lstatSync(p) } catch (e) {
    if (e.code === 'ENOENT') return { type: 'absent' }
    throw e
  }
  if (st.isSymbolicLink()) return { type: 'link', text: fs.readlinkSync(p) }
  if (st.isFile()) return { type: 'file', text: delegationRead(p).toString('utf8') }
  return { type: st.isDirectory() ? 'directory' : 'other' }
}

function delegationManifestDir(create, supplied) {
  let dir
  if (supplied !== undefined) {
    const absolute = process.platform === 'win32' ? /^[a-z]:[\\/]/i.test(supplied) : path.isAbsolute(supplied)
    if (!absolute || isNetwork(supplied)) delegationFail('state directory is not an absolute local path')
    const resolved = delegationResolve(supplied)
    if (resolved.links.length) delegationFail('state directory path contains a link')
    dir = resolved.path
  } else {
    const base = process.platform === 'win32' ? process.env.LOCALAPPDATA : os.tmpdir()
    if (process.platform === 'win32' && !/^[a-z]:[\\/]/i.test(base || '')) {
      delegationFail('LOCALAPPDATA is not an absolute local path')
    }
    dir = path.join(base, 'devflow-delegation-check')
  }
  const local = delegationLocal(dir)
  if (local.absent && create && supplied === undefined) fs.mkdirSync(dir, { mode: 0o700 })
  delegationLocal(dir)
  const st = fs.lstatSync(dir)
  if (!st.isDirectory() || st.isSymbolicLink()) delegationFail('manifest directory is not a plain directory')
  if (process.platform !== 'win32' && (st.uid !== process.getuid() || (st.mode & 0o077))) {
    delegationFail('manifest directory owner or permissions')
  }
  return supplied === undefined ? dir : fs.realpathSync.native(dir)
}

// Manifests of a before whose after never ran (an abandoned or failed delegation) expire after 7 days (#326). before
// sweeps only the directory it has validated and is about to write to, and removes only plain files that parse as a
// manifest it wrote for that same directory; any other file, whatever its name, stays.
const MANIFEST_NAME = /^[0-9a-f]{16}\.json$/
// Marks the manifests before writes, so the sweep never mistakes other JSON for one; older manifests lack it and stay.
const MANIFEST_WRITER = 'devflow-check delegation-check before'
const MANIFEST_DAYS = 7
const MANIFEST_BYTES = 64 * 1024 * 1024
// How before reads an origin URL that is not a GitHub slug (#444). Git's <transport>::<address> helper form is refused
// first, as Git detects it first. A local path or file:// URL has no network host. A plain
// scheme://[user@]host[:port][/path] or scp-like [user@]host:path, whose user and host hold no escape, query or
// backslash and whose path holds no %, @, bracket or backslash, is read the same way by Git, curl, URL parsers and
// ssh, so its host decides. Any other form could be read as another host, GitHub included, so it is refused.
// Git's own test (connect.c url_is_local_not_ssh): no colon, a slash before the first colon, or a drive letter.
const localOrigin = url => /^file:\/\//i.test(url) || !url.includes(':') || /^[a-z]:/i.test(url) ||
  url.includes('/') && url.indexOf('/') < url.indexOf(':')
const PLAIN_ORIGIN = /^(?:(?:https?|ssh|git|git\+ssh|ssh\+git):\/\/(?:[\w.~:-]+@)?([a-z0-9.-]+|\[[0-9a-f:.]+\])(?::\d+)?(?:\/[^\s[\]@\\%]*)?|(?:[\w.~-]+@)?([a-z0-9.-]{2,}):(?!\/\/|:)[^\s[\]@\\%]*)$/i
function originKind(url) {
  if (/^[a-z][a-z0-9+.-]*::/i.test(url)) return 'unsupported'
  if (localOrigin(url)) return 'local'
  const m = PLAIN_ORIGIN.exec(url)
  if (!m) return 'unsupported'
  const host = (m[1] || m[2]).toLowerCase().replace(/\.$/, '')
  return host === 'github.com' || host.endsWith('.github.com') ? 'github' : 'other'
}
// The remote part of a before run without a GitHub origin: no gh runs, and after reports it not applicable (#444).
const localOnly = remote => !!remote && typeof remote === 'object' && JSON.stringify(remote) === JSON.stringify({ notApplicable: 'no GitHub origin' })
function delegationManifest(value, stateDir) {
  const strings = (...xs) => xs.every(x => typeof x === 'string')
  const object = x => !!x && typeof x === 'object' && !Array.isArray(x)
  const arrays = (...xs) => xs.every(Array.isArray)
  // The whole shape before writes, so a record that only resembles a manifest stays.
  const remote = value?.remote
  const githubRemote = strings(remote?.slug, remote?.since, remote?.gh?.path) && remote.gh.hash !== undefined &&
    object(remote.ghconfig) && arrays(remote.ghconfig.chains, remote.ghconfig.roots) && remote.ghconfig.entries !== undefined &&
    object(remote.baseline) && Object.keys(remote.baseline).length > 0 && Object.values(remote.baseline).every(Array.isArray)
  return object(value) && value.version === 1 && value.writer === MANIFEST_WRITER && strings(value.root, value.caller?.path) &&
    arrays(value.caller.links, value.roots, value.rootChains, value.configs, value.entries) &&
    value.rootChains.length === value.roots.length && (githubRemote || localOnly(remote)) &&
    value.stateDir === stateDir
}
function delegationSweep(dir, stateDir) {
  const oldest = Date.now() - MANIFEST_DAYS * 86400000
  let names
  try { names = fs.readdirSync(dir) } catch { return }
  for (const name of names.filter(n => MANIFEST_NAME.test(n))) {
    const file = path.join(dir, name)
    try {
      const st = fs.lstatSync(file)
      if (!st.isFile() || st.mtimeMs >= oldest || st.size > MANIFEST_BYTES) continue
      if (delegationManifest(JSON.parse(delegationRead(file).toString('utf8')), stateDir)) fs.unlinkSync(file)
    } catch {}
  }
}

function delegationSnapshot(roots, configs, after = false, blocked = []) {
  const entries = new Map()
  const objects = new Set(roots.filter(r => r.part === 'git').map(r => samePathKey(path.join(r.path, 'objects'))))
  const common = roots.filter(r => r.part === 'git').at(-1)
  const commonHooks = common && path.join(common.path, 'hooks')
  function visit(part, p, treeRoot) {
    if (blocked.some(parent => delegationContains(parent, p))) return
    const key = delegationKey(part, p)
    if (entries.has(key)) return
    if (entries.size >= DELEGATION_LIMIT) delegationFail('entry limit exceeded')
    if (after && part !== 'config') delegationLocal(path.dirname(p))
    else delegationLocal(p)
    let st
    try { st = fs.lstatSync(p) } catch (e) {
      if (e.code === 'ENOENT') { entries.set(key, { part, path: p, type: 'absent' }); return }
      throw e
    }
    let entry = { part, path: p }
    if (st.isSymbolicLink()) {
      if (!after && (part === 'hooks' || part === 'git' && commonHooks && delegationContains(commonHooks, p))) {
        delegationFail('hooks contain a link')
      }
      const text = fs.readlinkSync(p)
      if (isNetwork(text)) delegationFail('network path link')
      entry = { ...entry, type: 'link', text }
    }
    else if (st.isFile()) {
      delegationLocal(p)
      const result = hashFileInfo(p)
      if (!result.hash) delegationFail('file could not be safely hashed', result.error)
      entry = { ...entry, type: 'file', ...result.hash }
    } else {
      delegationLocal(p)
      entry.type = st.isDirectory() ? 'directory' : 'other'
    }
    entries.set(key, entry)
    if (entry.type !== 'directory' || part === 'config') return
    for (const name of fs.readdirSync(p)) {
      if (part === 'tree' && samePathKey(p) === samePathKey(treeRoot) && caseKey(name) === '.git') continue
      if (part === 'git' && objects.has(samePathKey(p)) && caseKey(name) !== 'info') continue
      visit(part, path.join(p, name), treeRoot)
    }
  }
  for (const root of roots) visit(root.part, root.path, root.path)
  for (const config of configs) {
    for (const link of config.links) visit('config', link.path)
    visit('config', config.final)
  }
  return [...entries.values()]
}

function delegationChanges(before, after) {
  const old = new Map(before.map(e => [delegationKey(e.part, e.path), e]))
  const now = new Map(after.map(e => [delegationKey(e.part, e.path), e]))
  const changes = []
  for (const [key, entry] of old) {
    if (!now.has(key) || JSON.stringify(entry) !== JSON.stringify(now.get(key))) changes.push(entry)
  }
  for (const entry of after) if (!old.has(delegationKey(entry.part, entry.path))) changes.push(entry)
  return changes.map(e => delegationChange(e.part, e.path))
}

const delegationVar = (vars, name) => {
  const key = Object.keys(vars).find(k => process.platform === 'win32' ? k.toUpperCase() === name : k === name)
  return key === undefined ? undefined : vars[key]
}

function delegationGh(vars, cwd) {
  const dirs = (delegationVar(vars, 'PATH') || '').split(path.delimiter)
  const extensions = process.platform === 'win32' ? (delegationVar(vars, 'PATHEXT') || '.COM;.EXE;.BAT;.CMD').split(';') : ['']
  let accessError
  for (const dir of dirs) {
    if (!path.isAbsolute(dir) || isNetwork(dir)) continue
    for (const ext of extensions) {
      const candidate = path.resolve(cwd, dir, 'gh' + ext)
      const local = strictLocalPath(candidate)
      if (!local.ok || local.absent) {
        if (delegationAccess(local.why)) accessError = local.why
        continue
      }
      try {
        // A link to a local executable (Homebrew's bin/gh, say) is resolved once here: its final file is what runs and
        // what after hashes again, so retargeting the link later cannot change the program (#326).
        const st = fs.lstatSync(candidate)
        const target = st.isSymbolicLink() ? delegationResolve(candidate).path : candidate
        if ((target === candidate ? st : fs.lstatSync(target)).isFile()) {
          const result = hashFileInfo(target)
          if (result.hash) return { path: target, hash: result.hash }
          if (delegationAccess(result.error)) accessError = result.error
        }
      } catch (e) {
        if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw e
      }
    }
  }
  delegationFail('gh not found', accessError)
}

function delegationGhConfig(vars, cwd) {
  let dir = delegationVar(vars, 'GH_CONFIG_DIR')
  if (!dir) {
    const xdg = delegationVar(vars, 'XDG_CONFIG_HOME')
    if (xdg) dir = path.join(xdg, 'gh')
    else if (process.platform === 'win32') {
      const appdata = delegationVar(vars, 'APPDATA')
      if (!appdata) delegationFail('ghconfig directory unavailable')
      dir = path.join(appdata, 'GitHub CLI')
    } else dir = path.join(delegationVar(vars, 'HOME') || os.homedir(), '.config', 'gh')
  }
  if (isNetwork(dir)) delegationFail('ghconfig path is not local')
  dir = path.resolve(cwd, dir)
  const roots = []
  const chains = []
  const entries = new Map()
  const paths = new Set()
  const add = p => {
    const key = samePathKey(p)
    if (!paths.has(key)) { paths.add(key); roots.push({ part: 'ghconfig', path: p }) }
  }
  add(dir)
  for (let i = 0; i < roots.length; i++) {
    const p = roots[i].path
    const resolved = delegationResolve(p)
    chains.push({ path: p, final: resolved.path, links: resolved.links })
    if (differs(p, resolved.path)) add(resolved.path)
    for (const entry of delegationSnapshot([roots[i]], [])) {
      entries.set(delegationKey(entry.part, entry.path), entry)
      if (entries.size > DELEGATION_LIMIT) delegationFail('entry limit exceeded')
      if (entry.type === 'other') delegationFail('ghconfig contains a special file')
      if (entry.type === 'link') add(entry.path)
    }
  }
  return { path: dir, roots, chains, entries: [...entries.values()] }
}

function delegationGhRun(run, remote, vars, args) {
  const childVars = { ...vars }
  for (const key of Object.keys(childVars)) if (key.toUpperCase() === 'GH_CONFIG_DIR') delete childVars[key]
  childVars.GH_CONFIG_DIR = remote.ghconfig.path
  const result = run(remote.gh.path, args, { cwd: remote.root, env: childVars, timeout: GH_TIMEOUT_MS })
  if (result.code !== 0) delegationFail('gh request failed')
  return result.stdout
}

function delegationRemoteRecords(run, remote, vars) {
  const queries = [
    ['heads', `repos/${remote.slug}/git/matching-refs/heads`, '.[] | [.ref, .object.sha] | @tsv'],
    ['tags', `repos/${remote.slug}/git/matching-refs/tags`, '.[] | [.ref, .object.sha] | @tsv'],
    ['issues', `repos/${remote.slug}/issues?state=all&since=${remote.since}&per_page=100`, '.[] | [.number, .updated_at, .user.login] | @tsv'],
    ['issueComments', `repos/${remote.slug}/issues/comments?since=${remote.since}&per_page=100`, '.[] | [.id, .updated_at, .user.login] | @tsv'],
    ['pullComments', `repos/${remote.slug}/pulls/comments?since=${remote.since}&per_page=100`, '.[] | [.id, .updated_at, .user.login] | @tsv'],
  ]
  const records = {}
  for (const [kind, endpoint, jq] of queries) {
    const output = delegationGhRun(run, remote, vars, ['api', '--hostname', 'github.com', '--paginate', endpoint, '--jq', jq])
    const rows = output === '' ? [] : output.replace(/\r?\n$/, '').split(/\r?\n/)
    const ids = new Set()
    records[kind] = rows.map(row => {
      const fields = row.split('\t')
      const refs = kind === 'heads' || kind === 'tags'
      if (refs) {
        const prefix = kind === 'heads' ? 'refs/heads/' : 'refs/tags/'
        if (fields.length !== 2 || !fields[0].startsWith(prefix) || fields[0].length === prefix.length ||
            /\s/.test(fields[0]) || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i.test(fields[1])) delegationFail(`invalid ${kind} response`)
      } else {
        const date = fields[1] && /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,3}))?Z$/.exec(fields[1])
        const time = date && Date.parse(fields[1])
        const normalized = date && `${date[1]}.${(date[2] || '').padEnd(3, '0')}Z`
        if (fields.length !== 3 || !/^[1-9]\d*$/.test(fields[0]) || !date || !Number.isFinite(time) ||
            new Date(time).toISOString() !== normalized || !/^[\w.\-[\]]+$/.test(fields[2])) delegationFail(`invalid ${kind} response`)
      }
      if (ids.has(fields[0])) delegationFail(`duplicate ${kind} response`)
      ids.add(fields[0])
      return fields
    })
  }
  return records
}

function delegationRemoteBefore(run, vars, root, slug) {
  const gh = delegationGh(vars, root)
  const ghconfig = delegationGhConfig(vars, root)
  const remote = { root, slug, gh, ghconfig }
  const response = delegationGhRun(run, remote, vars, ['api', '-i', '--hostname', 'github.com', 'rate_limit'])
  const header = /^date:[ \t]*([^\r\n]+)\r?$/im.exec(response)
  const time = header && Date.parse(header[1])
  if (!Number.isFinite(time)) delegationFail('invalid server Date')
  remote.since = new Date(time - 10 * 60 * 1000).toISOString()
  remote.baseline = delegationRemoteRecords(run, remote, vars)
  return remote
}

function delegationRemoteAfter(run, manifest, vars) {
  const remote = manifest.remote
  try {
    for (const chain of remote.ghconfig.chains) {
      const resolved = delegationResolve(chain.path, chain.links)
      if (resolved.changed || differs(resolved.path, chain.final)) {
        return { lines: ['remote: unverified ghconfig changed'], status: 'UNVERIFIED remote' }
      }
    }
    if (delegationChanges(remote.ghconfig.entries,
      delegationSnapshot(remote.ghconfig.roots, [], true)).length) {
      return { lines: ['remote: unverified ghconfig changed'], status: 'UNVERIFIED remote' }
    }
  } catch (e) {
    return { lines: ['remote: unverified ghconfig changed'], status: 'UNVERIFIED remote', hint: delegationHint(e, delegationRemoteHint) }
  }
  const gh = hashFileInfo(remote.gh.path)
  if (JSON.stringify(gh.hash) !== JSON.stringify(remote.gh.hash)) {
    return { lines: ['remote: unverified gh changed'], status: 'UNVERIFIED remote',
      hint: delegationHint({ accessError: gh.error }, delegationRemoteHint) }
  }
  try {
    const current = delegationRemoteRecords(run, remote, vars)
    const changed = []
    for (const kind of Object.keys(current)) {
      const old = new Map(remote.baseline[kind].map(row => [row[0], row[1]]))
      const now = new Map(current[kind].map(row => [row[0], row[1]]))
      const ids = [...now].filter(([id, value]) => !old.has(id) || old.get(id) !== value).map(([id]) => id)
      // A baseline record is updated since the baseline time, so an id missing now was deleted or moved (#326).
      for (const id of old.keys()) if (!now.has(id)) ids.push(id)
      if (ids.length) changed.push(`remote: changed ${kind} ${ids.sort().join(', ')}`)
    }
    return changed.length ? { lines: changed, status: 'REMOTE_CHANGE' } : { lines: ['remote: unchanged'], status: 'UNCHANGED' }
  } catch (e) {
    return { lines: [`remote: unverified ${delegationEscape(delegationReason(e))}`],
      status: 'UNVERIFIED remote', hint: delegationHint(e, delegationRemoteHint) }
  }
}

function delegationBefore(env, cwd, supplied) {
  try {
    delegationLocal(cwd)
    const stateDir = supplied === undefined ? undefined : delegationManifestDir(false, supplied)
    const caller = { path: path.resolve(cwd), links: delegationResolve(path.resolve(cwd)).links }
    const hooksLink = link => !caller.links.some(known => !differs(known.path, link.path) && known.text === link.text)
    const vars = { ...(env.vars || process.env) }
    for (const key of Object.keys(vars)) if (key.toUpperCase() === 'GIT_CONFIG') delete vars[key]
    const safeEnv = { vars, run(cmd, args, opts = {}) {
      return env.run(cmd, ['--no-pager', '--no-lazy-fetch', ...args], { ...opts, env: vars })
    } }
    const git = (at, ...args) => {
      const r = safeEnv.run('git', args, { cwd: at })
      // --no-lazy-fetch arrived in Git 2.45; older Git rejects it as an unknown option.
      if (r.code !== 0) delegationFail(/no-lazy-fetch/.test(r.stderr) ? 'git discovery failed: Git 2.45 or later required' : 'git discovery failed')
      return r.stdout
    }
    const root = git(cwd, 'rev-parse', '--show-toplevel').trim()
    if (!root || isNetwork(root)) delegationFail('work tree is not local')
    delegationLocal(root)
    const dotgit = path.join(root, '.git')
    const dot = delegationPointer(dotgit)
    if (dot.type === 'file') {
      const match = /^gitdir:\s*(.+)\s*$/im.exec(dot.text)
      if (!match || isNetwork(match[1])) delegationFail('invalid or network .git pointer')
      delegationLocal(path.isAbsolute(match[1]) ? match[1] : root + path.sep + match[1])
    }
    const layout = git(root, 'rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir', '--git-path', 'hooks').trim().split(/\r?\n/)
    if (layout.length !== 3 || layout.some(p => !p || isNetwork(p) || !path.isAbsolute(p))) delegationFail('invalid or network git layout')
    const [own, common, hooks] = layout.map(p => path.resolve(p))
    for (const p of [own, common, hooks]) delegationLocal(p)
    const hooksPath = delegationResolve(hooks)
    if (hooksPath.links.some(hooksLink)) delegationFail('hooks path contains a link')
    const commondir = path.join(own, 'commondir')
    const pointerChain = delegationResolve(path.dirname(commondir))
    const commonPointer = delegationPointer(commondir)
    if (commonPointer.type === 'file') {
      const text = commonPointer.text.trim()
      if (isNetwork(text)) delegationFail('network commondir pointer')
      delegationLocal(path.isAbsolute(text) ? text : own + path.sep + text)
    }
    for (const p of [path.join(own, 'gitdir'), path.join(common, 'HEAD')]) delegationLocal(p)
    const roots = [{ part: 'git', path: own }, { part: 'git', path: common },
      { part: 'hooks', path: hooks }, { part: 'tree', path: root }]
    if (stateDir) {
      const overlaps = p => delegationContains(p, stateDir) || delegationContains(stateDir, p)
      // A linked worktree's primary checkout stays protected although its work records are no longer watched; the proof is
      // provenMain's: common is a .git folder, own sits right under its worktrees, and own's gitdir points back here.
      const primary = []
      const base = path.basename(common)
      if ((process.platform === 'win32' ? base.toLowerCase() : base) === '.git' &&
          !differs(path.dirname(own), path.join(common, 'worktrees'))) {
        // As provenMain reads it: at most 4 KiB of a regular file; anything else proves nothing.
        let target = ''
        try {
          target = boundedRead(path.join(own, 'gitdir'), 4096).trim()
        } catch (e) {
          if (!e.why && e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw e
        }
        if (target && !isNetwork(target) && !differs(path.resolve(own, target), path.join(root, '.git'))) {
          primary.push(path.dirname(common))
        }
      }
      const protectedPaths = [...new Set([...roots.map(entry => entry.path), ...primary])]
      if (protectedPaths.some(p => overlaps(p) || !delegationLocal(p).absent && overlaps(fs.realpathSync.native(p)))) {
        delegationFail('state directory overlaps the work tree or Git state')
      }
    }

    const configs = []
    let configuredHooks
    const configKeys = new Set()
    const addConfig = p => {
      if (!p || isNetwork(p) || !path.isAbsolute(p)) delegationFail('invalid or network config path')
      const resolved = delegationResolve(p)
      const key = caseKey(p)
      if (!configKeys.has(key)) {
        configKeys.add(key)
        configs.push({ path: p, final: resolved.path, links: resolved.links })
      }
    }
    const absolute = (base, p) => {
      if (isNetwork(p)) delegationFail('network config path')
      return path.isAbsolute(p) ? p : base + path.sep + p
    }
    const raw = git(root, 'config', '--list', '--show-origin', '-z').split('\0')
    if (raw.at(-1) === '') raw.pop()
    if (raw.length % 2) delegationFail('invalid config discovery')
    for (let i = 0; i < raw.length; i += 2) {
      const origin = raw[i]
      const entry = raw[i + 1]
      const split = entry.indexOf('\n')
      const key = (split < 0 ? entry : entry.slice(0, split)).toLowerCase()
      const value = split < 0 ? '' : entry.slice(split + 1)
      const source = origin.startsWith('file:') ? absolute(root, origin.slice(5)) : null
      if (source) addConfig(source)
      if (key === 'core.hookspath') configuredHooks = value
      if (!/^include(?:if\..+)?\.path$/.test(key)) continue
      let target = value
      if (isNetwork(target) || target.startsWith('%(prefix)/') || /^~[^/\\]/.test(target)) delegationFail('unsupported config include')
      if (/^~[\\/]/.test(target)) target = absolute(vars.HOME || os.homedir(), target.slice(2))
      else if (!path.isAbsolute(target)) {
        if (!source) delegationFail('relative config include without a file origin')
        target = absolute(path.dirname(source), target)
      }
      addConfig(target)
    }
    let declaredHooks = configuredHooks === undefined ? path.join(common, 'hooks') : configuredHooks
    if (!declaredHooks || isNetwork(declaredHooks) || /^~[^/\\]/.test(declaredHooks)) delegationFail('invalid hooks path')
    if (/^~[\\/]/.test(declaredHooks)) declaredHooks = absolute(vars.HOME || os.homedir(), declaredHooks.slice(2))
    else declaredHooks = absolute(root, declaredHooks)
    if (delegationResolve(declaredHooks).links.some(hooksLink)) delegationFail('hooks path contains a link')
    for (const name of ['GIT_CONFIG_SYSTEM', 'GIT_CONFIG_GLOBAL']) {
      const r = safeEnv.run('git', ['var', name], { cwd: root })
      if (r.code !== 0) {
        if (name === 'GIT_CONFIG_SYSTEM' && /^(?:1|true|yes|on)$/i.test(vars.GIT_CONFIG_NOSYSTEM || '')) continue
        delegationFail('git config path discovery failed')
      }
      for (const p of r.stdout.split(/\r?\n/).filter(Boolean)) addConfig(absolute(root, p))
    }
    const rootChains = roots.map(r => ({ ...r, links: delegationResolve(r.path).links }))
    const entries = delegationSnapshot(roots, configs)
    let remote
    try {
      const origin = safeEnv.run('git', ['remote', 'get-url', 'origin'], { cwd: root })
      // Only Git's no-such-remote answer (exit 2) or a non-GitHub URL makes the check local-only (#444).
      if (origin.code !== 0 && origin.code !== 2) delegationFail('origin unreadable')
      const url = origin.code === 0 ? origin.stdout.trim() : null
      if (url === '') delegationFail('origin unreadable')
      const slug = url !== null && GITHUB_ORIGIN.exec(url)
      const kind = slug || url === null ? null : originKind(url)
      if (kind === 'github') delegationFail('unsupported GitHub origin')
      if (kind === 'unsupported') delegationFail('unsupported origin URL')
      remote = slug ? delegationRemoteBefore((...args) => env.run(...args), env.vars || process.env, root, slug[1])
        : { notApplicable: 'no GitHub origin' }
    } catch (e) {
      return { code: 0, out: `UNVERIFIED remote ${delegationEscape(delegationReason(e))}${delegationHint(e)}` }
    }
    // Git may return a different spelling; retain the caller's path and its links as well.
    const manifest = { version: 1, writer: MANIFEST_WRITER, root, caller, dotgit, dot, commondir, commonPointer, stateDir,
      pointerChain, rootChains, roots, configs, entries, remote }
    const bytes = Buffer.from(JSON.stringify(manifest))
    const id = crypto.randomBytes(8).toString('hex')
    const dir = stateDir || delegationManifestDir(true)
    delegationSweep(dir, stateDir)
    const file = path.join(dir, id + '.json')
    delegationLocal(file)
    writeNewFile(file, bytes, 0o600)
    return { code: 0, out: `token ${id}.${crypto.createHash('sha256').update(bytes).digest('hex')}\n` +
      'limits: host code, same-user races, mapped drives, inherited Windows ACL, and changes outside recorded paths' }
  } catch (e) {
    return { code: 0, out: `UNVERIFIED local ${delegationEscape(delegationReason(e))}${delegationHint(e)}` }
  }
}

function delegationAfter(cwd, token, remoteRun, supplied, vars = process.env) {
  let file
  let manifest
  try {
    if (isNetwork(cwd)) delegationFail('path guard: network path')
    if (!/^[0-9a-f]{16}\.[0-9a-f]{64}$/.test(token)) delegationFail('invalid token')
    const dir = delegationManifestDir(false, supplied)
    file = path.join(dir, token.slice(0, 16) + '.json')
    const bytes = delegationRead(file)
    if (crypto.createHash('sha256').update(bytes).digest('hex') !== token.slice(17)) delegationFail('manifest digest mismatch')
    manifest = JSON.parse(bytes.toString('utf8'))
    if (manifest.stateDir !== undefined || supplied !== undefined) {
      if (typeof manifest.stateDir !== 'string' || supplied === undefined || differs(manifest.stateDir, dir)) {
        delegationFail('manifest belongs to another state directory')
      }
    }
    const within = base => typeof base === 'string' &&
      (!differs(base, cwd) || samePathKey(path.resolve(cwd)).startsWith(samePathKey(base) + path.sep))
    if (manifest.version !== 1 || !manifest.caller || !Array.isArray(manifest.caller.links) ||
        !within(manifest.root) && !within(manifest.caller.path)) {
      delegationFail('manifest belongs to another work tree')
    }
    const finish = changes => {
      const blocked = changes.some(change => /^changed: (?:git|config|hooks) /.test(change))
      const remote = localOnly(manifest.remote) ? { lines: ['remote: not applicable (no GitHub origin)'], status: 'UNCHANGED' }
        : blocked ? { lines: ['remote: skipped (local change)'], status: 'LOCAL_CHANGE' }
          : delegationRemoteAfter(remoteRun, manifest, vars)
      delegationLocal(file)
      fs.unlinkSync(file)
      return { code: 0, out: [changes.length ? 'local: changed' : 'local: unchanged', ...changes,
        ...remote.lines].join('\n') + (remote.hint || '') + '\n' + (changes.length ? 'LOCAL_CHANGE' : remote.status) }
    }
    const changes = new Set()
    const blocked = []
    const obstruction = p => blocked.find(parent => delegationContains(parent, p))
    const changed = (part, p) => { changes.add(delegationChange(part, p)); blocked.push(p) }
    const roots = []
    const checkRoot = root => {
      const parent = obstruction(root.path)
      if (parent) { changes.add(delegationChange(root.part, parent)); return parent }
      const resolved = delegationResolve(root.path, root.links)
      if (resolved.changed) { changed(root.part, resolved.changed); return resolved.changed }
      else roots.push(root)
    }
    const tree = manifest.rootChains.find(root => root.part === 'tree')
    const callerChange = delegationResolve(manifest.caller.path, manifest.caller.links).changed
    if (callerChange) changed('tree', callerChange)
    let treeChange = callerChange || tree && checkRoot(tree)
    if (!treeChange) {
      const base = within(manifest.caller.path) ? manifest.caller : tree
      treeChange = delegationResolve(path.resolve(cwd), base.links).changed
      if (treeChange) changed('tree', treeChange)
      else {
        // A directory inside the recorded path can be the root of a different checkout.
        for (let at = path.resolve(cwd); differs(at, base.path); at = path.dirname(at)) {
          if (!delegationLocal(path.join(at, '.git')).absent) delegationFail('manifest belongs to another work tree')
        }
      }
    }
    if (treeChange) changes.add(delegationChange('git', treeChange))
    if (!treeChange && !obstruction(manifest.dotgit) && JSON.stringify(delegationPointer(manifest.dotgit)) !== JSON.stringify(manifest.dot)) {
      changed('git', manifest.dotgit)
    }
    if (!obstruction(manifest.commondir)) {
      const pointerChain = delegationResolve(path.dirname(manifest.commondir), manifest.pointerChain.links)
      if (pointerChain.changed) changed('git', pointerChain.changed)
      else if (JSON.stringify(delegationPointer(manifest.commondir)) !== JSON.stringify(manifest.commonPointer)) {
        changed('git', manifest.commondir)
      }
    }
    for (const root of manifest.rootChains) if (root !== tree) checkRoot(root)
    const configs = []
    for (const config of manifest.configs) {
      const parent = [config.path, config.final, ...config.links.map(link => link.path)].map(obstruction).find(Boolean)
      if (parent) { changes.add(delegationChange('config', parent)); continue }
      const resolved = delegationResolve(config.path, config.links)
      if (resolved.changed) changed('config', resolved.changed)
      else if (differs(resolved.path, config.final)) changed('config', config.path)
      else configs.push(config)
    }
    const safeRoots = roots.filter(root => !obstruction(root.path))
    const safeConfigs = configs.filter(config => ![config.path, config.final, ...config.links.map(link => link.path)].some(obstruction))
    const configKeys = new Set(safeConfigs.flatMap(config => [config.final, ...config.links.map(link => link.path)]
      .map(p => delegationKey('config', p))))
    const previous = manifest.entries.filter(entry => !obstruction(entry.path) && (entry.part === 'config'
      ? configKeys.has(delegationKey('config', entry.path))
      : safeRoots.some(root => root.part === entry.part && delegationContains(root.path, entry.path))))
    for (const change of delegationChanges(previous, delegationSnapshot(safeRoots, safeConfigs, true, blocked))) changes.add(change)
    return finish([...changes])
  } catch (e) {
    const missingManifest = !manifest && e.code === 'ENOENT'
    const reason = missingManifest ? 'verification manifest unavailable in this execution environment' : delegationReason(e)
    const hint = missingManifest
      ? '\nhint: retry after with this token in the same approved execution environment as before. If the manifest is unavailable there, keep this delegation unverified; never run a new before for it.'
      : delegationHint(e, 'a sandbox that denies reads outside the work tree or network access makes this check unverifiable; run after again with this token outside the sandbox, never a new before for this delegation')
    return { code: 0, out: `local: unverified ${delegationEscape(reason)}\nremote: skipped (local unverified)${hint}\nUNVERIFIED local` }
  }
}
function mergeImpact(env, cwd, [base, candidate, ...protectedHeads]) {
  const shas = [...new Set([base, candidate, ...protectedHeads])]
  if (!protectedHeads.length || shas.some(sha => !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sha))) {
    return { code: 2, out: 'usage: devflow-check merge-impact <base-sha> <candidate-sha> <protected-sha> [...]' }
  }
  const report = (status, detail) => ({ code: status === 'hold' ? 1 : 0,
    out: JSON.stringify({ status, base, candidate, ...detail }) })
  const vars = Object.fromEntries(Object.entries(env.vars || {}).filter(([key]) => !/^GIT_/i.test(key)))
  // Classify the original local commit graph without replacement history or on-demand fetches.
  Object.assign(vars, { GIT_NO_REPLACE_OBJECTS: '1', GIT_GRAFT_FILE: os.devNull, GIT_NO_LAZY_FETCH: '1',
    GIT_ALLOW_PROTOCOL: '', GIT_OPTIONAL_LOCKS: '0' })
  const git = (args, input) => env.run('git', ['-c', 'core.commitGraph=false', ...args], { cwd, env: vars, input, requireExit: true })
  const shallow = git(['rev-parse', '--is-shallow-repository'])
  if (shallow.code !== 0 || shallow.stdout.trim() !== 'false') return report('hold', { reason: 'complete Git history required' })
  const objects = git(['cat-file', '--batch-check=%(objectname) %(objecttype)'], shas.join('\n') + '\n')
  if (objects.code !== 0 || objects.stdout.trim().replace(/\r\n/g, '\n') !== shas.map(sha => `${sha} commit`).join('\n')) {
    return report('hold', { reason: 'all inputs must be exact locally available commit IDs' })
  }
  if (git(['rev-list', '--quiet', ...shas, '--']).code !== 0) return report('hold', { reason: 'Git commit graph could not be verified' })

  const protectedCommits = []
  for (const sha of new Set(protectedHeads)) {
    const inBase = git(['merge-base', '--is-ancestor', sha, base]).code
    const inCandidate = inBase === 1 ? git(['merge-base', '--is-ancestor', sha, candidate]).code : 1
    if (![0, 1].includes(inBase) || ![0, 1].includes(inCandidate)) {
      return report('hold', { reason: 'Git commit ancestry could not be verified' })
    }
    let impact = inBase === 0 ? 'already-present' : inCandidate === 0 ? 'included' : 'separate'
    if (impact === 'separate') {
      // Every shared commit is reachable from at least one common merge base.
      const common = git(['merge-base', '--all', candidate, sha])
      const ancestors = common.stdout?.trim()
      if (!(common.code === 1 && !ancestors)) {
        if (common.code !== 0 || !ancestors || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})(?:\r?\n(?:[0-9a-f]{40}|[0-9a-f]{64}))*$/.test(ancestors)) {
          return report('hold', { reason: 'Git commit ancestry could not be verified' })
        }
        const shared = ancestors.split(/\r?\n/).map(commit => git(['merge-base', '--is-ancestor', commit, base]).code)
        if (shared.some(code => code !== 0 && code !== 1)) {
          return report('hold', { reason: 'Git commit ancestry could not be verified' })
        }
        if (shared.includes(1)) impact = 'overlap'
      }
    }
    protectedCommits.push({ sha, impact })
  }
  return protectedCommits.some(({ impact }) => impact === 'included' || impact === 'overlap')
    ? report('hold', { reason: 'candidate includes protected commits absent from base', protectedCommits })
    : report('ready', { protectedCommits })
}

const USAGE = `usage: devflow-check <command>
  stage <folder>              local document stage and gate evidence, deferring PR proof
  approval <folder>           each gate of a change folder: approved, missing, stale, unverified or invalid,
                              then build: ready or hold
  approve <folder> intent|design <digest> --by <name> [--pr <n>] [--commit]
                              record a gate the user approved, for the digest approval showed;
                              --commit also commits the record alone when that is safe
  archive <folder>            move docs/changes/<id> to docs/archive/<date>-<id> without committing
  approval <file>...          each archived document's Status: approved, draft, stale or invalid
  delegation-check before | delegation-check after <token>
                              compare delegation changes; after runs no git
                              both accept --state-dir <absolute-directory>
  merge-impact <base-sha> <candidate-sha> <protected-sha> [...]  check for indirect PR merges`

function main(argv, stdin, env = realEnv, cwd = process.cwd()) {
  const [cmd, ...rest] = argv
  switch (cmd) {
    case 'approval':
    case 'stage':
      return approval(rest, env, cwd, cmd === 'stage')
    case 'approve':
      return approve(rest, env, cwd)
    case 'archive':
      return archive(rest, env, cwd)
    case 'merge-impact':
      return mergeImpact(env, cwd, rest)
    case 'delegation-check': {
      const stateDir = rest.at(-2) === '--state-dir' && rest.at(-1) ? rest.at(-1) : undefined
      const args = stateDir === undefined ? rest : rest.slice(0, -2)
      if (args.includes('--state-dir')) args.length = 0
      if (args.length === 1 && args[0] === 'before') return delegationBefore(env, cwd, stateDir)
      if (args.length === 2 && args[0] === 'after') return delegationAfter(cwd, args[1], (...call) => env.run(...call), stateDir, env.vars || process.env)
      return { code: 2, out: 'usage: devflow-check delegation-check before | delegation-check after <token> [--state-dir <absolute-directory>]' }
    }
    default:
      return { code: 2, out: USAGE }
  }
}

if (require.main === module) {
  let r
  try {
    r = main(process.argv.slice(2), () => fs.readFileSync(0, 'utf8'))
  } catch (e) {
    r = { code: 1, out: `failed: ${e.message}` }
  }
  if (r.out) (r.code === 0 ? process.stdout : process.stderr).write(r.out + '\n')
  process.exitCode = r.code
}

// The path guards are exported for their unit tests and scripts/devflow-stage.
module.exports = { main, realEnv, isNetwork, walkLocalPath, strictLocalPath, hashFileInfo, differs, exactRenames, folderBefore }
