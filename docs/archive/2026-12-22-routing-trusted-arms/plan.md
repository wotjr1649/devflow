# Plan: Codex routing arms in trusted folders

## Goal
Ship the [intent](intent.md). Small path: one option, one helper, two spec sentences, one command line, tests.

## Files and order
The lead edits directly: `evals/routing/run.cjs`, `tests/routing-eval.test.js`, `docs/specs/eval.md`,
`docs/development.md`.

## Git
Base `origin/main` 94455013; branch `change/routing-trusted-arms` in the main checkout.

## Contract changes
- `run.cjs`: option `arms` in `OPTIONS`; `parseArgs` throws the usage when `--host codex` lacks it. Usage line:
  "--arms <dir>  fixed folder for the Codex arms A and B, trusted once in the active CODEX_HOME (required with --host
  codex)". New exported `codexArms(dir)`: `root = path.resolve(dir)`; if `root/A` or `root/B` exists (`lstat`, so a link
  counts), it throws "<path> exists; remove it after checking it is an earlier routing arm" before any change; otherwise
  it creates `root` (recursive), then A and B each with a non-recursive `mkdirSync`, which fails if another run made it
  meanwhile, and records each one it made in the caller's `owned` list right after it succeeds (`codexArms(dir, owned)` returns `root`).
  After making the arms and `--out`, `main` compares their real paths (links and case resolved) and refuses an `--out`
  equal to or inside `A` or `B` before any host runs, since cleanup would remove the records.
  `buildArm` then fills those empty folders. `main` resolves the root before building: `codexArms(a.arms)` for Codex,
  `mkdtemp` for Claude Code. `buildArm` returns absolute paths, used for `cwd` and `-C`. `finally` removes only the
  owned folders for Codex (also after a failed build or a failed second mkdir) and the whole temporary root for Claude Code.
- Tests: existing `parseArgs` codex cases pass `--arms`; a codex case without it throws the usage; `codexArms`
  returns an absolute path for a relative one; an existing A (or B alone) makes it throw with both folders and their
  files untouched; a B created between the check and its mkdir stays untouched while the owned A is removed; `main` with
  a stub host removes A and B after a run and after a host failure, keeping the parent.
- `docs/specs/eval.md`: "renames them in a temporary copy" becomes "renames them in fresh copies"; the Codex sentence
  adds "in the fixed arm folders `--arms` names, which the owner trusted once in that profile (Codex 0.179.0 delivered
  no core in an untrusted folder)"; the delivery check sentence adds "(for Codex without `--ephemeral`, so the session
  record can be read)", since an ephemeral exec leaves no record of its input.
- `docs/development.md`: the Codex command gains `--arms (Join-Path $devflowTestRoot 'routing-arms')`, and the text
  before the block says the owner trusts `routing-arms/A` and `B` once in that profile.

## Inputs and conditions
Windows, Node 26, Codex CLI 0.179.0.

## Commands and expected assertions
`tether --timeout 900 -- node --test tests/*.test.js`: 0 failures; `node tests/devflow-token-budget.cjs` and
`git diff --check`: exit 0.

## CI
Required checks on the pull request; `change-approval` checks this folder.

## Risks
See the intent.

## Dependencies
Owner approval after the Codex adversarial review.

## Evidence links
Issue #561; PR #562.

## Decided
See the intent.

## Rejected alternatives
Removing earlier arms recognised by content: a folder with the same `CLAUDE.md` could hold user files. A per-call trust override (`-c` projects trust): the runner would grant folder trust. `--trust`: persists trust for
every new temporary folder. `--dangerously-bypass-hook-trust`: breaks the trust rule.

Results go to the PR body or the report, never here.
