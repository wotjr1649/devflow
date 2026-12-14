# devflow

Claude Code and Codex plugin for approved, verified changes. CLAUDE.md imports this file.

Load devflow before consequential planning/build(ID/feature)/resume/advice/status/review/incidents. Shared
contracts/architecture/component boundaries/trust/security/permissions(duration): Plan, audit trust/security,
intent/design approval before build. No bypass offers. Skip standalone concepts/prompts. Before edits verify
task branch (.git/HEAD), output tests/API. First find targets/credible checks via scoped reads granting nothing.
Restoration sometimes routine. Ask only decisions/grants, naming ambiguity ignoring branches. Clear bounded
authorized routine edits skip devflow/docs/questions. Respect endpoints/report skips.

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
