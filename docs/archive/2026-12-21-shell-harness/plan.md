# Plan: Real-use harness for the shell behavior cases

## Goal
Build the runner and guard of the [spec](spec.md), test them offline, then run the five cases once within 2 USD.

## Files and order
1. Tests first: `tests/shell-harness.test.js` (rules 1 to 7 with a fake host and a guard decision table). Confirm they fail on the base because the files are missing.
2. `evals/shell/guard.cjs` (rule 4).
3. `evals/shell/run.cjs` (rules 1 to 3 and 5 to 7).
4. `evals/routing/run.cjs`: the two exports of rule 8.
5. `docs/development.md` and `docs/specs/eval.md` (rule 9).

## Git
Base `0278261a` (origin/main), branch `change/shell-harness`, worktree `.work/worktrees/shell-harness`.

## Inputs and conditions
Claude Code 2.1.295 or later, Node with `--permission` and `--allow-net` (26 here), Git for Windows, PowerShell 7, `tiktoken` from `npm ci --prefix tests`. Local checks run under `tether`; POSIX behavior is checked by CI. The paid run uses an authorized herdr shell pane, a clean detached worktree at the PR head and an output folder outside the repository: `node evals/shell/run.cjs --plugin-dir . --out <private folder> --max-cost 2`. The runner's cost stop starts a trial only while the spend so far plus the larger of 0.4 USD and the costliest trial fits under 2 USD.

## Commands and expected assertions
- `node --test tests/*.test.js`: pass, no new skips.
- `node tests/devflow-token-budget.cjs`: pass, `docs/specs/eval.md` under 5,000.
- `git diff --stat 0278261a`: only the files above and this change folder; nothing under `evals/behavior/`.
- Paid run: the hook probe, then 15 trials, no `error` outcome, `guard` calls reconciled in every record, total at most 2 USD. Review each failing trial's trace and each denied guard call; report pass counts per case as real-use evidence.
- Review targets: a guard form wider than rule 4, a path check that a symlink, `..`, a drive letter or a case change escapes, a crash or missing log that lets a call run unguarded, a missing check rewrite, a timeout that leaves processes behind, grading that differs from rule 5, raw host text or a variable value in a record, a user or global setting touched.

## CI
Required checks of `.github/workflows/test.yml` on the PR head. The runner calls models and never runs in CI.

## Risks
- A guard parser gap runs a model-chosen command on the host. The decision table covers separators, substitution, redirects, quoting, escapes, options and paths; `dontAsk` without Bash, Edit or Write preapprovals stays as the fallback, and the Node permission model limits `node check.cjs`. None of these is a boundary against hostile code; the inputs are this project's own.
- A run-scoped `--settings` hook might not load under `--setting-sources project`. The hook probe stops the run before any case trial. If loading failed in a later trial alone, no rule allows Bash, Edit or Write, so `dontAsk` denies them, but the host's built-in read-only commands in the working directory could still run before reconciliation stops the run.
- If a guard `allow` does not lift `dontAsk` for Bash, Edit or Write, every such call is denied; the first trial shows it and the run stops without unguarded effects.
- The allowlisted environment can drop a variable the host needs, such as a proxy; the run then fails without effects.
- An empty `CLAUDE_CONFIG_DIR` might stop authentication; the first trial then ends as a host error with no spend and the run stops.
- A timeout can leave processes running; the run stops and keeps the folder for the operator.
- The prompts keep the bare `/devflow-<stage>` command; if `claude -p` does not resolve it for a plugin skill, the traces show it and the fix needs a design change.
- Exact command forms deny variants the graders accept, such as a helper path held in a shell variable; such a trial fails rather than runs unguarded, and the trace review names it.
- Real use differs from plugin eval (system prompt, possible user memory), so results are evidence, not verdicts.
- Undo: revert the PR. The paid run changes nothing outside temporary folders and the private output folder.

## Dependencies
READY trust and security audit from the Codex reviewer pane naming the design digest, then one joint owner approval.

## Evidence links
None.

## Decided
Owner: `claude -p` harness without an OS sandbox, allow rules plus a PreToolUse guard, five cases with three trials within 2 USD; implementer Claude Sonnet pane, reviewer Codex pane, this session leads and drafts.

## Rejected alternatives
- WSL2 or another OS sandbox: the owner does not use one.
- Permission patterns alone: the Claude Code documentation says they are no security boundary.
- Rewriting the prompts to `/devflow:devflow-<stage>`: it would change the case input the graders were written for.
- Allowing every Bash command in a temporary folder: a model-chosen command could reach the rest of the host.

Results go to the PR body or the report, never here.
