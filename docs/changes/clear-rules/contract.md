# Contract: rules that say one thing, reports that name what was not checked

## Goal
The owner starts real use with 0.25.0. By then the rules no longer contradict each other, a review also catches a broken project rule,
and a final report names what failed or was not checked instead of going through the diff again.

## Done when
1. Four lines of `skills/devflow/core.md` change, every other line stays, and core and delivery stay within 600 tokens:
   - "If the branch cannot be verified, hold edits and request none." (was "hold edits and edit requests")
   - The "Preserve" line loses "hardware calibration".
   - "Resolve technical facts from evidence and state low-risk technical assumptions." (was "low-risk assumptions")
   - "Keep documents and reports to what is needed, without repetition, padding or retelling the diff; name what failed or is unchecked."
2. `references/review.md`: "Without a pull request, only a contract change gets one" replaces "Without one, only a change with a
   contract gets it". The reviewer also reports what breaks "a project rule", and says whether "a workflow, manifest or instruction edit
   changes what is checked, shipped or allowed". The implementer brief loses only the reason "since a subagent receives no core".
3. `references/deploy.md`: the merge question names "workflow, manifest or instruction edits", and the check for another open pull request
   says that its head goes "at the end" of the command.
4. `assets/REVIEW.md`: nits read "Report none; a linter or formatter owns them." Passes gain "When this kind of bug could come back,
   propose a test, a lint rule or one line for this file."
5. The AGENTS.md skeleton of `repo-instructions` gains a command line for running the product to see a change, and its `SKILL.md` keeps
   such a command. `write-prompts` also leaves out personal data.
6. The workflow and repository specs say the same, `SOURCES.md` and `docs/research/sources.md` name the new ideas, `hooks/core.json` is
   generated, `tests/skills.test.js` pins the four lines, and the full tests with the token budget pass.
7. Two trials are recorded in the pull request, also when one fails. A fresh reviewer with the new text reads a small diff that breaks
   a written project rule and loosens AGENTS.md. An agent with the new core makes a small edit beside a skipped test and reports.

## Out of scope
- Every other Working rule, asking before the first edit, the entry, the helper, the gate, approval and all skill descriptions.
- A last self-check of each requirement. In a trial on five known faulty results the review named nine of nine defects from the
  request alone, and seven of nine when told to check each rule on every path.
- The release, its paid evidence and any new comparison with a session without the plugin. The owner orders each separately.

## Decisions
- The owner chose 0.25.0 with these fixes over a patch without the core, over using 0.24.1 as it is, and over a full comparison
  (2026-12-25). This replaces the unapproved draft `lean-cases`, which held only the report line.
- Proposed: "request none" keeps the old meaning, which was not to ask for an edit while the branch is unknown.

## Risks and undo
- No measurement shows that these changes improve results. The comparison figures of 0.24.0 describe the old core.
- A reviewer may report more small things as project rules. A project with hardware calibration must name it in its own AGENTS.md.
- A model may still leave out an unchecked part. Two trials show a plain failure, not a rate.
- Undo: revert the pull request. After the release, that needs a new release.
