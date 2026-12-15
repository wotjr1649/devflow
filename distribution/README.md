# Devflow plugin distribution

Devflow is a development workflow plugin for AI agents. It guides a change through plan, design, build, test, deploy
and maintain stages with approved documents and recorded evidence, with or without Git. GitHub Issues are optional.

Install Node.js 22 or later on your PATH for the helper's approval, delegation and merge checks. Install and update
`devflow@wotjr1649` through the [shared marketplace](https://github.com/wotjr1649/marketplace).
Use a host that supports the marketplace's `git-subdir` source. See the release notes for the verified host versions.
See the [Devflow source repository](https://github.com/wotjr1649/devflow) for usage, development and verification
documentation, and [GitHub Releases](https://github.com/wotjr1649/devflow/releases) for versioned release notes.

This package contains the host manifests and the skills with their helper script, templates and one conditional `SessionStart` registration generator.
Only a verified Windows profile can enable it. Installation alone leaves it inactive. Require trusted Node, shell and package paths with no runtime preloads.
Lean defaults on for verified new conversations. Use `devflow lean off` or `devflow lean on` for this conversation.
Compaction restores a reminder only. No choice is persisted. Its
commit message identifies the exact source commit. License and source credits accompany the package.
