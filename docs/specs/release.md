# Release contract

This spec sets the version policy, how the plugin is distributed, and the order of a release and a rollback.

## Version

The `version` in the two plugin manifests must match; `tests/devflow-config.test.js` checks it.
Bump `0.y.z` only when the user instructs a release. Feature or behavior changes are minor, fixes are patch, and a
release that mixes them bumps minor. Ordinary Issue integration keeps the version. Moving to 1.0 is a separate decision,
and tags, release notes and distribution happen only in a release.
Install paths and runners read and use the manifest's version.

## Distribution

Both catalogs in [wotjr1649/marketplace](https://github.com/wotjr1649/marketplace) give the plugin the ID
`devflow@wotjr1649` and pin the same immutable HTTPS source. See [package generation and pinning](../local-development.md#build-the-distribution-package).

Describe both local and Issue-tracked use in listing metadata. Policy links target an immutable public revision
that describes the data handled by the release.

The two catalogs inside the devflow repository keep the development name `devflow-local`. Distribution registers the
shared catalog remotely or as a local clone.
A local test marketplace uses a separate worktree with no private files, and the installed copy is compared with the
tracked files of the tag or test commit. When moving from an old install, confirm the new install and Codex hook trust,
then disable the old plugin. Keep other plugins and settings.

## Release and rollback

A user-instructed release follows this order.

1. Bump both manifest versions per the [version policy](#version). Point the `.codex-plugin/plugin.json` privacy and
   terms URLs at the last commit that changed `docs/policies.md`; `tests/links.test.js` checks that the pinned policy
   is the current one. Pass checks, review and the [integration gate](repository.md#integration-and-ci), and integrate
   into main.
2. Confirm the remote main, its integration commit and its passing CI on that checkout. Build the
   [distribution package](../local-development.md#build-the-distribution-package) from that commit, verify it and
   publish its `package-v0.y.z` tag, the release's only tag. If a tag with the same name exists, do not rewrite it.
   Keep every existing tag.
3. Write changes, verification and limitations in that version's GitHub Release on the package tag. Name the source
   commit and link its comparison with the previous package's source. State the environments tested and link
   the applicable [data handling policy](../policies.md#privacy-and-data-handling). The version, package tag, release
   target and the source commit the package names must match.
4. Change both entries in the shared marketplace to the same verified package URL and tag, validate both entries and
   publish the catalog.
5. On both hosts, update the marketplace and install or update the plugin ([commands](../../README.md#install)).
   Compare the actual installed source, manifest version and files with the tag. Verify hook activation in a new
   session on each host and carry forward any environment limits in the verification record. The user sets up
   automatic updates separately on the host.

Before mixing versions across hosts or rolling back either host, stop work on affected assignments, confirm their
processes have exited, and reconcile any partial effects with a compatible host. Preserve the assignments, reviews,
check evidence and finding history. Keep those workspaces read-only, record the hold in instructions both hosts
read, and pause unattended workers and delivery. An older host can ignore newer evidence fields or lack the
assignment check entirely. Resume affected assignments only on a compatible host after it revalidates the
preserved work and the operator authorizes resumption.

Restore the previous verified source object in both catalogs together and publish, then the user updates the
marketplace and plugin again. Verify both installed versions and hook activation from fresh sessions. Keep the
workspace hold in force wherever the previous version cannot verify the preserved work.
On a host that refuses an older version by comparing versions, remove and reinstall only that plugin. Keep other
plugins and existing tags.
Rollback also changes the shared catalog and hosts, so it runs on a user instruction that names its targets and effects.
