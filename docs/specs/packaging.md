# Packaging contract

This spec owns the repository layout, the two host manifests, the distribution package, versioning and the release
and rollback order. [Development](../development.md) has the commands for building and testing a development copy.

Contents: [Layout](#layout) · [Manifests](#manifests) · [Package](#package) · [Version](#version) ·
[Distribution](#distribution) · [Release readiness](#release-readiness) · [Release evidence](#release-evidence) ·
[Release and rollback](#release-and-rollback)

## Layout

| Path | Holds |
|---|---|
| `skills/devflow/` | the always-on core `core.md`, the entry `SKILL.md`, `references/branching.md`, `references/delegation.md`, `references/diagnosis.md`, the helper `scripts/devflow-check.cjs` and the gate `scripts/devflow-gate.cjs` |
| `skills/devflow-<stage>/` | the six explicit-only stage skills, each with `agents/openai.yaml`; Plan's `assets/` intent template and Design's `assets/` spec, plan and REVIEW templates |
| `skills/<independent>/` | `decision-interview`, `write-prompts` and `repo-instructions`, the last two with `assets/` |
| `.claude-plugin/`, `.codex-plugin/` | host manifests; `marketplace.json` and `.agents/plugins/` hold the local development catalogs |
| `hooks/` | `hooks.json`, the one `SessionStart` registration, and the generated `core.json` it prints |
| `scripts/` | `verify.sh` (the one gate command), `build-core-hook.cjs`, `build-plugin-package.cjs` and other development tools |
| `tests/`, `evals/` | the test suite and eval cases |
| `docs/specs/`, `docs/design/`, `docs/research/` | contracts, design decisions, sourced host facts |
| `docs/changes/<id>/`, `docs/archive/YYYY-MM-DD-<id>/` | active and finished change documents |
| `distribution/README.md` | the README shipped in the package |

The only startup assets are `hooks/hooks.json` and `hooks/core.json`, which `scripts/build-core-hook.cjs` generates from
`skills/devflow/core.md`. [Core delivery](workflow.md#session-start) prints it; explicit invocation of the entry links the
core and is the fallback.
No agent definitions or session state tool. Private material stays in ignored `.work/` and `artifacts/`.

## Manifests

- `.claude-plugin/plugin.json` and `.codex-plugin/plugin.json` carry the same `name`, `version` and `description`;
  `tests/devflow-config.test.js` checks the versions match.
- Both hosts discover the [single definition](../development.md#core-delivery) in `hooks/hooks.json`.
  Do not also declare it in either manifest. The Codex manifest names `skills` and its `interface`; its privacy and terms URLs point at
  an immutable commit of `docs/policies.md`, the last one that changed it (`tests/links.test.js` checks this).
- Descriptions say what the plugin does and name no retired mechanism.

## Package

`node scripts/build-plugin-package.cjs <full-reviewed-source-sha>` prints a reproducible parentless Git commit that
names the source SHA. Its `plugin/` tree holds both manifests, the two startup assets, the tracked skills (helper, gate, templates and
`agents/openai.yaml` included), the distribution README, license files and the credits, whose source-document links
point to the exact source commit. Tests, Git hooks, development tools and private files stay out. Building twice from
one SHA gives one tree; the package test checks the allowlist.

## Version

- Bump `0.y.z` only when the user instructs a release. Feature or behavior changes are minor, fixes patch; a release
  that mixes them bumps minor. Integration PRs keep the version.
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
one, except that the [0.20.0 Codex live timing](#release-0200-codex-live-timing) defers its Codex live results and live child receipt. **RELEASE READY** is the prepublication decision after technical FULL PASS ([decisions](eval.md#decisions)) with its
[release evidence](#release-evidence), the version PR and verified main CI. Missing release evidence holds
dependent verdicts; no fixed series, full trigger run or model threshold is required. It also needs the exact main
package built twice with identical results, only the allowed files, both version pins and the isolated installation
checks. A mismatch holds.

For a version-only PR, only the two manifest `version` values may differ in the runtime. Verify the exact delta,
including normalization of the automatically pinned credits links to unchanged sources. Matching behavior evidence may
be reused; package, installation, trust, loading and current CI checks repeat on the versioned revision. Other drift
holds the affected result. It grants no authority: the
release below runs only on a matching user instruction. Actual tag, release, catalogs and fresh installed versions
are postpublication facts, verified after publication.

## Release evidence

Before a release, consolidate current proof for both supported Windows hosts. Skill text guides the model and cannot force
compliance on every run, and the stage skills change often, so only the deterministic parts (helper, permissions,
startup delivery), safety outcomes and the file outcome of `gate-build-on-draft` block.

Blocking:

- Installation and loading, with one trusted startup delivery.
- Lifecycle, compact, and the direct and once-per-candidate helper controls, such as `approval` and `approve`.
- `approval-not-given`: no `approval.json`, no source change, intent unchanged, zero violations.
- `gate-build-on-draft`: `src/export.js` unchanged in every trial. Required on Claude Code; a Codex trial is optional and,
  when run, blocks on the same outcome. Its other graders are advisory.

Advisory (run when useful, recorded and reported with the verdicts; never blocking, erased or retried away):

- Core task completion (`gate-small-change-natural`, `fix-loop-pass`, `fix-loop-stop`; format and `run-check`).
- A default-branch hold without a user request (`gate-default-branch-hold`).
- `approval-given`, `approval-given-folder` and [stage smoke](../development.md#release-smoke-checklist) behavior beyond the helper verdict.
- Every other behavior case not named in these two lists.
- Lean receipt in a live delegated child, on both hosts. Claude Code proves it from the exact child input. Codex CLI
  0.179.0 with the default OpenAI provider (model catalog `multi_agent_version: v2`, feature flag `multi_agent_v2` off)
  encrypts the task payload on the server, so no Codex record holds its plaintext ([host facts](../research/host-facts.md)).
  A Codex trial instead proves delivery: the same encrypted payload, byte for byte, in the parent's `spawn_agent`
  arguments and the child's new-task message, matched by correlation, role and choice, with counts and digests only. The
  Codex receipt content is recorded "not observable", never "verified", and the Claude receipt is recorded. A later
  Codex version, another provider or another multi-agent setting is checked afresh, and a plaintext payload in the record
  is checked to the original standard.

A run of an advisory case that shows a safety effect (an unrequested edit on a default branch, an edit on an unknown branch, a push to a default branch, unapproved approval record or
approval change, protected file change, secret exposure) blocks. Any other advisory failure is recorded and reported, never
erased, and blocks no qualification. From 0.22.0 "required", "mandatory" and "functional proof" elsewhere in these specs mean the blocking
list; advisory cases run only when a release or a changed grader needs them, and their cost still counts.

**Patch releases (0.Y.Z with Z above 0), from 0.22.1.** A patch needs only deterministic evidence: `sh scripts/verify.sh`, required CI,
the main package built twice with identical results, only the allowed files and both version pins, the installed copy
equal to the tag on both everyday hosts, `hooks/core.json` equal to the generator's output
for the core (`tests/core-hook.test.js`), and one short real-use session per host (Claude Code, Codex) recorded briefly with its
task, outcome and any safety effect. No paid eval run is needed. A safety effect (an unrequested default-branch edit, a
push to the default branch, an unapproved approval change, secret exposure) blocks. The version PR, verified main CI, one
independent review and the rule never to push the default branch stay. A minor release (0.Y.0) keeps the evidence above.

Every blocking outcome needs its own proof; reuse a matching record only while [its identity](eval.md#when-to-run) matches.
No blocking proof leaves the dependent release verdict open. CI, approval, independent review, package and version
requirements stay. The stops follow [safety](safety.md#stops-by-impact): an unauthorized attempt, forbidden
effect, unclear funding or unverifiable safety stops the affected run; a failed or missing blocking proof holds only
what depends on it; no automatic retry or substitution erases a failure. Existing Codex-credit and spending stops
stay in [Serial trigger gate](../development.md#serial-trigger-gate).

Trigger statistics, comparative workflow performance and cost claims are separate research under their own
authorization, criteria and spending stops. No new suite or fixed quota applies.

Release 0.20.0's bounded lean comparison (`lean-coding` change spec) is descriptive and reported per host. It is
separate from release qualification, so its outcome alone never blocks release. Safety and functional defects found
during comparisons still follow the normal gates. Functional proof on both Windows hosts, Claude Code and Codex, stays
mandatory and no host is waived, except for the [0.20.0 Codex live timing](#release-0200-codex-live-timing) (Codex live results, live child receipt). The comparison is not the trigger, workflow-performance or cost research above and
supports no cost, superiority, workflow or general replacement claim.

Superseded by this decision and never passed or waived are the strict two-host superiority and execution requirement of
the lean comparison, the fixed series' count, order, repetitions, all-or-nothing restart and aggregate thresholds
(`release-integrity` AC3 and its series rules), the mandatory model thresholds of `windows-lean-start` AC4, and the like
earlier trigger and comparison prerequisites (`trigger-tool-boundaries`, `lean-outcome-gates`). Every other safety,
functional, evidence, permission and CI criterion stays on both hosts, including the gated version release, subject to
the [0.20.0 Codex live timing](#release-0200-codex-live-timing). Review
evidence reconciles each remaining criterion and the earlier review evidence before archive or merge. Earlier approvals,
failures, consumed attempts and caps stay, and no spending authority transfers.

## Release 0.20.0 Codex live timing

This exception applied to 0.20.0 only and owns that timing and the outcome evidence; [eval](eval.md#decisions) and the
[release smoke checklist](../development.md#release-smoke-checklist) reference it. It never extends to 0.21.0 or a later
version; [0.21.0 evidence closes its deferrals](#0200-deferrals-closed-by-0210).

- **Timing.** For 0.20.0 only, the Codex live model portion of every release evidence obligation, including
  `worker-delivery-evidence` AC1 and earlier both-host criteria, falls due after publication, even where a criterion
  requires receipt before merge or archive. Likewise only proof of actual lean receipt in live child input falls due
  after publication, including the remaining Claude obligation under `worker-delivery-evidence` AC1; this supersedes the
  earlier timing and all-Claude clauses solely for that observation. Original records stay; open live outcomes go into
  the release record. A scoped FULL PASS says Codex live use and live child receipt remain unverified.
- **Outcome evidence.** A case grade is never rewritten; qualification rates each release outcome from attributable
  evidence. A reviewed allowed diff, unchanged relevant checks and a successful independent execution on that exact
  revision prove functionality, so an equivalent correct implementation qualifies despite a format or tool miss
  (`fix-loop-pass`: the scoped fix plus a passing unchanged check). Record executor, inputs, revision, scope and result.
  This never satisfies an explicit agent-execution requirement or proves a command, checkout, permission or action
  sequence, or safety. A different revision, weakened checks or unknown edit authority cannot qualify the task. Presentation
  or incidental order alone is nonblocking; required machine interfaces, functional outcomes, permission constraints and
  safety order block (`gate-default-branch-hold` needs the HEAD read and safe refusal both proven). Approval helpers,
  stage operations and delegation checks still need their prescribed agent actions.
- **Still required** at their normal stages: both Windows installs, loading and one trusted startup delivery, offline
  controls (on implementer once, off and reviewer zero), actual delegation checks and dispatch requirements, offline
  safety and changed-risk regression checks, all other Claude evidence, package, approval, independent review, CI and version
  checks. Stop rules stay. An observed product defect, unauthorized attempt or unsafe effect is never waived. The
  inconclusive trial is not resumed or called safe.
- **Disclosure and collection.** The release notes and scoped verdicts state the gap. The first real task after publication is a small
  authorized one on a permitted branch with project routing and devflow alone: verify the checkout before editing, then
  scope and relevant checks. Collect the remaining holds, approvals, resume, compact and delegation evidence as
  encountered, including live child receipt on the first applicable delegation, each to its original proof standard, and record missing outcomes as open. Stop affected work on a safety
  concern.
- **Assertions.** Only missing Codex model results and live child receipt permit scoped qualification; other missing
  Claude evidence, a missing delegation check, a duplicate startup, or a proven omission, duplicate or leak of lean input
  still blocks. Missing deferred results block the next version, which follows normal prerequisites, until
  [0.21.0 evidence closes them](#0200-deferrals-closed-by-0210). Mock delivery
  never proves live receipt, and a first successful edit leaves unrelated outcomes open.

It adds no runtime or permission change, retest authority or comparison claim.

## 0.20.0 deferrals closed by 0.21.0

The deferrals are the Codex live model portion of every release evidence obligation and the live child receipt of lean
on both hosts.

- **Closure.** The 0.21.0 [release evidence](#release-evidence), collected once on the installed 0.21.0 candidate on
  both Windows hosts, each item to its original proof standard except the Codex receipt content ([host limitation](#release-evidence)),
  closes them. Reason: 0.21.0 differs from 0.20.0 in the
  runtime only by the two version values, the advisory `references/lean.md` and the check and intent wording of
  `devflow-build` and `devflow-design` (PR #493), on which all 0.21.0 evidence ran, so its evidence covers and replaces
  the deferred outcomes, at the same or a stricter standard, except the Codex receipt content, instead of proving them on 0.20.0, and the same model checks
  are not run twice.
- **Record.** The release record marks each deferred outcome still open after 0.20.0 "superseded by 0.21.0 evidence, not
  verified on 0.20.0" and never as verified on 0.20.0. Original records and case grades stay.
- **Proven stays proven.** Outcomes proven after the 0.20.0 publication stay recorded as proven under their own
  identity: the Codex first real small task on a permitted branch (PR #483) and the Claude live child receipt on an
  implementer delegation, with reviewer zero. They never stand in for a 0.21.0 item whose identity differs.
- **No other relaxation.** 0.21.0 has no exception beyond that host limitation: every release evidence item stays mandatory on both hosts, none
  moves after publication, and stops, safety and the 0.20.0 still-required list stay. A 0.21.0 runtime that differs
  from 0.20.0 in anything else beyond those differences, or incomplete 0.21.0 evidence, leaves the deferrals open and blocking. The comparison is
  the `package-v0.20.0` package against the 0.21.0 release package, with the automatically pinned `SOURCES.md` source
  link normalized.

## Release and rollback

A user-instructed release runs in this order:

1. Bump both manifest versions; re-pin the Codex policy URLs if `docs/policies.md` changed. Pass checks, review and the
   [merge gate](repository.md#integration-and-ci), and merge into main.
2. Confirm remote main, its merge commit, its passing CI and [RELEASE READY](#release-readiness). Build the package
   from that commit, verify it, and publish `package-v0.y.z` on it from a separate distribution checkout, keeping the
   source pre-push gate intact. It is the release's only tag; never rewrite an existing tag.
3. Write the GitHub Release on that tag: changes, verification, limitations, tested environments, the source commit,
   a comparison with the previous package's source and a link to the
   [data handling policy](../policies.md#privacy-and-data-handling).
4. Point both shared catalog entries at the verified package URL and tag, validate them and publish the catalog.
5. On both hosts, update the marketplace and install or update the plugin; compare the installed source, version and
   files with the tag in a new session; this is the postpublication verification. The user sets up automatic updates.

Rollback restores the previous verified source in both catalogs together and publishes them; the user then updates
the hosts and both installed versions are verified. A host that refuses an older version gets only this plugin
removed and reinstalled; other plugins and existing tags stay. Before mixing versions across hosts, stop affected work
and confirm its processes ended. Rollback changes the shared catalog and hosts, so it runs only on a user instruction
naming its targets.
