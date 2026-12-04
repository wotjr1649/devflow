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
  git(repo, ['commit', '-q', '--allow-empty', '-m', 'init']);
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

// Which devflow skill copy a run read: the repository copy, another copy (such as the installed plugin's cache, which a
// read-only sandbox can still read) or none. A without-arm run that reads another copy is contaminated.
function skillRead(events) {
  const reads = String(events).match(/[^"'\s]*skills(?:[\\/]+)devflow(?:[\\/]+)SKILL\.md/g) || [];
  if (reads.some((p) => !/\.agents(?:[\\/]+)skills/.test(p))) return 'other';
  return reads.length ? 'repo' : 'none';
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
        const repo = makeRepo(arm);
        const started = Date.now();
        try {
          const r = spawnSync('codex', codexArgs(opts.model, repo, base + '.md'), {
            input: prompt, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 600000,
          });
          fs.writeFileSync(base + '.jsonl', r.stdout || '');
          const final = fs.existsSync(base + '.md') ? fs.readFileSync(base + '.md', 'utf8') : '';
          summary.push({ case: name, arm, run, exit: r.status, error: r.error ? String(r.error.message) : undefined,
            skillRead: skillRead(r.stdout || ''), seconds: Math.round((Date.now() - started) / 1000), finalChars: final.length });
          process.stdout.write(name + ' ' + arm + ' ' + run + ': exit ' + r.status + '\n');
        } finally {
          fs.rmSync(repo, { recursive: true, force: true });
        }
      }
    }
  }
  const out = path.join(opts.out, 'summary.json');
  fs.writeFileSync(out, JSON.stringify({ model: opts.model, startedAt: new Date().toISOString(), runs: summary }, null, 2) + '\n');
  process.stdout.write('summary: ' + out + '\n');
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
