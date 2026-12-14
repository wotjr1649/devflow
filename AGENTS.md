# devflow

Claude Code and Codex plugin for approved, verified changes. CLAUDE.md imports this file.

Load devflow before consequential planning, implementation, continuation (handoff advice too), status, review or
incident diagnosis. Even one-file shared contract, architecture, multicomponent, trust, security or permission
(including duration) changes need devflow, Plan and approved intent and design before implementation. Audit
trust before approval. Never offer bypasses. Skip standalone concepts and prompt writing. Find missing
targets/checks read-only in scope. Reads grant no authority. Before public output changes read tests/API docs.
Restoration may be routine. Name ambiguous targets and ask, never guess from branches. Verify Git task branch
before edits. Clear bounded authorized routine edits skip devflow/docs/confirmation. All edits require credible
checks. Report unrun checks. Ask only for missing decisions/grants. Stop at requested endpoints. Analyze
read-only.

## Contracts

Fix the [owning spec](docs/specs/workflow.md#contract-owners) when wrong. It prevails but grants no external,
host or security authority.

## Test

```text
node --test --test-timeout=120000 tests/*.test.js
```

Fix failures without weakening checks. Change tests only for changed requirements or expectations.

## Language

English commits and tracked text. Korean Issues, PR bodies and owner reports. Preserve simulated prompts.

## Boundaries

- Never push to main. Merge-commit PRs require passing checks and independent review per `docs/specs/repository.md`.
- Include summary, review evidence, `Refs #<n>` and applicable `Change: <id>` in PR bodies. No Issue-closing keywords in PRs or commits.
- Only on explicit request: tags, releases, repository settings, Git hook setup, host installation, updates or configuration (`~/.claude`, `~/.codex`, `~/.agents`).
- Public commits only. Exclude private content and other projects' private instructions. Keep local absolute paths, private data, raw logs and secrets out of Issues and PRs. Link articles instead of copying them.
