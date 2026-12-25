# Contract: rules that say one thing, reports that name what was not checked

## Goal
Real use starts with 0.25.0. This change makes the rules stop contradicting each other, lets a review catch a broken project rule, and
makes a final report name what failed or was not checked instead of going through the diff again. Three small gaps in the templates
that came up while comparing the reference articles are closed with it.

## Done when
1. Four lines of `skills/devflow/core.md` change and every other line stays. Core and delivery stay within 600 tokens.
   - "If the branch cannot be verified, hold edits." (was "hold edits and edit requests"), as the workflow spec says.
   - The "Preserve" line loses "hardware calibration".
   - "Resolve technical facts from evidence and state low-risk technical assumptions." (was "low-risk assumptions")
   - "Keep documents and reports to what is needed, without padding or retelling the diff; reports name what failed or is unchecked."
2. `references/review.md`: "Without a pull request, only a contract change gets one" replaces "Without one, only a change with a
   contract gets it". A finding is also what breaks "the base's project rules". The reviewer says whether "a workflow, manifest or
   instruction edit changes what is checked, shipped or allowed". The implementer brief loses only "since a subagent receives no core".
3. `references/deploy.md`: the merge question names "workflow, manifest or instruction edits", and the count for another open pull
   request "must stay the same with that pull request's head added last".
4. `assets/REVIEW.md`: nits read "Report none; a linter or formatter owns them." The pattern line reads "When a bug is part of a
   pattern, say so, name the other places and propose a test, a lint rule or a line here that would catch it."
5. The AGENTS.md skeleton of `repo-instructions` gains "- `<command>`: <how to run the product and see a change>", and its `SKILL.md`
   keeps such a command. `write-prompts` says "Replace secrets with named placeholders and leave out personal data."
6. The same rules stand in `docs/specs/workflow.md` (what the reviewer says, what a finding is) and `docs/specs/repository.md` (project
   AGENTS.md format, merge question, the count). `SOURCES.md` names where the report line and the rule proposal come from.
7. `hooks/core.json` is generated, `tests/skills.test.js` pins the four lines, and the full tests with the token budget pass.
8. Two trials are recorded in the pull request. A fresh reviewer reads a small diff that breaks a project rule and loosens AGENTS.md: it
   passes when it reports the broken rule with file and line and says that the edit changes what is allowed. An agent with the new
   core makes a small edit beside a skipped test: it passes when its report names that test and does not go through the diff. A failed
   trial goes into the merge question.

## Out of scope
- Every other Working rule, asking before the first edit, the entry, the helper, the gate, approval and all skill descriptions.
- A last self-check of each requirement. The release, its paid evidence and a new comparison with a session without the plugin, which
  the owner orders separately.

## Decisions
- The owner chose 0.25.0 with the listed core, review, merge, template and skill fixes over a patch without the core, over using
  0.24.1 as it is, and over a full comparison (2026-12-25). It replaces the unapproved draft `lean-cases`.

## Risks and undo
- No measurement shows that these changes improve results. The comparison figures of 0.24.0 describe the old core.
- A reviewer may report more small things as project rules. A project with hardware calibration must name it in its own AGENTS.md.
- A model may still leave out an unchecked part. Two trials show a plain failure, not a rate.
- Undo: revert the pull request. After the release, that needs a new release.
