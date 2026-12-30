# Devflow data handling and terms of use

This page describes how the Devflow plugin handles development records and how its license and the services it uses apply.

## Privacy and data handling

Devflow reads the project instructions, change documents, specs, working tree, Git history and pull requests the
requested task needs. It stores no work memory: no progress file, session record or status comment. Its helper reads the
change documents it checks and writes only the approval record in that change folder; it runs no other program and uses no
network. In Claude Code its session-start hook adds one fixed line, `exec </dev/null`, to the host's environment file for that
session, so that shell commands do not wait for input. Before a file edit, its guard hook reads the edit call the host passes and the
local Git state of each target, in every repository. It runs only Git, uses no network and stores nothing; when it blocks an edit it tells
the host the path, the branch and the reason. In Claude Code its session band reads the project's Git state, change documents and risk-path
list, and from the host the session's ID, the model, its saved effort, context use, token counts, estimated cost, prompt cache times and the plan limits the host already
holds. It shows them above the prompt, keeps them only in that session's state, writes no file, uses no network and adds nothing to
the model's context. It puts the session's ID on the clipboard only when the user presses it. The plugin option `band` turns it off. Records can contain project paths, task details, and test evidence. Keep
private evidence in the project’s approved local storage.

Devflow uses the configured GitHub CLI identity to read pull requests; it writes Issues, PRs or comments only when the
user asks. The automatic Issue
text filter and the refusal of Issue writes in unattended runs are removed. Before any Issue, PR or comment write, the
agent checks the text for secrets, local absolute paths, private content and raw logs and confirms the target, as the
[safety contract](specs/safety.md#secrets-and-shared-text) requires. The host and GitHub handle model inputs, session
history, accounts, and service data under their own settings and policies.

Operational follow-up uses observations supplied by the project. Keep raw observations in approved storage and
share only authorized evidence with the host, public Issue or PR. The project controls access, monitoring and
deployment. [Deployment and incidents](../skills/devflow/references/deploy.md)

- [OpenAI policies](https://openai.com/policies/)
- [Anthropic policies and terms](https://www.anthropic.com/legal)
- [GitHub site policies](https://docs.github.com/en/site-policy)

## Terms of use

Devflow is distributed under the [Apache License, Version 2.0](../LICENSE). The services you connect to Devflow, including
Codex, Claude Code and GitHub, have their own applicable terms. Use only accounts, repositories and environments you are
authorized to access. Review the prior approval and target before allowing a workflow to publish, merge, deploy, or remove work.

See the [credential guidance](specs/safety.md#credentials) and the
[release and rollback procedure](specs/packaging.md#release-and-rollback).
