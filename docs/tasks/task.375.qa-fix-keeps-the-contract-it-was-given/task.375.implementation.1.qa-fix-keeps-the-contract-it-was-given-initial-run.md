# Implementation Report: qa-fix keeps the contract it was given

**Task**: `task.375.qa-fix-keeps-the-contract-it-was-given.md`
**Run Number**: 1
**Started**: 2026-12-27 17:02
**Status**: Completed
**Report format**: 2

---

## Summary

First pipeline run of task 375: five qa-fix rules that keep a fix aligned with the work item's contract, plus one script that makes untracked QA artifacts visible to qa-fix's fast gate.

---

## Pipeline Configuration

| Setting             | Value |
| ------------------- | ----- |
| Feature branch base | develop |
| PR target           | develop |
| qa-planning gate    | skipped (auto) |
| Task risk level     | Medium |
| Pipeline mode       | standard |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Board status        | In Progress ✅ |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done | Branch `feature/task.{id}.*` exists in git                             | Branch created at `4274a4a6f` | —                    | 2026-12-27T17:02Z |
| 2. review-task             | ✅ Done | `task.{id}.review.{N}.{name}.md` exists (or skip logged)               | READY 9/10, review 1 | —                    | 2026-12-27T17:08Z |
| 3. develop                 | ✅ Done | Task status == `Ready for Review`                                      | 20/20; 10,107 tests pass | `.summaries/step-3-loop-audit-1.json` | 2026-12-27T19:21Z |
| 4. create-pr               | ✅ Done | PR URL; issue comment posted                                           | PR #1103: https://github.com/Gamaroff/agent-skills/pull/1103 | —                    | 2026-12-27T19:22Z |
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.{id}.qa.{N}.*.md`; `task.{id}.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | Gate 8 PASS 100/100; PR review 3 APPROVE; 8 of 9 cycles | —                    | 2026-12-28T10:16Z |
| 7. finalise                | ✅ Done | `task.{id}.dod.{N}.*.md`; task `status: accepted`                      | DoD 1 accepted; acceptance commit `e449dffce` | —                    | 2026-12-28T10:42Z |
| 8. commit-changes          | ✅ Done | All artifacts committed and pushed                                     | Implementation report | —                    | 2026-12-28T10:42Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-27

- Feature branch base: develop — source: recommended (`--defaults`)
- PR target branch: develop — source: recommended (`--defaults`)
- Mode: standard — source: detector (risk_level medium)
- Skips: none
- qa-planning gate: skipped (auto — no prompt)
- Dispatched by develop-next (autonomous run). Task status at start: Planned; Step 2 review validates it.
- Phase 0 run inline, no resolver / tracker / lite-mode subagents: the path was given by the selector, and the lite-mode inputs were read from the document (risk medium, 6 phases, one skill plus shared resources).
- No previous run detected (no branch, PR or report), so no resume prompt.

### Step 2 — review-task

- Review report: `task.375.review.1.qa-fix-keeps-the-contract-it-was-given.md` (READY TO IMPLEMENT, 9/10; 0 critical, 5 important, 5 optional).
- Auto-answered: output format = comprehensive report; Step 8.5 = apply all critical and important fixes; Step 9 = fixes complete. Task promoted Planned → Ready for Development.
- Pre-pass: both Explore agents completed.
- Success criteria were reworded by this review, before the reviewed-blob stamp, so they are the baseline for drift checks.
- Review outcome comment posted by review-task (`review-task-1`); orchestrator comment skipped.
- Reviewed document committed: committed (`b611d6018`). The plan file's edits ride the Step 3 commit.

### Step 3 — develop

- Plan file found: `task.375.plan.qa-fix-keeps-the-contract-it-was-given.md` — included as implementation context for /develop
- Pre-develop surface map: 8 files identified in qa-fix, the QA loop step doc and `shared/resources/` (performed inline from the review's two pre-pass agents and anchor checks; no third Explore run).
- Step 3 inline — /develop not invoked: the reviewed plan names every hunk.
- Fast gate: `npm run test:remote` (LAN server, runs `ci:fast`), per CLAUDE.md "Running the Tests".
- Fast gate run 1: exit 124 at the 30-minute limit (9,909 ok, 0 not ok); not a test verdict.
- Fast gate run 2: exit 1 on a loaded server (load 17, another project's CI): `SEC-1b: an external SIGINT …` failed and the suite was then killed by SIGKILL. SEC-1b passes alone here; this change does not touch it. Re-run after the server drained.
- Mutation proofs (9 of 9 red, each restored): trap removed → `git diff --stat HEAD` test; `git add` removed → "listed during the run"; `add -N` → fragment-link test; whole-index reset → "already staged stays staged"; forced `exit 0` → exit-status test; `reworded` allowed → "evidence on the criterion line"; `approved` ignored → "approved rewording"; every `no-criteria` passed → "removed criteria section"; empty-list guard removed → "with nothing untracked".
- Advisor review during Step 3 found the new `#### Step 5a` heading placed mid-Step-5; moved to the end of Step 5.
- Fast gate run 3 (server free): pass, 10,110 tests, 10,107 pass, 0 fail.
- Development completion comment posted to GitHub issue 1092.

### Step 4 — create-pr

- Staging scope: work item directory, `shared/resources`, `shared/resources/tests`, `skills/qa-fix` and its `references`, `skills/develop-story/references`, `skills/develop-task/references`, `tests`, `CHANGELOG.md`.
- Commit `cc2df4765`, pushed; PR #1103 (base develop). PR body written by the orchestrator, not the Explore summariser.
- Post-PR state check: PR #1103 state = OPEN. errors = 0 (read inline with `gh`, no poller subagent).
- GitHub board: in-review → stage-disabled. PR-opened comment posted on issue 1092.

### Steps 5–6 — QA loop

- QA start board re-assert: stage-disabled.
- QA Cycle 1 — changes-requested: stage-disabled.

### Resume after the 5c HALT — 2026-12-28T06:17Z

- **The user approved option 1** ("Go ahead", in reply to the halt message). **Approved option**, verbatim: "A criterion conflict is not fixed. It stays open and is listed in the fix summary on the PR. Only a HIGH one counts towards the convergence check. A lower one does not escalate on its own: a person sees it when the loop halts, or, when a loop exit carries it, under Deferred Work."
- The same approval, as put to the user: the fix step may also edit the work item's §2 Benefits, §3 Target Architecture (with its seeded-remedies list) and Files Summary, which its Step 5 list does not cover, so that PC-1, PC-4 and PC-5 can close. The wording also replaces the current text in Step 2b of `skills/qa-fix/SKILL.md`.
- Lock restored from the halt snapshot at step 5, `qa_phase` 5b. develop-next run state: `halted` cleared.
- 2026-12-28 — Loop-limit halt answered by the owner: "I approve option 1". QA loop re-entry: 2 extra cycles granted (`qa_max_cycles` 7, re-enters at 5b); 0 cycles run outside the loop back-filled. The approval covers the 14 edits listed under "QA Loop Limit Reached", word for word, and lets qa-fix edit the sections holding them. develop-next run state: `halted` cleared.
- 2026-12-28 — qa-fix cycle 5 (5b): all 14 edits built word for word (commit `ebad0c176`, documentation only); two bookkeeping additions (the Deferred Work line marked fixed, one Change Log row). `fix_cycle`: not supplied, derived from gate 5. Push deferred by `push-policy.sh --site qa-cycle` (every unpushed path is documentation). Gate: the first `test:remote` run hit its 30-minute limit on the loaded shared server with no failing test; the rerun with `--timeout-min 75` passed (10,143 tests, 0 failed). PR comment and issue comment `qa-fix-5` posted.

---

- 2026-12-28 — Loop-limit halt (gate 7) answered by the owner: "option 1". Approved option, as put to the owner: "Grant 2 more cycles (recommended): I fix the three lines using the phrase search, then run QA, PR review and merge. The second cycle is spare in case the PR review finds something, so you aren't asked again." QA loop re-entry: 2 extra cycles granted (`qa_max_cycles` 9, re-enters at 5b); 0 cycles run outside the loop back-filled. The earlier approval, "Fix every sentence that overstates what shipped (not the success criteria)", still covers any further sentence the search finds. develop-next run state: `halted` cleared.

- 2026-12-28 — Step 7 (finalise). Decision: ACCEPTED (DoD 1). CI reading 1: SUCCESS @ `7ba84489bb81`; CI reading 2: SUCCESS @ `e449dffcedddc7f98088c6762ffcf7301f21f3fb`, 6 checks. PR comment posted; issue #1092 commented and closed; board already Done; Document link unchanged. Security: 70 probes, 0 reproduced; plan extracted from the agent's transcript. Three spec challenges are recorded in the DoD for the owner. Criterion 11 note: the wrapper changed after the qa.4 mutation run and the mutations were not re-run.

## Issues Log

_Problems encountered and how they were resolved or escalated._

- 2026-12-28 — HALT at 5b: PR review PC-1 needs a person's approval (see QA Cycle 4).

### QA Loop Limit Reached — 2026-12-28 (second, after gate 7)

The pipeline ran 7 qa-task gates and 6 qa-fix cycles without a clean PASS; the last gate's finding is unfixed.

**Final gate status**: CONCERNS (90/100), head `06af36c1f`
**HIGH findings per cycle**: 0, 0, 0, 0, 0, 0, 0
**Remaining issues**: T375-CR6-1, medium, the work item. Line 100 says the remaining places are all listed (shipped: the others a search finds). Plan steps at lines 148 and 190 are worded more narrowly than what shipped (borderline).

**What was attempted per cycle**: cycles 1 to 4 fixed findings in the skill, the two scripts and their tests; cycle 5 applied the 14 approved edits; cycle 6 applied the owner's "option 1" corrections, criterion 9 and the wrapper's literal listing.

**Likely root cause**: each correction pass worked from a review's or an audit's list of sentences. Cycle 6 did not run Step 2a's own fragment search, and both audits passed over line 100. Its fix summary marked "every sentence that overstates" as built, and said a second audit found none left: both were wrong.

**Third-strike files**: none.

**Recommended next steps**:
1. (Recommended) Grant 1 more cycle: correct lines 100, 148 and 190, found with Step 2a's fragment search, then gate 8 and the PR review.
2. Accept the residual: gate 7 `WAIVED`, approved by the owner.
3. Stop here; the PR stays open.

### QA Loop Limit Reached — 2026-12-28

The pipeline completed 5 cycles. The final gate read PASS (100/100), but Step 5c returned CONCERNS with two open coverage findings on cycle 5, which takes the REQUEST CHANGES arm, so the run never cleared the loop's exit gate.

**Final gate status**: PASS
**HIGH findings per cycle**: 0, 0, 0, 0, 0 — flat
**Remaining issues** (the final gate has none open; these come from PR review 2):

- PC-1 (medium, coverage) — work item line 86, also 36 and 178: says an approved narrowing updates every hit; the shipped Step 2a updates only the places it may edit.
- PC-2 (low, coverage) — work item line 40: says the wrapper leaves nothing newly staged; a killed run and exit 3 do.
- PC-3 (low, trail) — work item line 500: counts two carried findings; there are three.
- PC-4 (low, consistency) — no `pr_number` in frontmatter; `/finalise` writes it.

**What was attempted per cycle**:

- Cycle 1: all 11 gate findings and two advisory ones fixed (`329257dfc`).
- Cycle 2: all 5 gate findings and two advisory ones fixed (`26c37a35e`).
- Cycle 3: both gate findings fixed; wrapper consolidated (`86f6c8ff9`).
- Cycle 4: PASS; 5c raised PC-1; fixed with the owner's approved wording (`170f0aee5`).
- Cycle 5: PASS; 5c raised the findings above.

**Likely root cause**: fixes narrowed what shipped, and the work item's earlier sections were not narrowed with it. All 17 success criteria are met or wait only on CI.

**Third-strike files**: none (no gate from 3 to 5 holds a HIGH finding).

**Recommended next steps**:

1. Grant 2 more cycles and approve the edits below in one go. They are every stale sentence a full read of the work item found: the four PR review 2 named, plus the others (T375-CR5-1 included). The approval also lets qa-fix edit the sections holding these lines.

   | Line | Replace | With |
   |---|---|---|
   | 30 | "adds one small script that runs a command with the work item's untracked files visible to the index and then restores them," | "adds two small scripts (one runs a command with the work item's untracked files visible to the index and then restores them, one checks criterion evidence)," |
   | 36 | "every section that states the old promise is found by grep and updated in the same cycle." | "every place that states the old promise is found by grep; each one qa-fix may edit is updated in the same cycle, and the rest are listed as `not edited — outside Step 5`." |
   | 40 | "The wrapper leaves nothing staged that was not staged before it, so it adds nothing to what the QA loop's step 0 sees." | "A run that completes leaves nothing staged that was not staged before it, so it adds nothing to what the QA loop's step 0 sees. A killed run leaves files staged until the next run returns them, and a run that cannot return its files leaves them staged." |
   | 58 | "A narrowing is complete in one cycle." | "A narrowing reaches every place qa-fix may edit in one cycle, and names the rest." |
   | 86 | "It updates every hit in the same cycle and lists each `path:line` in the fix summary under `Narrowed claim:`." | "It updates every hit it may edit in the same cycle, lists each `path:line` in the fix summary under `Narrowed claim:`, and lists any other hit there as `not edited — outside Step 5`." |
   | 90 | "and puts them back before qa-fix returns, so step 0 still sees qa-fix's changes alone." | "and puts them back before qa-fix returns (a killed run or a failed reset excepted), so step 0 still sees qa-fix's changes alone." |
   | 98 | "That is narrowed to approved narrowings only." | "That is narrowed to approved narrowings only, and to the places qa-fix may edit; the rest are listed." |
   | 132 | "The refusal fires only on an unapproved rewording that QA's next gate would already report as a finding." | "The refusal fires only on an unapproved change to a success criterion (reworded, added or removed), or when the criteria cannot be read." |
   | 178 | "update each hit in the same cycle, and list each `path:line` under `Narrowed claim:`" | "update each hit qa-fix may edit in the same cycle, and list each `path:line` under `Narrowed claim:`, marking the rest `not edited — outside Step 5`" |
   | 185 | "`skills/qa-fix/references/criteria-drift.js` (bundled)" | "`shared/resources/criterion-evidence-shape.sh`, `skills/qa-fix/references/criteria-drift.js` (bundled)" |
   | 287 | "The script adds one `git ls-files` and two index writes per gate run" | "The wrapper adds a few `git` reads and index writes per gate run" |
   | 291 | "The script uses `git` and POSIX shell only, and runs under bash and zsh" | "The scripts use `git`, bash and `node`, and are tested under bash and zsh" |
   | 387 | "has no `criteria-drift.js` or `run-with-untracked-visible.sh`." | "has none of `criteria-drift.js`, `criteria-section.js`, `criterion-evidence-shape.sh` or `run-with-untracked-visible.sh`." |
   | 500 | "Two low findings from QA cycle 4, listed under Deferred Work above." | "The low findings from QA cycles 4 and 5, listed under Deferred Work above." |

2. Or make those edits by hand and re-run `/qa-task`.
3. Or leave PR #1103 unmerged.

"Accept the residual" cannot clear this: gate 5 has no open finding, so the writer answers `nothing-to-accept`.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-27
**Gate Result**: CONCERNS
**Issues Found**: 7 medium and 4 low (gate.1); reviewer findings reproduced for CR-1, CR-2, CR-8, CR-10
**HIGH findings**: 0
**MEDIUM findings**: 7
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)

- All 11 gate findings and advisory CR-4, CR-7 fixed; commit `329257dfc`, pushed.
- Fast gate: green on the LAN server — 10,125 tests, 10,122 pass, 0 fail, 3 skipped.
- Mutations: failed-reset status, intent-to-add restore, crashed engine, quoted gate command, empty gate — each red, each restored.
- Step 5a's logic is now `shared/resources/criterion-evidence-shape.sh`.
- fix_cycle: not supplied — derived from the gate.

### QA Cycle 2 — 2026-12-27

**Gate Result**: CONCERNS
**Issues Found**: 3 medium and 2 low (gate.2), all new; all 11 cycle 1 findings fixed
**HIGH findings**: 0
**MEDIUM findings**: 3
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

#### qa-fix (5b)

- All 5 gate findings and advisory CR-3, CR-6 fixed; commit `26c37a35e`, pushed.
- Fast gate: green on the LAN server — 10,135 tests, 10,132 pass, 0 fail, 3 skipped. An earlier run of the same tree hit the 75-minute limit on a loaded server (load about 18; two load-sensitive timing failures in untouched test files).
- Mutations: recovery, staged-as-new filter, live-process check, braces in the block comment, old refusal message — each red, each restored.
- fix_cycle: not supplied — derived from the gate.

### QA Cycle 3 — 2026-12-28

**Gate Result**: CONCERNS
**Issues Found**: 1 medium and 1 low (gate.3), both new; all 5 cycle 2 findings fixed; bugs 8–10 closed, bug 11 filed
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 3 of 5)

#### qa-fix (5b)

- Both gate 3 findings fixed, plus one related case (an ignored file marked with `git add -f -N`); commit `86f6c8ff9`, pushed.
- Narrowing residue: the wrapper (repeat subject). Move: consolidate.
- Fast gate: green on the LAN server — 10,143 tests, 10,140 pass, 0 fail, 3 skipped.
- Mutations: six mutants of the changed lines, each red, each restored.
- Findings read inline from gate 3 and bug 11; codebase mapping inline (one known script). No PR review report exists yet.
- fix_cycle: not supplied — derived from the gate.

### QA Cycle 4 — 2026-12-28

**Gate Result**: PASS
**Issues Found**: 2 low (gate.4), both carried to Deferred Work; both cycle 3 findings fixed; bug 11 closed
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: CONCERNS
**Loop exit**: Cosmetic-residue exit taken — PASS gate at cycle 4 with HIGH 0 for cycles 3 and 4; all 2 open findings are LOW and are carried to the gate's recommendations.future by id (T375-CR4-1, T375-CR4-2). This is a CLEAN exit, not a stall: nothing is blocked and nothing is being accepted over; a full qa-fix cycle for cosmetic findings is what this route exists to avoid.
**Action**: Proceeding to 5c (PR conformance review)

#### 5c review, and HALT at 5b — 2026-12-28

- Review report: `task.375.pr-review.1.qa-fix-keeps-the-contract-it-was-given.md`. CONCERNS: 1 medium (PC-1, coverage), 4 low. `OPEN_COVERAGE=1`, so the route is back to 5b.
- PC-1: lines 56, 84 and 97 of the work item say a criterion conflict reaches a person at the convergence check. That check counts HIGH findings only, as the shipped qa-fix text says.
- Not fixable without a person. Correcting it narrows a promise, which needs approval (qa-fix Step 2a). qa-fix Step 5 does not authorise those sections, and bug 4 recorded no decision about them. The other remedy, a new route to a person, is outside this task's Scope.
- qa-fix was not invoked: applying Step 2a from its installed text ends at the same question. The cycle counter is not incremented and gate 5 is unused.
- PC-2 corrected here (one line, caused by this run's Deferred Work record). PC-4 and PC-5 stay open for the next fix pass.

**Waiting for**: one of these.

1. Approve this wording (recommended): "A criterion conflict is not fixed. It stays open and is listed in the fix summary on the PR. Only a HIGH one counts towards the convergence check. A lower one does not escalate on its own: a person sees it when the loop halts, or, when a loop exit carries it, under Deferred Work." The approval also lets qa-fix edit the sections PC-1, PC-4 and PC-5 name (§2 Benefits, §3 Target Architecture and its seeded-remedies list, the Files Summary), which its Step 5 list does not cover. Apply the wording there and in Step 2b of `skills/qa-fix/SKILL.md`, and pass it to qa-fix as `Approved option:` with `gate=` gate 4 and `pr_review=` review 1.
2. Give an open conflict its own route to a person. This widens the task's Scope.
3. Stop and leave PR #1103 unmerged.

#### qa-fix (5b) — 2026-12-28

**Fixes Applied**: PC-1 (the approved wording in Step 2b and at work item lines 56, 84 and 97), PC-4 and PC-5 (Target Architecture, Files Summary). PC-2 was fixed before the halt; PC-3 waits for `/finalise`. Approved option: all five clauses `built`. Findings were read from PR review 1's machine-readable block directly (`pr-review-current.js`: `current`), not through the ingester subagent.
**Not edited**: §11 Rollback verification and the Future Improvements note, outside the approval.
**Note**: QA cycle 2 (T375-CR2-5) had rejected "does not escalate on its own" standing alone. The approved sentence adds the halt clause, and `tests/qa-fix-contract.test.js` now allows the phrase only with it.
**Fast gate**: green on the LAN server — 10,143 tests, 10,140 pass, 0 fail, 3 skipped.
**Commit**: `170f0aee5` (push deferred, site `qa-review-fix`). PR and issue comments posted (`qa-fix-4`).

### QA Cycle 5 — 2026-12-28

**Gate Result**: PASS
**Issues Found**: 1 low (gate.5), carried to Deferred Work
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: CONCERNS
**Loop exit**: Cosmetic-residue exit taken — PASS gate at cycle 5 with HIGH 0 for cycles 4 and 5; all 1 open findings are LOW and are carried to the gate's recommendations.future by id (T375-CR5-1). This is a CLEAN exit, not a stall: nothing is blocked and nothing is being accepted over; a full qa-fix cycle for cosmetic findings is what this route exists to avoid.
**Action**: Escalating — loop limit reached

#### 5c review — 2026-12-28

- Review report: `task.375.pr-review.2.qa-fix-keeps-the-contract-it-was-given.md`. CONCERNS: PC-1 (medium, coverage), PC-2 (low, coverage), PC-3 (low, trail), PC-4 (low, consistency).
- `OPEN_COVERAGE=2`, so the route is the REQUEST CHANGES arm. At cycle 5 of 5 that is Loop Escalation (loop limit via review).

### QA Cycle 6 — 2026-12-28

**Gate Result**: CONCERNS
**Issues Found**: 2 (gate.6): T375-CR6-1 medium (the work item still states some wider promises), T375-CR6-2 low (the wrapper's untracked listing reads a directory name as a pathspec; reproduced, with a control)
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Action**: Running qa-fix (cycle 6 of 7)

- Convergence check: HIGH 0, does not trip. Route 2: the residue is not test machinery. Route 2b: the gate is not PASS. So 5b.
- Held for the owner before 5b: T375-CR6-1's fix is in the frontmatter and in sections qa-fix may not edit, and the approval given covers the 14 listed edits only.
- HALT, owner decision. T375-CR6-1's suggested action has two options, and either needs an approval not given. Audit of the whole work item: QA report 6, Appendix. Bug report: `task.375.bug.12`. `repeat-subject.mjs` (gate 6 against gate 5, fix commit `ebad0c176`) names the work item as a repeat subject.
- Options put to the owner: (1, recommended) approve correcting every sentence that states more than shipped, frontmatter included and Success Criteria excluded, from the audit, plus one line saying the shipped skill and scripts govern; (2) the line and the description only; (3) waive T375-CR6-1. Criterion 9's text is a separate yes or no. T375-CR6-2 is a code fix and is made in cycle 6 under any option.
- One gate is left (7). A coverage or REQUEST CHANGES finding after it escalates again with no budget.
- On resume: restore the lock, confirm `qa_max_cycles` 7, set `qa_phase` 5b, and audit the edited work item again before running the gate.
- Resumed 2026-12-28. The owner replied "option 1". Approved option, as put to the owner: "Fix every sentence that overstates what shipped (not the success criteria), and add a line saying the skill and scripts win where the document differs". The reply did not answer the criterion 9 question, so its text is unchanged.
- Lock restored at step 5, `qa_phase` 5b, `qa_max_cycles` 7. Cycle 6's qa-fix fixes T375-CR6-1 under that approval, and T375-CR6-2.
- The owner then wrote "yes to criterion 9", answering the question put with the options. Criterion 9's "continuation-line note" wording is corrected to the shipped behaviour and carries `approved by Lorien Gamaroff` (the git user).

### QA Cycle 7 — 2026-12-28

**Gate Result**: CONCERNS
**Issues Found**: 1 (gate.7): T375-CR6-1 medium, partly fixed (work item lines 100, 148, 190). T375-CR6-2 is fixed. Head `06af36c1f`.
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Action**: Escalating — loop limit reached

- Route classifier: `continue` (route 2b is PASS-only; route 2 declined, product-defect signal). Budget test at cycle 7 of 7: escalate.

#### 5b fix, cycle 7 — 2026-12-28

- Commit `d2198a0d9` (held by the push policy at the time). A phrase search found lines 100, 148, 190 and 243; a full read-only audit then found further misstatements the search had missed. All corrected; no success criterion changed. Full suite 10,145 / 10,142 / 0 / 3.
- The cycle 6 fix summary had said every overstating sentence was corrected and that a second audit found none left. Both statements were wrong; the cycle 7 comment says so.
- Narrowing residue (repeat subject, the work item): patch — the precedence line added in cycle 6 is the structural move.
- Not edited: success criteria lines 310 and 326 are loosely worded and need a named approval to change.

### QA Cycle 8 — 2026-12-28

**Gate Result**: PASS
**Issues Found**: 1 low (gate.8): T375-CR8-1, carried to Deferred Work
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: APPROVE (task.375.pr-review.3; two low findings: PC-1 fixed, PC-2 recorded — `pr_number` is for finalise to write)
**Carried to 6a**: task.375.pr-review.3.qa-fix-keeps-the-contract-it-was-given.md, task.375.qa-fix-keeps-the-contract-it-was-given.md
**Loop exit**: Cosmetic-residue exit taken — PASS gate at cycle 8 with HIGH 0 for cycles 7 and 8; all 1 open findings are LOW and are carried to the gate's recommendations.future by id (T375-CR8-1). This is a CLEAN exit, not a stall: nothing is blocked and nothing is being accepted over; a full qa-fix cycle for cosmetic findings is what this route exists to avoid.
**Action**: Proceeding to 5c (PR conformance review)

---

## Completion

**Finished**: 2026-12-28 12:42
**Final Status**: Completed
**Branch**: feature/task.375.qa-fix-keeps-the-contract-it-was-given
**PR**: https://github.com/Gamaroff/agent-skills/pull/1103
**QA Iterations**: 8
**DoD Summary**: `task.375.dod.1.qa-fix-keeps-the-contract-it-was-given.md`
**Tracker debt**: none

### Completion Summary

Implemented five `qa-fix` rules that keep a fix within the work item's contract, a script that refuses unapproved criterion changes, and a script that makes the work item's untracked files visible to the fast gate. QA took 8 cycles, with three halts answered by the owner: most later findings were lines in the work item that stated more than shipped. Criterion 9 was reworded with the owner's approval. Gate 8 passed at 100/100 and the PR review approved.
