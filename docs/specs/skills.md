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
7. Do not restate what can be seen directly: directory structure, configuration or script usage.
8. Mark host-specific features (Claude Code, Codex) and keep them apart.
9. Instructions hold only rules in effect now; measurements and history go to Git and the PR.
10. Committed text is English. Issues, PR bodies and reports to the owner follow the project's language rule.
11. Use tests and CI for what can be verified and instructions for judgment; remove an instruction a test enforces,
    except a safety rule.

## Skill layout

- `devflow`, the entry: when it applies, the workflow rules in short, the safety boundaries, how to run the helper and
  links to the stage files and the delegation reference.
- Six stage skills, `devflow-plan`, `devflow-design`, `devflow-build`, `devflow-test`, `devflow-deploy` and
  `devflow-maintain`, explicit-only: `disable-model-invocation: true` in the frontmatter and `agents/openai.yaml` with
  `allow_implicit_invocation: false`. Each says what its stage reads, what artifact it leaves and its exit check, and
  links back to the entry.
- `skills/devflow/references/delegation.md`: brief contents, model tier and the before-and-after check.
- `skills/devflow/references/diagnosis.md`: the six-step failure method that Build, Test and Maintain read when a
  failure needs it. It adds no gate, file or store.
- `devflow-lean`: explicit-only like the stage skills (`disable-model-invocation: true`, `agents/openai.yaml` with `allow_implicit_invocation: false`). Its `SKILL.md` body is the shared startup, compact and fallback implementation advice, including one small test or assert self-check for new nontrivial logic, for `devflow lean on` ([mode](workflow.md#conversation-mode)); lean delivery builds its injection from that body, and mandatory rules never live in it.
- `skills/devflow/references/recovery.md`: the rare Git re-approval, Git-free approval and Git-free evidence restart rules
  that Build resolves first when the work is Git-free or a gate reads `unverified`.
- `skills/devflow/scripts/devflow-check.cjs`: the helper ([checks](checks.md)).
- Templates in `skills/devflow-design/assets/`: `intent.md`, `spec.md` and `plan.md` hold no Status line and no
  progress section, and `REVIEW.md` has no Status line. A session reads a template only when it starts that document,
  so templates count toward no budget.
- Three independent skills, `decision-interview`, `write-prompts` and `agent-instruction-design`, work without the
  others and implicitly. They write only on the user's request: audit results stay in the reply, and handoff prompts
  and decision records go in the reply or a document the user names. The workflow never reads them.

## Skill descriptions

- Third person: what the skill does, then when to use it, in at most two sentences with concrete triggers. Concrete
  triggers apply to model-invoked skills; the explicit-only stage skills end with "Use when explicitly invoked." Hosts pick a skill from its description and drop long ones when many are installed; in a project, the devflow entry
  loads automatically only through the [routing line](repository.md#project-agentsmd-format).
- An independent skill's description names no other skill and does not overlap another's scope.
- After a description change, the [trigger eval](eval.md) can measure routing.

## Links and references

- References sit one level below the skill that links them. Stage files link the entry, Design's templates (Plan) and
  the delegation reference (Build, Test) and the diagnosis reference (Build, Test, Maintain) and the recovery reference (Build
  only); the entry links the stage files, the delegation reference and the optional lean skill. No reference links another.
- Skill files cite no plugin spec, so a session needs nothing outside the plugin's skills. Specs may link skills.
- The helper runs from `"<directory of the loaded devflow SKILL.md>/scripts/devflow-check.cjs"`, quoted. Every stage
  applies the current entry first and inherits its safeguards and helper path. Never search for the helper.

## Budgets

Each SKILL.md is at most 500 tokens, except the entry at 533 (505 for its one link to `devflow-lean`, 28 for its default-branch definition and request exception) until the later entry rewrite lowers it. Keep lower limits below. Counted with `o200k_base` over the whole file including frontmatter, line endings LF, limits inclusive;
`tests/devflow-token-budget.cjs` enforces them.

| Unit | Limit |
|---|---|
| entry `skills/devflow/SKILL.md` | 533 |
| each stage `SKILL.md` | 500 |
| Plan / Design / Build | 400 / 461 / 500 |
| Test / Deploy / Maintain | 463 / 500 / 263 |
| decision-interview / write-prompts / agent-instruction-design | 429 / 500 / 437 |
| entry and independent descriptions combined | 250 |
| routing fixture B minus A | 112 |
| `references/delegation.md` | 400 |
| `references/diagnosis.md` | 350 |
| `references/recovery.md` | 180 |
| `devflow-lean/SKILL.md` | 205 |
| startup injection (built text, startup and clear) | 200 |
| compact injection (built text) | 200 |
| entry plus any one stage, with or without the startup injection or `devflow-lean/SKILL.md` | 1,300 |
| all skill descriptions together | 499 |
| project AGENTS.md | 390, no dated or versioned text |
| a spec, change document or independent `SKILL.md` | under 5,000 |

Over a limit: remove duplication, then move detail the model rarely needs into a reference.

## Retired terms

Shipped skill text names none of the retired work-memory mechanisms (the per-session status summary injected at start,
the private progress file, progress comments on Issues, the Issue status section, the assignment check and its state
tool, plugin hooks except lean delivery) and no memory tool by name. `tests/skills.test.js` holds the exact term list.
