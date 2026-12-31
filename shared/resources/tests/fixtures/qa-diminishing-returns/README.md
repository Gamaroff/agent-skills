# Fixtures — diminishing-returns exit

**These gates are RECONSTRUCTIONS, not copies.** The run this rule was derived from
(tinker-city `task.103.dialog-migration-followups`, PR #829, 2026-09-08) lives in a
different repository, and its gate files are not vendored here. What is reproduced is
the **documented shape** of that run — HIGH `2, 0, 0, 0` across four cycles, with every
cycle-2-onward finding sitting in the test machinery built to pin cycle 1's fixes.

A fixture that claimed to be another repository's committed artifact and was not would be
worse than an honest reconstruction: it would invite a reader to go and diff it against a
file they cannot reach, and to trust it more than the reconstruction deserves.

Note also that `task.103` in *this* repository is an unrelated task
(`task.103.pipeline-owns-the-registry-tick`). The bare id is ambiguous across repos, which
is why these files are named for what they exercise rather than for their provenance.

| Fixture | Exercises |
| :--- | :--- |
| `residue-cycle{1..4}.yml` | the reconstructed run — the exit must fire at the end of cycle 2 of the zero-HIGH stretch (loop cycle 3) |
| `flat-high-cycle3.yml` | the `7, 7, 7, 7, 4` sequence the Convergence check owns — must never fire |
| `one-high.yml` | a single HIGH remaining — must not fire |
| `production-medium.yml` | a MEDIUM on a production path — must not fire |
| `no-glob-match.yml` | anti-vacuity: every condition holds *except* the glob match |
| `missing-file.yml` | a finding carrying no `file:` at all |
| `product-defect-nfr.yml` | condition 3 — a product defect signalled through `nfr_validation` while every `file:` is machinery |
| `empty-residue.yml` | a gate with no `top_issues[]` — must not fire (absence is not evidence) |
| `owner-only-t371-gate-3.yml` | **a copy, not a reconstruction**: task.371 gate 3, whose one open entry is `suggested_owner: po` — `classifyOwnerOnly` answers `owner-only` (task.381) |
| `owner-mixed-t371-gate-2.yml` | **a copy**: task.371 gate 2, the same `po` entry beside a `dev` one — `has-dev-entry` |

## Route classifier fixtures (task.123 — `classifyLoopRoute`)

| Fixture | Exercises |
| :--- | :--- |
| `pass-low-only.yml` | route 2b — a PASS gate whose open entries are all LOW (task.110 cycle 12, obs #100); the wrapped `finding:` carries a `severity: high` decoy |
| `concerns-low-only.yml` | route 2b's PASS-only exclusion — the same queue under a CONCERNS token must go to 5b |
| `pass-mixed-open.yml` | a PASS gate with an open MEDIUM beside the LOW — not cosmetic |
| `pass-low-closed.yml` | a PASS gate whose LOWs are all closed — route 1's, and 2b must not fire on an empty open set |
| `medium-falling-cycle5.yml` | a CONCERNS gate raising one MEDIUM — route 2c's positive until task.244 removed the route; still read by the `countRaised` test and by the legacy-input test in `qa-loop-route.test.mjs` |
| `medium-flat-cycle5.yml` | a CONCERNS gate raising two MEDIUM — route 2c's negative until task.244; still read by the `countRaised` and `readGateToken` tests |

