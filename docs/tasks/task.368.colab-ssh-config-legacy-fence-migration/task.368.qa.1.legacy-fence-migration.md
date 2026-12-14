# QA Report: Task 368 - Migrate the legacy colab ssh fence automatically

**Task**: [Link to task document](./task.368.colab-ssh-config-legacy-fence-migration.md)
**Gate File**: [task.368.gate.1.legacy-fence-migration.yml](./task.368.gate.1.legacy-fence-migration.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-14
**Gate Status**: PASS

---

## Executive Summary

`ssh-config.sh` now recognises the pre-task.367 `# BEGIN agent-skills <alias>` fence: `--check` reports `legacy-fence` (exit 1), `--apply` replaces it, `--remove` removes it, and malformed legacy shapes refuse with nothing written. `dev-up.sh` reads the new state. Six new tests hold it, and a mutation of the apply arm and the `dev-up.sh` arm turned exactly the two predicted tests red. One low documentation gap was found.

**Overall Assessment**: PASS (95/100)
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (3/3)
- [x] Tests passing locally (19/19 in the changed suite)
- [x] Breaking changes: none
- [x] Code on feature branch with open PR (#1072)

### Testing Approach

- [x] Automated Testing
- [x] Regression Testing
- [x] Security Review (reasoned)
- [x] Code Review

### Review Methodology

First review, no prior gate. Direct tools plus one read-only diff reviewer. Diff review: code review.
Adaptive strategy override: none (standard mode; small task, single module).
Step 4b: not applicable — no fenced bash blocks were added to a `SKILL.md` or `shared/resources/*.md` (the `SKILL.md` change is a table row).
CI on 9268875dacc6: pending. Only `test` was still running when read; `shellcheck`, `validate`, `link-check` and `secret-scan` had passed.

---

## New Findings This Cycle

Not a re-review.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| 1. ssh-config.sh legacy-fence state | PASS | Verified | state `legacy-fence`, strip/apply/remove arms, malformed handling |
| 2. dev-up.sh connect line | PASS | Verified | `legacy-fence:*` joins the `absent`/`outdated` arm |
| 3. Docs and tests | PASS | Verified | four doc sites, SKILL.md row, six tests |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| Criterion | Evidence | Status |
| --- | --- | --- |
| `--check` reports a legacy fence as `legacy-fence`, exit 1 | test "--check reports legacy-fence, --apply replaces it…" | PASS |
| `--apply` replaces it and keeps every other line | same test, byte-for-byte file compare; idempotent second run | PASS |
| `--remove` removes it | test "--remove removes a legacy fence" | PASS |
| Malformed legacy shapes refuse and write nothing | test with four shapes, file unchanged | PASS |
| A fenceless `Host <alias>` still refuses | control test | PASS |
| `dev-up.sh` does not say "not set up" for a legacy fence | dev-up test | PASS |
| Docs no longer tell the user to delete the block by hand | `git grep` for the old notes: remaining hits say `--apply` migrates it | PASS |

---

## Breaking Changes Validation

None. `--check` gains one state, `legacy-fence`.

---

## Issues Found

### LOW Severity Issues (1)

**T368-QA-1** — `docs/contributing/colab-remote-dev.md:132`: the `malformed-markers` row names only the current fence. `inspect_ssh_config_file` now also returns `malformed-markers` for an unpaired or duplicated legacy fence, and for a legacy fence beside the current one (`ssh-config.sh:303-304`). Reproduced by reading both. Fix: extend the row. Origin: code review CR-2.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS
Two extra `grep` passes over the user's ssh config.

### Reliability — PASS
Atomic write and mode 0600 unchanged. Every refusal leaves the file untouched.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- The script is a config writer, not an input gate. `boundary: false`. Criteria boundary signals: `[]` (run with `probe-boundary-signals.mjs`). Candidate predicates the diff adds: `inspect_ssh_config_file`'s legacy counters, which decide a state, not an accept/reject of caller input.

### Maintainability — PASS
CR-3: the legacy count block repeats the current-fence block.

---

## Code Review

Diff review: code review (one read-only Explore reviewer; it read the diff and the scripts and ran nothing).

**Correctness bugs (2, both low/medium, advisory):**
- [low/medium] `skills/colab-workstation/scripts/ssh-config.sh:304` — four distinct malformed causes share one message → name the cause. (Anchor check `text-mismatch` is QA's own elision of the quoted text; the line is right.)
- [low/medium] `docs/contributing/colab-remote-dev.md:132` — promoted to gate as T368-QA-1 (verified by reading, not by execution).

**Cleanups (1):**
- `skills/colab-workstation/scripts/ssh-config.sh:205` — extract one fence-counting helper.

mutation-proven: dropped `apply:legacy-fence` from the apply arm and `legacy-fence:*` from the `dev-up.sh` case arm (scratch worktree at HEAD, since removed) → `--check reports legacy-fence, --apply replaces it and keeps every other line…` and `dev-up.sh points a legacy fence at --apply instead of 'not set up'` went red → covered. The `--remove` early-exit guard was mutation-proven by the developer in the implementation report (`dev-only` for this QA cycle, not re-run).

Platform variance: no environment-derived value reaches a validating consumer; the tests use a scratch HOME the test creates.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `skills/colab-workstation/tests/colab-workstation.test.js` | 19 pass |
| `npm run -s lint:shell` | clean |
| `npm run -s validate -- skills/colab-workstation/` | ✓ |
| prettier on the test file | clean |
| LAN-server `ci:fast` (develop step) | 9906 pass, 2 fail in `tests/test-colab-runner.test.js` (lock dir ENOENT; run-directory name follows the `/work` checkout). The file passes 62/62 locally and this change touches neither it nor the runner. **Not proved unrelated on `develop`**; the PR's hosted `test` job is the check and was still pending. |

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true command node --test skills/colab-workstation/tests/colab-workstation.test.js
npm run -s validate -- skills/colab-workstation/
npm run -s lint:shell
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.368
```

CHANGELOG citation: `cites (task 368)`. Criteria drift: `clean`.

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. Extend the `malformed-markers` row in `colab-remote-dev.md` (T368-QA-1).
2. Confirm the PR's hosted `test` job is green on `tests/test-colab-runner.test.js`.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: No high or medium findings, all NFRs pass, tests hold the behaviour.
**Quality Score**: 95/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.368.qa.1.legacy-fence-migration.md`
**Gate File**: co-located at `task.368.gate.1.legacy-fence-migration.yml`
**Next Steps**: fix T368-QA-1, then 5c `/review-pr`.
