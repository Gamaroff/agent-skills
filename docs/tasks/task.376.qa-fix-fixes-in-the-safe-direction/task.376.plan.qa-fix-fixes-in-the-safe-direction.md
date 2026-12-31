---
id: task.376.plan
title: "Implementation Plan: qa-fix fixes in the safe direction"
type: plan
task-ref: task.376.qa-fix-fixes-in-the-safe-direction.md
---

# Implementation Plan: qa-fix fixes in the safe direction

> Requirements and success criteria: [task.376.qa-fix-fixes-in-the-safe-direction.md](task.376.qa-fix-fixes-in-the-safe-direction.md)

## Overview

Four self-contained prose insertions in `skills/qa-fix/SKILL.md`, one byte-identical clause in the shared refute directive, and tests in the style of `tests/identity-rule-probe.test.js` and `tests/qa-fix-structural-move.test.js`. Edit with the Edit tool, one hunk per call. Line numbers are from `develop` at `7a6a97d2b`; re-find each anchor by its quoted text first.

## Phase-by-Phase Implementation Guide

### Phase 1: Costly-side probe (obs #211, #230)

**Anchor**: after the classifier table that ends with the row `| **Which direction did the last fix move?** | Name it, and test the other direction |` (`skills/qa-fix/SKILL.md:823`), before `**For a fix to a writer, a refusal or an input class, test the property, not the repro.**` (`:825`).

**Insert** (wording guide, tighten as needed):

```markdown
**For a rule whose two errors cost differently, test the costly side (obs #211, #230).** This
extends the classifier probe above. It applies to a staleness, invalidation or permission rule, and
to any classifier whose output advises an irreversible action (force-push, delete, drop, merge). For
these a false "safe" is cheap and a false "allowed" is the bug, so "test the other direction" is not
enough: on task 323 each fix turned a stale case current, every reverse test passed, and three
cycles in a row found the case the last fix had loosened. On task.345 three cycles tightened a
patch-id `=` marker that certified a force-push, and the marker could never prove two commits
identical.

| Probe | Ask |
| ----- | --- |
| **What read restrictive before the fix?** | List the inputs that gave the restrictive outcome (stale, refused, not recorded, HALT) before the fix, and assert in a test that each still does after it |
| **Which direction loses data or permits wrongly?** | Name it, and test it, even when the finding named only the other direction |
| **Can the rule decide this boundary at all?** | If its equivalence (patch-id, hash, normalised key) is coarser than the safety property, do not tighten it again: take Step 2.6's **Scope the claim**, so the advice names a check for the owner instead of certifying the action. That is a narrowing: it needs approval (Step 2a), and without one the finding stays open |

A low finding that already errs toward the safe side may be better documented and accepted
(Step 2.6 **Waive**, with the reason) than changed.
```

**Test** (`tests/qa-fix-safe-direction.test.js`, new): slice Step 3.5 with the `stepSection` helper (copy the 6-line function from `tests/qa-fix-structural-move.test.js`). Assert:

- the bold lead `**For a rule whose two errors cost differently, test the costly side` is present;
- its index is greater than the index of `**For a fix that widens or narrows a classifier` and less than `**For a fix to a writer, a refusal or an input class`;
- the three row labels as `^\| \*\*{label}\*\* \|` (same regex shape as `identity-rule-probe.test.js:135-140`);
- the block names `**Scope the claim**` and `**Waive**`, and cites `obs #211` and `obs #230`.

### Phase 2: HALT on shared state (obs #222)

**Anchor 1**: after the Step 3 bullet `- **A fix that widens what a shared parser, validator or resolver accepts audits its importers** (obs #36).` (`:702`).

**Insert**:

```markdown
- **A fix that adds an automatic recovery acting on shared state defaults to a HALT that prints both sides** (obs #222). Shared state is anything another actor can change: a remote branch, a lock, a tracker field. When the recovery cannot tell its own earlier state from someone else's action (a fast-forward, rebase, push or drop to resolve a divergence), stop and print both sides. Add the automatic arm only when the fix names the evidence that rules out another actor, and list every new arm in the fix summary's `Recovery arms:` block. task 335's qa-fix 5 fast-forwarded onto commits someone else had pushed; the next gate found unreviewed commits could merge, and the fix deleted the arm (`add857d96`).
```

**Anchor 2**: the `🔎 Probe and structural move` slot inside `FIX_SUMMARY="…"` (`:1156-1162`). Add `Recovery arms:` to the list of blocks the slot names, with its shape:

```
Recovery arms: {what it does} — HALT | automatic: {evidence that rules out another actor}
```

Inside the double-quoted string, write backticks as `\``, `$` as `\$` and `"` as `\"`.

**Tests**:

- `tests/qa-fix-safe-direction.test.js`: slice `### Step 3: Apply Changes`; assert the bold lead, `HALT`, `both sides`, `rules out another actor`, `(obs #222)`.
- `tests/qa-fix-structural-move.test.js:235`: add `"Recovery arms:"` to the block list.
- `tests/qa-fix-safe-direction.test.js`: extract the `FIX_SUMMARY="…"` assignment from `skills/qa-fix/SKILL.md`, run it in `bash`, print the variable, and assert the `Recovery arms:` line comes out with its backticks literal and no command substitution error.

### Phase 3: History lookups are identity rules (obs #255)

**Anchor 1**: the population sentence at `:798-801` (`…a normaliser, or an equality or hash-of-key function — the rule can fail…`). Add after "hash-of-key function": `, or a history-following lookup that decides two paths are one document (\`git log --follow\`, rename or copy detection with \`diff -M\`/\`-C\`, blame or copy tracking)`. In Markdown prose the backticks are literal; no escaping.

**Anchor 2**: after the identity table (`:812`), add one paragraph:

```markdown
A history lookup's should-not-merge pair is two documents that share a path at different times, or
a document filed from a template that rename detection reads as the rename of a deleted one: neither
may take the other's add commit. task 372 cycle 1 fixed a rename with `git log --follow` and cycle 2
found it returned another document's add commit (obs #255; the fix walks renames only when the source
carries the same id, `b370edc6c`).
```

**Anchor 3**: the "Identity rules —" paragraph in `skills/qa-task/SKILL.md:636-638` and `skills/qa-story/SKILL.md:1148-1150`. Add the same short clause to both, keeping line breaks identical, e.g. after "or an equality predicate": `, or a history-following lookup (git log --follow, rename or copy detection)`. Do not add a bullet: `identity-rule-probe.test.js` counts list items in the block and requires four.

**Tests** (`tests/identity-rule-probe.test.js`):

- in `"qa-fix Step 3.5 probes both directions of an identity rule"` (`:123`), add `assert.match(section, /git log --follow/)` and `assert.match(section, /\(obs #255\)/)`;
- in the per-file loop's `"the refute directive probes identity rules"` test, add `assert.match(block, /git log --follow/)`.

### Phase 4: Probe, control, CHANGELOG, validation

1. Run qa-fix's population command (`skills/qa-fix/SKILL.md:759-761`) with phrases `identity rule`, `Step 2.6`, `recovery`. Record a `Probe:` block in the QA report, one line per hit.
2. Mutation proofs, each recorded in the QA report:
   - delete the Phase 1 paragraph → `qa-fix-safe-direction` red;
   - move it below `**For a fix to a writer` → red on the placement assertion;
   - delete the Phase 2 bullet → red; drop `Recovery arms:` from the template → `qa-fix-structural-move` red;
   - remove `git log --follow` from qa-fix → `identity-rule-probe` red; from `qa-story` only → the parity test red.
3. Control case: see the task's § 8 Consumer Tests.
4. CHANGELOG `[Unreleased]` → `### Changed`: one entry, "qa-fix fixes in the safe direction (task 376)", naming the three rules and the widened identity list.
5. `npm run validate -- skills/qa-fix/` (and `qa-task`, `qa-story`), then `npm run test:remote`.

## Key Patterns and References

- Prose-holding tests: `tests/identity-rule-probe.test.js` (row regex, section slicing, refute parity) and `tests/qa-fix-structural-move.test.js` (Step 7 template extraction via `/FIX_SUMMARY="([\s\S]*?)\n"\n/`).
- Step 2.6's moves (`:659-666`) are cited by name, never restated.
- No bundling: none of the edited files is under `shared/resources/`.

## Testing Approach

- Run the three files alone first: `command node --test tests/qa-fix-safe-direction.test.js tests/qa-fix-structural-move.test.js tests/identity-rule-probe.test.js`.
- The new test file creates no temp directories.
- Full suite on the LAN server: `npm run test:remote`.
