---
id: task.396
title: "Every CI workflow installs the same PyYAML"
type: task
description: "Pin one Python and PyYAML version in test.yml, release.yml and validate.yml, so a release tag is not pushed and then rejected by the release job."
category: infrastructure
status: accepted
priority: Medium
created: 2026-12-31
updated: 2027-01-01
assignee:
estimated_effort_hours: 2
github_issue: 1125
---

# Technical Task Template: Every CI workflow installs the same PyYAML

**Status:** Accepted

**GitHub Issue**: [#1125](https://github.com/Gamaroff/agent-skills/issues/1125)

---

## 1. Overview

`test.yml` and `release.yml` run the same test suite on different PyYAML versions. Pin one Python and one PyYAML version in every workflow that installs PyYAML, and hold them equal with a test.

**Scope**: three workflow files and one existing test.

---

## 2. Motivation

### Current Problems

1. `test.yml` passed and `release.yml` failed on the same commit (v0.76.0, bug 30). The tag was already pushed.
2. `test.yml` never ran the PyYAML version that consumers on a fresh install get.
3. An unpinned install lets a new PyYAML release change the result between `main` CI and the release job.

### Benefits of One Pinned Version

1. A green `Test` run predicts the release job.
2. The bug 30 fix is exercised on every PR, on the version that showed the fault.
3. A PyYAML upgrade becomes a PR that CI checks.

---

## 3. Technical Background

### Current Architecture

| Workflow | Python | Install | PyYAML seen on 2026-12-31 |
| -------- | ------ | ------- | ------------------------- |
| `test.yml` | runner system Python (no `setup-python`) | `pip install pyyaml` | 6.0.3, already in `/usr/lib/python3/dist-packages` |
| `release.yml` | `actions/setup-python`, `'3.x'` | `pip install pyyaml` | 6.0.5 |
| `validate.yml` | `actions/setup-python`, `'3.x'` | `pip install pyyaml` | not read |

Found with `grep -nE 'pyyaml|setup-python|python-version' .github/workflows/*.yml`. The `test.yml` version is from the log of the `Test` run on commit `3bef90ce4`.

`tests/release-workflow-tools.test.js` already holds the apt package lists of `test.yml` and `release.yml` equal.

### Target Architecture

All three workflows use `actions/setup-python` with the same exact minor version and `pip install pyyaml==6.0.5`.

### Important Clarifications

The full suite already passes on `setup-python` with PyYAML 6.0.5: the v0.76.1 release job ran it.

---

## 4. Scope

### In Scope

✅ **Workflows**: `test.yml`, `release.yml`, `validate.yml`
✅ **Guard**: a new test in `tests/release-workflow-tools.test.js`

### Out of Scope

❌ **Testing several PyYAML versions.** A matrix costs a second suite run per push.
❌ **Automatic version bumps.** The pin moves by hand.

---

## 5. Breaking Changes

None - API remains stable. No consumer file changes.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.396.plan.same-pyyaml-in-every-workflow.md](task.396.plan.same-pyyaml-in-every-workflow.md)

### Phase 1: Guard

**Risk Level**: Low

**Files**:

- `tests/release-workflow-tools.test.js`

**Changes**:

- [x] Add a test: every workflow that installs PyYAML names the same Python version and the same exact PyYAML pin
- [x] Confirm it fails on the current workflows

**Dependencies**: none

---

### Phase 2: Workflows

**Risk Level**: Low

**Files**:

- `.github/workflows/test.yml`
- `.github/workflows/release.yml`
- `.github/workflows/validate.yml`

**Changes**:

- [x] Add `actions/setup-python` to `test.yml`
- [x] Set one Python version and `pyyaml==6.0.5` in all three
- [x] Add the `CHANGELOG.md` entry

**Dependencies**: Depends on Phase 1

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `.github/workflows/test.yml` - set up Python, pin PyYAML
2. ✅ `.github/workflows/release.yml` - pin
3. ✅ `.github/workflows/validate.yml` - pin

### Files to Modify (Tests)

4. ✅ `tests/release-workflow-tools.test.js` - the parity test

### Files to Modify (Documentation)

5. ✅ `CHANGELOG.md`

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

**Actions**:

- [x] The new test fails when one workflow's pin differs, is missing, or is unpinned
- [x] The new test fails when it finds no install line (it must not pass on nothing)

**Command**: `command node --test tests/release-workflow-tools.test.js`

### Integration Tests

**Actions**:

- [x] The PR's `Test` run log shows PyYAML 6.0.5 installed and the suite passing

### Contract, Performance and Consumer Tests

Not applicable: CI configuration only.

---

## 9. Success Criteria

### Functional

- [x] `test.yml`, `release.yml` and `validate.yml` set the same Python version and the same exact PyYAML pin
- [x] The parity test fails when any one of the three differs

### Performance

- [x] The duration of the PR's `Test` run is recorded beside the last `develop` run: 18m43s on
  [#1134](https://github.com/Gamaroff/agent-skills/pull/1134), 14m39s on `develop` before it. One run
  each, so the difference is not a measurement of the change. There is no QA report: the task was
  reviewed as part of that PR.

### Code Quality

- [x] `npm run format:check` passes
- [x] The PR's `Test` and `Validate Skills` runs are green

### Migration

- [x] `CHANGELOG.md` has an entry naming task 396

---

## 10. Risk Assessment

### HIGH RISK

None.

### MEDIUM RISK

1. **The pin goes stale**
   - Probability: Medium. Impact: a new PyYAML fault reaches consumers before CI sees it.
   - Mitigation: bump the pin when a PyYAML release appears.

### LOW RISK

1. **A test depended on a package in the runner's system Python**
   - Probability: Low, because the release job passed on `setup-python`. Impact: a red PR run.
   - Mitigation: the PR run shows it before merge.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Trigger**: `Test` cannot run on `develop` after the merge.
- **Steps**: revert the merge commit.
- **Validation**: the next `Test` run is green.

### Partial Rollback

Remove the pin from one workflow only if `setup-python` cannot supply it; the parity test then needs the same change.

### Forward Fix

Preferred for a single failing test on the new Python.

### Rollback Triggers

**Critical**: CI cannot run. **Non-Critical**: one test fails on the pinned Python.

---

<!-- change-log-start -->
## Change Log

| Date       | Version | Description   | Author      |
| ---------- | ------- | ------------- | ----------- |
| 2026-12-31 | 1.0     | Initial draft | create-task |
| 2027-01-01 |         | Both phases implemented; the three criteria that need the PR's own runs are open | Claude Code |
| 2027-01-01 |         | Accepted: PR #1134 ran green on Python 3.15.3 with PyYAML 6.0.5 | Claude Code |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Guard
- [x] Parity test added and seen red

### Phase 2: Workflows
- [x] Three workflows pinned
- [x] CHANGELOG entry

---

## References

- **Related Documentation**: [bug 30](../../bugs/bug.30.pyyaml-605-drops-merge-source/bug.30.pyyaml-605-drops-merge-source.md)

---

## Notes

### Important Reminders

`validate.yml` is path-filtered, so read its run only when the PR triggers it.
