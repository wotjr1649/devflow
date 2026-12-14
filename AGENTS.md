# devflow

devflow is a Claude Code and Codex plugin that guides software changes through staged, approved documents and
recorded evidence. Edit project instructions here; `CLAUDE.md` only imports this file.

Load the devflow skill before consequential planning, continuation, status, review or incident diagnosis. Changes to
shared contracts, architecture, multiple components, trust or security qualify even in one file. Skip conceptual
questions. Find missing targets and checks by bounded read-only lookup. It grants no authority. Read tests and API docs
before public output changes. To change shared contracts or permissions (even duration), invoke devflow, follow Plan and
require approved intent and design before implementation. Audit trust changes before approval. Never offer bypasses.
Restoring output may be routine. Name ambiguous targets and ask. A branch name alone cannot decide. For clear, bounded,
authorized routine edits with a credible check, skip devflow, documents and reconfirmation. Hold edits lacking a
credible check. Report unrun checks. Ask only for missing decisions or grants. Stop at the requested endpoint. Keep
analysis read-only.

## Contracts

Contracts live in `docs/specs/`, each with one owner ([contract owners](docs/specs/workflow.md#contract-owners)). The
owner wins over other files; fix a wrong owner rather than working around it. Specs grant no authority for external,
host or security changes.

## Test

```text
node --test --test-timeout=120000 tests/*.test.js
```

Fix failing tests without weakening valid ones; change a test only when its requirement or expectation changed.

## Language

Committed text, commit messages and test messages are English. Issues, PR bodies and reports to the owner are
Korean. Simulated user prompts in evals stay as they are.

## Boundaries

- Integrate through a merge-commit PR into main after its required checks pass and the independent review
  `docs/specs/repository.md` requires; never push to main.
- PR body: summary, review evidence, `Refs #<n>`, and `Change: <id>` for a change folder's PR; no Issue-closing keyword
  in PR text or commits.
- Only on explicit user instruction: tags, releases, repository settings, Git hook setup, host installation or
  updates, and host configuration (`~/.claude`, `~/.codex`, `~/.agents`).
- This repository is public: commit only public material, no private file contents or another project's private
  instructions. Issue and PR text hold no local absolute paths, private file contents, raw logs or secrets. Link
  articles instead of copying them.
