---
type: review-report
bug: 'bug.29'
---

# Bug Review 1 — bug.29

**Reviewed:** 2026-12-29
**reviewed_blob:** 5c85af6b16b4a3c460f15ed5197118ca7c2ec374
**Mode:** validate-and-apply (general bug)
**Fix-readiness:** 10/10 — ✅ READY TO FIX

## Verdict

| Item | Result |
| --- | --- |
| Critical / Important / Optional | 0 / 0 / 0 |
| Duplicate | none |
| Reproduces | likely (`shared/resources/run-with-untracked-visible.sh:81`) |
| Stale source | none |

## Findings by dimension

- **Template and frontmatter:** every required section is present. `type: bug`, status, severity, priority, created, related and description are valid.
- **Reproducibility:** four concrete steps, environment, expected and actual, frequency, and command output for both cases.
- **Expected outcome:** reachable. `recover()` can keep a recorded file out of the reset and name it.
- **Severity and priority:** Minor / Low fits a rare path that needs a killed run and leaves the working copy untouched.
- **Linkage:** the `docs/bugs/bug-registry.md` row 29 exists and reads `new`.

## Pre-pass

- **Duplicate scan:** none. TASK-375-BUG-8 (closed) is the opposite symptom. `T375-CR4-2` is the deferred item this bug came from.
- **Already-fixed scan:** no commit changed the named files since the bug was filed. `recover()` resets any recorded path still staged as new.

## Changes applied to the report

None.

## Next steps

Fix it. The report's notes leave the design choice open: in the unchanged case the index cannot show that the owner acted.
