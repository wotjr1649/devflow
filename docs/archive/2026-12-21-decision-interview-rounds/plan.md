# Plan: Interview in rounds and call the interview from Plan and Design

## Goal
Ship the round interview and the two stage calls ([spec](spec.md)).

## Files and order
1. `skills/decision-interview/SKILL.md`: replace with the exact text in the spec (description and body).
2. `skills/devflow-plan/SKILL.md` Clarify, after "Ask once for each unresolved material decision...": "When material
   owner decisions remain after lookup, use the decision-interview skill."
3. `skills/devflow-design/SKILL.md`, after "List the choices...": the same sentence.
4. `docs/specs/skills.md`: the contract sentence. Update tests only where they pin removed wording.
5. `skills/decision-interview/agents/openai.yaml`: `default_prompt` becomes "Use $decision-interview to interview me about
   an open decision I own." (added after the pull request review: the old prompt asked for one question at a time).

## Git
Base `origin/main` 777b541d; branch `change/decision-interview-rounds` (no upstream).

## Inputs and conditions
Windows, Node 26. Headroom: `skills.md` 2,300 of 5,000; largest route 2,091 of 2,500 (+about 15 each stage).
TUI runs: Claude Code test profile (`.work/plugin-test/claude-home`, `--plugin-dir` a detached worktree of the head,
`--model claude-sonnet-5-5`, accept edits); Codex test home reinstalled from the same worktree, TUI in default mode.
Fixtures: the four pilot scaffolds of the baseline, built fresh per run. A run ends after the first question round,
except one grill run per host that waits unanswered, then answers and runs to the next round. That run uses a
variant of the grill fixture whose proposal adds a fourth decision that exists only if SQLite is chosen (create the
database on first start or ship a migration script); the run answers SQLite.

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures.
- `node tests/devflow-token-budget.cjs`, `git diff --check`: exit 0.
- TUI: 4 fixtures x 2 runs x 2 hosts, plus the Codex TUI baseline on main for the same 8 runs (Codex baseline used
  `exec`) and Claude baseline runs for the design and no-decision fixtures. Record per run: interview load, question
  tool call, question count, omitted or premature decisions, recommendation, edits and, for the continued runs, what
  changed while unanswered and after the answer; screens and transcripts kept as private evidence. Thresholds and
  denominators are the spec's, per host.

## CI
Required checks on the pull request; `change-approval` checks this folder.

## Risks
Fewer answer rules in the standalone interview: approvals stay with the helper and Design. Codex default mode exposes
only `request_user_input_async`, which does not block: the skill names it and says to wait for the answers. Trigger routing after the description
edit is not measured (no headless run). Reverts with Git.

## Dependencies
A READY design audit on the current digest; owner approval of intent and design.

## Evidence links
None in the tree.

## Decided
See the intent.

## Rejected alternatives
Core wording (cost on every session); a 70-token tool and label rule set; headless measurement of question UI.

Results go to the PR body or the report, never here.
