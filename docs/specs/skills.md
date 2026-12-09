# Agent text contract

This spec owns how text that agents read is written: instructions, skill descriptions and skill references.
[Documents](documents.md) owns where documents live and their size budgets.

## Text agents read

Applies to AGENTS.md, SKILL.md, agent prompts, hook messages and delegation briefs.

1. Give a reason with each instruction. Models generalize from reasons. Write output formats as "do this".
2. Do not use emphasis such as MUST, CRITICAL or EXTREMELY. In recent models it causes overtriggering and early
   stopping. The exception is the safety floor. The floor keeps its prohibition wording as is.
   Boundary wording (conditions to ask or stop) states the effect it prevents and how far work may continue outside it.
   Even without emphasis words, a boundary meant to restrain an older model can stop a newer one more than needed, so
   review it when changing model family or version. This review does not remove the floor or widen authority.
3. Do not instruct what models do by default: urging tests, "think carefully", "write your reasoning in the response"
   (this causes refusals).
4. When pointing to a document, attach the situation: "When changing X, read Y." Do not make always-read-first lists.
5. Write the completion conditions first: acceptance criteria, verification command, an example of healthy output.
6. Do not restate facts one can see directly, such as directory structure, configuration files or script usage.
7. Two model families read it. Mark host-specific features and keep them apart.
8. Measurements and change history go in Issue checkpoints and git. Instruction documents hold only rules in effect now.
9. Committed text is written in English: instructions, skills, references, specs, design, research, plans, commit
   messages, test messages, hook output. The same content takes fewer input tokens and reads the same on both hosts.
   Issues, checkpoints, PR bodies and reports to the owner are written in Korean. Korean literals the Issue protocol
   parses and user prompts the eval simulates stay as they are.
10. Use tests and CI for verifiable effects and instructions or review for judgment. The assignment gate and CLI write
    rules enforce their documented boundaries; host permissions govern other surfaces.
    Remove duplicated instructions when a test proves the rule; retain the safety floor.
    [Why](../design/current-decisions.md#instructions-and-protections) · [Hook contract](hooks.md)

## Skill descriptions

- Say what the skill does and when to use it, in the third person, in at most two sentences, naming the trigger
  situations concretely. The host picks a skill from its description alone, and with many skills it truncates or drops
  long ones.
- Name no other skill, so changing one skill does not change another's contract
  ([independent skills](../design/current-decisions.md#independent-skills)).
- Keep its scope from overlapping other skills. Overlap calls the wrong skill.
- After a change, you can run the trigger eval with prompts that should and should not invoke it
  ([eval](eval.md#eval)).

## Skill references

- Each reference sits one level below its skill and is linked from SKILL.md with the situation that calls for it.
  Devflow has seven explicit-only stage skills and two conditional references: Delegation and Assigned changes.
  Only the entry's stage links leave a skill folder. Read the complete applicable section, including its exit and guards.
- A reference or stage file links no other. Across procedures, return to SKILL.md for the next applicable
  section so each read stays one level deep. Role text and delegation rules live together in Delegation.
- Templates sit in the Design stage skill's `assets/`; a session reads one only when it starts that document, so they
  count toward no cap ([layout](documents.md#project-layout)).
- Skill files link only inside their skill folder and cite no plugin spec, so a session needs no plugin document outside
  the skill to finish a step; specs may link to the skill. A test enforces this. The plugin's runtime parts are the
  exceptions the skill relies on: the card's `Tool:` (`bin/devflow-state`) and the hooks. The plugin ships no agent
  definitions; every role runs on a host's built-in agent with the role text in the brief (#157, #159).
- It starts with its done condition, so a partial read still knows when to stop. One over 100 lines starts with a
  contents list, so a partial read still sees every section.
- In-response checklists appear only in Plan's start step, Design's plan when it has five or more tasks, and Deploy's
  ship and cleanup steps; these long steps lose items without one. Quality-critical steps keep their check -> fix -> recheck loop either way.
- Rules that must survive compaction go at the start of SKILL.md, because compaction reattaches the start of each
  invoked skill body; a stage file read by path may not return, so the [card](issues.md#resume-card) names it.
