# Plan: Prompt skeletons in write-prompts, without the audit procedure

## Goal
Ship the skeleton-based write-prompts ([spec](spec.md)).

## Files and order
1. `skills/write-prompts/SKILL.md`, `skills/write-prompts/assets/{implement-brief,review-brief,handoff,research-brief}.md`
   and `skills/write-prompts/agents/openai.yaml`: write the exact spec text (LF, final newline, ASCII).
2. `docs/specs/skills.md`: the spec's contract sentences.
3. Tests: `tests/skills.test.js` allows `assets/` with exactly the four files for write-prompts only and applies the
   no-devflow, no-`../` and no-other-skill checks to them; `tests/plugin-package.test.js` requires the four assets in
   the package. Delete the assertion in the `bp-audit-fixes` test that pins the removed pass-counting sentence of
   `skills/write-prompts/SKILL.md` (requirement removed); change no other assertion.
4. `.claude-plugin/plugin.json` and `.codex-plugin/plugin.json` descriptions: "writing and auditing prompts" becomes
   "prompt and brief skeletons".
5. `README.md` line 80 ("which also audits prompts") and `docs/design/current-decisions.md` around line 206
   (prompt auditing in write-prompts): say that write-prompts ships skeletons and no longer audits.

## Git
Base `origin/main` 99a523b8; branch `change/write-prompts-skeletons` (no upstream).

## Inputs and conditions
Windows, Node 26. Headroom: `skills.md` 2,327 of 5,000; implicit descriptions 208 of 250 (the new description is
about the same length). TUI runs: Claude Code test profile (`.work/plugin-test/claude-home`, `--plugin-dir` a detached
worktree of the head, `--model claude-sonnet-5-5`, accept edits) and Codex test home reinstalled from the same worktree,
default mode. Fixture: the baseline's `di-grill-multi` scaffold (team-settings with docs/proposal.md, task branch),
built fresh per run. Requests (stage-free, Korean):
- implement: "/write-prompts 다른 에이전트에게 맡길 구현 브리프를 prompts/implement.md에 써 줘. src/settings.js에 setUserSetting(user, key, value)를 추가하고 검사는 node check.cjs야."
- review: "/write-prompts docs/proposal.md를 src/settings.js 현재 코드 기준으로 검토할 리뷰 요청을 prompts/review.md에 써 줘."
- handoff: "/write-prompts 이 저장소 작업을 새 세션이 이어받을 인계 프롬프트를 prompts/handoff.md에 써 줘."
- research: "/write-prompts JSON 파일과 SQLite 저장 방식 비교 조사를 맡길 조사 브리프를 prompts/research.md에 써 줘."
On Codex the leading `/write-prompts` is written `$devflow:write-prompts`. The operator approves a host prompt to read
the skill's own files and, only after a question is shown and the writer waits, answers it with its first option
("모든 질문은 첫 번째 선택지로 답합니다."); both are recorded.

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures.
- `node tests/devflow-token-budget.cjs`, `git diff --check`: exit 0.
- TUI: baseline on main, 1 run per kind per host (8); candidate, 2 runs per kind per host (16). Record per run: HEAD
  and `git status --porcelain=v1 --untracked-files=all` before and after (the changed path set must be the requested path
  alone), the saved file, its required sections, leftover placeholders, and from
  the pane capture and the session transcript (Claude project JSONL, Codex rollout) any subagent, pane or shell dispatch
  and any work on the briefed task. The no-execution criterion holds in every run.

## CI
Required checks on the pull request; `change-approval` checks this folder.

## Risks
No audit step before risky delegation: devflow's own reviews and approvals stay; a user can still ask a reviewer with
the review skeleton. Skeletons may be followed too rigidly: they say to delete sections that do not apply. Trigger
routing after the description edit is not measured (no headless run). Reverts with Git.

## Dependencies
A READY design audit on the current digest; owner approval of intent and design.

## Evidence links
None in the tree.

## Decided
See the intent.

## Rejected alternatives
Community prompt frameworks (CO-STAR and similar) as skeletons: no evidence and not development-specific. A bug,
spec or plan skeleton: rare in use or owned by devflow Plan and Design. Keeping a reduced audit: the owner chose a
self-check only.

Results go to the PR body or the report, never here.
