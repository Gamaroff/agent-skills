---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Blocker'
priority: 'Critical'
created: '2026-12-31'
related: 'none — cross-cutting (no single owner)'
description: 'Under PyYAML 6.0.5 the config reader drops all but the last `<<` line in a mapping, so a declared `access:` restriction can silently resolve to `full`'
---

**Bug ID**: bug.30.pyyaml-605-drops-merge-source
**Related**: None — cross-cutting bug (no single owner)
**Status**: ✅ Closed
**Priority**: Critical
**Severity**: Blocker
**Created**: 2026-12-31
**Assigned To**: unassigned
**QA Engineer**: unassigned

---

## Bug Description

**Summary**: The Python tier of `shared/resources/read-config.sh` relies on PyYAML to merge two `<<` lines in one mapping. PyYAML 6.0.5 keeps only the last one.

**Expected Behavior**: `skills-config.yaml` resolves the same way on every supported PyYAML version. Disjoint `<<` sources either all apply, or the config is refused.

**Actual Behavior**: On PyYAML 6.0.5 every `<<` line but the last is discarded with no diagnostic. `access.tracker: manual` (or `read-only`) supplied by an earlier line resolves to `full`, at exit 0.

**Impact**: An access restriction fails open, so the agent may write to the tracker where the owner forbade it. Only configs with two or more `<<` lines in one mapping are affected. The same code is in v0.75.1. It also blocks the GitHub release for v0.76.0, whose release job installs PyYAML 6.0.5.

---

## Reproduction Steps

**Environment**: Python 3.15, PyYAML 6.0.5. The control versions are PyYAML 6.0.3 and 6.0.4.

**Steps to Reproduce**:

1. Write this `skills-config.yaml`:

   ```yaml
   a: &a
     tracker: manual
   b: &b
     vcs: full
   access:
     <<: *a
     <<: *b
   ```

2. Run `uv run --no-project --python 3.15.2 --with pyyaml==6.0.5 python -I -c 'import yaml; print(yaml.safe_load(open("skills-config.yaml"))["access"])'`.
3. Repeat with `pyyaml==6.0.4`.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

**Screenshots/Videos/Test Output**:

| PyYAML | `access` |
| ------ | -------- |
| 6.0.3  | `{'tracker': 'manual', 'vcs': 'full'}` |
| 6.0.4  | `{'tracker': 'manual', 'vcs': 'full'}` |
| 6.0.5  | `{'vcs': 'full'}` |

The list form `<<: [*a, *b]` still keeps both on 6.0.5.

**Logs and Stack Traces**:

[Release run 52985534173](https://github.com/Gamaroff/agent-skills/actions/runs/52985534173), `shared/resources/tracker-access.test.sh` §37:

```
FAIL  two DISJOINT << sources → tracker merged
      expected 'manual', got 'full'
FAIL  two DISJOINT << sources, flow form → merged
      expected 'read-only', got 'full'
Results: 404 passed, 2 failed
```

**Related Files**:

- `shared/resources/read-config.sh` — `_StrictLoader`, `_no_dupes`, `_scan_keys`
- `shared/resources/tracker-access.test.sh` §37
- `.github/workflows/test.yml` and `.github/workflows/release.yml` — `test.yml` passed on the same commit. It does not set up Python, so it probably used an older preinstalled PyYAML (not verified).

---

## Scope & Impact

**Reference**: every skill that sources `resolve-platform.sh`, through its bundled copy of `read-config.sh`. No single story or task owns it.

**How It Failed**: `_scan_keys` allows disjoint `<<` sources on the assumption that PyYAML merges them. That assumption is not true for PyYAML 6.0.5.

---

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-31
**Developer**: Claude Code

PyYAML 6.0.5 `flatten_mapping` collects merge entries in a dict keyed by the key text (`<<`), so only the last survives.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-31

**Root Cause**: The reader relied on PyYAML to merge repeated `<<` keys.

**Fix Description**: `_StrictLoader.flatten_mapping` combines them into one list of sources before PyYAML runs.

**Files Modified**:

- `shared/resources/read-config.sh` (and its bundled copies)
- `shared/resources/tracker-access.test.sh` (a nested case in §37)

**Testing**: `tracker-access.test.sh` on PyYAML 6.0.5 before the fix: 403 passed, 3 failed. After it: 406 passed on both 6.0.4 and 6.0.5.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-31
**QA Engineer**: Claude Code (self-verified; the owner asked to skip the `/develop-bug` pipeline)

**Verification Result**: ✅ Fixed

**Notes**: No independent review ran.

**Decision**: Closed

---

## Status History

| Date       | Status | Changed By  | Notes            |
| ---------- | ------ | ----------- | ---------------- |
| 2026-12-31 | New    | Claude Code | Bug created      |
| 2026-12-31 | Closed | Claude Code | Fixed in v0.76.1 |

---

## Resolution Summary

**Final Status**: Closed
**Total Iterations**: 1
**Time to Resolution**: same day
**Final Fix Details**: The config reader combines repeated `<<` keys itself.
**Lessons Learned**: `test.yml` and `release.yml` can run different PyYAML versions, so a tag can be pushed before the release job fails.
