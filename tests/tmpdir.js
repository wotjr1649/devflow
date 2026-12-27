'use strict'
// Every temporary folder a test makes lives under one folder per test process, removed when the process exits, so test
// runs leave nothing behind in the OS temp folder (Issue #16). Use tmpdir(prefix) where fs.mkdtempSync would be used.
const fs = require('fs')
const os = require('os')
const path = require('path')

// A test fixture must not inherit a real repository from a git hook or its caller (#53).
for (const key of Object.keys(process.env)) if (key.startsWith('GIT_')) delete process.env[key]

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-test-'))
process.on('exit', () => {
  try { fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }) } catch {}
})

const tmpdir = prefix => fs.mkdtempSync(path.join(root, prefix))
tmpdir.root = root
// Use the Git for Windows wrappers in this test process only. Their children get the matching Unix tools.
tmpdir.useGitShell = () => {
  if (process.platform !== 'win32') return
  const exec = require('node:child_process').execFileSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true })
  const dir = path.resolve(exec.trim(), '../../..')
  const bin = path.join(dir, 'bin')
  for (const shell of ['sh.exe', 'bash.exe']) {
    if (!fs.existsSync(path.join(bin, shell))) throw new Error('Git for Windows is missing ' + shell + ' in ' + bin)
  }
  process.env.PATH = bin + ';' + process.env.PATH
  return dir
}
module.exports = tmpdir
