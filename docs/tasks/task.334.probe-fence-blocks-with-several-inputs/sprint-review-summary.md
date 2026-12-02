# Sprint Review Summary - Probe fenced blocks that take several inputs

**Story/Task ID:** task.334
**Completed Date:** 2026-12-02
**Completed By:** Lorien Gamaroff (pipeline: /develop-task via /develop-next)
**Pull Request:** [#1002](https://github.com/Gamaroff/agent-skills/pull/1002)

---

## Summary

The security probe's `fence:` form can now test a fenced bash block that takes more than one input. A new, repeatable `--bind TOKEN=VALUE` flag fixes every input except the one being varied. If a placeholder is left unbound, the probe now refuses (`unbound-placeholder`) instead of reporting a guard failure that is not real.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] #1 A `fence:` probe of review-story's Step 10 pin block with one `--bind` scores its cases by the guard's own behaviour.
- [x] #2 Without `--bind`, the same probe declines `unbound-placeholder`, names `STORY_FILE_PATH`, and runs no case.
- [x] #3 Each argument-shape `bad-bind` refusal exits 2 from the CLI. A bind whose token is absent from the block declines `bad-bind`.
- [x] #4 Each calibration shape is declined or left legal as stated.
- [x] #5 Every existing `security-probe.test.mjs` case still passes.
- [x] #6 A design note records why the task sets no timing criterion (reworded with owner approval).
- [x] #7 `lint:shell`, `lint:secrets` and `format:check` pass (reworded with owner approval).
- [x] #8 `bundle:check` reports no drift and no `UNREACHED` copy.
- [x] #9 Each § 8 mutation turns its named test red, as recorded in the QA report.
- [x] #10 The `probe-boundary-rule.md` decline table lists `bad-bind` and `unbound-placeholder`.
- [x] #11 Both security prompts show `--bind` in the `fence:` invocation.

### Key Features Implemented

- **`--bind TOKEN=VALUE`**: repeatable. Binds are applied once per run, before the per-case slot substitution, so a case input that contains a bind token is not rewritten.
- **`unbound-placeholder` decline**: a block that still assigns a `{…}` placeholder value after binding is refused, naming each token and its line. `${X}` and `{a,b}` brace lists stay legal.
- **`bad-bind` refusals**: covers a missing `=`, an empty token, the slot's own token, a duplicate, a non-fence form, a token absent from the block, and a bind that changes how often the slot occurs.

---

## Technical Details

### Files Modified/Created

- `shared/resources/security-probe.mjs`: `parseBinds`, `unboundPlaceholders`, and bind handling in `runProbeSpec` and the CLI.
- `shared/resources/tests/security-probe.test.mjs`: Phase 2 tests (+547 lines).
- `shared/resources/probe-boundary-rule.md`: decline table rows and `--bind` usage in § 5.
- `shared/resources/security-review-prompt.md` and `finalise-dod-security-prompt.md`: `--bind` in the `fence:` invocation.
- Bundled `references/` copies in `finalise`, `qa-story`, `qa-task` and `review-security`.

### Architecture/Design Decisions

Binds are applied before the slot, and only once per run. The unbound-placeholder check keys on this repository's substituted-input spelling (a `NAME="{…"` assignment), not on any brace.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None. `--bind` is additive, and probes that do not use it behave as before.

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** Phase 2 tests in `shared/resources/tests/security-probe.test.mjs`. The probe file passed 346/346.
- **Full suite:** 9433 passed, 0 failed (LAN server, at `a1b4c07f8`).
- **Mutation proofs:** recorded in the QA reports, naming the test that goes red for each mutation.

### Code Review

- **Reviewers:** QA (5 cycles) and `/review-pr` (5c)
- **Approval Status:** ✅ APPROVE (`task.334.pr-review.1`)
- **Review Comments Addressed:** 9 of 9 QA findings closed. Two low cleanups were deferred to `recommendations.future`.

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**: PASS, with an internal boundary. `parseBinds` and `unboundPlaceholders` read only the probe's own operands and this repository's own step-doc blocks.

- [x] No hardcoded secrets
- [x] No new eval/exec paths. Bound blocks run only in the existing sandboxed `fence:` runner.
- [x] No dependency changes

### Compliance Review

Not applicable: internal developer tooling.

---

## Documentation

- [x] CHANGELOG `[Unreleased]` entry cites task 334
- [x] `probe-boundary-rule.md` and both security prompts updated, with their bundled copies

---

## Demo Notes

### How to Verify

1. Run a `fence:` probe of review-story's Step 10 pin block without `--bind`: it declines `unbound-placeholder` and names `STORY_FILE_PATH`.
2. Repeat it with `--bind '{story-file-path}=docs/x.md'`: it scores benign inputs as accepted and hostile ones as rejected by the guard itself.

---

## Impact & Value

### Technical Impact

QA and `/finalise` security probes can now exercise real multi-input step-doc blocks. Before this change, every case halted on the block's own placeholder guard.

---

## Known Limitations & Future Work

- A case still varies only one input.
- Two low cleanups from QA cycle 5 are recorded in the gate's `recommendations.future`.

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
