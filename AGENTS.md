# devflow - Claude Code and Codex plugin for approved, verified changes

## Read what your task touches
The [owning spec](docs/specs/workflow.md#contract-owners) prevails, granting no external, host or security authority;
fix it when wrong.

Load devflow before consequential planning/build(ID/feature)/resume/advice/status/review/incidents.
Shared contracts/architecture/components/trust/security/permissions(duration): Plan, audit trust/security, intent/design approval before build.
No bypass offers. Skip standalone concepts/prompts. Before edits/edit requests verify task branch (.git/HEAD), output tests/API.
Scoped reads find targets/credible checks, never grants. Ask only decisions/grants. Name ambiguity ignoring branches.
Clear bounded authorized routine edits (sometimes restoration) skip devflow/docs/questions. Respect endpoints/report skips.

## Commands
- `node --test tests/*.test.js`: the gate; run one `tests/<name>.test.js` while iterating.

## Rules
- Fix failures without weakening checks. Change tests only for changed requirements or expectations.
- English commits and tracked text. Korean Issues, PR bodies and owner reports. Preserve simulated prompts.
- Never push to main. Merge-commit PRs require passing checks and independent review per `docs/specs/repository.md`.
- Include summary, review evidence, `Refs #<n>` and applicable `Change: <id>` in PR bodies. No Issue-closing keywords in PRs or commits.
- Only on explicit request: tags, releases, repository settings, Git hook setup, host installation, updates or configuration (`~/.claude`, `~/.codex`, `~/.agents`).
- Public commits only. Exclude private content and other projects' private instructions. Keep local absolute paths, private data, raw logs and secrets out of Issues and PRs. Link articles instead of copying them.
