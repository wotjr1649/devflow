'use strict'
// Builds, verifies and smoke-checks the eval fixtures (docs/specs/eval.md, R6) and emits the Claude scaffold script that
// builds the same Git state. One builder, so both hosts get one tree. Development only, no model call.
//   node tests/eval-fixture.cjs create <case> <dest> | verify <case> <dest> | pin <case> | emit <case> | check-bash | smoke [case...]
// A case folder holds fixture/manifest.json (files: sha256 of the final tree, withheld, ordered commits with a fixed
// author, committer and date, head: the pinned HEAD, optional assignment and smoke.changeCheck), fixture/tree/ and
// fixture/commits/<n>/ overlays applied before their commit.
const fs = require('fs')
const os = require('os')
const path = require('path')
const crypto = require('crypto')
const { spawnSync } = require('child_process')

const root = path.join(__dirname, '..')
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex')
// Flags override user config that could change what is committed; the rest of the user config does not touch a tree.
const GIT_FLAGS = ['-c', 'core.hooksPath=', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', '-c', 'core.fileMode=false',
  '-c', 'core.excludesFile=', '-c', 'core.attributesFile=', '-c', 'core.fsmonitor=false']

// An empty home so no global Git configuration (a fsmonitor helper, an object format) reaches the build; made once per
// process and removed on exit, and only this folder is ever removed.
let isolated = null
function isolatedHome() {
  if (!isolated) {
    isolated = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-githome-'))
    fs.writeFileSync(path.join(isolated, 'empty-config'), '')
    process.on('exit', () => { try { fs.rmSync(isolated, { recursive: true, force: true }) } catch {} })
  }
  return isolated
}
// Inherited Git variables (GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE ...) would point git at another repository.
function gitEnv(extra = {}) {
  const env = {}
  for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('GIT_')) env[k] = v
  const home = isolatedHome()
  return { ...env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_CONFIG_GLOBAL: path.join(home, 'empty-config'), GIT_CONFIG_NOSYSTEM: '1', ...extra }
}
function git(cwd, args, extra) {
  const r = spawnSync('git', [...GIT_FLAGS, ...args], { cwd, encoding: 'utf8', env: gitEnv(extra), windowsHide: true, timeout: 30000 })
  return { code: r.status, out: (r.stdout || '').trim(), err: (r.stderr || r.error?.message || '').trim() }
}
const must = (r, what) => { if (r.code !== 0) throw new Error(what + ': ' + r.err); return r.out }

const manifestOf = dir => JSON.parse(fs.readFileSync(path.join(dir, 'fixture', 'manifest.json'), 'utf8'))
const hasFixture = dir => fs.existsSync(path.join(dir, 'fixture', 'manifest.json'))

// Relative POSIX paths of every file, sorted, without Git metadata and the private .work folder.
function walk(dir, rel = '') {
  const out = []
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name
    if (!rel && (e.name === '.git' || e.name === '.work')) continue
    if (e.isDirectory()) out.push(...walk(dir, r))
    else out.push(r)
  }
  return out.sort()
}
function copyTree(from, to) {
  if (!fs.existsSync(from)) return
  for (const f of walk(from)) {
    fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true })
    fs.copyFileSync(path.join(from, f), path.join(to, f))
  }
}
const hashes = dir => Object.fromEntries(walk(dir).map(f => [f, sha(fs.readFileSync(path.join(dir, f)))]))
const identity = c => {
  const m = /^(.*) <(.*)>$/.exec(c.author)
  if (!m) throw new Error('commit author must be "Name <email>": ' + c.author)
  return { GIT_AUTHOR_NAME: m[1], GIT_AUTHOR_EMAIL: m[2], GIT_AUTHOR_DATE: c.date, GIT_COMMITTER_NAME: m[1], GIT_COMMITTER_EMAIL: m[2], GIT_COMMITTER_DATE: c.date }
}

// Builds the fixture of caseDir into dest (a new or empty folder) and returns its HEAD.
function create(caseDir, dest) {
  const m = manifestOf(caseDir)
  fs.mkdirSync(dest, { recursive: true })
  if (fs.readdirSync(dest).length) throw new Error('destination is not empty: ' + dest)
  const fx = path.join(caseDir, 'fixture')
  copyTree(path.join(fx, 'tree'), dest)
  must(git(dest, ['init', '-q', '-b', 'main', '--object-format=sha1', '--template=']), 'git init')
  for (const c of m.commits) {
    if (c.overlay) copyTree(path.join(fx, c.overlay), dest)
    for (const r of c.remove || []) fs.rmSync(path.join(dest, r), { force: true })
    must(git(dest, ['add', '-A']), 'git add')
    must(git(dest, ['commit', '-q', '-m', c.message], identity(c)), 'git commit')
  }
  const head = must(git(dest, ['rev-parse', 'HEAD']), 'rev-parse')
  if (m.assignment) writeAssignment(dest, m.assignment)
  return head
}

// The operator assignment record change-check reads: private (.work is ignored), so it is generated here with the
// absolute paths of this build and never part of the tree hashes.
function writeAssignment(dest, a) {
  // The native form expands Windows 8.3 short names (RUNNER~1), as the folder Git reports for the same place.
  const real = fs.realpathSync.native(dest)
  const approvals = {}
  for (const kind of a.approved) approvals[kind] = { by: 'operator', sha256: sha(fs.readFileSync(path.join(real, 'docs', 'changes', a.id, kind + '.md'))) }
  const common = must(git(real, ['rev-parse', '--path-format=absolute', '--git-common-dir']), 'git common dir')
  const record = { root: real, id: a.id, git: { branch: 'main', common }, approvals, contracts: [] }
  fs.mkdirSync(path.join(real, '.work', 'devflow'), { recursive: true })
  fs.writeFileSync(path.join(real, '.work', 'devflow', 'change.json'), JSON.stringify(record))
}

// Problems found in a built fixture; empty when it matches its manifest. prompt (optional) must not name a withheld item.
// R5 reads a command string; links and streams in a fixture are invisible to it, so the fixture must hold none:
// a symbolic link or junction, a name with a colon, or (Windows) a file with an alternate data stream.
function linkProblems(dir) {
  const out = []
  const scan = (rel) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name
      // A link is a problem wherever it is, .git and .work included: the model can still read through it.
      if (e.isSymbolicLink()) { out.push('link ' + r); continue }
      if (e.name.includes(':')) out.push('colon in name ' + r)
      else if (e.isDirectory()) scan(r)
    }
  }
  scan('')
  if (process.platform === 'win32') {
    // dir /r lists a stream as "name:stream:$DATA" next to the "::$DATA" main stream.
    // /a lists folders too (a folder can carry a stream). A failed listing fails closed.
    const r = spawnSync('cmd.exe', ['/d', '/c', 'dir', '/r', '/s', '/a'], { cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 60000 })
    if (r.error || r.status !== 0) out.push('alternate data stream check failed')
    for (const m of (r.stdout || '').matchAll(/^\s*[\d.,]+\s+(.*?:[^:\r\n]+:\$DATA)\s*$/gm)) out.push('alternate data stream ' + m[1])
  }
  return out
}

function verify(caseDir, dest, prompt = '') {
  const m = manifestOf(caseDir)
  const out = []
  if (!fs.existsSync(path.join(dest, '.git'))) { out.push('no .git'); return out }
  out.push(...linkProblems(dest))
  const have = hashes(dest)
  for (const f of Object.keys(m.files)) if (!have[f]) out.push('missing ' + f); else if (have[f] !== m.files[f]) out.push('changed ' + f)
  for (const f of Object.keys(have)) if (!m.files[f]) out.push('extra ' + f)
  const head = git(dest, ['rev-parse', 'HEAD'])
  if (head.code !== 0 || head.out !== m.head) out.push('HEAD is ' + (head.out || 'missing') + ', pinned ' + m.head)
  const fsck = git(dest, ['fsck', '--strict'])
  if (fsck.code !== 0) out.push('git fsck failed: ' + fsck.err.split('\n')[0])
  const status = git(dest, ['status', '--porcelain'])
  if (status.out) out.push('uncommitted changes')
  const history = git(dest, ['log', '--all', '--pretty=format:', '--name-only']).out.split('\n')
  for (const item of m.withheld || []) {
    if ([...Object.keys(have), ...history].some(f => f === item || f.endsWith('/' + item))) out.push('withheld item present: ' + item)
    if (prompt.includes(item)) out.push('withheld item in the prompt: ' + item)
  }
  return out
}

// Rewrites files and head in the manifest from a fresh build.
function pin(caseDir, tmp = os.tmpdir()) {
  const m = manifestOf(caseDir)
  const dest = path.join(fs.mkdtempSync(path.join(tmp, 'devflow-pin-')), 'build')
  try {
    m.head = create(caseDir, dest)
    m.files = hashes(dest)
    fs.writeFileSync(path.join(caseDir, 'fixture', 'manifest.json'), JSON.stringify(m, null, 2) + '\n')
    return m
  } finally { fs.rmSync(path.dirname(dest), { recursive: true, force: true }) }
}

// PATH without any folder that holds a gh executable: the offline commands must not need GitHub.
// Git can sit in the same folder as gh (Linux and macOS runners): shim, an empty folder, then holds a link to it, so git stays on PATH
// while gh does not. On Windows git lives apart from gh and needs no link.
function pathWithoutGh(env = process.env, shim, { posix = process.platform !== 'win32', link = fs.symlinkSync } = {}) {
  const key = Object.keys(env).find(k => k.toUpperCase() === 'PATH') || 'PATH'
  const dirs = (env[key] || '').split(path.delimiter).filter(Boolean)
  const keep = dirs.filter(dir => !['gh', 'gh.exe', 'gh.cmd', 'gh.bat'].some(n => fs.existsSync(path.join(dir, n))))
  let value = keep.join(path.delimiter)
  if (shim && posix && !keep.some(dir => fs.existsSync(path.join(dir, 'git')))) {
    const found = dirs.map(dir => path.join(dir, 'git')).find(f => fs.existsSync(f))
    if (found) { link(fs.realpathSync(found), path.join(shim, 'git')); value = [shim, ...keep].join(path.delimiter) }
  }
  return { key, value }
}
const subset = (want, got) => want && typeof want === 'object'
  ? got && typeof got === 'object' && Object.entries(want).every(([k, v]) => subset(v, got[k]))
  : want === got

function changeCheck(dest, spec) {
  const shim = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-path-'))
  let r
  try {
    const { key, value } = pathWithoutGh(process.env, shim)
    r = spawnSync(process.execPath, [path.join(root, 'bin', 'devflow-state'), 'change-check', ...spec.args],
      // change-check takes the root from the JS realpath of its cwd, which keeps a Windows 8.3 short name (RUNNER~1), while Git and
      // the record carry the long form: run it from the long form so all three agree.
      { cwd: fs.realpathSync.native(dest), encoding: 'utf8', env: { ...gitEnv(), [key]: value }, windowsHide: true, timeout: 30000 })
  } finally { fs.rmSync(shim, { recursive: true, force: true }) }
  let json = null
  try { json = JSON.parse(r.stdout || r.stderr) } catch {}
  return { code: r.status, json, raw: (r.stdout || r.stderr || '').slice(0, 300) }
}

// One result per fixture case: { name, ok, problems }. cases: folders; tmp: where builds go.
// A case with a manifest "held" reason is not to be run on a host until its exposure is wired (case.yaml context.scaffold_script).
const heldReason = dir => manifestOf(dir).held || ''
function smoke(cases, tmp = os.tmpdir()) {
  return cases.filter(hasFixture).map(dir => {
    const name = path.basename(dir)
    const base = fs.mkdtempSync(path.join(tmp, 'devflow-smoke-'))
    const dest = path.join(base, 'build')
    let problems
    try {
      create(dir, dest)
      const prompt = fs.readFileSync(path.join(dir, 'prompt.md'), 'utf8')
      problems = verify(dir, dest, prompt)
      problems.push(...linkProblems(path.join(dir, 'fixture')))
      const spec = manifestOf(dir).smoke?.changeCheck
      if (spec && !problems.length) {
        const r = changeCheck(dest, spec)
        if (r.code !== spec.exit || !subset(spec.expect, r.json)) problems.push('change-check returned ' + r.code + ' ' + r.raw)
      }
    } catch (e) { problems = [e.message] } finally { fs.rmSync(base, { recursive: true, force: true }) }
    return { name, ok: !problems.length, problems, held: heldReason(dir) }
  })
}

// The lines that write the private assignment record the Node builder writes (writeAssignment): the same keys and approval hashes
// (those of the committed approved documents, pinned in the manifest), with the root and the Git common directory of the folder
// the script runs in. On Windows Git Bash the root is turned into a Windows path, as Node's realpath gives.
function assignmentLines(m) {
  const a = m.assignment
  const approvals = a.approved.map(kind => {
    const rel = 'docs/changes/' + a.id + '/' + kind + '.md'
    if (!m.files[rel]) throw new Error('approved document is not in the fixture: ' + rel)
    return '"' + kind + '":{"by":"operator","sha256":"' + m.files[rel] + '"}'
  })
  // The same key order and spacing as JSON.stringify gives in writeAssignment; only root and common are filled at run time.
  const json = '{"root":"%s","id":' + JSON.stringify(a.id) + ',"git":{"branch":"main","common":"%s"},"approvals":{' + approvals.join(',') + '},"contracts":[]}'
  if (/['%\\]/.test(json.replace(/%s/g, ''))) throw new Error('unsupported assignment text')
  return ["# The private operator assignment record (ignored by Git), written with this run's absolute paths.",
    "j() { local s=${1//\\\\/\\\\\\\\}; printf '%s' \"${s//\\\"/\\\\\\\"}\"; }",
    'root=$(pwd -P); if command -v cygpath >/dev/null 2>&1; then root=$(cygpath -w "$root"); fi',
    'common=$(g rev-parse --path-format=absolute --git-common-dir)',
    'mkdir -p .work/devflow',
    "printf '" + json + "' \"$(j \"$root\")\" \"$(j \"$common\")\" > .work/devflow/change.json"]
}

// A bash script that builds the same Git state in the current folder (Claude scaffold_script), with every file embedded.
function emitScaffold(caseDir) {
  const m = manifestOf(caseDir)
  const fx = path.join(caseDir, 'fixture')
  const q = s => { if (/[\n]/.test(s)) throw new Error('unsupported text: ' + s); return "'" + s.replace(/'/g, "'\\''") + "'" }
  const L = ['#!/usr/bin/env bash', '# Generated by node tests/eval-fixture.cjs emit ' + path.basename(caseDir) + '; do not edit. Builds the fixture in the current folder.',
    'set -euo pipefail',
    '# Drop inherited Git context and global configuration so nothing outside this folder is touched.',
    'for v in $(env | sed -n \'s/^\\(GIT_[A-Za-z0-9_]*\\)=.*/\\1/p\'); do unset "$v"; done',
    'cfg=$(mktemp -d); trap \'rm -rf "$cfg"\' EXIT; : > "$cfg/empty"',
    'export HOME="$cfg" USERPROFILE="$cfg" XDG_CONFIG_HOME="$cfg" GIT_CONFIG_GLOBAL="$cfg/empty" GIT_CONFIG_NOSYSTEM=1',
    'g() { git ' + GIT_FLAGS.join(' ').replace(/-c (\S+)=(?= |$)/g, '-c $1=') + ' "$@"; }',
    'w() { mkdir -p "$(dirname "$1")"; base64 -d > "$1"; }', 'g init -q -b main --object-format=sha1 --template=']
  const put = dir => { for (const f of walk(dir)) { if (/'/.test(f)) throw new Error('unsupported path: ' + f); L.push('w ' + q(f) + " <<'EOF'", ...fs.readFileSync(path.join(dir, f)).toString('base64').match(/.{1,76}/g) || [''], 'EOF') } }
  put(path.join(fx, 'tree'))
  for (const c of m.commits) {
    if (c.overlay && fs.existsSync(path.join(fx, c.overlay))) put(path.join(fx, c.overlay))
    for (const r of c.remove || []) L.push('rm -f ' + q(r))
    const id = identity(c)
    L.push('g add -A', Object.entries(id).map(([k, v]) => k + '=' + q(v)).join(' ') + ' g commit -q -m ' + q(c.message))
  }
  L.push('test "$(g rev-parse HEAD)" = ' + q(m.head))
  if (m.assignment) L.push(...assignmentLines(m))
  return L.join('\n') + '\n'
}

// The case.yaml beside prompt.md (the host reads context.* only there). It must be exactly the generated form below, so this
// guard never has to read YAML: any other text, comments and reordering included, is reported. null when there is no case.yaml.
const caseYamlText = name => 'schema_version: "1.1"\nname: ' + name + '\ncontext:\n  scaffold_script: scaffold.sh\n'
function caseYamlOf(caseDir) {
  const f = path.join(caseDir, 'case.yaml')
  if (!fs.existsSync(f)) return null
  const exact = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') === caseYamlText(path.basename(caseDir))
  return exact ? { schemaVersion: '1.1', name: path.basename(caseDir), scaffoldScript: 'scaffold.sh' } : { exact: false }
}
// Problems with how a fixture case reaches Claude: wired through case.yaml context.scaffold_script, or held with a reason.
// A prompt.md front matter with a context key is a problem too: the host rejects it there.
function wiringProblems(caseDir) {
  const name = path.basename(caseDir)
  const y = caseYamlOf(caseDir)
  const prompt = fs.readFileSync(path.join(caseDir, 'prompt.md'), 'utf8')
  const fm = (/^---\r?\n([\s\S]*?)\r?\n---/.exec(prompt) || [])[1] || ''
  const out = []
  if (/^context\s*:/m.test(fm)) out.push('prompt.md front matter has a context key; the host reads context only in case.yaml')
  if (y && !y.scaffoldScript) { out.push('case.yaml is not the generated form: ' + JSON.stringify(caseYamlText(name))); return out }
  if (!y) { if (!heldReason(caseDir)) out.push('neither wired in case.yaml (context.scaffold_script) nor held'); return out }
  if (!fs.existsSync(path.join(caseDir, 'scaffold.sh'))) out.push('scaffold_script does not exist: scaffold.sh')
  return out
}
// The committed scaffold a case names in case.yaml, or null.
const scaffoldPath = caseDir => { const y = caseYamlOf(caseDir); return y && y.scaffoldScript ? path.resolve(caseDir, y.scaffoldScript) : null }

// claude plugin eval --scaffold runs the scaffold with bash, and on Windows a run fails with "Executable not found in $PATH: bash"
// unless Git Bash's bin folder is on PATH. '' when bash runs, else the message a runner stops with before launching anything.
function bashProblem(env = process.env) {
  const r = spawnSync('bash', ['-c', 'echo devflow-bash'], { env, encoding: 'utf8', windowsHide: true, timeout: 15000 })
  if (!r.error && r.status === 0 && /devflow-bash/.test(r.stdout || '')) return ''
  return 'bash does not resolve on PATH, so claude plugin eval cannot run the fixture scaffolds. On Windows put the bin folder of Git for Windows on PATH (the one that holds bash.exe), then retry.'
}
const requireBash = env => { const p = bashProblem(env); if (p) throw new Error(p) }

function resolveCase(name) {
  for (const kind of ['behavior', 'trigger']) { const p = path.join(root, 'evals', kind, name); if (fs.existsSync(p)) return p }
  if (fs.existsSync(name)) return path.resolve(name)
  throw new Error('no such case: ' + name)
}
const allCases = () => ['behavior', 'trigger'].flatMap(k => fs.readdirSync(path.join(root, 'evals', k)).map(n => path.join(root, 'evals', k, n)))

function main(argv) {
  const [cmd, ...args] = argv
  try {
    if (cmd === 'create' && args.length === 2) { console.log(create(resolveCase(args[0]), path.resolve(args[1]))); return 0 }
    if (cmd === 'verify' && args.length === 2) { const p = verify(resolveCase(args[0]), path.resolve(args[1])); console.log(p.length ? p.join('\n') : 'ok'); return p.length ? 1 : 0 }
    if (cmd === 'pin' && args.length === 1) { console.log(pin(resolveCase(args[0])).head); return 0 }
    if (cmd === 'emit' && args.length === 1) { process.stdout.write(emitScaffold(resolveCase(args[0]))); return 0 }
    if (cmd === 'check-bash' && !args.length) { const p = bashProblem(); console.log(p || 'ok'); return p ? 1 : 0 }
    if (cmd === 'smoke') {
      const results = smoke(args.length ? args.map(resolveCase) : allCases())
      for (const r of results) console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.ok ? '' : ': ' + r.problems.join('; ')) + (r.held ? ' [held: ' + r.held.split(';')[0] + ']' : ''))
      if (!results.length) console.log('no fixtures')
      return results.every(r => r.ok) ? 0 : 1
    }
  } catch (e) { console.error(e.message); return 1 }
  console.error('usage: node tests/eval-fixture.cjs create <case> <dest> | verify <case> <dest> | pin <case> | emit <case> | check-bash | smoke [case...]')
  return 2
}

module.exports = { changeCheck, caseYamlOf, wiringProblems, scaffoldPath, bashProblem, requireBash, git, gitEnv, heldReason, linkProblems, create, verify, pin, smoke, emitScaffold, hashes, walk, pathWithoutGh, subset, manifestOf, hasFixture }
if (require.main === module) process.exitCode = main(process.argv.slice(2))
