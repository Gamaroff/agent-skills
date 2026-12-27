# QA Report: Task 375 - qa-fix keeps the contract it was given

**Task**: [task.375](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Gate File**: [task.375.gate.4](./task.375.gate.4.qa-fix-keeps-the-contract-it-was-given.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: PASS

---

## Executive Summary

Both cycle 3 findings are fixed. No high or medium finding remains. Two low findings are open, both
on rare paths of the gate wrapper.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1103)

### Testing Approach

- [x] Automated testing (unit)
- [x] Mutation testing
- [x] Security review (probes executed)
- [x] Code review

### Review Methodology

Direct tools plus one read-only code review subagent (436 s).

Re-review scope: files changed since gate 3 (head 26c37a35e18b; 16 files) — default

Diff review: code review.

CI on 86f6c8ff9422: pending

Step 4b: no `SKILL.md` and no `shared/resources/*.md` changed since gate 3, so no documented block
is new. Cycle 3's result for the change set stands.

---

## Re-Review Context

| Finding | Cycle 3 severity | Now | Evidence |
| --- | --- | --- | --- |
| T375-CR3-1 deleted intent-to-add file strands the others | medium | ✅ FIXED | the reproduction now exits 0 and leaves the surviving file intent-to-add; removing the existence filter turns both delete tests red |
| T375-CR3-2 root-relative listing held by no test | low | ✅ FIXED | removing `--full-name`, or `-c diff.relative=false`, turns "a run from a subdirectory" red |

## New Findings This Cycle

- **[low]** `shared/resources/run-with-untracked-visible.sh:101` — when the re-mark fails after the
  reset, the message says the files are still staged, and the next run drops the record → say what
  state the files are in, and keep the record.
- **[low]** `shared/resources/run-with-untracked-visible.sh:81` — after a killed run, a file a person
  has since staged again is unstaged by the next run → record the staged blob and reset only that.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: criterion conflicts and re-read | PASS | Verified | unchanged since cycle 3 |
| Phase 2: approved options | PASS | Verified | unchanged since cycle 3 |
| Phase 3: approved narrowing | PASS | Verified | unchanged since cycle 3 |
| Phase 4: criterion evidence and Step 5a | PASS | Verified | unchanged since cycle 3 |
| Phase 5: gate wrapper | PASS | Verified | two low findings |
| Phase 6: docs and bundle | PASS | Verified | `bundle:check` clean |

**Overall Phase Completion**: 6/6

---

## Success Criteria Verification

The per-criterion grades are in the gate's `criteria_grades`. Criteria 14 and 15 wait on CI.

**Criteria 2, 4, 6 and 8 (replays).** Carried from cycle 2's report. `skills/qa-fix/SKILL.md` is
unchanged since gate 3, so no trigger moved.

**Criterion 11, the wrapper's mutations, re-run on this head.** Cycle 3 changed the wrapper, so its
six mutations of the Testing Strategy table were run again in a scratch worktree.

| Mutation | Named test | Result |
| --- | --- | --- |
| Drop the `trap` | "`git diff --stat HEAD` prints nothing after the run" | red |
| Drop the `git add` | "listed during the run" | red |
| `git add -N` in place of `git add` | "a fragment link into an untracked bug report resolves" | red |
| Reset every path | "a file already staged stays staged" | red |
| Exit 0 regardless | "the command's exit status is the script's" | red |
| Drop the empty-list guard | "with nothing untracked, a staged file stays staged" | red |

The three Step 5a mutations are on `criterion-evidence-shape.sh`, which is unchanged since gate 3.
Cycle 3's results for them stand.

**CHANGELOG**: cites task 375.

**Criteria drift**: clean against the reviewed text.

---

## Breaking Changes Validation

None. The changes are skill text and two scripts.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (0)

None.

### LOW Severity Issues (2)

**T375-CR4-1** — the failure message and the recovery record are wrong on one error path. It needs
`git add -f -N` to fail just after the reset succeeded, for example on an index lock taken between
the two calls. The run then says the files are still staged, though they are untracked, and the next
run deletes the record. The files stay on disk; only the intent-to-add mark is lost.

**T375-CR4-2** — after a killed run, the next run unstages every recorded file that is still staged as
new, including one a person has staged again since. The script names each file it returns, and the
working file is not touched.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 2

---

## NFR Assessment

### Performance — PASS

The gate still runs once, through the wrapper.

### Reliability — PASS

Both open findings are on rare paths, and neither touches file contents.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 48, escaped 0, both scripts under bash and zsh
- Boundary: yes — `criterion-evidence-shape.sh` refuses an edit, and the wrapper refuses a
  directory it cannot list.

### Maintainability — PASS

The delete, ignored-file and subdirectory paths are now each held by a test.

---

## Code Review

Diff review: code review, over the files changed since gate 3.

**Correctness bugs (2 from the reviewer).** Both anchors checked `ok`.

- [low/medium] `shared/resources/run-with-untracked-visible.sh:101` — T375-CR4-1
- [low/medium] `shared/resources/run-with-untracked-visible.sh:81` — T375-CR4-2

Both enter the gate as low (origin: code-review, reproduced by QA). The script does not exist on the
base branch, so neither is pre-existing.

**Reproduction of T375-CR4-1**, with a `git` stand-in that refuses `add -N`:

```
$ bash run-with-untracked-visible.sh item -- true
run-with-untracked-visible: could not return these files; they are still staged:
item/one.md
exit=3
?? item/
$ bash run-with-untracked-visible.sh item -- true
exit=0
?? item/
```

The record is gone after the second run. Control: the same run with the real `git` exits 0 and leaves
the file intent-to-add.

**Reproduction of T375-CR4-2**:

```
$ bash run-with-untracked-visible.sh item -- sh -c 'kill -9 $PPID'
exit=137
A  item/one.md
$ echo 'edited by a person' >> item/one.md; git add item/one.md
$ bash run-with-untracked-visible.sh item -- true
run-with-untracked-visible: returning a file a killed run left staged: item/one.md
exit=0
?? item/
```

The working file keeps both lines. Control: a file committed since the kill keeps its staged edit.

**Cleanups (0).**

mutation-proven: existence filter removed → "a command that deletes an intent-to-add file leaves the others intent-to-add" → covered
mutation-proven: `-f` removed from the re-mark → "an ignored file marked intent-to-add is marked again after the run" → covered
mutation-proven: `--full-name` removed → "a run from a subdirectory stages and returns the same files" → covered
mutation-proven: `-c diff.relative=false` removed → "a run from a subdirectory stages and returns the same files" → covered

---

## Regression Testing

| Area | Result |
| --- | --- |
| Full gate on the LAN server, in qa-fix cycle 3, on the tree committed as `86f6c8ff9` | PASS — 10,143 tests, 10,140 pass, 0 fail, 3 skipped |
| Wrapper suite, this cycle | PASS — 38 of 38 |
| `validate skills/qa-fix/`, `bundle:check`, shellcheck, this cycle | PASS |

---

## Test Artifacts

### Files Reviewed

`shared/resources/run-with-untracked-visible.sh`, its bundled copy, and
`shared/resources/tests/run-with-untracked-visible.test.mjs`.

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 75
node --test shared/resources/tests/run-with-untracked-visible.test.mjs
npm run validate -- skills/qa-fix/
npm run bundle:check
shellcheck shared/resources/run-with-untracked-visible.sh
```

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. T375-CR4-1 and T375-CR4-2: tighten the wrapper's error and recovery paths.
2. From cycle 3: if a killed gate is not rerun, the next wrapper run is what returns the files.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: no high or medium finding, and every NFR passes.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.375.qa.4.qa-fix-keeps-the-contract-it-was-given.md`
**Gate File**: co-located at `task.375.gate.4.qa-fix-keeps-the-contract-it-was-given.yml`
**Next Steps**: PR conformance review (5c)
