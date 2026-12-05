# Bug Report: Task 352 - Step 2 block does not guard the script-path placeholder

**Task**: [Link](./task.352.commit-reviewed-document-at-step-2.md)
**Bug ID**: TASK-352-BUG-1
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (code review CR-1)
**Date Found**: 2026-12-05

## Description

The fenced block in the Step 2 document, under the heading "Commit the Reviewed Document", refuses an
unsubstituted brace in `DOC` and `REPORT`. The path to the engine, `.agents/skills/{develop-task|develop-story}/references/commit-reviewed-doc.sh`,
carries a second placeholder that the guard does not see.

## Steps to Reproduce

Substitute DOC and REPORT in the block, leave the engine path as shipped, and run it.

## Expected Behavior

The block halts with its own message, as it does for an unsubstituted DOC or REPORT.

## Actual Behavior

`bash` reports that the script does not exist (exit 127) and nothing is printed that carries a `reason`.

## Impact

An orchestrator that substitutes the two inputs and forgets the skill name gets no answer to act on. The
failure is loud (exit 127) and commits nothing, so the cost is a confusing stop rather than damage.

## Recommendation

Bind the path to a variable beside DOC and REPORT, include it in the `case` guard, and call it as
`bash "$ENGINE"`. Add a test that substitutes DOC and REPORT only and expects the guard message.

## Developer Fix Cycle

### Iteration 1

#### Fix Implementation (New → Ready for QA)

**Date**: 2026-12-05

**Root cause**: the guard tested `$DOC$REPORT`; the skill-name placeholder sat inside the command line, outside it.

**Fix**: `ENGINE=".agents/skills/{develop-task|develop-story}/references/commit-reviewed-doc.sh"` is bound beside DOC and REPORT, the `case` guard tests `$DOC$REPORT$ENGINE`, and the call is `bash "$ENGINE" …`. Bundled copies regenerated with `npm run bundle`.

**Files Modified**:

- `shared/resources/develop-pipeline-step-2-review.md` (and its two bundled copies)
- `shared/resources/tests/commit-reviewed-doc.test.mjs` — "the Step 2 block refuses an unsubstituted skill name in the script path"

**Testing**: with the guard reverted, that test is red (and only that one); restored, 29/29 in the engine file pass.

**Verification Steps for QA**: run the extracted block with DOC and REPORT filled and the skill name left as shipped; it must print the HALT line and exit 1.

## Status History

| Date       | Status       | Changed By | Notes                                  |
| ---------- | ------------ | ---------- | -------------------------------------- |
| 2026-12-05 | New          | QA         | Found by code review CR-1              |
| 2026-12-05 | Ready for QA | qa-fix     | Fix implemented in QA cycle 1 fix pass |
| 2026-12-05 | Closed | QA | Verified in QA cycle 2: the guard test is red with the guard reverted and green with it |
