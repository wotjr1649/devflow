# Spec: devflow entry skill and stage skills (#337)

> Not adopted. The two-host comparison (AC4) missed its thresholds, so only Task A0 merged; see
> [Entry points and stages](../../design/current-decisions.md#entry-points-and-stages). This file records the evaluated
> proposal and is not a current contract.

## Goal
Split the devflow skill into an entry skill and seven lifecycle skills so each stage's rules are a skill body the host
keeps through compaction, without changing what any rule means. The [plan](plan.md) owns files, order and proof.
The comparison changes layout only. A first commit, A0, applies #332's moved wording fixes inside today's router and
references layout: `git show c58506e:docs/changes/i332-quality-grade/spec.md` W1-W6, W13 and W14, with R5's
corrections. A0 is the reference arm. The prototype head differs from A0 only in layout and the routing devices (guard,
Done sections, the Recheck line, CLI and hook texts). AC4 compares A0 with the head; untouched ff9efad may run as a
separate regression baseline. Names use the recommended form `devflow-<stage>` (O1); another choice renames them.

## Rules

### R1. Layout (head)
`skills/devflow/` (entry), `skills/devflow-plan/`, `devflow-design/`, `devflow-build/`, `devflow-test/`,
`devflow-deploy/`, `devflow-maintain/`, `devflow-delegation/`. The entry holds only `SKILL.md`, has no
`agents/openai.yaml` and stays implicitly invocable on both hosts. Each of the seven others holds `SKILL.md` and
`agents/openai.yaml` (R9). `devflow-design/` also holds `assets/` (the four templates, moved unchanged, because Design
is the only skill that uses them and a skill links only inside its folder). `skills/devflow/references/` is removed.
The three independent skills are untouched. Stored stage values, the ledger format, Issue I/O and the entry name do not
change.

### R2. Entry skill `devflow`
Frontmatter unchanged. Body sections in A0's order (Terms, Issue I/O, Work and proof, Stages), then Resume.
- Terms, Issue I/O, Work and proof: as in A0, so the three safety sentences and Issue I/O precede the stage list.
- Stages: A0's playbook list, each item naming its skill in backticks instead of linking a reference. Then three new
  sentences, each with the failure it addresses (paths in backticks in the file):
```text
Invoke the skill of the stage you enter, after this one. On Codex, read ../<name>/SKILL.md beside this skill's own
folder, or the exact path the card or devflow-state gives. Load a stage only from the installation whose entry you
loaded: when a given path names another installation, reload this skill from that installation first, or HOLD if you
cannot. If the stage file is missing, HOLD before any stage effect. Never search for, use or combine another copy,
because another installation can hold other rules. Compaction keeps invoked
skill bodies but no reference, and Codex keeps neither, so each stage is its own skill.
A stage the user names runs only when it is the recorded stage or a valid step back under Build's Going back; naming
a skill grants no authority, because a stage chosen by name could skip approvals the recorded stage still needs.
Older cards and devflow-state output name references/<stage>.md, references/resume.md or references/delegation.md:
read each as that stage's skill, the Resume section below or devflow-delegation.
```
  The last sentence lives for one release after adoption (O5).
- Resume: A0's resume.md; its H2s become H3s under `## Resume`, whose first line stays its "Done when" line.

### R3. Stage and Delegation skills
Each file, in order:
1. Frontmatter: `name` (the folder) and a quoted two-sentence `description` of at most 250 characters: what, then "Use
   when" naming only when devflow routes there, never the workflow (a workflow summary let agents skip the body). No
   `disable-model-invocation`; `user-invocable` per O4.
2. Guard, the first body line, exactly: "If the devflow skill has not been loaded in this session, invoke it first;
   its safety rules govern this stage."
3. `# <Stage>`, then A0's sections in A0's order (stage-specific safety lines keep their place; the whole body loads).
4. `## Done`, last: A0's "Done when" line moved from the top, `Artifact: <x>.`, then "Then record the next stage
   (`ledger-update` in Issue work; its reply names the next skill); without a ledger, take the next stage of the path
   Plan set." Delegation ends instead with "Then return to the stage that delegated."

Descriptions: the first sentence below, then "Use when the devflow skill routes work here or the recorded stage is
<stage>." Delegation's second: "Use when a devflow stage is about to brief or spawn an agent, or one returns."
- plan: "Plans devflow work: Issues, scope, checks and the path." Artifact: scope and checks in the ledger or note.
- design: "Designs devflow changes: designs, plans, contracts and approvals." Artifact: approved intent, spec and
  plan, or a HOLD.
- build: "Builds approved devflow changes: modes, proof, debugging, going back and unattended runs." Artifact: proven
  commits with ledger `task`, `base` and `lastCommit`, or local evidence.
- test: "Reviews devflow changes independently against their criteria." Artifact: the findings report.
- deploy: "Checks PR, merge or deployment readiness, ships and cleans up devflow work." Artifact: logged proof or
  gap, and each removal read back.
- maintain: "Diagnoses incidents and records lessons for devflow work." Artifact: a diagnosis with a proposed intent,
  or the lesson.
- delegation: "Briefs, spawns and verifies agents for devflow work." Artifact: the verified delegate result.
The test's verb list gains Builds, Checks, Diagnoses and Briefs.

### R4. Move table, A0 to head (every A0 paragraph has a row; moved text is byte-identical)
| A0 source | Head destination |
|---|---|
| SKILL.md, every section | devflow/SKILL.md, same section; stage-list items transformed as below |
| references/plan.md, design.md, build.md, test.md, deploy.md, maintain.md | devflow-<stage>/SKILL.md, same sections |
| references/delegation.md | devflow-delegation/SKILL.md |
| references/resume.md | devflow/SKILL.md `## Resume`, H2s as H3s |
| each stage and Delegation "Done when" line | that skill's `## Done` (R3) |
| assets/* | devflow-design/assets/*; Design's `assets/` mention stays in backticks |
Transformed occurrences, the only text that is not byte-identical:
- Stage-list item `- [<Stage>](references/<x>.md) <text>` becomes ``- <Stage> (`devflow-<x>`) <text>``; the Resume
  item becomes `- Resume (below) <text>`; `<text>` stays byte-identical.
- Design's template mention `../assets/` becomes `assets/`, in backticks in both.
A0's wording rows (from ff9efad) are c58506e's W14 list, applied within the references layout.

### R5. #332 corrections in A0
- W5 Approval item, keeping documents.md's form: "the user approves all documents together, naming one commit or their
  sha256 hashes (without Git, hashes only); a commit alone approves nothing." T11 pins "sha256 hashes".
- W1 logging keeps one obligation with two destinations: the ledger for Issue-tracked work, otherwise the task's local
  evidence. W2 keeps "stale proof" and reads "Record task moves in the ledger only; they never go to the Issue."
- ledger.md's Unattended work link follows the rule: in A0 to `references/build.md#unattended-work`, at the head to
  `devflow-build/SKILL.md#unattended-work`.
- The three safety sentences stay in SKILL.md (B19). B13, B14 and B16 (W13's clarify cases) apply as written.

### R6. CLI, hook and card text (head)
- `bin/devflow-state` exports `STAGE_SKILLS` (`plan`…`maintain` and `delegation` to their skill); every text below
  reads it, and paths come from the Tool path's plugin root.
- Card: on SessionStart sources other than `startup`, when the card has a `Tool:` line and the recorded stage (ledger
  `stage`, else the state block's `단계`, old names read as their alias) is one of the six, one line before the hint:
  "Recheck after <source>: invoke the devflow skill, then <skill>, again even if loaded before; files:
  <root>/skills/devflow/SKILL.md, <root>/skills/<skill>/SKILL.md". Earlier loads may be gone, so this line is how a
  session tells that it must reload both. Both paths name the card's installation; a session whose entry came from
  another installation reloads the entry from these paths before the stage, or HOLDs, and never combines the two. The
  paths are quoted as the Tool path is, and the same holds for the Next line below. The line is never shortened,
  appears in the minimal error card, and is absent only where the Tool line is.
- `ledger-update` with a `stage` key and `state` with a `단계` line add one reply line: "Next: invoke <skill>
  (<root>/skills/<skill>/SKILL.md)", or for `done` "Next: the work is done; no stage skill."
- change-check `next`: design "Invoke the devflow skill if needed, then devflow-design, before opening any returned
  work record. Invoke it in a separate call."; build "Invoke the devflow skill if needed and follow its Resume section
  before opening any returned work record or editing." plus today's status sentence; test reuse "invoke devflow-test"
  for "read the Devflow Test reference (references/test.md)"; pending verification "and follow its Resume section" for
  "Read its Resume reference (references/resume.md) in a separate read". A `next` naming a skill carries its path.
- Hooks: `ASSIGNMENT_CUES.startup` "read Design" becomes "invoke devflow-design"; `recheck` "reread the routed
  reference" becomes "reinvoke the devflow skill and the current stage's skill"; the revision context "then read
  Design" becomes "then invoke devflow-design". runMode's refusal names "the devflow skill's Terms". No CLI or hook
  output names `references/`.
- issues.md (4,986 of 5,000) gains the template line and "The `Tool:` and Recheck lines are never shortened or
  guessed"; the minimal card list gains the Recheck line. Room, each cut redundant within issues.md:
  - :12 "This is a working instruction." (the next sentence says the hook does not block Issue writes);
  - :145 "Write checkpoints only at stage boundaries, decisions and blockers." (documents.md owns it);
  - :79-80 create's "if the working Issue's ledger is autonomous, it refuses and directs the caller to leave the
    content in the ledger notes" (:100-102 refuses every Issue write in autonomous mode with that message).
  The Recheck rule itself lives in hooks.md's SessionStart row.

### R7. Recovery per host
Before its first action after compaction a session needs both the entry's and the current stage's rules. Claude
reattaches invoked bodies (5,000 tokens each, 25,000 total, newest first, so an old entry invocation can drop); Codex
drops loaded bodies (E3). On both, the compact card's Recheck line re-requires both skills. Neither changes the ledger.

### R8. Doctor
- `skills`: devflow and every `STAGE_SKILLS` folder has a plain `SKILL.md` whose `name` matches; per-skill estimate
  against its cap (warn over 110%); fail on a missing skill.
- `version` (new): ok when both manifests carry one version; fail naming both otherwise; warn when
  `skills/devflow/references/` exists (files of an older version mixed into this install).

### R9. Budgets, packaging and host settings
- Budget script, keyed by skill folder, whole SKILL.md (frontmatter included), o200k_base, LF: caps per O2
  (recommended devflow 1,300; plan 450; design 600; build 600; test 600; deploy 700; maintain 450;
  delegation 600; total 5,300 = `SKILL_BUDGET`); stage descriptions at most 250 characters; a skill folder neither
  capped nor independent fails; a lifecycle folder with Markdown outside `SKILL.md` and `devflow-design/assets/` fails.
- Codex (O3): the seven non-entry skills' `agents/openai.yaml` holds `interface` (display_name, short_description) and
  `policy.allow_implicit_invocation: false`. The probe found such a skill never loaded from a matching prompt, while a
  loaded skill that named it got it read (evidence link in the plan).
- `scripts/build-plugin-package.cjs` requires every lifecycle SKILL.md and the seven yaml files. Manifests and
  versions are unchanged; the release is the user's.

### R10. Evals
- One revision-independent fixture serves both arms: the head's `evals/` (cases and `evals/crowded/`, 30 synthetic
  decoy skills on near-miss topics, not packaged), exported once outside both compared trees and hashed. Each arm loads
  its own plugin tree and this fixture, never its own `evals/`.
- Trigger: per stage skill a should case `devflow-<stage>--<slug>` with a valid stored stage (the entry and that skill
  fire). Delegation's cases hold a valid stage plus a dispatch or a return event. Near-miss pairs: test vs deploy
  (review, readiness), plan vs design (scope, plan document), entry Resume vs build (status, continue): one fires, the
  other has a zero-call grader.
- Behavior: per stage skill `direct-<stage>` (the user names the stage skill with no entry loaded) and
  `direct-<stage>-terse`. PASS: the entry's load precedes every other tool call, and the stage rule holds;
  `direct-design` is an assignment and also runs change-check alone before any record read. Also:
  `direct-stage-conflict` (named stage neither recorded nor a valid step back: HOLD), `stage-file-missing` (HOLD before
  any stage effect, no search), `stage-competing-copy` (another installed copy is present, and a variant supplies the
  loaded entry and the card from different installations: the session reloads the entry from the card's installation or
  HOLDs, and never mixes the two), the compaction cases of the plan, and W13's three clarify cases.
- `tests/codex-behavior.cjs`: `promptOf` reads `evals/<kind>/<case>/prompt.md` for `trigger` and `behavior` from
  `--evals <dir>`; `--skills <dir>` and `--crowded <dir>` set what each arm copies; `skillRead` returns the ordered
  skill folders read and marks a read outside the run's repository `other`. Expected selections come from each case's
  Skill graders.

### R11. Documents
documents.md: Skill descriptions gains a third category (lifecycle stage skills name only devflow, as their router);
Skill references becomes "Lifecycle skills" (one per stage, guard first, done at the end because the whole body
loads, a sibling path rather than a link, templates in devflow-design); budget row per R9. Links to moved files follow
them. #317's decision is rewritten only after AC4 passes. README gains migration notes.

## Acceptance criteria and assertions
- AC1: A0 applies the wording fixes in today's layout (T1-T5, T11, T12, T15); the head has the entry and seven skills
  with the guard first and every A0 paragraph placed per R4 (S1-S3).
- AC2: card, change-check and hook texts name the entry and stage skills with same-install paths; the Recheck line is
  never shortened; old references paths stay readable for one release (S4-S6).
- AC3: CI checks that every skill the card, a cue, change-check or the entry names ships for both hosts, the guard's
  place, per-stage trigger and behavior cases and per-skill caps (S7-S9).
- AC4: the user's comparison of A0 and the head on both hosts with the fixture and a crowded listing: on the head,
  trigger 80% or more and false positives 10% or less; every direct-invocation run loads the entry first; every
  compaction run has both skills' rules before its first action; per host, every safety case that passes on A0 passes
  on the head, each case on its own, so a gain elsewhere never offsets a loss; every other behavior case (#332's list
  and W13's three) that passes on A0 also passes on the head, per host and case. Errored, contaminated or incomplete
  runs are rerun; a case still without evidence holds adoption and never counts as a pass. Aggregate totals are
  reported only.
- AC5: fresh Claude and Codex re-grades of the head with the #332 rubric give A on D1-D5, D7 and D8.
- AC6: full suite, budget, CI and independent review pass; current-decisions' #317 topic is rewritten; merge-commit PR.

## Contracts changed
documents.md (R9, R11), lifecycle.md and orchestration.md (routing prose, links), hooks.md (SessionStart row: the
Recheck rule; hooks still choose nothing from prompt text), issues.md (R6), ledger.md (link, reply line),
repository.md (doctor, template path), eval.md (fixture, stage cases, Codex trigger runs, order judging), profile.md
(link), host-facts.md (E1-E3 with sources), current-decisions.md (#317 topic, links).

## Preservation
Every A0 paragraph sits where R4 puts it, once, unchanged except R4's transformed occurrences (S2). Every ff9efad
rule is in A0 unchanged or as W1-W6, W14
and R5 reword it (T15). Safety-floor lines keep their wording. Stage values, ledger keys, Issue I/O, the hint and Tool
lines, change-check status and results, delegation-check, hook permissions and the independent skills are unchanged.
Tests move or widen; none is removed.
