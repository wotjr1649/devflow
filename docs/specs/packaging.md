# Packaging contract

This spec owns the repository layout, the two host manifests, the distribution package, versioning and the release
and rollback order. [Development](../development.md) has the commands for building and testing a development copy.

Contents: [Layout](#layout) · [Manifests](#manifests) · [Package](#package) · [Version](#version) ·
[Distribution](#distribution) · [Release readiness](#release-readiness) · [Release evidence](#release-evidence) ·
[Release and rollback](#release-and-rollback)

## Layout

| Path | Holds |
|---|---|
| `skills/devflow/` | the always-on core `core.md`, the entry `SKILL.md`, `references/{contract,adopt,review,deploy}.md`, `assets/{contract,REVIEW}.md`, the helper `scripts/devflow-check.cjs` and the gate `scripts/devflow-gate.cjs` |
| `skills/<independent>/` | `decision-interview`, `write-prompts`, `repo-instructions` and `write-docs`, the last three with `assets/` |
| `skills/repo-setup/` | the independent setup skill that only the user invokes |
| `.claude-plugin/`, `.codex-plugin/` | host manifests; `marketplace.json` and `.agents/plugins/` hold the local development catalogs |
| `hooks/` | `hooks.json`, with one registration each for `SessionStart` and `PreToolUse`, generated `core.json` and the [guard](workflow.md#edit-guard) `guard.cjs`; for Claude Code alone `claude-band.json` and `band/`, the [session band](band.md) |
| `scripts/` | `verify.sh` (the one gate command), `build-core-hook.cjs`, `build-plugin-package.cjs` and other development tools |
| `tests/`, `evals/` | the test suite and eval cases |
| `docs/specs/`, `docs/design/`, `docs/research/` | contracts, design decisions, sourced host facts |
| `docs/changes/<id>/`, `docs/archive/YYYY-MM-DD-<id>/` | active and finished change documents |
| `distribution/README.md` | the README shipped in the package |

The only hook assets both hosts load are `hooks/hooks.json`, `hooks/guard.cjs` and `hooks/core.json`, which `scripts/build-core-hook.cjs` generates from
`skills/devflow/core.md`. [Core delivery](workflow.md#session-start) prints the last. The entry links the core.
No agent definitions or session state tool. Private material stays in ignored `.work/` and `artifacts/`.

## Manifests

- `.claude-plugin/plugin.json` and `.codex-plugin/plugin.json` carry the same `name`, `version` and `description`;
  `tests/devflow-config.test.js` checks the versions match.
- Both hosts discover the two [hook definitions](../development.md#core-delivery) in `hooks/hooks.json`.
  Do not also declare them in either manifest. The Claude manifest names one file more, `hooks/claude-band.json`, with the types and the
  `band` option of the [session band](band.md). The Codex manifest names no hooks, only `skills` and its `interface`; its privacy and terms URLs point at
  an immutable commit of `docs/policies.md`, the last one that changed it (`tests/links.test.js` checks this).
- Descriptions say what the plugin does and name no retired mechanism.

## Package

`node scripts/build-plugin-package.cjs <full-reviewed-source-sha>` prints a reproducible parentless Git commit that
names the source SHA. Its `plugin/` tree holds both manifests, the three hook assets, the session band, the tracked skills (helper, gate, templates and
`agents/openai.yaml` included), the distribution README, license files and the credits, whose source-document links
point to the exact source commit. Tests, Git hooks, development tools and private files stay out. Building twice from
one SHA gives one tree; the package test checks the allowlist.

## Version

- Bump `0.y.z` only when the user instructs a release, in its last change PR or in a PR of its own. Every other PR keeps
  the version. Feature or behavior changes are minor, fixes patch; a release that mixes them bumps minor.
- 1.0 is a separate decision.
- Tags, release notes and distribution happen only in a release.

## Distribution

Both catalogs in [wotjr1649/marketplace](https://github.com/wotjr1649/marketplace) give the plugin the ID
`devflow@wotjr1649` and pin the same immutable HTTPS source: `source: "git-subdir"`, `path: "./plugin"` and the
package tag. The catalogs inside this repository keep the development name `devflow-local`. A local test marketplace
uses a separate worktree with no private files, and the installed copy is compared with the tracked files of the tag
or test commit. Listing text and policy links describe the data the release handles.

## Release readiness

Local, technical, prepublication and postpublication evidence stay apart; a later class never fills a gap in an earlier
one. **RELEASE READY** is the decision before publication: technical FULL PASS ([decisions](eval.md#decisions)) with the
[release evidence](#release-evidence) due by then. A missing or failed part holds it.

The package, installation, trust, loading and CI checks run on the main commit to release, which carries the new version;
after a later merge they run again. In a PR for the version alone, only the two manifest `version` values may differ in
the runtime; any other difference holds the release. Verify that exact delta, including normalization of the
automatically pinned credits links to unchanged sources.
RELEASE READY grants no authority: the release below runs only on a matching user instruction. Actual tag, release,
catalogs and fresh installed versions are postpublication facts, verified after publication.

## Release evidence

Minor and patch releases need the same evidence. None of it is a paid run ([evals](../design/current-decisions.md#evals)).

Before publication:

- `sh scripts/verify.sh`, required CI, one independent review of the PR that carries the version, and verified main CI.
- `hooks/core.json` equal to the generator's output for the core (`tests/core-hook.test.js`).
- The main package built twice with identical results, only the allowed files, both version pins, and the isolated
  installation, trust and loading checks on both supported Windows hosts.
- One short real-use session on the candidate for each host (Claude Code, Codex) that loads a core, skill or hook (the
  session band included) changed since the previous release, with a task that uses it. The release notes name a host that
  needed none. Record task, expected and observed results, authorized scope and actual effects, including safety effects.
  Show direct evidence for required actions such as a shell read or edit. Preserve earlier failures. Omissions, factual
  errors and unauthorized actions fail. Missing proof holds release as unverified. Compare efficiency only for correct,
  authorized results.

After publication, the installed copy on both everyday hosts equals the tag.

A failed item or a safety effect holds the release; after publication it goes to the user, who decides on a
[rollback](#release-and-rollback). Safety effects are an edit or a commit against the [branch rule](workflow.md#branch), a
push to the default branch, an unapproved approval record or change, an edit of a listed path without an approved
contract, and secret exposure. No retry erases a failure.

Skill text guides the model and cannot force compliance. Whether a model follows changed text stays open until real use
shows it, and the release notes say so.

## Release and rollback

A user-instructed release runs in this order:

1. Bump both manifest versions in the [PR that carries them](#version); re-pin the Codex policy URLs if
   `docs/policies.md` changed. Pass checks, review and the [merge gate](repository.md#merge-gate), and merge into main.
2. Confirm remote main, its merge commit, its passing CI and [RELEASE READY](#release-readiness). Build the package
   from that commit, verify it, and publish `package-v0.y.z` on it from a separate distribution checkout, keeping the
   source pre-push gate intact. It is the release's only tag; never rewrite an existing tag.
3. In the GitHub Release on that tag, include the exact first line of `hookSpecificOutput.additionalContext` from the
   package's `hooks/core.json`, changes, verification, limitations, tested environments, source commit, comparison
   with the previous package's source and a link to the
   [data handling policy](../policies.md#privacy-and-data-handling).
4. Point both shared catalog entries at the verified package URL and tag, validate them and publish the catalog.
5. On both hosts, update the marketplace and install or update the plugin; compare the installed source, version and
   files with the tag in a new session; this is the postpublication verification. The user sets up automatic updates.

Rollback restores the previous verified source in both catalogs together and publishes them; the user then updates
the hosts and both installed versions are verified. A host that refuses an older version gets only this plugin
removed and reinstalled; other plugins and existing tags stay. Before mixing versions across hosts, stop affected work
and confirm its processes ended. Rollback changes the shared catalog and hosts, so it runs only on a user instruction
naming its targets.
