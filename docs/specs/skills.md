# Skills contract

This spec owns how text agents read is written (skills, references, briefs, project instructions), the skill layout and
the token budgets. Workflow rules are in [workflow](workflow.md); this spec governs their wording and size.

Contents: [Text agents read](#text-agents-read) · [Skill layout](#skill-layout) · [Skill descriptions](#skill-descriptions) ·
[Links and references](#links-and-references) · [Budgets](#budgets) · [Retired terms](#retired-terms)

## Text agents read

Applies to AGENTS.md, SKILL.md, references and delegation briefs. It follows
[Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices).

1. Add only what the model lacks; do not instruct what models do by default ("think carefully", "write tests").
2. Give the reason with a rule when the reason is not obvious; models generalize from reasons.
3. Do not use emphasis such as MUST or CRITICAL; it causes overtriggering and early stopping. Safety prohibitions keep
   plain prohibition wording. Review boundary wording when the model family changes, without widening authority.
4. One default with an escape hatch, not a menu of options.
5. A multi-step gate ends in a short checklist; a quality-critical step keeps its check, fix, recheck loop.
6. Point to a document with the situation that calls for it ("Before delegating, read ..."), never an always-read list.
7. Do not restate what can be seen directly: directory structure, configuration or script usage. The entry names the helper path; the stages and references name its commands where they use them.
8. Mark host-specific features (Claude Code, Codex) and keep them apart.
9. Instructions hold only rules in effect now; measurements and history go to Git and the PR.
10. Committed text is English. Issues, PR bodies and reports to the owner follow the project's language rule.
11. Use tests and CI for what can be verified and instructions for judgment; remove an instruction a test enforces,
    except a safety rule.

## Skill layout

- `skills/devflow/core.md` is the always-on core and the single source of the session-start text. It has no frontmatter,
  link, backtick or command and four headings: `# devflow core`, `## When to use devflow` (the entry condition and
  the definition of a consequential change), `## Safety` (the branch, push and no-bypass invariants in tool-neutral
  words) and `## Working rules` (the lean coding rules and restraint lines as complete sentences that every session and
  every implementer follows). [Core delivery](workflow.md#session-start) prints it at every session start.
- `devflow` (`SKILL.md`) is the automatic entry and a headed router: `# devflow`, `## Before routing`,
  `## Choose the stage` (a table), `## Gates` (a checklist), `## Reports and shared work`, `## Helper` and `## References`. It
  identifies the change, routes to a stage, keeps the approval gate and the branch check, resumes a handoff, holds the
  reporting and shared-write safeguards and names the helper path. It links the core as the fallback when delivery
  did not arrive.
- Before routing, the entry itself holds the change targeting order and the pending `deferred` proof; its Gates hold the
  draft rule for a build or merge. Reads by situation: `references/branching.md` for the default branch and Git-free
  work, `references/approval.md` for drafts, re-approval and Git-free approval.
- Six stage skills, `devflow-plan`, `devflow-design`, `devflow-build`, `devflow-test`, `devflow-deploy` and
  `devflow-maintain`, explicit-only: `disable-model-invocation: true` in the frontmatter and `agents/openai.yaml` with
  `allow_implicit_invocation: false`. Each holds, in order, its frontmatter, a `# <Stage>` title, the pointer line that
  links back to the entry, `## Inputs` (what the stage reads and the conditions to start), `## Steps` with `###`
  subsections, `## Checks` (a checklist), `## Output` (what the stage leaves) and `## References` only when the stage
  links more than the entry, with no other `##` heading. The subsections are Plan `Size the change`, `Clarify` and
  `Write the intent`; Design `Write the spec and plan`, `Audit trust or security` and `Get approval`; Build `Prepare`,
  `Branch`, `Edit` and `Fix loop`; Test `Independent review` and `Findings`; Deploy `Readiness`, `Archive`, `Merge` and
  `Deployment and cleanup`; Maintain `Diagnose` and `Follow up`. Deploy's readiness list is its Checks, and its Readiness
  step says to merge only when every item holds. Rules are complete sentences. Stage files are ASCII with LF endings and
  one final newline.
- `skills/devflow/references/delegation.md`: brief contents, model tier and the before-and-after check.
- `skills/devflow/references/diagnosis.md`: the six-step failure method that Build, Test and Maintain read when a
  failure needs it. It adds no gate, file or store.
- `skills/devflow/references/branching.md`: the default branch, the branch check and Git-free work.
- `skills/devflow/references/approval.md`: the draft rule (a change folder with no `approval.json` and no Status line holds
  only drafts for a build or merge), the Git re-approval of an `unverified` gate and the Git-free approval and evidence
  restart rules that Build resolves first when the work is Git-free or a gate reads `unverified`.
- `skills/devflow/scripts/devflow-check.cjs`: the helper ([checks](checks.md)).
- Templates: `intent.md` in `skills/devflow-plan/assets/` and `spec.md`, `plan.md` and `REVIEW.md` in
  `skills/devflow-design/assets/`. Each opens with one header comment, then its title: `<!-- devflow template: save as
  docs/changes/<id>/<name>.md, replace every <placeholder>, then delete this comment. -->`, and for `REVIEW.md`
  `<!-- devflow template: save as REVIEW.md, adapt it to the project, then delete this comment. -->`. Every placeholder is
  one `<...>` phrase. `intent.md`, `spec.md` and `plan.md` hold no Status line and no progress section, and `REVIEW.md`
  has no Status line. A session reads a template only when it starts that document, so templates count toward no budget.
- Three independent skills, `decision-interview`, `write-prompts` and `repo-instructions`, work without the
  others and implicitly. They write only on the user's request: `repo-instructions` writes the AGENTS.md and
  CLAUDE.md the user names, and handoff prompts and decision records go in the reply or a document the user names.
  `write-prompts` ships prompt skeletons and `repo-instructions` the AGENTS.md and CLAUDE.md
  skeletons in `assets/`, each linked one level from its `SKILL.md`. A rule for one skeleton lives in that skeleton's header
  comment and a rule common to a skill's skeletons once in its `SKILL.md`; a skeleton's headings stay verbatim in
  English, and the host chooses how to copy or write it. The workflow reads none of them, except that Plan Clarify and Design choices call `decision-interview` by name
  when material owner decisions remain after lookup.

## Skill descriptions

- Third person: what the skill does, then when to use it, in at most two sentences with concrete triggers. Concrete
  triggers apply to model-invoked skills; an explicit-only stage description is one summary sentence for people, then
  "Use when explicitly invoked." Claude Code picks a skill from its description and drops descriptions when many are installed; Codex CLI lists skills by
  name only unless `omit_skill_descriptions = false` is set; trusted session-start
  delivery brings the core, the project [routing line](repository.md#project-agentsmd-format) steers workflow selection for
  consequential changes, and explicit invocation is the fallback when a host skips delivery.
- An independent skill's description names no other skill and does not overlap another's scope.
- After a description change, the [trigger eval](eval.md) can measure routing.

## Links and references

- Stage files link the entry in the pointer line. A stage links anything else only in `## References`, one item per file,
  each naming the situation that calls for it; a step that needs a reference names it in words. Only Plan (its intent
  template) and Design (its spec, plan and REVIEW templates) link anything, so Build, Test, Deploy and Maintain have no
  References and name delegation, diagnosis and approval in their steps. The entry, read first on every route, names the first matching stage by path and links
  the core and all four references. Each reference is one level deep and links no other file.
- Skill files cite no plugin spec, so a session needs nothing outside the plugin's skills. Specs may link skills.
- The helper runs from `"<devflow skill directory>/scripts/devflow-check.cjs"`, quoted. Every stage
  reads the entry first unless this conversation already did, and inherits its safeguards and helper path. Never search for the helper.

## Budgets

`tests/devflow-token-budget.cjs` counts whole files with frontmatter and LF endings using `o200k_base`.
Limits are inclusive unless marked otherwise. Stage and independent skills have no individual token cap.
Every route counts the core, the entry and one stage, each once. The four references have separate limits because only
the corresponding situations read them. The script prints each checked document's tokens and its headroom under the
document limit.
| Unit | Limit |
|---|---|
| core `skills/devflow/core.md` | 600 |
| entry `skills/devflow/SKILL.md` | 1,000 |
| entry and independent descriptions combined | 250 |
| routing fixture B minus A | 112 |
| `references/approval.md` | 600 |
| `references/branching.md` | 600 |
| `references/delegation.md` | 600 |
| `references/diagnosis.md` | 600 |
| `hooks/core.json` `additionalContext` (header and body; startup, clear and compact) | 600 |
| core, entry and one stage | 2,500 |
| all skill descriptions together | 499 |
| project AGENTS.md | 390, no dated or versioned text |
| a spec, change document or independent `SKILL.md` | under 5,000 |

Over a limit: remove duplication, then move detail the model rarely needs into a reference.

## Retired terms

Shipped skill text names none of the retired work-memory mechanisms (the per-session status summary injected at start,
the private progress file, progress comments on Issues, the Issue status section, the assignment check and its state
tool, plugin hooks except core delivery) and no memory tool by name. `tests/skills.test.js` holds the exact term list.
