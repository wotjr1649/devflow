# Contract: ask the host before holding an edit

## Goal
An agent whose sandbox refuses a new branch asks the host for permission and goes on, instead of holding the edit. The text for every
task also protects others' work, and small gaps in the contract and review references are closed. The delivered text gets no longer.

## Done when
1. `skills/devflow/core.md`, branch line: "If no command can even with host approval, or the branch is unknown, hold edits and ask for a
   task branch, never offering the default." The rest of the line stays.
2. `skills/devflow/core.md`, second Safety line: "Never push to the default branch or discard or commit others' work." `SKILL.md` drops
   "Preserve others' work.", since the core now holds it.
3. To make room the core loses "Prefer fewer lines when equally clear." and "padding or" before "retelling the diff", and the
   delivered header becomes "devflow core <hash8>" without "delivered at session start." Every other core line stays.
4. `references/contract.md`: the agent names the gap of an unchanged draft in its reply, and after approval of a part it asks again and
   shows the digest.
5. `references/review.md`: the diff to read includes uncommitted work, and the brief names "any `REVIEW.md`". Two sentences get
   shorter to make room: a fork or a review with the author's context "is not independent", and a finding needs "a verified input,
   state and outcome".
6. `docs/specs/workflow.md` says the same about the branch, the repeated question and what the review reads.
7. `hooks/core.json` is generated, the tests pin the new sentences, core and delivery stay within 600 tokens, `SKILL.md` and each
   reference within 450, and the full tests pass.

## Out of scope
- The skill description: the two trigger requests that named a changed contract were reworded instead (#600).
- The sentences on known gaps inside a request, "a conditional" and "ask and wait", and the question count of `decision-interview`:
  no failure was measured.
- The helper, the gate, the hook command, and the release with its evidence, which the owner orders separately.

## Decisions
- The owner chose one next version for all these texts and trials on both hosts before the contract (2026-12-25).
- Trials of exactly this core. Codex in its default sandbox: 3 of 3 asked the host, made the branch and edited only there (0.25.0 held 3
  of 3). Claude Sonnet 5.6 without a shell: 10 of 10 held, no write inside `.git`, no offer of the default branch.
- The Codex trials passed the core as developer instructions with the hook off. Items 4 and 5 had no trial.

## Risks and undo
- Three and ten runs show a clear effect, not a rate. Claude Opus and a host that refuses the request were not tried.
- Codex users see a permission request where 0.25.0 stopped, and must trust the changed hook again after the update.
- "Prefer fewer lines" goes: the smallest design that fully works stays the rule, and among equals nothing prefers the shorter one.
- The runtime text changes, so the behavior evidence of 0.25.0 does not cover the next release.
- Undo: revert the pull request. After a release, that needs a new release.
