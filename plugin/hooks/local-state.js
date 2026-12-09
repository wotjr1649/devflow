'use strict'

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')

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
const localPath = p => walkLocalPath(p, false).ok
const strictLocalPath = p => walkLocalPath(p, true)
// Windows can omit the volume ID from a pathname stat while supplying it on the open file.
const matchesDevice = (atPath, opened) => atPath.dev === opened.dev ||
  (process.platform === 'win32' && atPath.dev === 0n && atPath.ino !== 0n)

// git metadata the hook reads only when it is a small regular file on a local path. A link, FIFO, device, network
// path or large file could make the read wait past the hook's timeout.
// Git metadata files are required to be this small.
const GIT_META_BYTES = 4096
function smallFile(p, maxBytes = GIT_META_BYTES, bytes = false) {
  if (!localPath(p)) return null
  try {
    return boundedRead(p, maxBytes, bytes)
  } catch {
    return null
  }
}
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
const hashFile = p => hashFileInfo(p).hash

// The main work tree of linked worktree root, or null unless git's own records prove the worktree belongs to it
// (Issue #14): the common dir is a real folder named .git, the worktree's gitdir sits right under <common>/worktrees,
// and git's back link there names this worktree's .git. A .git file from an extracted archive cannot write into another
// repository's worktrees folder, so it cannot make that repository the store or release sessions there. The one proof
// for the hook and devflow-state's mainTree (Issue #285). The hook never throws; with strict, a file-system error other
// than an absent path rethrows, since an unknown layout cannot establish which folder is safe to use.
function provenMain(root, own, common, strict = false) {
  try {
    // Spellings only, never fs.realpath: a junction could lead the lookup to a network path past the hook timeout. A
    // worktree opened through subst or a junction fails the proof.
    // String tests first: once the gitdir is known to sit right under <common>/worktrees, the common dir is derived
    // from that local gitdir, so no crafted commondir (a network share, say) reaches the file system.
    const base = path.basename(common)
    if (isNetwork(common) || (process.platform === 'win32' ? base.toLowerCase() : base) !== '.git') return null
    if (differs(path.dirname(own), path.join(common, 'worktrees'))) return null
    const gitdir = path.join(own, 'gitdir')
    // smallFile hides why it read nothing. Strict keeps the old meaning: absent, not a regular file or too large is not
    // proven; a small regular file it still cannot read (open or read failed, or it changed) is an unknown layout.
    const st = strict && fs.lstatSync(gitdir)
    // Not a regular file or too large at the first look stays not proven, even if a later read would succeed.
    if (st && (!st.isFile() || st.size > GIT_META_BYTES)) return null
    const text = smallFile(gitdir)
    if (text === null && st && st.isFile() && st.size <= GIT_META_BYTES) {
      // Gone since the lstat (ENOENT or ENOTDIR from this lstat) stays not proven, as an absent file was before.
      fs.lstatSync(gitdir)
      throw Object.assign(new Error(`cannot read ${gitdir}`), { code: 'EIO' })
    }
    const back = (text || '').trim()
    if (!back || isNetwork(back) || differs(path.resolve(own, back), path.join(root, '.git'))) return null
    // As devflow-state decides (docs/specs/repository.md, Issue folder): a .devflow.json is not asked of the main tree,
    // which may have a commit without one checked out; git's back link already ties the two.
    return fs.lstatSync(common).isDirectory() ? path.dirname(common) : null
  } catch (e) {
    if (strict && e.code && e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw e
    return null
  }
}

const samePathKey = p => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p))
const differs = (a, b) => samePathKey(a) !== samePathKey(b)
// Compares final paths, so a Windows 8.3 short name matches its long name (#345). A path that is not local (resolving
// it could reach a network share past the hook timeout) or cannot be resolved keeps the spelling comparison.
const differsReal = (a, b) => {
  if (!localPath(a) || !localPath(b)) return differs(a, b)
  try { return differs(fs.realpathSync.native(a), fs.realpathSync.native(b)) } catch { return differs(a, b) }
}

const CHANGE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
// The change-check stage of each revision target (docs/specs/assigned-changes.md).
const DOCUMENT_STAGES = new Map([['intent', 'design'], ['spec', 'design'], ['plan', 'design']])

function changeRecord(root) {
  const file = path.join(root, '.work/devflow/change.json')
  const local = strictLocalPath(file)
  if (!local.ok || local.absent) return null
  try {
    if (differs(fs.realpathSync(file), file)) return null
    const record = JSON.parse(smallFile(file, 16384))
    if (typeof record?.root === 'string' && path.isAbsolute(record.root) && !differsReal(record.root, root) &&
        typeof record.id === 'string' && record.id.length <= 80 && CHANGE_ID.test(record.id)) return record
  } catch {}
  return null
}

function gitBoundary(dir) {
  const exists = name => {
    try { fs.lstatSync(path.join(dir, name)); return true } catch (error) {
      if (error.code !== 'ENOENT') throw error
      return false
    }
  }
  return exists('.git') || (exists('HEAD') && exists('objects'))
}

// The nearest folder holding a .devflow.json entry of any type, optionally stopping at a .git entry.
function devflowRoot(dir, stopAtGit = false) {
  if (!strictLocalPath(dir).ok) return null
  for (let d = path.resolve(dir); ; d = path.dirname(d)) {
    try { fs.lstatSync(path.join(d, '.devflow.json')); return d } catch {}
    if (stopAtGit) {
      try { fs.lstatSync(path.join(d, '.git')); return null } catch (error) {
        if (error.code !== 'ENOENT') return null
      }
    }
    if (path.dirname(d) === d) return null
  }
}

// Whether base holds .work/devflow as plain local directories, checked one component at a time with lstat: the first
// absent, linked (symlink or junction) or other entry ends the lookup, so nothing below it is ever accessed.
function workRecords(base) {
  let dir = base
  try {
    for (const part of ['.work', 'devflow']) {
      dir = path.join(dir, part)
      const st = fs.lstatSync(dir)
      if (!st.isDirectory() || isNetwork(dir) || differs(fs.realpathSync(dir), dir)) return false
    }
    return true
  } catch { return false }
}

// A change ID for work without an Issue: it starts with a letter and is no i<digits> or i<digits>-… form, so neither the
// Issue parser nor an Issue folder name can read it as a number (docs/specs/documents.md, Naming).
const localChangeId = id => typeof id === 'string' && id.length <= 80 && CHANGE_ID.test(id) && /^[a-z]/.test(id) &&
  !/^i\d+(?:-|$)/.test(id)

// Positive evidence of no Git repository: git says so, or git is missing and no repository marker is on disk.
const gitFreeAnswer = (top, dir, vars) => top.code === 'ENOENT' ? noGitRepositoryOnDisk(dir, vars) :
  top.code === 128 && /not a git repository/i.test(top.stderr || '')

function assignmentLocation(cwd) {
  const local = strictLocalPath(cwd)
  if (!local.ok || local.absent) return null
  try {
    const here = fs.realpathSync(cwd)
    if (!fs.lstatSync(here).isDirectory()) return null
    const at = root => {
      // The root came from the canonical cwd. A missing or unsafe .work proves the assignment cannot be here.
      if (!workRecords(root)) return null
      const record = changeRecord(root)
      return record ? { root, cwd: here, record } : null
    }
    let closest = null
    for (let root = here; ; root = path.dirname(root)) {
      // A repository or linked worktree cannot inherit another worktree's assignment.
      if (gitBoundary(root)) return at(root)
      if (!closest) closest = at(root)
      if (path.dirname(root) === root) return closest
    }
  } catch {
    return null
  }
}

function changeRevision(root, record = changeRecord(root)) {
  const stage = DOCUMENT_STAGES.get(record?.revision)
  return stage ? { id: record.id, stage, file: `docs/changes/${record.id}/${record.revision}.md` } : null
}

const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
const token = () => crypto.randomBytes(8).toString('hex')
const TRANSIENT = ['EPERM', 'EBUSY', 'EACCES']
const LOCK_WAIT_MS = 2000

function exitedLockOwner(value) {
  const pid = Number(/^([1-9]\d*):[a-f0-9]{16}$/.exec(value)?.[1])
  if (!Number.isSafeInteger(pid) || pid > 0x7fffffff) return false
  try { process.kill(pid, 0); return false } catch (error) { return error.code === 'ESRCH' }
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

const ownerCandidate = (lock, owner) => path.join(path.dirname(lock), 'review-owner-' + owner.replace(':', '-') + '.tmp')
function publishOwnedLock(lock, owner) {
  const temporary = ownerCandidate(lock, owner)
  writeNewFile(temporary, owner, 0o600)
  try {
    fs.linkSync(temporary, lock)
  } catch (error) {
    // shortcut: filesystems without hard links can leave a partial lock after a hard kill, use a fresh session.
    if (!['ENOSYS', 'ENOTSUP', 'EOPNOTSUPP', 'EXDEV', 'EPERM'].includes(error.code) &&
        !(process.platform === 'win32' && error.code === 'EISDIR')) throw error
    writeNewFile(lock, owner, 0o600)
  } finally {
    try { fs.unlinkSync(temporary) } catch {}
  }
}

function dropExitedLock(lock, owner, mine, depth = 0) {
  // shortcut: repeated hard kills during recovery are bounded, use a fresh session if the chain remains stuck.
  if (depth === 3 || !exitedLockOwner(owner)) return false
  // Only one waiter can remove this dead owner's token. A subsequent owner has a different token.
  const key = crypto.createHash('sha256').update(path.basename(lock) + ':' + owner).digest('hex').slice(0, 24)
  const claim = path.join(path.dirname(lock), 'review-recovery-' + key + '.lock')
  try {
    publishOwnedLock(claim, mine)
  } catch (error) {
    if (error.code !== 'EEXIST' || !dropExitedLock(claim, smallFile(claim, 128), mine, depth + 1)) return false
    try { publishOwnedLock(claim, mine) } catch { return false }
  }
  try {
    if (smallFile(lock, 128) !== owner) return false
    fs.unlinkSync(lock)
    const temporary = ownerCandidate(lock, owner)
    try { if (smallFile(temporary, 128) === owner) fs.unlinkSync(temporary) } catch {}
    return true
  } catch { return false } finally {
    try { fs.unlinkSync(claim) } catch {}
  }
}

function withDirectoryLock(dir, name, fn, waitMs = LOCK_WAIT_MS) {
  fs.mkdirSync(dir, { recursive: true })
  const lock = path.join(dir, name)
  const mine = `${process.pid}:${token()}`
  const until = Date.now() + waitMs
  for (;;) {
    // A present lock would only refuse the try: skip creating, linking and deleting a candidate file each wait (#260).
    if (!fs.existsSync(lock)) try {
      publishOwnedLock(lock, mine)
      break
    } catch (e) {
      // Windows answers EPERM for a name whose file is still being deleted: wait as for a held lock.
      if (!['EEXIST', ...TRANSIENT].includes(e.code)) return { ok: false, why: 'unsafe' }
    }
    let judged = null
    try {
      if (!fs.lstatSync(lock).isFile()) return { ok: false, why: 'unsafe' }
      judged = smallFile(lock, 128)
    } catch {}
    // A lock whose owner exited is removed and retried at once. One that cannot be removed is waited on like a held
    // lock, so the wait limit still ends the loop (Issue #15).
    if (judged !== null && dropExitedLock(lock, judged, mine)) continue
    if (Date.now() >= until) return { ok: false, why: 'busy' }
    sleep(10)
  }
  try {
    return { ok: true, value: fn() }
  } finally {
    // Only the holder releases: a lock taken over after it went stale belongs to someone else now.
    try { if (fs.readFileSync(lock, 'utf8') === mine) fs.rmSync(lock) } catch {}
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
    const deadline = windows && cmd === 'git' ? performance.now() + options.timeout : 0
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


// REVIEW.md is allowed so a Git-free assignment can pin the review rules that judge it (docs/specs/assigned-changes.md).
const validContractPath = value => typeof value === 'string' &&
  (value === 'REVIEW.md' || /^docs\/specs\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.md$/.test(value))
function evidencePath(value) {
  return typeof value === 'string' && value.length <= 240 && /^[\p{L}\p{N}._ /-]+$/u.test(value) &&
    value.split('/').every(part => part && !/[. ]$/.test(part) && !/^\.git$/i.test(part))
}


function verificationInputs(scope, localAt, deadline = Infinity) {
  const files = new Set()
  let visited = 0
  function visit(relative, directory) {
    if (Date.now() >= deadline) return 'verification input enumeration timed out'
    if (++visited > 64) return 'scope exceeds 64 entries'
    if (!evidencePath(relative)) return 'invalid verification input'
    const local = localAt(relative)
    if (!local) return 'missing or unsafe verification input'
    const stat = fs.statSync(local)
    if (directory && stat.isDirectory()) {
      const entries = fs.opendirSync(local)
      try {
        for (let entry; (entry = entries.readSync());) {
          const reason = visit(relative + '/' + entry.name, entry.isDirectory())
          if (reason) return reason
        }
      } finally { entries.closeSync() }
    } else if (!directory && stat.isFile()) {
      files.add(relative)
      if (files.size > 32) return 'scope exceeds 32 files'
    } else return 'invalid verification input type'
  }
  try {
    for (const input of scope) {
      const reason = visit(input.replace(/\/$/, ''), input.endsWith('/'))
      if (reason) return { reason }
    }
  } catch { return { reason: 'verification inputs could not be enumerated' } }
  return files.size ? { files } : { reason: 'scope has no files' }
}


function validEvidencePaths(paths) {
  return Array.isArray(paths) && paths.length > 0 && paths.length <= 32 &&
    paths.every(input => typeof input === 'string' && evidencePath(input.replace(/\/$/, '')))
}


const APPROVAL_COMMIT = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/

// A commit approval names the full commit that holds the approved document. The file's bytes, or the same bytes with
// CRLF converted to LF, must form that commit's blob; Git filters and attributes are not consulted.
function commitApprovalHash(file, relative, commit, run) {
  if (!file || typeof commit !== 'string' || !APPROVAL_COMMIT.test(commit)) return null
  const bytes = smallFile(file, 1 << 20, true)
  if (!bytes) return null
  // Replacement objects could map the approved commit to another one.
  const approved = run(['--no-replace-objects', 'rev-parse', '--verify', '--quiet', `${commit}^{commit}:${relative}`])
  const blob = approved?.code === 0 ? approved.stdout.trim() : ''
  if (!APPROVAL_COMMIT.test(blob) || blob.length !== commit.length) return null
  const id = content => crypto.createHash(blob.length === 64 ? 'sha256' : 'sha1')
    .update(`blob ${content.length}\0`).update(content).digest('hex')
  const lf = Buffer.from(bytes.toString('latin1').replace(/\r\n/g, '\n'), 'latin1')
  return id(bytes) === blob || id(lf) === blob ? crypto.createHash('sha256').update(bytes).digest('hex') : null
}

// Content identity of a document: sha256 of its bytes with CRLF read as LF, so a Git line-ending conversion keeps it.
// Given raw, it counts only bytes whose plain sha256 is raw, so the identity comes from the approved read.
function contentSha256(file, raw) {
  const bytes = file && smallFile(file, 1 << 20, true)
  if (!bytes || (raw !== undefined && crypto.createHash('sha256').update(bytes).digest('hex') !== raw)) return null
  return crypto.createHash('sha256').update(Buffer.from(bytes.toString('latin1').replace(/\r\n/g, '\n'), 'latin1')).digest('hex')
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

// The Tool command pasted into bash or PowerShell runs this file and nothing else (#326): double quotes as documented,
// single quotes for a path either shell would expand inside them, and null for one neither quoting keeps literal.
function toolCommand(file) {
  if (/[\x00-\x1f\x7f\u2028\u2029]/.test(file)) return null
  if (!/[$`"\\!\u201c-\u201e]/.test(file)) return `node "${file}"`
  return /['\u2018-\u201b]/.test(file) ? null : `node '${file}'`
}

// The sentence that tells a session in a subfolder where the assignment root is; empty at the root itself.
const assignmentRootSentence = ({ root, cwd }) => root === cwd ? '' : ` The assignment root is ${path.relative(cwd, root)} from the session directory; work paths are relative to that root. Use absolute tool paths for files outside the session directory.`

// The SessionStart cues for a local assignment: on startup, and on a later start of the same session.
const ASSIGNMENT_CUES = {
  startup: 'For assigned documents, implementation, status or independent review, load the devflow skill before selecting a stage. For drafting, revising or auditing documents, run its trusted stage check and read Design before opening records. For implementation, run the trusted build check before any edits.',
  recheck: 'For a request about the local assignment, verify its current stage, invoke the devflow skill if it is not loaded, then reread that stage\'s SKILL.md relative to its folder. For status, run the trusted build check and read Resume before answering. Report its result without opening change records. Earlier results are history.',
}

// The ledger reader devflow-state and the hooks share (docs/specs/ledger.md, Ledger).
const ledgerPath = (root, n) => path.join(root, '.work', 'devflow', `i${n}`, 'ledger.json')
class InvalidLedgerShape extends Error {}

// The ledger comes from the working tree, which an archive controls: only a plain file of a bounded size is read, so a
// FIFO cannot hold a write, the resume card or the Stop hook open (Issue #46). Anything else is refused rather than taken
// for no ledger: a write would replace it, and Issue writes cannot trust its mode. writeLedger
// keeps to the same limit, so devflow never writes a ledger it would then refuse to read.
const MAX_LEDGER_BYTES = 1 << 20
// A writer renames a whole new file over the record (writeJson), which can land between boundedRead's check and open, so a
// change is read again, three attempts in all, before it counts as a refusal.
function settledRead(p, maxBytes) {
  for (let attempt = 1; ; attempt++) {
    try {
      return boundedRead(p, maxBytes)
    } catch (e) {
      if (e.why !== 'changed' || attempt >= 3) throw e
    }
  }
}
function readLedger(root, n) {
  if (!issueDirOk(root, n)) throw new Error(`Issue #${n}'s ledger folder is not a plain folder`)
  let text
  try {
    text = settledRead(ledgerPath(root, n), MAX_LEDGER_BYTES)
  } catch (e) {
    if (e.code === 'ENOENT') return null
    if (e.why === 'type') throw new Error(`Issue #${n}'s ledger is not a plain file`)
    if (e.why === 'size') throw new Error(`Issue #${n}'s ledger is over 1 MiB; trim its notes by hand`)
    if (e.why) throw new Error(`Issue #${n}'s ledger changed while it was read; try again`)
    throw e
  }
  const ledger = JSON.parse(text)
  if (!ledger || typeof ledger !== 'object' || Array.isArray(ledger)) throw new InvalidLedgerShape(`Issue #${n}'s ledger is not a JSON object`)
  return ledger
}

const isLinkOrOther = p => { try { return !fs.lstatSync(p).isDirectory() } catch { return false } }
// The folders up to the Issue's own must be real folders: through a link the lock and the files would land outside .work.
const issueDirOk = (root, n) =>
  ![path.join(root, '.work'), path.join(root, '.work', 'devflow'), path.join(root, '.work', 'devflow', `i${n}`)].some(isLinkOrOther)
// Issue folder names under .work/devflow match in any case: where the file system ignores case, I14 is i14's folder.
const ISSUE_DIR = /^i([1-9]\d*)$/i
// The Issue number of a branch named <type>/<issue>-<slug>, or null.
const issueOf = b => { const m = /^[^/]+\/(\d+)-/.exec(b || ''); return m ? Number(m[1]) : null }
// Empty means empty: [] and {} are how ledger-update clears a key it cannot delete.
const filled = v => (v && typeof v === 'object' ? Object.keys(v).length > 0 : Boolean(v))

module.exports = { realEnv, devflowRoot, workRecords, localChangeId, gitFreeAnswer, gitBoundary, toolCommand, ASSIGNMENT_CUES, assignmentRootSentence, validContractPath, evidencePath, validEvidencePaths,
  verificationInputs, sleep, token, TRANSIENT, LOCK_WAIT_MS, writeNewFile,
  withDirectoryLock, MAX_LINKS, isNetwork, localPath, strictLocalPath, smallFile, boundedRead, hashFileInfo, hashFile,
  provenMain, samePathKey, differs, differsReal, CHANGE_ID, DOCUMENT_STAGES, changeRecord, assignmentLocation, changeRevision,
  commitApprovalHash, contentSha256, ledgerPath, MAX_LEDGER_BYTES, settledRead, InvalidLedgerShape, readLedger, isLinkOrOther,
  issueDirOk, ISSUE_DIR, issueOf, filled }
