'use strict'

const fs = require('node:fs')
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
function smallFile(p, maxBytes = 4096) {
  if (!localPath(p)) return null
  let fd
  try {
    const st = fs.lstatSync(p, { bigint: true })
    if (!st.isFile() || st.size > maxBytes) return null
    const { O_RDONLY, O_NONBLOCK = 0, O_NOFOLLOW = 0 } = fs.constants
    fd = fs.openSync(p, O_RDONLY | O_NONBLOCK | O_NOFOLLOW)
    const opened = fs.fstatSync(fd, { bigint: true })
    if (!opened.isFile() || opened.size > maxBytes || !matchesDevice(st, opened) || opened.ino !== st.ino) return null
    // Windows has no O_NOFOLLOW: also reject a path replaced by a link to the same inode before reading the fd.
    const current = fs.lstatSync(p, { bigint: true })
    if (!current.isFile() || !matchesDevice(current, opened) || current.ino !== opened.ino) return null
    const buf = Buffer.alloc(maxBytes + 1)
    let size = 0
    while (size < buf.length) {
      const n = fs.readSync(fd, buf, size, buf.length - size, null)
      if (!n) break
      size += n
    }
    return size <= maxBytes ? buf.toString('utf8', 0, size) : null
  } catch {
    return null
  } finally {
    if (fd !== undefined) fs.closeSync(fd)
  }
}

const fileStamp = (stat, device = stat.dev) => [device, stat.ino, stat.size, stat.mode, stat.mtimeNs, stat.ctimeNs].join(':')

function hashFileInfo(p, copyTo, deadline = Infinity) {
  let fd, copy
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
    if (copyTo) copy = fs.openSync(copyTo, 'wx')
    for (;;) {
      if (deadline !== Infinity && Date.now() >= deadline) return result
      const n = fs.readSync(fd, buf, 0, buf.length, null)
      if (!n) break
      size += BigInt(n)
      if (size > st.size) return result
      const bytes = buf.subarray(0, n)
      hash.update(bytes)
      if (copy !== undefined) fs.writeFileSync(copy, bytes)
    }
    const current = fs.lstatSync(p, { bigint: true })
    const final = fs.fstatSync(fd, { bigint: true })
    if (size !== st.size || !current.isFile() || fileStamp(current) !== stamp ||
        !final.isFile() || fileStamp(final) !== fileStamp(opened)) return result
    if (copy !== undefined) fs.fchmodSync(copy, Number(st.mode & 0o777n))
    result.hash = { sha256: hash.digest('hex'), size: Number(size), mode: Number(st.mode) }
    result.stamp = stamp
  } catch (e) {
    result.error = e?.code
  } finally {
    for (const handle of [fd, copy]) {
      if (handle === undefined) continue
      try { fs.closeSync(handle) } catch (e) {
        result.hash = null
        if (!result.error || ['EACCES', 'EPERM'].includes(e?.code)) result.error = e?.code
      }
    }
  }
  return result
}
const hashFile = p => hashFileInfo(p).hash

// The main work tree of linked worktree root, or null unless git's own records prove the worktree belongs to it
// (Issue #14): the common dir is a real folder named .git, the worktree's gitdir sits right under <common>/worktrees,
// and git's back link there names this worktree's .git. A .git file from an extracted archive cannot write into another
// repository's worktrees folder, so it cannot release sessions there.
function provenMain(root, own, common) {
  try {
    // Spellings only, never fs.realpath: a junction could lead the lookup to a network path past the hook timeout. A
    // worktree opened through subst or a junction fails the proof.
    const key = p => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p))
    // String tests first: once the gitdir is known to sit right under <common>/worktrees, the common dir is derived
    // from that local gitdir, so no crafted commondir (a network share, say) reaches the file system.
    const base = path.basename(common)
    if (isNetwork(common) || (process.platform === 'win32' ? base.toLowerCase() : base) !== '.git') return null
    if (key(path.dirname(own)) !== key(path.join(common, 'worktrees'))) return null
    const back = (smallFile(path.join(own, 'gitdir')) || '').trim()
    if (!back || isNetwork(back) || key(path.resolve(own, back)) !== key(path.join(root, '.git'))) return null
    // As devflow-state decides (docs/specs/repository.md, Issue folder): a .devflow.json is not asked of the main tree,
    // which may have a commit without one checked out; git's back link already ties the two.
    return fs.lstatSync(common).isDirectory() ? path.dirname(common) : null
  } catch {
    return null
  }
}

const samePathKey = p => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p))
const differs = (a, b) => samePathKey(a) !== samePathKey(b)

const CHANGE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DOCUMENT_STAGES = new Map([['intent', 'start'], ['spec', 'design'], ['plan', 'plan']])

function changeRecord(root) {
  const file = path.join(root, '.work/devflow/change.json')
  const local = strictLocalPath(file)
  if (!local.ok || local.absent) return null
  try {
    if (differs(fs.realpathSync(file), file)) return null
    const record = JSON.parse(smallFile(file, 16384))
    if (typeof record?.root === 'string' && path.isAbsolute(record.root) && !differs(record.root, root) &&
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

function assignmentLocation(cwd, { blockUnknownLocal = false, includeUnassignedGitRoot = false } = {}) {
  const unknown = blockUnknownLocal ? { record: null } : null
  const local = strictLocalPath(cwd)
  if (!local.ok || local.absent) return unknown
  try {
    const here = fs.realpathSync(cwd)
    if (!fs.lstatSync(here).isDirectory()) return unknown
    const at = root => {
      // The root came from the canonical cwd. A missing .work proves the assignment cannot be here.
      try { fs.lstatSync(path.join(root, '.work')) } catch (error) {
        return error.code === 'ENOENT' ? null : unknown
      }
      const record = changeRecord(root)
      if (record) return { root, cwd: here, record }
      if (!blockUnknownLocal) return null
      const marker = path.join(root, '.work/devflow/change.json')
      const status = strictLocalPath(marker)
      if (!status.ok || !status.absent) return unknown
      // An absent target does not prove that the marker itself is absent.
      try { fs.lstatSync(marker); return unknown } catch (error) {
        return error.code === 'ENOENT' ? null : unknown
      }
    }
    let closest = null
    for (let root = here; ; root = path.dirname(root)) {
      // A repository or linked worktree cannot inherit another worktree's assignment.
      if (gitBoundary(root)) {
        const located = at(root)
        if (located) return located
        if (includeUnassignedGitRoot && !closest) return { root, cwd: here, record: null }
        return root === here ? null : unknown
      }
      if (!closest) closest = at(root)
      if (path.dirname(root) === root) return closest
    }
  } catch {
    return unknown
  }
}

function changeRevision(root, record = changeRecord(root)) {
  const stage = DOCUMENT_STAGES.get(record?.revision)
  return stage ? { id: record.id, stage, file: `docs/changes/${record.id}/${record.revision}.md` } : null
}

module.exports = { MAX_LINKS, isNetwork, localPath, strictLocalPath, smallFile, fileStamp, hashFileInfo, hashFile, provenMain, samePathKey, differs, CHANGE_ID, DOCUMENT_STAGES, changeRecord, gitBoundary, assignmentLocation, changeRevision }
