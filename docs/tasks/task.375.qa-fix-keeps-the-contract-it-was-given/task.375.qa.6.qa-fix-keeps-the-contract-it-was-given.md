# QA Report: Task 375 - qa-fix keeps the contract it was given

**Task**: [Link to task document](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Gate File**: [task.375.gate.6.qa-fix-keeps-the-contract-it-was-given.yml](./task.375.gate.6.qa-fix-keeps-the-contract-it-was-given.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: CONCERNS

---

## Executive Summary

The 14 edits the owner approved are in, and no test or criterion changed. The work item still states some of the old, wider promises. QA also reproduced a small defect in the test wrapper that earlier probes missed.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR

### Review Methodology

Direct tools, one read-only code reviewer, and one read-only audit of the work item against the shipped code.

CI on ebad0c176ef7: head mismatch (PR head e91246d1e11e). The fix commit is documentation only and is not pushed yet.

Re-review scope: files changed since gate 5 (head 170f0aee5bb6; 11 files) — default

Diff review: code review (the branch holds code).

Step 4b: the snippet engine classifies the three changed blocks in `skills/qa-fix/SKILL.md` as mutating and runs none; it reports `zero-blocks-executed` for the file. `skills/qa-fix/SKILL.md` has not changed since gate 5.

---

## Re-Review Context

| Previous finding | Status |
| --- | --- |
| T375-CR5-1 (rollback check names one script) | FIXED in qa-fix cycle 5 |

## New Findings This Cycle

- **[medium]** the work item — old promises still stated (T375-CR6-1) → owner decides between correcting the sentences and declaring the document a plan record.
- **[low]** `shared/resources/run-with-untracked-visible.sh:112` — directory passed to git without `--literal-pathspecs` (T375-CR6-2) → add the flag and a test.

---

## Implementation Verification

Phases 1 to 6 verified in earlier cycles; no code or test changed since gate 5.

---

## Success Criteria Verification

Grades are in the gate. Criteria 14 and 15 wait for CI. The audit notes that criterion 9 says the script accepts a continuation-line note, while a note placed above an existing indented line is refused. Its text is the owner's to change.

---

## Breaking Changes Validation

The work item records none that need a migration.

---

## Issues Found

### MEDIUM Severity Issues (1)

**Issue: The work item states more than shipped (T375-CR6-1)**

- **Severity**: MEDIUM
- **Category**: Quality
- **Observation**: the frontmatter description says a claim is narrowed everywhere it is stated and the artifacts are never left staged. The audit marked about thirty further sentences as differing from the shipped behaviour and about fifteen more as borderline. Lines it named: 30, 34, 36, 37, 40, 57, 58, 60, 84, 86, 87, 88, 90, 114, 132, 157, 175, 178, 220, 242, 248, 279, 340, 354, 380, 396 and 501.
- **Impact**: a reader of the task document, or of its tracker card, gets a wider promise than the skill keeps. No behaviour is affected.
- **Recommendation**: one note at the top saying the document records the plan and the shipped skill and scripts override it, plus a corrected description. Correcting every sentence has not converged over three reviews.
- **Priority**: P2

### LOW Severity Issues (1)

T375-CR6-2. Reproduction: in an empty repository with one commit, make a directory named `:(top)` holding one file and a second file outside it, then run the wrapper on `:(top)` with the command `git diff --cached --name-only`. Both files are listed. The control, a directory named `item`, lists only its own file. After the run both are untracked again. No directory under `docs/tasks`, `docs/bugs` or `docs/prd` has such a name. A limit of the earlier probe: its `:(top)` case had no such directory, so the wrapper refused it before reaching git.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS

The gate runs once, through the wrapper.

### Reliability — PASS

No script changed since gate 4.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 48
- Both scripts engage under bash and zsh; none escaped.

### Maintainability — CONCERNS

The work item differs from the shipped behaviour in places.

---

## Code Review

**Correctness bugs (2):**

- [medium/high] `docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md:5` — old promises left in the description and at the rollback trigger → qualify each. Promoted to T375-CR6-1.
- [low/medium] `docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa.5.security.wrapper-cases.json:19` — the pathspec-magic probe never reaches git → give it a fixture. Following it up found T375-CR6-2.

**Cleanups (0):** none.

No mutation proof: no code or test was fixed this cycle.

---

## Regression Testing

The full project gate passed on this commit: 10,143 tests, 10,140 pass, 0 fail, 3 skipped. PASS.

---

## Test Artifacts

### Files Reviewed

The work item, the 11 files changed since gate 5, and the two scripts.

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 75
command node --test tests/qa-fix-contract.test.js tests/qa-fix-criteria-evidence.test.js
npm run validate -- skills/qa-fix/
```

The probe commands and cases are in the run record `task.375.qa.6.security.run.json` beside this report.

---

## Recommendations

### Immediate Actions (Blocking)

1. Owner decision on T375-CR6-1.

### Short-term Actions (Non-Blocking)

1. Fix T375-CR6-2.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: one medium finding is open.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T375-CR6-1 decided and T375-CR6-2 fixed.

Bug report for T375-CR6-1: [task.375.bug.12](./task.375.bug.12.work-item-states-more-than-shipped.md). `repeat-subject.mjs` names the work item as a repeat subject (gate 5 to gate 6), which offers qa-fix Step 2.6's "scope the claim" move.

---

## Appendix: audit of the work item against the shipped code

A read-only audit, 2026-12-28. `OLD` is the text in the work item; `NEW` is the proposed wording. Success criteria are not in this list. "borderline" marks text that may be terse rather than false. Nothing here has been applied.

```text
OLD: builds an approved option as worded, narrows a claim everywhere it is stated, writes criterion evidence on a continuation line, and makes the cycle's QA artifacts visible to its own fast gate without leaving them staged
NEW: builds an approved option as worded or reports what it did not build, carries an approved narrowing to the places it may edit and lists the others it finds, writes criterion evidence below the criterion's last indented line, and makes the work item's untracked files visible to its own fast gate, returning them unless the run is killed or the reset fails

OLD: in five places
NEW: at Steps 2a, 2b, 2.6, 3, 4, 5, 5a and 7

OLD: and then restores them
NEW: and then restores them (a killed run or failed reset excepted)

OLD: each finding whose suggested action would change the wording, or remove the behaviour, that a success criterion names is a **criterion conflict**
NEW: each finding whose suggested action would change or ban wording a criterion names, or remove or change behaviour it describes, is a **criterion conflict**, unless the user approved it or it makes a failing criterion true

OLD: every place that states the old promise is found by grep
NEW: the work item, `CHANGELOG.md` and named runbooks are searched for fragments of the old promise, and the Expected outcome is read

OLD: put its evidence on an indented continuation line
NEW: put its evidence on an indented line after the criterion's last indented line

OLD (borderline): stages the work item directory's untracked files, runs the gate, and resets exactly those paths
NEW: stages the directory's untracked and intent-to-add files, runs the gate, and returns each to what it was

OLD: A qa-fix cycle that applies a reviewer finding conflicting with a success criterion
NEW: A qa-fix cycle that meets a reviewer finding conflicting with a success criterion

OLD (borderline): reporting the criterion as unchanged or `appended`
NEW: unchanged, `appended` or approved

OLD (borderline): A run that completes leaves nothing staged that was not staged before it
NEW: A run whose files are returned leaves nothing staged that was not staged before it

OLD: The fix the user approved is the fix that gets built, checked by a diff against the approved wording.
NEW: The fix is checked clause by clause against the approved wording, and any clause not built is reported.

OLD: A narrowing reaches every place qa-fix may edit in one cycle, and names the rest.
NEW: A narrowing reaches, in one cycle, each place found that qa-fix may edit, and names the others found.

OLD: qa-fix's gate measures the tree QA will review, and the QA loop's no-change HALT still works.
NEW: qa-fix's gate sees the work item's untracked files, and the wrapper adds nothing to what the no-change HALT reads (a killed run or failed reset excepted).

OLD: The check fires when the action would change wording that a criterion quotes or names, or would remove or change behaviour a criterion describes.
NEW: The check fires when the action would change or ban such wording, or remove or change such behaviour, unless the user approved it or it makes a failing criterion true.

OLD (borderline): the fix plan opens with an `Approved option:` block
NEW: the fix plan holds an `Approved option:` block

OLD: for the old promise's key phrase   (approach section)
NEW: for two or three short fragments of the old promise, and reads the Expected outcome whether or not one hits it

OLD: put the evidence on an indented continuation line under the criterion, never on the criterion's line.
NEW: put the evidence on an indented line after the criterion's last indented line, never on the criterion's line.

OLD: qa-fix moves the text to a continuation line and re-runs the block.
NEW: qa-fix moves the text after the criterion's last indented line, or restores the criterion, and re-runs the block.

OLD: The engine's exit 0 covers both `clean` and `drift`, and exit 1 is `no-criteria`: the block passes exit 1 only when the document had no criteria section at `HEAD` either.
NEW: Exit 0 covers `clean`, `drift` and `new-document`; exit 1 passes only when the engine answers `no-criteria` and `HEAD` had no criteria section either.

OLD: 2 for usage or a directory it cannot list, when the command did not run
NEW: 2 for usage, or when the repository, directory, record or `git add` fails, and the command did not run

OLD (borderline): on every exit (trap)
NEW: on every exit a trap can catch

OLD: The script makes the same files visible ... so step 0 still sees qa-fix's changes alone.
NEW: The script makes every untracked and intent-to-add file in the directory visible ... so it adds nothing to what step 0 sees.

OLD (borderline): The narrowing edit list extends qa-fix Step 3.5's population check (obs #254)
NEW: The narrowing edit list sits beside qa-fix Step 3.5's population check (obs #254)

OLD (borderline): staging for the gate's duration only, then resetting
NEW: add "(a killed run or failed reset excepted)"

OLD (borderline): a fragment link into a new file the fix created reads as `no-anchor`   (also under Future Improvements)
NEW: a fragment link into a new file the fix created outside the work item directory reads as `no-anchor`

OLD: Step 2a (approved option), new Step 2b (criteria check), Step 3 exit
NEW: Step 2a (approved option, narrowing edit list), new Step 2b (criteria check), Step 2.6, Step 3 exit

OLD (borderline): `shared/resources/run-with-untracked-visible.sh` and its test.
NEW: add `criterion-evidence-shape.sh`, `tests/qa-fix-criteria-evidence.test.js` and `tests/qa-fix-contract.test.js`

OLD (borderline): The QA loop escalation's own flow
NEW: The QA loop escalation's own flow, beyond recording the chosen step's text

OLD: qa-fix gains steps and one refusal (Step 5a). The refusal fires only on an unapproved change to a success criterion (reworded, added or removed), or when the criteria cannot be read.
NEW: qa-fix gains steps and new refusals: Step 4's block (unfilled input, or the wrapper cannot stage or return files) and Step 5a (an unapproved criterion change, a lost section, or criteria it cannot read).

OLD (borderline): No script, flag or file format changes.
NEW: No existing script, flag or file format changes.

OLD: the disposition (`open`, reported, not fixed), and the task.328 and task.335 incidents
NEW: the disposition (`open`, reported, not fixed) and the task.328 incident (task.335 is cited at the Step 3 exit)

OLD: (Step 2.6 and Step 5)
NEW: (Step 2a, Step 2.6 and Step 5)

OLD: for the old promise's key phrase   (implementation phase)
NEW: for short fragments of the old promise (and read the Expected outcome)

OLD: text checks for Steps 2a, 2b and 5
NEW: text checks for Steps 2a, 2b, 3, 4, 5, 7 and the QA loop paragraph, and a run of Step 4's block

OLD: A command killed by `TERM` still leaves the files reset.
NEW: A wrapper sent `TERM` still leaves the files reset.

OLD: found by its heading anchor with `blockBy`
NEW: found by its script invocation with `blockBy`

OLD (borderline): (each must turn exactly the named test red)
NEW: (each must turn at least the named test red)

OLD: `tests/qa-fix-contract.test.js` asserts only that each rule exists and cites its observation.
NEW: `tests/qa-fix-contract.test.js` holds the prose rules by text checks (and also runs Step 4's block).

OLD: The test kills the command with `TERM` and checks `git diff --stat HEAD`.
NEW: The test sends `TERM` to the wrapper and checks `git status`.

OLD: and Step 5a refuses an unapproved one.
NEW: and Step 5a refuses an unapproved rewording, addition or removal (an appended line passes, for QA to judge).

OLD: Step 5a refuses a tick-only or continuation-line edit.
NEW: Step 5a refuses a tick-only edit, or a line added after a criterion's last indented line.

OLD: Phase 5 (Step 5a and bundle) or Phase 4 (authorised sections)
NEW: Phase 5 (Step 5 rule, Step 5a, its script and bundle) or Phase 4 (Step 2a rule, Step 2.6 pointers, Step 5 entry)

OLD (borderline): Each phase's change is separate in `SKILL.md`.
NEW: Phases 3 and 4 share Step 2a, and Phases 2 to 4 share the Step 7 section.

OLD: The low findings from QA cycles 4 and 5 ... The two items under Future Improvements
NEW: The open low findings from QA cycles 4 and 5 ... The three items under Future Improvements

OLD (borderline): `run-with-untracked-visible.sh` resets exactly the paths it added.
NEW: resets only paths it or a killed run staged, and marks intent-to-add files again.

OLD (borderline): Implement according to implementation plan (`/develop-task`)
NEW: replace the three next steps with "Finalise."
```

Criterion 9, outside the list: "It accepts a continuation-line note" is wider than shipped, because a note placed above an existing indented line is refused. Its text changes only with `approved by` and a name.
