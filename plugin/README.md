# Devflow plugin distribution

Devflow is a development workflow plugin for AI agents. It guides a change through plan, design, build, test, deploy
and maintain stages with approved documents and recorded evidence, with or without Git. GitHub Issues are optional.

Install Node.js 24 or later on your PATH for the helper's approval, delegation and merge checks. Install and update
`devflow@wotjr1649` through the [shared marketplace](https://github.com/wotjr1649/marketplace).
Use a host that supports the marketplace's `git-subdir` source. See the release notes for the verified host versions.
See the [Devflow source repository](https://github.com/wotjr1649/devflow) for usage, development and verification
documentation, and [GitHub Releases](https://github.com/wotjr1649/devflow/releases) for versioned release notes.

Windows lean startup uses Git Bash in Claude Code and PowerShell in Codex. Both need Windows PowerShell on C: and
`C:\Program Files\nodejs\node.exe`. Enable the plugin in a trusted folder. Review the bundled
`SessionStart` definition in Codex with `/hooks`. Remove any manual lean registration before upgrade.

New conversations default to lean. Use `devflow lean off` or `devflow lean on` for this conversation.
If startup is unavailable, the entry uses the common rules to apply the default in a confirmed new conversation.
Compaction delivers the lean text again, applied unless the conversation shows you turned it off. No choice is persisted.

Plan, Design and Test read `devflow-restraint` to keep decisions and checks focused. Required approvals and checks stay in force.

The package commit identifies its source. License and source credits accompany the package.
