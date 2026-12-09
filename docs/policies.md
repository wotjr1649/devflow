# Devflow data handling and terms of use

This page describes how the Devflow plugin handles development records and how its license and the services it uses apply.

## Privacy and data handling

Devflow reads the project instructions, change documents, specs, working tree, Git history and pull requests the
requested task needs. It stores no work memory: no progress file, session record or status comment. Its helper reads the
files it checks and, for a delegation check, writes one snapshot of local paths and hashes outside the work tree, deleted
when the check completes or after 7 days. Records can contain project paths, task details, and test evidence. Keep
private evidence in the project’s approved local storage.

Devflow uses the configured GitHub CLI identity to read pull requests and, during a delegation check, the origin
repository's refs, Issues and comments; it writes Issues, PRs or comments only when the user asks. The automatic Issue
text filter and the refusal of Issue writes in unattended runs are removed. Before any Issue, PR or comment write, the
agent checks the text for secrets, local absolute paths, private content and raw logs and confirms the target, as the
[safety contract](specs/safety.md#secrets-and-public-text) requires. The host and GitHub handle model inputs, session
history, accounts, and service data under their own settings and policies.

Operational follow-up uses observations supplied by the project. Keep raw observations in approved storage and
share only authorized evidence with the host, public Issue or PR. The project controls access, monitoring and
deployment. [Maintain stage](../skills/devflow-maintain/SKILL.md)

- [OpenAI policies](https://openai.com/policies/)
- [Anthropic policies and terms](https://www.anthropic.com/legal)
- [GitHub site policies](https://docs.github.com/en/site-policy)

## Terms of use

Devflow is distributed under the [Apache License, Version 2.0](../LICENSE). The services you connect to Devflow, including
Codex, Claude Code and GitHub, have their own applicable terms. Use only accounts, repositories and environments you are
authorized to access. Review the prior approval and target before allowing a workflow to publish, merge, deploy, or remove work.

See the [credential guidance](specs/safety.md#credentials) and the
[release and rollback procedure](specs/packaging.md#release-and-rollback).
