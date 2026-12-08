# Sources

Every file in this repository that is derived from another project has a row here.

| devflow path | Upstream | Commit | Upstream path | License | Changes |
|---|---|---|---|---|---|
| `skills/devflow/` (from the owner's `development-start`, `pr-review-workflow` and `workspace-cleanup` skills) | owner's deployed skill set (`~/.claude/skills` and `~/.agents/skills`, identical) | no VCS; imported as LF in `1d1b75d` (2026-10-01), whose tree keeps the original files and the deployed hashes | `<skill>/…` | Apache-2.0 (owner) | #133 merged the three skills into the `devflow` router and its references, rewritten in English; Git keeps the earlier per-skill changes. Current behavior is defined by the `devflow` skill and the specs. |
| none now; `skills/writing-for-agents/` and `skills/grilling/` were removed in #124 | [mattpocock/skills](https://github.com/mattpocock/skills) | `0ab1b63` | `skills/productivity/writing-for-agents/SKILL.md`, `skills/productivity/grilling/` | MIT, Copyright (c) 2026 Matt Pocock: [LICENSES/mattpocock-skills-MIT.txt](LICENSES/mattpocock-skills-MIT.txt) | No file in this repository carries text from this upstream (no shared six-word passage with `0ab1b63`); the license text stays for the releases that shipped the adapted files. |
| `skills/decision-interview/`, `skills/write-prompts/`, `skills/agent-instruction-design/` (`SKILL.md`, `agents/openai.yaml`); the `audit-prompts` draft, merged into `write-prompts` | owner-supplied skill drafts | no VCS; per-file SHA-256 under [Owner skill drafts](#owner-skill-drafts) | `<skill>/…` | Apache-2.0 (owner) | Added in #124 as independent skills with minimal edits: descriptions narrowed to non-overlapping situations, revision left to the caller or user instead of another skill, each further pass only after a change or new evidence, product changes during an interview limited to explicitly authorized work no open decision affects, file delivery for requested prompt files, size reporting only when size matters. #325 merged the `audit-prompts` draft into `write-prompts` (two passes and one revision per cycle, a stated cycle record, verdicts defined inline, a PASS that delegates write authority only from a reviewer other than the author) and removed its folder. The initial YAML import and later metadata edits are tracked separately. The accompanying design notes were not imported. |

## Patterns without copied text

These parts are devflow's own text. They take ideas from the projects below and copy no passage, so they have no row
above; they are listed so the ideas can be traced.

| devflow path | Ideas from |
|---|---|
| `skills/devflow/`, the stage skills `skills/devflow-<stage>/` | [obra/superpowers](https://github.com/obra/superpowers) `5bf4e78`: the spike/bounded/architectural paths, the plan task structure, BASE recorded before delegation, per-task review, failing test first; [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) `feature-dev`: comparing two or three approaches |
| Discovery and [entry points](docs/design/current-decisions.md#entry-points-and-stages) | [obra/superpowers](https://github.com/obra/superpowers/blob/2ce8aa15d05bd57213e6f746f953aafb7ded7a8b/skills/brainstorming/SKILL.md) `2ce8aa15`, `skills/brainstorming/SKILL.md`: a request that already says what it wants goes ahead without questions, look before asking, lay out approaches before building; adapted to discover's dispositions and devflow's existing start and decision owners |
| `skills/devflow/references/delegation.md` (explorer) | `feature-dev` `code-explorer`: return the key files and let the main session read them |
| `skills/devflow/references/delegation.md` (reviewer) | `pr-review-toolkit` and superpowers' task reviewer: an explicit BASE..HEAD diff, no verdict handed over |
| `skills/devflow/references/delegation.md` (implementer, explorer root cause) | superpowers: status words for delegated work, a stronger model after repeated failures, cause before fix |
| `skills/devflow-build/SKILL.md#build-and-verify`, `docs/specs/orchestration.md#fix-loop` | [Superpowers systematic debugging](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/systematic-debugging/SKILL.md) and [delegated fix loop](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/subagent-driven-development/references/fix-loop.md): reproduce the failure, trace its cause before retrying, test a single hypothesis, and re-review the fix and its evidence. Devflow applies a two-failure threshold per finding and keeps host model defaults. |
| `skills/devflow-test/SKILL.md#review`, `skills/devflow/references/delegation.md` (reviewer) | #133: report changes outside the request, and keep defects the change introduced apart from defects that were already there - [github/spec-kit](https://github.com/github/spec-kit) `27d14e20` (MIT), [mattpocock/skills](https://github.com/mattpocock/skills) `5beb35b` (MIT), [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) `af59ee3a` (Apache-2.0) |
| `skills/devflow-build/SKILL.md#build-and-verify`, `skills/devflow-maintain/SKILL.md#learn`, `skills/devflow/references/delegation.md` (explorer verification, root cause) | #133: state the strength of the evidence, match it to the revision under test, and reproduce the reported symptom before a fix is claimed - [cursor/plugins](https://github.com/cursor/plugins) `7698375` (MIT as its README declares, with a LICENSE file in each plugin folder; no license file at the repository root), [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) `af59ee3a` (Apache-2.0), [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) `aeac41d` (MIT), [github/spec-kit](https://github.com/github/spec-kit) `27d14e20` (MIT) |
| `skills/devflow/references/delegation.md` (implementer) | #133: stop before a workaround that would hide a failure - [cursor/plugins](https://github.com/cursor/plugins) `7698375` (MIT, as above), [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) `aeac41d` (MIT) |
| `skills/devflow/SKILL.md` | #133: safety stops first, because compaction keeps only the start of a skill body - [obra/superpowers](https://github.com/obra/superpowers) `2ce8aa1` (MIT) |
| [Document contract](docs/specs/documents.md) and [operational follow-up](docs/specs/lifecycle.md#operational-follow-up) | [Anthropic's AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook): approved intent, spec and plan artifacts that transfer work across sessions, plus a project-owned monitoring signal that opens an evidence-linked follow-up |
| Stage practices in the stage skills `skills/devflow-<stage>/` ([decision](docs/design/current-decisions.md#stage-practices)) | #319, ideas only: [obra/superpowers](https://github.com/obra/superpowers) `22f0b463` (MIT), `skills/brainstorming/SKILL.md` (ask one at a time, lay out approaches), `skills/executing-plans/SKILL.md` (read the plan once before starting), `skills/test-driven-development/SKILL.md` (watch the test fail); [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) `0222014e` (Apache-2.0), `plugins/feature-dev/commands/feature-dev.md` (approaches with trade-offs and a recommendation); [github/spec-kit](https://github.com/github/spec-kit) `be0c8d65` (MIT), `templates/commands/analyze.md` (cross-artifact consistency before implementation); [EveryInc/compound-engineering-plugin](https://github.com/EveryInc/compound-engineering-plugin) `fc5b828b` (MIT), `skills/ce-compound/SKILL.md` (a lesson in its cheapest durable form: a test or lint rule first); [Anthropic's AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) (2026-08-21: the Maintain stage's signals, REVIEW.md, evals for instruction changes) |
| Review findings, same-context reviews and failing-test-first fixes in `skills/devflow-test/SKILL.md`, `skills/devflow-deploy/SKILL.md` and `skills/devflow-build/SKILL.md` ([decision](docs/design/current-decisions.md#stage-practices)) | #338, ideas only: [obra/superpowers](https://github.com/obra/superpowers) `22f0b463` (MIT), `skills/receiving-code-review/SKILL.md` (verify a finding against the code before acting, reasoned pushback); [google/elephant-goldfish-model](https://github.com/google/elephant-goldfish-model) `d35a61db` (Apache-2.0), `skills/egm-resolve/SKILL.md` (one outcome per finding, a contest cites evidence the reviewer can read, evidence outside the reviewer's reach goes to the user) and `openai/skills/egm-in-chat/SKILL.md` (a same-context review is labeled and never claimed independent) |
| [Workflow examples](README.md#use) | [BMad](https://docs.bmad-method.org/start/how-bmad-works/#pick-a-route): entry by scope; [OpenSpec](https://github.com/Fission-AI/OpenSpec#see-it-in-action): current contracts and change history; [Spec Kit](https://github.com/github/spec-kit#spec-driven-development) and [Agent Skills](https://github.com/addyosmani/agent-skills#all-26-skills): matching delivered behavior and intact checks to criteria |
| [Repeated finding example](docs/specs/change-evidence.md#repeated-findings-on-an-assignment) | [Superpowers systematic debugging](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/systematic-debugging/SKILL.md): a falsifiable hypothesis and a preserved regression |
| `hooks/`, `.claude-plugin/`, `.codex-plugin/`, `.agents/plugins/` | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail): one repository root packaged for both hosts, a Node hook runtime |

## Owner skill drafts

These hashes describe the drafts supplied 2026-11-01 for #124. Each `SKILL.md` was edited before the initial
commit. The YAML hashes identify the supplied versions, and Git records subsequent metadata edits. The `audit-prompts` rows
stay as history after #325 removed that folder.

| File | Supplied SHA-256 |
|---|---|
| `skills/agent-instruction-design/SKILL.md` | `2762a77251c0463048d38c38d9e144286df4296e14e064e50a1f53d64dadc070` |
| `skills/agent-instruction-design/agents/openai.yaml` | `2ae5ea6061321ec3a4e3a5ceca0327ac8910b2275c9180d7cad47f5a23eada4e` |
| `skills/audit-prompts/SKILL.md` | `146b7ce0c8b260abc9cf5746f9eee3a51e936cb14c0502fac4f77877972ee75c` |
| `skills/audit-prompts/agents/openai.yaml` | `98ede49280f901321069272e4b601ee3b03c40a3b29c3cda3c99e8ea484da43f` |
| `skills/decision-interview/SKILL.md` | `89a7f1d95a0d763609d61f7e70267b440748310bb547b3cb652e0fc0d3e6d963` |
| `skills/decision-interview/agents/openai.yaml` | `8f7cb2ccfa9636910591a30ffec171b43124b78a9c0d8e7660b87a2802610d73` |
| `skills/write-prompts/SKILL.md` | `9416839996a125faadb80677c519ff58c70351e3df6db40f58b22c557f15796b` |
| `skills/write-prompts/agents/openai.yaml` | `f641eabe4f2cbcca1894df07be6f6f60cdc97f76f53bdcf5de9b3e87789e5bbe` |

## Rules

- Pin the upstream commit at copy time and add the row in the same commit as the copy.
- Third-party Apache-2.0 files keep their notices and get a header line stating they were modified in devflow. The
  owner's own skills are licensed by the owner here, so their changes are recorded in the row above instead.
- MIT files keep their copyright and permission notice; the full upstream license text goes to
  `LICENSES/<upstream>-MIT.txt`.
- Copy only the parts listed under "Take" in the Integration scope table below; for anything else, record the choice and reason in [current decisions](docs/design/current-decisions.md) first, with the change history in the Issue and git.

## Integration scope

| Upstream | License | Take | Leave |
|---|---|---|---|
| [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) `feature-dev` | Apache-2.0 | explorer and architect agents; "return key files, then read them" pattern | five approval gates; clean-architecture default |
| same, `pr-review-toolkit` | Apache-2.0 | review lenses (code, silent failures, tests, types, comments); reviewer selection by change type | code-simplifier |
| same, `claude-md-management`, `claude-code-setup`, `hookify`, `plugin-dev` | Apache-2.0 | instruction-file quality criteria; automation patterns; hook rule examples; plugin and skill validators | Claude-only wording |
| [obra/superpowers](https://github.com/obra/superpowers) `5bf4e78` | MIT | spike/bounded/architectural paths; plan task structure (files, interfaces, global constraints, review focus); BASE recorded before delegation; per-task review; worktree detection; failing-test-first check | the session bootstrap that forces skill use; automatic `.gitignore` commits; verification skill that duplicates the global contract |
| [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | MIT | dual-host packaging (`.claude-plugin`, `.codex-plugin`, `.agents/plugins`); Node hook runtime | — |
| owner's deployed skill set (first row) | owner; Apache-2.0 for the owner's contributions | the skills now merged into `skills/devflow/`, normalized to LF | obsolete copies outside this repository; remove or redirect them only on owner instruction |
