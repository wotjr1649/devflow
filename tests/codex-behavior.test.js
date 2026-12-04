'use strict';

const assert = require('node:assert/strict');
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
  assert.equal(skillRead('{"command":"cat .agents/skills/devflow/SKILL.md"}'), 'repo');
  assert.equal(skillRead('{"command":"Get-Content \'C:\\\\t\\\\r\\\\.agents\\\\skills\\\\devflow\\\\SKILL.md\'"}'), 'repo');
  assert.equal(skillRead('{"command":"Get-Content \'C:/u/.codex/plugins/cache/o/devflow/0.8.0/skills/devflow/SKILL.md\'"}'),
    'other');
  assert.equal(skillRead('{"command":"cat .agents/skills/audit-prompts/SKILL.md"}'), 'none');
});
