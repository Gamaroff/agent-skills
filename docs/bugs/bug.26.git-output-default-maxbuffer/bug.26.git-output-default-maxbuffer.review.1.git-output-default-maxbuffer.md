# Bug Review — bug.26.git-output-default-maxbuffer

**Reviewed:** 2026-12-08
**reviewed_blob:** 614adb38deceae0048c6d1e5b92b8dc4cc42ff3a
**Mode:** validate-and-apply (invoked by /develop-bug Step 2)

## Executive Summary

**Fix-readiness:** 9/10 — ✅ READY TO FIX
**Issues:** Critical 0 · Important 0 · Optional 1

| Dimension | Score |
| --- | --- |
| Completeness | 9/10 |
| Reproducibility | 10/10 |
| Classification | 9/10 |
| Linkage | 9/10 |

## Pre-pass results

The pre-pass ran in-line rather than as two Explore subagents: both checks were a single search each.

- **Duplicate:** none. `grep -niE "maxBuffer|ENOBUFS|1 MiB"` over `docs/bugs/bug-registry.md` and every `docs/bugs/*/bug.*.md` returns no other bug.
- **Reproduces:** likely. None of the four named failing files sets `maxBuffer` on develop at `32cf21416` (`grep -n maxBuffer` returns nothing). `tests/bundled-links.test.js:54` calls `execFileSync("git", ["ls-files", …])` with only `cwd` and `encoding`. The failure was reproduced locally on 2026-12-08 on a tree whose `git ls-files` output measures 1,048,677 bytes.

## Findings

### Step 2: Template and frontmatter

All required sections are present, and the general-mode heading is `## Scope & Impact`. The frontmatter has `type: bug`, `status: new`, and a valid severity and priority. The filename, `Bug ID` and directory stem agree.

### Step 3: Reproducibility

The reproduction steps are numbered and concrete, with a named commit and the exact command. The expected and actual behaviour are both stated. The expected outcome is reachable: adding `maxBuffer` to the call makes `execFileSync` return the full listing. The report includes the CI log, a stack trace and the byte measurements.

- **Optional:** develop sits below the threshold, so reproducing there needs extra tracked paths, or the oversized fixture that `git-output-bounded.test.mjs` already builds (`bigRepo()`). The report names the task.357 commit instead, which is sufficient.

### Step 4: Severity and priority

Major / High fits. Core CI breaks for any commit that crosses the threshold, and the threshold is about 2 KB away on develop.

### Step 5: Linkage

Registry row 26 exists with status `new`, matching the frontmatter.

## Next Steps

Proceed to Step 3: reproduce, widen the guard, and fix.
