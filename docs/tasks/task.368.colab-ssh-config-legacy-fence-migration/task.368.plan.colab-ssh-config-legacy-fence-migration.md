---
id: task.368.plan
title: "Implementation Plan: Migrate the legacy colab ssh fence automatically"
type: plan
task-ref: task.368.colab-ssh-config-legacy-fence-migration.md
---

# Implementation Plan: Migrate the legacy colab ssh fence automatically

> Requirements and success criteria: [task.368.colab-ssh-config-legacy-fence-migration.md](task.368.colab-ssh-config-legacy-fence-migration.md)

## Overview

Teach `ssh-config.sh` one more fence shape. A legacy fence is treated as an outdated managed block: detected by exact line match, stripped, and replaced by the new block at the top of the file.

## Phase-by-Phase Implementation Guide

### Phase 1: `skills/colab-workstation/scripts/ssh-config.sh`

**Files to modify:**
- `skills/colab-workstation/scripts/ssh-config.sh`

**Exact changes:**

1. After `END_LINE=` (line ~105) add:
   ```bash
   LEGACY_BEGIN_LINE="# BEGIN agent-skills $HOST_ALIAS"
   LEGACY_END_LINE="# END agent-skills $HOST_ALIAS"
   ```
2. In `inspect_ssh_config_file`, beside `begins`/`ends`, compute `legacy_begins` and `legacy_ends` with the same `grep -n -x -F` form. Rules, in order:
   - Counts unequal, or either above 1: `malformed-markers`.
   - One legacy pair and a new-fence BEGIN or END present: `malformed-markers`.
   - One legacy pair with BEGIN >= END: `malformed-markers`.
   - One legacy pair otherwise: record `LEGACY_BEGIN`/`LEGACY_END` line numbers.
3. `strip_fence` must drop whichever fence exists. Generalise it to take the begin/end pair to remove, or drop the legacy range when `LEGACY_BEGIN` is set. Keep the "everything before, everything after" shape so unrelated lines stay byte for byte.
4. Run the `Host <alias>` awk on `strip_fence` output (both fences gone), so a legacy block alone is no conflict.
5. After the conflict check, when `LEGACY_BEGIN` is set set `STATE=legacy-fence` and return.
6. In the `case`: `check:legacy-fence` prints `legacy-fence: ... --apply replaces it with the colab-workstation fence` and exits 1; `apply:legacy-fence` joins `apply:absent | apply:outdated`; `remove:*` already calls `write_config 0`, which needs only the legacy-aware strip, but its `FENCE_BEGIN -eq 0` early exit must also test `LEGACY_BEGIN`.
7. Add `legacy-fence  1` to the header's state table.

Keep the existing guard: `write_config` stays atomic (temp file, `chmod 0600`, `mv`).

8. In `skills/colab-workstation/scripts/dev-up.sh` (the `CHECK_STATE` `case`, lines ~400-405), change `absent:* | outdated:*)` to `absent:* | outdated:* | legacy-fence:*)`, so the connect line prints the `--apply` hint instead of "not set up". `--apply-ssh-config` (line 219) already calls `ssh-config.sh --apply` and needs no change.

### Phase 2: tests

Fixtures are plain config files passed with `--config-file`, as in the existing tests at `colab-workstation.test.js:277`. Build the legacy block from `--print` output with the two fence lines rewritten, so the fixture tracks the real block. Assert on the whole file contents, not on a grep of the script.

Control case: a fenceless `Host colab-dev` must still refuse; it shares the alias but not the marker.

`dev-up.sh` case: `dev-up.sh` needs a live Colab session to reach its connect line, so the test either drives the existing fake-`colab` harness used by the `dev-up.sh` describe (`colab-workstation.test.js:643`) or, if that cannot reach the line, runs the `CHECK_STATE` `case` extracted from the script with a fixed `CHECK_OUT`. Assert on the printed connect line.

### Phase 3: docs

Replace the sentence at `docs/runbooks/colab-development.md:59`, the note at `docs/contributing/colab-remote-dev.md:21`, the legacy-block clause in the troubleshooting row at `docs/contributing/colab-remote-dev.md:131`, and the one-time-migration note at `CHANGELOG.md:18` with one line each: `--apply` replaces an older `# BEGIN agent-skills <alias>` block. Add `legacy-fence` to `SKILL.md`'s exit-code table (beside the `unmanaged-host-conflict` row at line 120). Finish with the grep from the task's section 2: nothing outside `docs/tasks/` may still say to delete the block by hand.

## Key Patterns and References

- Fence matching is exact-line (`grep -x -F`); keep that, since prefix matching would catch a user's own comment.
- The reader stays single: `inspect_ssh_config_file` sets the state and both modes act on it.

## Testing Approach

Run `command node --test skills/colab-workstation/tests/colab-workstation.test.js`, then `CI=true`. Mutation: make the legacy branch a no-op and confirm the apply test fails.
