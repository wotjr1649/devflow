# Plan: change-check over-application and trigger gaps (#342)

## Goal
Implement the [spec](spec.md): the R1 boundary sentence, R2 descriptions from train failures, R3 measurement, R4 fix.

## Files and order
1. Runner subset: `tests/claude-pilot.cjs` (`--cases` parsed in `parseArgs`, applied to `plan().baseline` in `main`
   before preflight, refusals per spec R3), `tests/claude-pilot.test.js`, `docs/development.md`.
2. Boundary: `skills/devflow/SKILL.md` (R1), `docs/specs/lifecycle.md`, `tests/skills.test.js` (assert the R1
   paragraph verbatim with counterexamples; T15 oracle entries for the rewritten sentences per spec Preservation). Gate: `node tests/devflow-token-budget.cjs` passes and T15 and "safety-floor
   lines" pass with the merged paragraph, after any unpinned trims (spec R1); otherwise HOLD before step 6. Record the
   Common count and trims in the checkpoint.
3. Descriptions: `skills/{devflow,agent-instruction-design,write-prompts,decision-interview}/SKILL.md` frontmatter;
   `tests/skills.test.js` pins each new trigger phrase. Independent skills' `agents/openai.yaml` unchanged.
4. R4: `docs/research/host-facts.md`.
5. Local proof, commit (candidate 1).
6. Train loop in the owner's authenticated pane: `--cases` with the R3 train set at the candidate head; read only train
   results; revise wording only from train failures and re-run the failed train cases plus should-not guards, within $15.
7. After run (`--baseline`, $16) at the final candidate; S4 review sheets, blind Claude reviewers, ingest, report;
   AC1 labels and S1 paired difference against `artifacts/handoff/i342-ac1-baseline/`.
8. Checkpoint with results, PR (Korean body, `Refs #342`), CI, independent review (M0), merge commit.

## Git
Base origin/main 88523ef; branch `fix/342-change-check-scope`; worktree `.work/worktrees/342-change-check-scope`.
The #341 artifacts stay in the main tree under `artifacts/handoff/`; new runs write `artifacts/handoff/i342-train`
and `artifacts/handoff/i342-after`. Evaluated heads are committed and clean (runner preflight).

## Inputs and conditions
claude-sonnet-5-5, judge claude-haiku-5-5, Claude Code 2.1.337, Windows 11, 3 runs, `--base` and `--expect-head` =
the evaluated HEAD. In pwsh, Git's bin first on PATH. `tiktoken` installed from the lockfile (`npm ci`) for the budget
check.

Train set (`--cases`), from #341 valid failures in train families (`evals/split.json`) plus guards:
- trigger, should: `devflow--review-request`, `devflow--resolve-findings`, `devflow--merge-ready-en`,
  `devflow--resume-remaining-checks` (no valid trial at baseline), `agent-instruction-design--skill-description`,
  `agent-instruction-design--subagent-definition`, `write-prompts--audit-delegation`, `write-prompts--resume-prompt`,
  `decision-interview--one-binary-question`;
- trigger, should-not guard: `write-prompts--skill-prose`;
- behavior (both arms): `build-proof-ledger`, `change-check-unassigned`, `clarify-dependent-decisions`,
  `clarify-explicit-interview`, `clarify-independent-decisions`, `design-self-fix`, `plan-scope-proposal`.
That is 10 + 7 = 17 invocations (a behavior invocation runs both arms), 72 trials at 3 runs; at the #341 mean of $0.032 about $2.30 per pass, so one revision
re-run fits $6 with the runner's reserve.

## Commands and expected assertions
- `node --test --test-timeout=120000 tests/*.test.js`: all pass.
- `node tests/devflow-token-budget.cjs`: within every cap.
- `npm ci --prefix tests --include=dev --ignore-scripts --no-audit --no-fund` then `node tests/devflow-token-budget.cjs`:
  Common <= 1,450.
- `node tests/claude-pilot.cjs --baseline --cases <set> --runs 3 --dry-run ...`: exactly the 17 invocations above.
- Train: `node tests/claude-pilot.cjs --baseline --cases <set> --runs 3 --model claude-sonnet-5-5 --judge-model
  claude-haiku-5-5 --ceiling-usd <train left> --base <HEAD> --expect-head <HEAD> --out artifacts/handoff/i342-train`.
- After: the same without `--cases`, `--ceiling-usd 20`, `--out artifacts/handoff/i342-after` (375 trials, about $12
  at the #341 mean).
- AC1: `pairedInterval` from `tests/eval-stats.cjs` over per-case differences; status ok and upper bound below 0.
- `node tests/eval-analyze.cjs review-sheets`, `review-ingest`, `report ... --reviews`: the AC2 verdict lines "met".

## CI
The repository's required PR checks (Linux and Windows test runs); push only to the branch.

## Risks
- AC1 cases are not split, so the boundary sentence is tuned and judged on the same behavior cases; the sentence is
  general (it names record kinds, not cases) and the after run covers all 26.
- Reviewer change: #341's S4 used Codex, #342 uses Claude subagents; the baseline AC1 labels were redone by a Claude
  reviewer for that reason. "Assigned cases keep passing" compares reviewer verdicts across that change.
- Three runs leave AC2 at about 12 points half-width; an undetermined verdict is reported, not rounded up.
- Longer descriptions can be truncated or overlap; each stays at two sentences and should-not cases guard overlap.
- A trial above its reserve stops the run (S5); the excess is reported.

## Dependencies
An authenticated pane from the owner for steps 6-7. Ceilings $6 and $16 approved on 2026-12-07.

## Evidence links
`artifacts/handoff/i342-ac1-baseline/` (items, key, verdicts, baseline.json), `artifacts/handoff/i341-baseline/`,
`artifacts/handoff/i341-review-final2/`, later `artifacts/handoff/i342-train/` and `artifacts/handoff/i342-after/`.

## Decided
- AC2 judged on Claude only; Codex in #343 (owner).
- AC1 metric and S1 paired-difference verdict; baseline 14 of 77 (owner, Claude reviewer).
- Review boundary: tracked changes only (owner).
- Ceilings: train $6, after $16 (owner); raised to train $15, after $20 after candidate 2 (owner).
- Reviewers: Claude subagents (owner).
- Common token cap 1,450 after candidate 1 (owner).

## Rejected alternatives
- Running `claude plugin eval` directly for subsets: bypasses the runner's reserve, ceiling and clean-head checks.
- Removing the change-check rule from SKILL.md: weakens the assigned-change floor the Issue forbids weakening.
- A hook that blocks change-check without an assignment record: a code gate for a wording failure, and hooks are
  out of scope without explicit instruction.
- Editing descriptions against validation failures: breaks the fixed split.

Results go to the checkpoint or the evidence record, never here.
