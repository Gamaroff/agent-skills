# QA Report: Task 395 - The readiness step checks what the PR will hold

**Task**: [Link to task document](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Gate File**: [task.395.gate.8.readiness-checks-what-the-pr-will-hold.yml](./task.395.gate.8.readiness-checks-what-the-pr-will-hold.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2027-01-02
**Testing Completed**: 2027-01-02
**Gate Status**: PASS

---

## Executive Summary

The Definition of Done check found two gaps in criterion 8: one change had no test, and QA reports 4 to 7 gave counts
of red tests instead of their names. Both are closed. Two new tests hold the C locale of each filter, and this report
names a red test for every mutant of the fixes of cycles 3 to 6. No shipped script changed since gate 7.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Open item | Status | Evidence |
| --------- | ------ | -------- |
| DoD 1, criterion 8: the `sed` change had no test | ✅ FIXED | tests `pr-readiness.test.mjs:882` and `pr-readiness.test.mjs:900`; mutants below |
| DoD 1, criterion 8: reports 4 to 7 name no red tests | ✅ FIXED | the tables under Mutation proofs below |
| T395-CR7-1 (low, gate 7) | carried | `recommendations.future` of gate 8; not in the scope of this fix |

Re-review scope: files changed since gate 7 (head 114de887e29d; 29 files) — default

---

## New Findings This Cycle

None that is a bug. One low cleanup on a new test, CR-1 under Code Review. Searched: the 29 files changed since gate 7,
of which one is code, `shared/resources/tests/pr-readiness.test.mjs`.

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (#1136)

### Testing Approach

- [x] Automated Testing (unit, integration)
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools, plus one independent read-only reviewer for the diff (251 s by its completion notice). It ran its own
mutants in a scratch copy. Diff review: code review.

CI on 3c52542e1bf6: pending

Step 4b: no fenced block changed since gate 7, so the snippet engine had nothing to run.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: The record rule | PASS | Verified | |
| Phase 2: The untracked reason | PASS | Verified | |
| Phase 3: The pipelines act on it | PASS | Verified | T395-CR7-1 (low) is still open |
| Phase 4: Docs and bundles | PASS | Verified | `bundle:check`: 130 skills, 0 problems |

**Overall Phase Completion**: 4/4 phases passed.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | Non-record file gives `unreviewed-commits` | PASS | test `pr-readiness.test.mjs:501`; probe |
| 2 | Records give `ready` | PASS | test `pr-readiness.test.mjs:516`; probe |
| 3 | Untracked file gives `untracked-files`, no command runs | PASS | test `pr-readiness.test.mjs:576`; probe |
| 4 | The table says what to do, and to restore on every exit | PASS | `develop-pipeline-step-4-create-pr.md:218` |
| 5 | Files of a second guard run are restored | PASS | test `step-4-leak-check.test.mjs:239`, bash and zsh |
| 6 | Each command runs once | PASS | test `pr-readiness.test.mjs:960` |
| 7 | A path is judged by its name alone | PASS | test `pr-readiness.test.mjs:531` |
| 8 | Each new behaviour is mutation-proved | PASS | the tables below, and those in QA reports 1 to 3 |
| 9 | CI is green on the PR head | DEFERRED-CI | pending at this head; `/finalise` reads the final one |
| 10 | Both breaking changes are in the changelog | PASS | `CHANGELOG.md:9`, `CHANGELOG.md:16` |
| 11 | `configuration.md` states both rules | PASS | `configuration.md:529`, `configuration.md:534` |

`criteria-drift`: clean against the reviewed document. `changelog-cites.sh`: cites (task 395).

### Mutation proofs

Each mutant ran on a scratch copy, and each control was green. A row names one committed test that went red; most
mutants turn more than one red. Every outcome is **covered**. The tests of `step4-hold.js` run in bash and zsh.
The names are those of the logs, without the finding ids. One test was renamed later, and its row of cycle 5 ("A link
no held path is on stops nothing") uses the new name.

QA reports 1 to 3 already name the red tests of the first version and of the fixes of cycles 1 and 2. One row of
report 3, "Filters run in the C locale", claimed more than it proved: it reverted `grep` only. The first table
below replaces it.

#### The C locale of each filter, in `pr-readiness.sh`

| Reverted | Test that went red | Outcome |
| -------- | ------------------ | ------- |
| `sed` | "a gate with a byte that is not UTF-8 on a line the script reads is still a pass", "every filter the script runs gets the C locale, whatever the caller has" | covered |
| `grep` | "a name that is not UTF-8 is listed in a UTF-8 locale", "every filter the script runs gets the C locale, whatever the caller has" | covered |
| `sort` | "every filter the script runs gets the C locale, whatever the caller has" | covered |
| `cut` | "every filter the script runs gets the C locale, whatever the caller has" | covered |
| `awk` | "every filter the script runs gets the C locale, whatever the caller has" | covered |
| `tr` | "every filter the script runs gets the C locale, whatever the caller has" | covered |

#### The fixes of cycle 3 (16 mutants, report 4)

| Reverted | Test that went red | Outcome |
| -------- | ------------------ | ------- |
| The installed skills stay | "the guard leaves the installed skills when they are untracked" | covered |
| The script's own directory stays | "the guard leaves the installed skills when they are a link into the project" | covered |
| `.claude` stays | "where .claude/ is not gitignored, the guard leaves the pipeline's own state in place" | covered |
| A directory with a path to keep is opened | "what stands beside an untracked work item is held, and the work item stays" | covered |
| The parents of a path to keep stay | "the guard leaves a linked .claude, a scope path's own directory, and no more" | covered |
| The parents of a linked one stay | "the guard leaves the installed skills when they are behind a linked .agents" | covered |
| What stands beside it is held whole | "what stands beside an untracked work item is held, and the work item stays" | covered |
| What stays is not held with it | "the guard leaves the installed skills when they are untracked" | covered |
| Only that directory is opened | "the guard leaves a linked .claude, a scope path's own directory, and no more" | covered |
| A name that only starts like one to keep is held | "what stands beside an untracked work item is held, and the work item stays" | covered |
| A lost hold directory stops the run | "a hold directory that has gone stops both blocks, unless every file is back" | covered |
| With every file back it does not | "a hold directory that has gone stops both blocks, unless every file is back" | covered |
| With no list it does | "a hold directory that has gone stops both blocks, unless every file is back" | covered |
| The list survives a second guard run | "a guard run twice (a Step 4 retry), then Restore, brings every held file back" | covered |
| A name is recorded before its move | "a file whose record cannot be written is not moved" | covered |
| A record is taken back when its move fails | "a file that cannot be moved stays where it was, and is not recorded as held" | covered |

#### The fixes of cycle 4 (21 mutants, report 5)

| Reverted | Test that went red | Outcome |
| -------- | ------------------ | ------- |
| What a link leads to stays | "the guard leaves the installed skills when they are a link into the project" | covered |
| The same, for each skill | "the guard leaves the installed skills when they are each a link into the project" | covered |
| The same, for `.claude` | "the guard leaves a linked .claude, a scope path's own directory, and no more" | covered |
| A link that leads nowhere stops nothing | "a file the guard holds in one shell is restored by the Restore block in another" | covered |
| A parent in the hold directory that is not a directory stops the hold | "the guard stops at a held name that is back as a directory, and moves nothing" | covered |
| The same, for the path itself | "a guard re-run that meets the same directory again stops, and no version is lost" | covered |
| The same, at any depth | "the guard stops at a held name that is back as a directory, and moves nothing" | covered |
| A second work item has to restore first | "another work item cannot hold files until the first one's are restored" | covered |
| Scope paths are read as git writes them | "a scope path is read however it is written, and must be inside the work tree" | covered |
| One outside the tree is refused | "a scope path is read however it is written, and must be inside the work tree" | covered |
| `--hold-state`: a lost hold directory is `pending` | "--hold-state (lock arm) reads pending for a missing hold record" | covered |
| `--hold-state`: with each file back it is `clear` | "--hold-state (lock arm) reads clear for a back hold record" | covered |
| `--hold-state`: a link that leads nowhere is back too | "--hold-state (lock arm) reads clear for a back hold record" | covered |
| `--hold-state`: the trailing slash of a directory | "--hold-state (lock arm) reads clear for a back hold record" | covered |
| `--hold-state`: with no list it is `pending` | "--hold-state for a gone hold directory with no list" | covered |
| `--hold-state`: the work item's line is not a held path | "--hold-state (lock arm) reads clear for a back hold record" | covered |
| `pr_url` is written before Restore | "a Restore that stops the run leaves the PR on the lock" | covered |
| An ignored held file is left out of check 5 | "a new file Step 4 held and restored, still uncommitted, fails check 5 by name" | covered |
| An untracked one is not | "a new file Step 4 held and restored, still uncommitted, fails check 5 by name" | covered |
| The lock keeps the bytes of a name, written | "carried and prepared content under a name that is not UTF-8 needs no second review" | covered |
| The same, read | "carried and prepared content under a name that is not UTF-8 needs no second review" | covered |

#### The fixes of cycle 5 (20 mutants, report 6)

| Reverted | Test that went red | Outcome |
| -------- | ------------------ | ------- |
| The stop itself | "the guard stops before it cuts off the skills, behind two links" | covered |
| Links are followed | "the guard stops before it cuts off one skill, behind a linked directory" | covered |
| An absolute target is read as one | "the guard stops before it cuts off a directory inside a skill that is a link out of the project" | covered |
| `..` in a target | "the guard stops before it cuts off the skills, behind two links" | covered |
| More than one link is followed | "the guard stops before it cuts off the skills, behind two links" | covered |
| Names are bytes | "the guard stops before it cuts off the skills, behind a name that is not UTF-8" | covered |
| A link that leads nowhere stops nothing | "a guard run twice (a Step 4 retry), then Restore, brings every held file back" | covered |
| The pipeline's state is asked for | "the guard stops before it cuts off the pipeline's state" | covered |
| `.claude/skills` is asked for | "the guard stops before it cuts off the skills the agent loads" | covered |
| `.agents/skills` is asked for | "the guard stops before it cuts off the skills, behind two links" | covered |
| Each skill is asked for | "the guard stops before it cuts off one skill, behind a linked directory" | covered |
| Links deep in a skill | "the guard stops before it cuts off a directory inside one skill" | covered |
| Links in a skill that is a link | "the guard stops before it cuts off a directory inside a skill that is a link out of the project" | covered |
| A link no held path is on stops nothing | "a link in the skills that loses nothing does not stop the guard" | covered |
| A lost hold asks for its own files only | "a hold directory that has gone asks for the files of its own hold only" | covered |
| It skips no file of its own | "a hold directory that has gone asks for the files of its own hold only" | covered |
| The count of earlier files is written | "a hold directory that has gone asks for the files of its own hold only" | covered |
| `--hold-state` asks for its own files only | "--hold-state skips the paths of an earlier hold (line 2: '2')" | covered |
| `--hold-state` skips no file of its own | "--hold-state skips the paths of an earlier hold (line 2: '1')" | covered |
| `--hold-state` reads a count that is no number as none | "--hold-state skips the paths of an earlier hold (line 2: '2x')" | covered |

The link limit survived the first run. Cycle 6 added the three-link case, and the mutant ran again there.

#### The fixes of cycle 6 (19 mutants, report 7)

| Reverted | Test that went red | Outcome |
| -------- | ------------------ | ------- |
| The stop itself | "the guard stops before it cuts off the skills, behind two links" | covered |
| Links are followed | "the guard stops before it cuts off the skills, behind two links" | covered |
| An absolute target is read as one | "the guard stops before it cuts off one skill, behind a linked directory" | covered |
| `..` in a target | "the guard stops before it cuts off the skills, behind two links" | covered |
| The link limit | "the guard stops before it cuts off the skills, behind a held link that comes after two ignored ones" | covered |
| Names are bytes | "the guard stops before it cuts off the skills, behind a name that is not UTF-8" | covered |
| A held link on the way is seen | "the guard stops before it cuts off the skills, behind a held link that comes after two ignored ones" | covered |
| A link that leads nowhere stops nothing | "a link in the skills that loses nothing does not stop the guard" | covered |
| The pipeline's state is asked for | "the guard stops before it cuts off the pipeline's state" | covered |
| `.claude/skills` is asked for | "the guard stops before it cuts off the skills the agent loads" | covered |
| `.agents/skills` is asked for | "the guard stops before it cuts off the skills, behind two links" | covered |
| Directories are walked | "the guard stops before it cuts off a directory inside one skill" | covered |
| The walk goes deep | "the guard stops before it cuts off a file beside a committed one that a skill links to" | covered |
| The walk goes on at the end of a link | "the guard stops before it cuts off a directory behind a second link, in what a skill links to" | covered |
| A held entry of a directory is seen | "the guard stops before it cuts off a new skill the agent loads from beside a committed one" | covered |
| The project itself is not walked | "a link in the skills that loses nothing does not stop the guard" | covered |
| Each directory is read once | "a link in the skills that loses nothing does not stop the guard" | covered |
| A circular link reads as leading nowhere | "a link in the skills that loses nothing does not stop the guard" | covered |
| Where `.claude/state` leads stays in the tree | "the guard leaves the records where .claude/state is a link into the project" | covered |

The resume rules of cycles 5 and 6 are instructions, so they have no test.

---

## Breaking Changes Validation

Unchanged since report 7: both are documented with a migration path. **PASS**

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0 new. CR-1 is a cleanup, and T395-CR7-1 (low) is carried.

---

## NFR Assessment

### Performance — PASS

No shipped code changed since gate 7.

### Reliability — PASS

No shipped code changed since gate 7.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 66
- **Escaped**: 0
- `boundary: true`. The three controls of report 7 ran again at this head with the same cases, each verdict
  `engages`: `pr-readiness.sh` (12 cases, bash and zsh), `step4-hold.js hold` (30) and `step4-hold.js restore` (12).
- `boundary_signals`: none in the criteria.

### Maintainability — PASS

Each filter's locale now has a test that fails without it.

---

## Code Review

One finding, with a verified anchor.

**Correctness bugs (0):** none.

**Cleanups (1):**

- `shared/resources/tests/pr-readiness.test.mjs:925` (CR-1, low/high) — the test passes once each tool has one call in the C locale, so one call that goes round its wrapper is not seen: with `command awk` and `command cut` at `pr-readiness.sh:337`, all 66 tests pass → assert that no call outside `qa-cycle.sh` ran in the caller's locale, or name the test after what it holds. Advisory. Removing any whole wrapper does turn the test red, and the wrappers are the behaviour.

---

## Regression Testing

PASS. No shipped script changed since `114de887e`, where the fast gate ran on the LAN server: 10524 tests, 10521
passed, 0 failed, 3 skipped. The changed test file passes here with `CI=true`: 66 of 66. A new fast gate at this head
was waiting for a busy server when this was written, and CI was still running; `/finalise` reads CI on the final head.

---

## Test Artifacts

### Files Reviewed

The 29 files changed since gate 7, as they differ from `develop`. 28 are this task's records.

### Test Commands Executed

```bash
CI=true node --test shared/resources/tests/pr-readiness.test.mjs
npm run bundle:check
```

No `SKILL.md` changed, so `npm run validate` had nothing to check. The probe's commands, cases and verdicts are in
`task.395.qa.8.security.run.json`.

### Coverage Report

Not measured: the repository has no coverage command.

---

## Recommendations

### Immediate Actions

None.

### Future

1. CR-1 (low): make the locale test see a call that goes round its wrapper.
2. T395-CR7-1 (low): tell a run that went back to the loop from one that stopped after opening its PR.
3. T395-CR4-1 (high, the same on `develop`): file a general bug, the pre-flight guard holds the project's own
   configuration. The owner agreed to it.
4. T395-CR5-4 (low, the same on `develop`): check 5 of Step 8 skips a link that leads nowhere.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Both gaps of the Definition of Done check are closed, and no new bug was found.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**Next Steps**: the PR review (5c).
