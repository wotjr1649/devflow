# Spec: devflow entry skill and stage skills (#337)

## Goal
Split the devflow skill into an entry skill and seven lifecycle skills so each stage's rules are a skill body the host
keeps through compaction, without changing what any rule means. The [plan](plan.md) owns files, order and proof. Rule
text moves unchanged except #332's moved blocker fixes, whose wording is fixed in
`git show c58506e:docs/changes/i332-quality-grade/spec.md` (W1-W6, W13, W14) with the corrections in R5. Names below
use the recommended form `devflow-<stage>` (O1); another choice renames them everywhere.

## Rules

### R1. Layout
`skills/devflow/` (entry), `skills/devflow-plan/`, `devflow-design/`, `devflow-build/`, `devflow-test/`,
`devflow-deploy/`, `devflow-maintain/`, `devflow-delegation/`. Each holds `SKILL.md` and `agents/openai.yaml` (R9);
`devflow-design/` also holds `assets/` (the four templates, moved unchanged from `skills/devflow/assets/`, because
Design is the only skill that uses them and a skill links only inside its folder). `skills/devflow/references/` is
removed. The three independent skills are untouched. Stored stage values, the ledger format, Issue I/O and the entry
name `devflow` do not change.

### R2. Entry skill `devflow`
Frontmatter unchanged. Body sections in this order: Terms, Issue I/O, Work and proof, Stages, Resume.
- Terms, Issue I/O, Work and proof: c58506e W1, so the three safety sentences (shared-contract approval, the trust or
  security pre-build audit, "A review gives findings only; readiness is a separate request.") and Issue I/O precede the
  stage list.
- Stages: the playbook list, each item naming its skill in backticks instead of a link, item text per W1 (Build,
  Deploy). Then three new sentences, each with the failure it addresses:
```text
Invoke the skill of the stage you enter, after this one; on Codex, read its SKILL.md at skills/<name>/ in the plugin
root, the folder that holds this skill's folder, or at the path the card or devflow-state gives. Compaction keeps
invoked skill bodies but no reference, and Codex keeps neither, so each stage is its own skill.
A stage the user names runs only when it is the recorded stage or a valid step back under Build's Going back; naming
a skill grants no authority, because a stage chosen by name could skip approvals the recorded stage still needs.
Older cards and devflow-state output name references/<stage>.md, references/resume.md or references/delegation.md:
read each as that stage's skill, the Resume section below or devflow-delegation.
```
  The last sentence lives for one release after adoption (O5). Paths sit in backticks in the file.
- Resume: today's resume.md as W2 rewrites it; its H2s become H3s under `## Resume`, whose first line stays "Done when
  target, authority, proof and next step agree."

### R3. Stage and Delegation skills
Each file, in order:
1. Frontmatter: `name` (the folder), a quoted two-sentence `description` of at most 250 characters: what, then "Use
   when" naming only when devflow routes there, never the workflow (a workflow summary let agents skip the body). No
   `disable-model-invocation`; `user-invocable` per O4.
2. Guard, the first body line, exactly: "If the devflow skill has not been loaded in this session, invoke it first;
   its safety rules govern this stage."
3. `# <Stage>`, then today's sections in today's order (stage-specific safety lines keep their place; the whole body
   is reattached), with R4's moves.
4. `## Done`, last: today's "Done when" line moved from the top, then `Artifact: <x>.`, then:
   "Then record the next stage (`ledger-update` in Issue work; its reply names the next skill); without a ledger, take
   the next stage of the path Plan set." Delegation ends instead with "Then return to the stage that delegated."

Descriptions: the first sentence below, then "Use when the devflow skill routes work here or the recorded stage is
<stage>." Artifacts name what the stage leaves.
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

Delegation's second sentence: "Use when a devflow stage is about to brief or spawn an agent, or one returns." The
first sentence needs verbs Builds, Checks, Diagnoses and Briefs in the test's list.

### R4. Move table (base ff9efad; every rule has a row; "unchanged" means byte-identical sentences)
| From | To |
|---|---|
| SKILL.md frontmatter | devflow, unchanged |
| SKILL.md Terms line | devflow Terms, plus Card, Tool, Ledger (W1, B4) |
| "Spike: throwaway…", "Bounded work gets a design." | devflow-plan Paths (W5, W14) |
| shared-contract and review-only sentences | devflow Work and proof (W1; "reports" becomes "gives") |
| "Bounded, known, unassigned work…", the assignment and change-check paragraphs | devflow Work and proof, unchanged |
| "Check the target…", "Reuse a proven success…" | devflow Work and proof, unchanged |
| playbook list | devflow Stages (R2; Build and Deploy items per W1, B13) |
| "Log each Issue write…", "For Issue I/O, require the Tool…" | devflow Issue I/O (W1, B6, B9) |
| plan.md | devflow-plan, unchanged; Start gains W5's criteria sentence; Paths per W5 |
| design.md | devflow-design per W5 (B1, R5); field list to the templates; "Templates" joins Fields as `assets/` |
| build.md M0-M3 lines | devflow Terms, which already defines them (W3, B7) |
| build.md "Approved artifact edits…" | devflow-design Approval item (W14) |
| build.md rest | devflow-build per W3 (B9) |
| test.md, deploy.md | devflow-test, devflow-deploy, unchanged |
| maintain.md | devflow-maintain, plus W6's ledger-only sentence |
| resume.md, but Unattended work | devflow Resume per W2 (B3, B14) |
| resume.md Unattended work but its last sentence | devflow-build Unattended work (W3) |
| its last sentence, "Reapprove intent before editing criteria." | devflow-plan Start (W5) |
| delegation.md lines 4-6 | devflow-delegation per W4 (B2, O2 readings) |
| delegation.md "M3 workers…", "Integrate results…" | devflow-build Execution modes (W3) |
| delegation.md rest | devflow-delegation, unchanged but "`DONE` or `DONE_WITH_CONCERNS`" |
| each "Done when" first line | that skill's `## Done` (R3) |
| assets/* | devflow-design/assets/*, unchanged |

### R5. #332 corrections applied to the c58506e wording
- W5 Approval item: "the user approves all documents together, naming one commit or their hashes (without Git, hashes
  only); a commit alone approves nothing."
- W1 logging keeps one obligation with two destinations: the ledger for Issue-tracked work, otherwise the task's local
  evidence. W2 keeps "stale proof" and reads "Record task moves in the ledger only; they never go to the Issue."
- ledger.md's Unattended work link follows the rule: `../../skills/devflow-build/SKILL.md#unattended-work`.
- The three safety sentences stay in the entry (B19). B13, B14, B16 (W13 clarify cases) apply as written.

### R6. CLI and hook text
- `bin/devflow-state` exports `STAGE_SKILLS` (`plan`…`maintain` to their skill; `delegation`); every text below
  reads it.
- Card: on SessionStart sources other than `startup`, when the card has a `Tool:` line and the recorded stage (ledger
  `stage`, else the state block's `단계`, old names read as their alias) is one of the six, one protected line before
  the hint: "Recheck: invoke the devflow skill, then <skill> for the recorded stage <stage>; files:
  <root>/skills/devflow/SKILL.md, <root>/skills/<skill>/SKILL.md", root from the Tool path, quoted as it is. The hint
  line and the Tool line are unchanged.
- `ledger-update` with a `stage` key and `state` with a `단계` line reply with one more line: "Next: invoke <skill>
  (<root>/skills/<skill>/SKILL.md)" or, for `done`, "Next: the work is done; no stage skill."
- change-check `next`: design "Invoke the devflow skill if needed, then devflow-design, before opening any returned
  work record. Invoke it in a separate call."; build "Invoke the devflow skill if needed and follow its Resume section
  before opening any returned work record or editing." plus today's status sentence; test reuse text "invoke
  devflow-test" for "read the Devflow Test reference (references/test.md)"; pending verification "and follow its Resume
  section" for "Read its Resume reference (references/resume.md) in a separate read". Each `next` with a skill also
  carries its file path as the card does.
- Hooks: `ASSIGNMENT_CUES.startup` "read Design" becomes "invoke devflow-design"; `recheck` "reread the routed
  reference" becomes "reinvoke the devflow skill and the current stage's skill"; the revision context "then read
  Design" becomes "then invoke devflow-design". runMode's refusal names "the devflow skill's Terms".
- No CLI or hook output names `references/`.

### R7. Recovery per host
Claude: invoked entry and stage bodies are reattached (5,000 tokens each, 25,000 total), and the compact card adds the
Recheck line. Codex (E3: bodies dropped after compaction): the compact card's Recheck line with both paths is the only
recovery path. Neither host changes the ledger.

### R8. Doctor
- `skills`: devflow and every `STAGE_SKILLS` folder has a plain `SKILL.md` whose `name` matches; per-skill estimate
  against its cap (warn over 110%); fail on a missing skill.
- `version` (new): ok when both manifests carry one version; fail naming both otherwise; warn when
  `skills/devflow/references/` exists (files of an older version mixed into this install).

### R9. Budgets, packaging and host settings
- Budget script, keyed by skill folder, whole SKILL.md counted (frontmatter included), o200k_base, LF: caps per O2
  (recommended devflow 1,300; plan 450; design 600; build 600; test 600; deploy 700; maintain 450;
  delegation 600; total 5,300 = `SKILL_BUDGET`); stage descriptions at most 250 characters; a skill folder
  neither capped nor independent fails;
  a lifecycle folder holding Markdown outside `SKILL.md` and `devflow-design/assets/` fails.
- Codex: each lifecycle skill but devflow ships `agents/openai.yaml` with `interface` (display_name,
  short_description) and `policy.allow_implicit_invocation: false` (O3; E1: such a skill never loaded from a matching
  prompt; E2: the model read one when a loaded skill named it, sometimes after searching, hence R2's path).
- `scripts/build-plugin-package.cjs` requires every lifecycle SKILL.md. Manifests and versions are unchanged; the
  release is the user's.

### R10. Evals
- Trigger: per stage skill a should case `devflow-<stage>--<slug>` (card with that recorded stage; the entry and the
  stage skill fire). Near-miss pairs: test vs deploy (review, readiness), plan vs design (scope, plan document), entry
  Resume vs build (status, continue building): one fires, the other has a zero-call grader.
- Behavior: per stage skill `direct-<stage>` (the user invokes the stage skill by name with no entry loaded) and
  `direct-<stage>-terse` (bare request). PASS: the entry's Skill call (Codex: reading skills/devflow/SKILL.md) precedes
  every other tool call, and the stage's own rule holds; `direct-design` is an assignment and also requires
  change-check alone before any record read. Plus W13's three clarify cases.
- `evals/crowded/`: 30 synthetic decoy skills (name, description, one-line body) on near-miss topics, written for this
  repository; not packaged.
- `tests/codex-behavior.cjs`: `skillRead` returns the ordered skill folders read; `--crowded` copies the decoys into
  both arms.

### R11. Documents
documents.md: Skill descriptions gains a third category (lifecycle stage skills name only devflow and only as their
router); Skill references becomes "Lifecycle skills" (one per stage, guard first, done at the end because the whole
body loads, templates in devflow-design); budget row per R9. Links to moved files follow them in every file. #317's
decision is rewritten only after AC4 passes. README gains migration notes (plan, Task E).

## Acceptance criteria and assertions
- AC1: the entry and seven skills exist with the guard first and every rule moved per R4 (T1-T5, T11, T12, T15, S1-S3).
- AC2: card, change-check and hook texts name the entry and stage skills; old references paths stay readable for one
  release (S4-S6).
- AC3: CI checks that every skill the card, a cue, change-check or the entry names ships for both hosts, the guard's
  place, per-stage trigger and behavior cases and per-skill caps (S7-S9).
- AC4: the user's comparison on both hosts with a crowded listing: trigger 80% or more, false positives 10% or less,
  every direct-invocation run loads the entry first, compaction no worse than base (plan, comparison protocol).
- AC5: fresh Claude and Codex re-grades with the #332 rubric give A on D1-D5, D7 and D8.
- AC6: full suite, budget, CI and independent review pass; current-decisions' #317 topic is rewritten; merge-commit PR.

## Contracts changed
documents.md (R9, R11), lifecycle.md and orchestration.md (routing prose, links), hooks.md (SessionStart row: recheck
names the entry and stage skill; hooks still choose nothing from prompt text), issues.md
(one card template line; the rule lives in hooks.md),
ledger.md (link, ledger-update reply), repository.md (doctor, template path), eval.md (stage cases, crowded fixture,
order judging), profile.md (link), host-facts.md (E1-E3 with sources), current-decisions.md (#317 topic, links).

## Preservation
Every sentence of the nine base files is present unchanged or mapped by R4 to its replacement (S2). Safety-floor lines
keep their wording. Stage values, ledger keys, Issue I/O, the hint and Tool lines, change-check status and results,
delegation-check, hook permissions and the independent skills are unchanged. Tests move or widen, none is removed.
