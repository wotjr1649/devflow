# Sources

Every file in this repository that is derived from another project has a row here.

| devflow path | Upstream | Commit | Upstream path | License | Changes |
|---|---|---|---|---|---|
| `skills/devflow/` (from the owner's `development-start`, `pr-review-workflow` and `workspace-cleanup` skills) | owner's deployed skill set (`~/.claude/skills` and `~/.agents/skills`, identical) | no VCS; imported as LF in `1d1b75d` (2026-10-01), whose tree keeps the original files and the deployed hashes | `<skill>/…` | Apache-2.0 (owner) | #133 merged the three skills into the `devflow` router and its references, rewritten in English; #407 rewrote the entry and stage skills without work memory. simplify-workflow replaced the stage skills with three references. Git keeps the earlier changes. Current behavior is defined by the `devflow` skill and the specs. |
| none now; `skills/writing-for-agents/` and `skills/grilling/` were removed in #124 | [mattpocock/skills](https://github.com/mattpocock/skills) | `0ab1b63` | `skills/productivity/writing-for-agents/SKILL.md`, `skills/productivity/grilling/` | MIT, Copyright (c) 2026 Matt Pocock: [LICENSES/mattpocock-skills-MIT.txt](LICENSES/mattpocock-skills-MIT.txt) | No file in this repository carries text from this upstream (no shared six-word passage with `0ab1b63`); the license text stays for the releases that shipped the adapted files. |
| `skills/decision-interview/`, `skills/write-prompts/` (`SKILL.md`, `agents/openai.yaml`); the `audit-prompts` draft, merged into `write-prompts` | owner-supplied skill drafts | no VCS; per-file SHA-256 under [Owner skill drafts](#owner-skill-drafts) | `<skill>/…` | Apache-2.0 (owner) | Added in #124 as independent skills with minimal edits: descriptions narrowed to non-overlapping situations, revision left to the caller or user instead of another skill, each further pass only after a change or new evidence, product changes during an interview limited to explicitly authorized work no open decision affects, file delivery for requested prompt files, size reporting only when size matters. #325 merged the `audit-prompts` draft into `write-prompts` (two passes and one revision per cycle, a stated cycle record, verdicts defined inline, a PASS that delegates write authority only from a reviewer other than the author) and removed its folder. The initial YAML import and later metadata edits are tracked separately. The accompanying design notes were not imported. #547 made `decision-interview` ask in rounds. #549 replaced the audit procedure of `write-prompts` with one skeleton per prompt kind. #553 replaced `agent-instruction-design` with `repo-instructions`, devflow's own text, and removed its folder. |

## Patterns without copied text

These parts are devflow's own text. They take ideas from the projects below and copy no passage, so they have no row
above; they are listed so the ideas can be traced.

| devflow path | Ideas from |
|---|---|
| `skills/devflow/` | [obra/superpowers](https://github.com/obra/superpowers) `5bf4e78`: the spike/bounded/architectural paths, BASE recorded before delegation, failing test first |
| Entry and [levels](docs/design/current-decisions.md#one-gate-one-contract) | [obra/superpowers](https://github.com/obra/superpowers/blob/2ce8aa15d05bd57213e6f746f953aafb7ded7a8b/skills/brainstorming/SKILL.md) `2ce8aa15`, `skills/brainstorming/SKILL.md`: a request that already says what it wants goes ahead without questions, look before asking |
| `skills/devflow/references/review.md` | `pr-review-toolkit` and superpowers' task reviewer: an explicit BASE..HEAD diff, no verdict handed over |
| `skills/devflow/references/contract.md#build`, `docs/specs/workflow.md#checks-and-review` | [Superpowers systematic debugging](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/systematic-debugging/SKILL.md) and [delegated fix loop](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/skills/subagent-driven-development/references/fix-loop.md): reproduce the failure, trace its cause before retrying, test a single hypothesis, and re-review the fix and its evidence. Devflow applies a two-failure threshold per finding. |
| `skills/devflow/references/review.md` | #133: report changes outside the request - [github/spec-kit](https://github.com/github/spec-kit) `27d14e20` (MIT), [mattpocock/skills](https://github.com/mattpocock/skills) `5beb35b` (MIT), [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) `af59ee3a` (Apache-2.0) |
| `skills/devflow/references/deploy.md#incident` | #133: state the strength of the evidence, match it to the revision under test, and reproduce the reported symptom before a fix is claimed - [cursor/plugins](https://github.com/cursor/plugins) `7698375` (MIT as its README declares, with a LICENSE file in each plugin folder; no license file at the repository root), [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) `af59ee3a` (Apache-2.0), [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) `aeac41d` (MIT), [github/spec-kit](https://github.com/github/spec-kit) `27d14e20` (MIT) |
| `skills/devflow/core.md`, `skills/devflow/SKILL.md` | #133: safety stops early, because compaction keeps only the start of a skill body - [obra/superpowers](https://github.com/obra/superpowers) `2ce8aa1` (MIT) |
| `skills/devflow/core.md` and the entry as a headed router ([decision](docs/design/current-decisions.md#one-gate-one-contract)) | core-entry-split, ideas only, no text copied: [obra/superpowers](https://github.com/obra/superpowers) (MIT) and [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) (MIT) keep the session-start text general and tool commands inside the skills that do the work; [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) ask for concise headed text and progressive disclosure |
| [Document contract](docs/specs/skills.md) and [operational follow-up](docs/specs/workflow.md#deployment-and-incidents) | [Anthropic's AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook): an approved document that transfers work across sessions, plus a project-owned monitoring signal that opens an evidence-linked follow-up |
| Review, deploy and contract rules in `skills/devflow/references/` and `skills/devflow/assets/` | #319, #338, ideas only: [obra/superpowers](https://github.com/obra/superpowers) `22f0b463` (MIT), `skills/receiving-code-review/SKILL.md` (verify a finding against the code before acting, reasoned pushback); [google/elephant-goldfish-model](https://github.com/google/elephant-goldfish-model) `d35a61db` (Apache-2.0), `skills/egm-resolve/SKILL.md` (one outcome per finding) and `openai/skills/egm-in-chat/SKILL.md` (a same-context review is never claimed independent); [affaan-m/ECC](https://github.com/affaan-m/ECC) `4adeee67` (MIT), `skills/intent-driven-development/SKILL.md` (business rules not from code), `skills/change-impact/SKILL.md` (rollback), `skills/canary-watch/SKILL.md` (a watch window after release) and `agents/code-reviewer.md` (exact line and failure scenario per finding); [Anthropic's AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) (2026-08-21: incident signals, REVIEW.md, evals for instruction changes) |
| [Workflow examples](README.md#use) | [BMad](https://docs.bmad-method.org/start/how-bmad-works/#pick-a-route): entry by scope; [OpenSpec](https://github.com/Fission-AI/OpenSpec#see-it-in-action): current contracts and change history; [Spec Kit](https://github.com/github/spec-kit#spec-driven-development) and [Agent Skills](https://github.com/addyosmani/agent-skills#all-26-skills): matching delivered behavior and intact checks to criteria |
| `.claude-plugin/`, `.codex-plugin/`, `.agents/plugins/` | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail): one repository root packaged for both hosts (a Node hook runtime, also taken from it, was removed in #407) |
| `skills/devflow/`, `skills/devflow/scripts/devflow-check.cjs` ([decisions](docs/design/current-decisions.md#artifacts-without-work-memory)) | #407, ideas only: [Anthropic's AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) (an artifact per step, the PR as audit record); [How Anthropic's engineers turn ideas into AI agents](https://claude.com/resources/articles/how-anthropics-engineers-turn-ideas-into-ai-agents) (criteria agreed before Build, eval-driven sign-off); [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) (descriptions, one-level references, one default, a short gate list); [OpenSpec](https://github.com/Fission-AI/OpenSpec) (the state from the artifacts present, an archive of finished changes); [obra/superpowers](https://github.com/obra/superpowers) (fresh-context review and briefs); [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) (thin explicit commands); [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) (small commands, narrow reviewers) |
| `skills/repo-instructions/` | #553, ideas only: [agents.md](https://agents.md/) (a README for agents); [Claude Code memory](https://code.claude.com/docs/en/memory) (`@AGENTS.md` import, short files); [GitHub's lessons from 2,500 agents.md files](https://blog.github.com/ai-and-ml/github-copilot/how-to-write-a-great-agents-md-lessons-from-over-2500-repositories/) (commands first, always/ask/never); [Zed's AGENTS.md](https://github.com/zed-industries/zed/blob/main/AGENTS.md) (traps, not maps); [Gloaguen et al.](https://arxiv.org/abs/2602.11988) (what context files change) |

## Owner skill drafts

These hashes describe the drafts supplied 2026-11-01 for #124. Each `SKILL.md` was edited before the initial
commit. The YAML hashes identify the supplied versions, and Git records subsequent metadata edits. The `audit-prompts` and `agent-instruction-design` rows
stay as history after #325 and #553 removed those folders.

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
| same, `claude-md-management`, `claude-code-setup`, `hookify`, `plugin-dev` | Apache-2.0 | instruction-file quality criteria; automation patterns; plugin and skill validators | Claude-only wording; hook rule examples (devflow copies none) |
| [obra/superpowers](https://github.com/obra/superpowers) `5bf4e78` | MIT | spike/bounded/architectural paths; plan task structure (files, interfaces, global constraints, review focus); BASE recorded before delegation; per-task review; worktree detection; failing-test-first check | the session bootstrap that forces skill use; automatic `.gitignore` commits; verification skill that duplicates the global contract |
| [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | MIT | dual-host packaging (`.claude-plugin`, `.codex-plugin`, `.agents/plugins`) | the Node hook runtime (removed in #407) |
| owner's deployed skill set (first row) | owner; Apache-2.0 for the owner's contributions | the skills now merged into `skills/devflow/`, normalized to LF | obsolete copies outside this repository; remove or redirect them only on owner instruction |
