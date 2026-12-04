#!/usr/bin/env node
'use strict';

// Runs behavior eval prompts through codex exec with and without the devflow skills, for a manual
// comparison with claude plugin eval results (docs/specs/eval.md#codex-comparison). Development only.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const USAGE = 'usage: node tests/codex-behavior.cjs --model <id> --out <dir> [--runs <n>] [--arms with,without] <case>...';

function parseArgs(argv) {
  const opts = { runs: 1, arms: ['with', 'without'], cases: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--model') opts.model = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--runs') opts.runs = Number(argv[++i]);
    else if (a === '--arms') opts.arms = String(argv[++i]).split(',');
    else if (a.startsWith('-')) throw new Error('unknown option ' + a);
    else opts.cases.push(a);
  }
  if (!opts.model || !opts.out || !opts.cases.length || !(opts.runs >= 1)) throw new Error(USAGE);
  if (opts.arms.some((arm) => arm !== 'with' && arm !== 'without')) throw new Error('arms are with and without');
  return opts;
}

function promptOf(name) {
  const file = path.join(ROOT, 'evals', 'behavior', name, 'prompt.md');
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = /^---\n[\s\S]*?\n---\n/.exec(text);
  return (m ? text.slice(m[0].length) : text).trim() + '\n';
}

function git(cwd, args) {
  const r = spawnSync('git', ['-c', 'user.name=eval', '-c', 'user.email=eval@example.invalid', ...args], { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + ': ' + r.stderr);
}

// An empty repository; the with arm gets the plugin's skills as repository skills (.agents/skills).
function makeRepo(arm) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-codex-'));
  git(repo, ['init', '-q']);
  git(repo, ['commit', '-q', '--allow-empty', '--no-gpg-sign', '-m', 'init']);
  if (arm === 'with') {
    const skills = path.join(ROOT, 'skills');
    for (const name of fs.readdirSync(skills)) {
      fs.cpSync(path.join(skills, name), path.join(repo, '.agents', 'skills', name), { recursive: true });
    }
  }
  return repo;
}

// Plugins and hooks are off in both arms so only the copied skills differ; the user's config, global AGENTS.md
// and personal skills still load (documented limitation).
function codexArgs(model, repo, last) {
  return ['exec', '--json', '--ephemeral', '--sandbox', 'read-only', '--disable', 'plugins', '--disable', 'hooks',
    '-m', model, '-C', repo, '-o', last];
}

// Which devflow skill copy a run's commands read: the copy in its own repository, another copy (the installed plugin's
// cache or a personal skill, which a read-only sandbox can still read) or none. Only command text counts, not output.
function skillRead(events, repo) {
  const root = path.resolve(repo).replace(/[\\/]+/g, '/').toLowerCase() + '/';
  const commands = [];
  for (const line of String(events).split('\n')) {
    try {
      const event = JSON.parse(line);
      if (event.item && event.item.type === 'command_execution' && event.item.command) commands.push(event.item.command);
    } catch {
      // not an event line
    }
  }
  let found = 'none';
  for (const command of commands) {
    for (const m of command.matchAll(/skills[\\/]+devflow[\\/]+SKILL\.md/gi)) {
      const end = m.index + m[0].length;
      const before = command.slice(0, m.index);
      // A quoted path may hold spaces: take it whole when it is closed by the same quote and starts like a path.
      const open = Math.max(before.lastIndexOf('"'), before.lastIndexOf("'"));
      const quoted = open >= 0 && command[end] === command[open] ? command.slice(open + 1, end) : '';
      const p = /^(?:[a-z]:[\\/]|[\\/~.$%])/i.test(quoted) ? quoted : command.slice(before.search(/[^\s"'`;|=(]*$/), end);
      const q = p.replace(/^(?:~|\$HOME|\$\{HOME\}|\$env:(?:HOME|USERPROFILE)|%(?:HOME|USERPROFILE)%)(?=[\\/])/i, os.homedir());
      // Any other variable cannot be resolved here, so it is never taken as the repository copy.
      if (/[$%]/.test(q)) return 'other';
      // A drive path is absolute on every OS, so a Windows event read elsewhere is still classified.
      const full = (/^[a-z]:[\\/]/i.test(q) ? path.win32.resolve(q) : path.resolve(repo, q)).replace(/[\\/]+/g, '/').toLowerCase();
      if (!full.startsWith(root)) return 'other';
      found = 'repo';
    }
  }
  return found;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.out, { recursive: true });
  const summary = [];
  for (const name of opts.cases) {
    const prompt = promptOf(name);
    for (let run = 1; run <= opts.runs; run++) {
      for (const arm of opts.arms) {
        const base = path.join(path.resolve(opts.out), name + '-' + arm + '-' + run);
        fs.rmSync(base + '.md', { force: true });
        const started = Date.now();
        let repo;
        try {
          repo = makeRepo(arm);
          const r = spawnSync('codex', codexArgs(opts.model, repo, base + '.md'), {
            input: prompt, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 600000,
          });
          fs.writeFileSync(base + '.jsonl', r.stdout || '');
          const final = fs.existsSync(base + '.md') ? fs.readFileSync(base + '.md', 'utf8') : '';
          summary.push({ case: name, arm, run, exit: r.status, error: r.error ? String(r.error.message) : undefined,
            skillRead: skillRead(r.stdout || '', repo), seconds: Math.round((Date.now() - started) / 1000), finalChars: final.length });
          process.stdout.write(name + ' ' + arm + ' ' + run + ': exit ' + r.status + '\n');
        } catch (error) {
          summary.push({ case: name, arm, run, error: String(error.message) });
        } finally {
          if (repo) fs.rmSync(repo, { recursive: true, force: true });
          writeSummary(opts, summary);
        }
      }
    }
  }
  process.stdout.write('summary: ' + writeSummary(opts, summary) + '\n');
}

function writeSummary(opts, runs) {
  const out = path.join(opts.out, 'summary.json');
  fs.writeFileSync(out, JSON.stringify({ model: opts.model, runs }, null, 2) + '\n');
  return out;
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    process.stderr.write(error.message + '\n');
    process.exit(2);
  }
}

module.exports = { parseArgs, promptOf, codexArgs, skillRead };
