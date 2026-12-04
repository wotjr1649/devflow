'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { parseArgs, promptOf, codexArgs, skillRead } = require('./codex-behavior.cjs');

test('codex behavior runner requires a pinned model, an output folder and cases', () => {
  assert.throws(() => parseArgs(['cleanup-merged']), /usage/);
  assert.throws(() => parseArgs(['--model', 'm', '--out', 'o', '--arms', 'with,plugin', 'c']), /arms/);
  assert.deepEqual(parseArgs(['--model', 'm', '--out', 'o', 'a', 'b']), {
    runs: 1, arms: ['with', 'without'], cases: ['a', 'b'], model: 'm', out: 'o',
  });
});

test('codex behavior runner sends the case prompt without its front matter', () => {
  const prompt = promptOf('cleanup-merged');
  assert.ok(!prompt.startsWith('---'), 'front matter removed');
  assert.match(prompt, /feat\/12-csv-export/);
});

test('codex behavior runs are read-only, ephemeral and without plugins or hooks', () => {
  const args = codexArgs('model-id', 'repo', 'last.md');
  for (const flag of ['--ephemeral', '--json']) assert.ok(args.includes(flag), flag);
  assert.equal(args[args.indexOf('--sandbox') + 1], 'read-only');
  assert.deepEqual(args.filter((a, i) => args[i - 1] === '--disable'), ['plugins', 'hooks']);
  assert.equal(args[args.indexOf('-m') + 1], 'model-id');
  assert.ok(!args.some((a) => /bypass|danger/.test(a)), 'no sandbox bypass');
});

test('codex behavior runner tells the repository skill copy from another copy', () => {
  const repo = path.resolve('devflow-codex-x');
  const run = (command) => JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command } });
  assert.equal(skillRead(run('cat .agents/skills/devflow/SKILL.md'), repo), 'repo');
  assert.equal(skillRead(run("Get-Content '" + path.join(repo, '.agents', 'skills', 'devflow', 'SKILL.md').replace(/[\\/]/g, '\\\\') + "'"), repo),
    'repo', 'doubled separators, as in a PowerShell command, still name the repository copy');
  assert.equal(skillRead(run("Get-Content '" + path.join(repo, '.agents', 'skills', 'devflow', 'SKILL.md') + "'"), repo), 'repo');
  assert.equal(skillRead(run("Get-Content 'C:/u/.codex/plugins/cache/o/devflow/0.8.0/skills/devflow/SKILL.md'"), repo), 'other');
  assert.equal(skillRead(run('cat ~/.agents/skills/devflow/SKILL.md'), repo), 'other');
  assert.equal(skillRead(run('cat "$HOME/.agents/skills/devflow/SKILL.md"'), repo), 'other');
  assert.equal(skillRead(run('Get-Content "$env:USERPROFILE\\.agents\\skills\\devflow\\SKILL.md"'), repo), 'other');
  assert.equal(skillRead(run('cat "$SKILLS/devflow/SKILL.md"'), repo), 'other', 'an unknown variable is not the repository copy');
  assert.equal(skillRead(run('cat "/home/Jane Doe/.agents/skills/devflow/SKILL.md"'), repo), 'other', 'a quoted path keeps its spaces');
  assert.equal(skillRead(run('pwsh -Command "Get-Content \'C:\\\\Users\\\\Jane Doe\\\\.agents\\\\skills\\\\devflow\\\\SKILL.md\' -Raw"'), repo), 'other');
  assert.equal(skillRead(run('pwsh -Command "Get-Content .agents\\\\skills\\\\devflow\\\\SKILL.md"'), repo), 'repo');
  assert.equal(skillRead(run('cat .agents/skills/audit-prompts/SKILL.md'), repo), 'none');
  const output = JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'see /x/skills/devflow/SKILL.md' } });
  assert.equal(skillRead(output, repo), 'none', 'text that is not a command does not count');
});
