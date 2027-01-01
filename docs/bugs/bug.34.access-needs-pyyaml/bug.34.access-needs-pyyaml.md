---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Major'
priority: 'High'
created: '2027-01-01'
related: 'none — cross-cutting (no single owner)'
description: 'v0.76.4 still resolves declared restrictions to `full`: a non-UTF-8 byte, near spellings of `access`, invisible characters, and `PYTHONUSERBASE` running repository code'
---

**Bug ID**: bug.34.access-needs-pyyaml
**Related**: None — cross-cutting bug (no single owner)
**Status**: ✅ Closed
**Priority**: High
**Severity**: Major
**Created**: 2027-01-01
**Assigned To**: unassigned
**QA Engineer**: unassigned

---

## Bug Description

**Summary**: The config reader could resolve a declared access restriction to `full`.

**Expected Behavior**: The declared value, or a refusal.

**Actual Behavior**: `full`, at exit 0.

**Impact**: An access restriction fails open.

---

## Reproduction Steps

**Environment**: v0.76.4, on a host without PyYAML (or with `AGENT_SKILLS_CONFIG_TIER=awk`).

**Steps to Reproduce**: write a config whose comment holds one byte that is not UTF-8:

```bash
printf '# caf\351\naccess:\n  tracker: manual\n' > skills-config.yaml
```

Then run `bash -c 'source <repo>/shared/resources/resolve-platform.sh && echo $ACCESS_TRACKER'` in a
UTF-8 locale. It prints `full`.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

The [independent security review of bug 33](../bug.33.access-restrictions-read-as-full/bug.33.security.1.access-restrictions-read-as-full.md)
lists every shape. Its findings are this bug.

**Related Files**: `shared/resources/read-config.sh`, `shared/resources/resolve-platform.sh`,
`shared/resources/defer-mutation.js`, `shared/resources/tracker-access.test.sh`.

---

## Scope & Impact

**Reference**: every skill that sources `resolve-platform.sh`, and every JavaScript gate that calls
`resolveAccessTracker`. No single story or task owns it.

---

## Developer Fix Cycle

### Iteration 1

**Date**: 2027-01-01
**Developer**: Claude Code

**Root Cause**: bugs 30 to 33 each patched a hand-written subset of YAML in `awk`, and each left
another legal layout that read as "not declared", which means `full`.

**Fix Description**:

- The `awk` tier no longer reads `access:`. A config that may declare a level halts without
  `python3` and PyYAML, and says to install it. This was the owner's decision: one more parser in
  exchange for no more guessing.
- "May declare" is one word scan in the C locale, which also catches near spellings, escapes, line
  joins, `!!binary` and NUL bytes. Only a positive "not found" counts as absence.
- A key that reads as a restriction and is read by nothing halts on both tiers.
- A config that is there and is not the file read is judged: a broken link, a directory,
  `skills-config.yml`, or a config above the current directory.
- Python runs with `PYTHONUSERBASE` blanked as well as `-E`.
- The JavaScript gate looks in the same places and matches the same words.
- `setup-consumer.sh` warns when it writes an `access:` block on a host without PyYAML.

**Behaviour change**: a host without PyYAML now halts on any config that mentions `access`,
including `access.tracker: full`, and including the word in a value or a trailing comment.

**Testing**: new cases in `tracker-access.test.sh` and `access-config-parity.test.mjs`.

**QA Verification**: [security review 1](bug.34.security.1.access-needs-pyyaml.md): 0 High,
5 Medium, 12 Low. Not passed.

### Iteration 2

**Date**: 2027-01-01
**Developer**: Claude Code

**Fix Description** (finding numbers are review 1's):

- M1: the JavaScript gate also reads a config below the directory the CLI passes. So does
  `jira-sprint-lib.sh`, which is anchored to the repository root.
- M2, L5: the JavaScript gate runs the resolver when `tracker:` or `vcs:` may be refused, and reads
  the verbatim binary tag and YAML's other line breaks.
- M3: the search above the current directory runs when that directory has its own config.
- M4: the access word allows doubled, dropped and swapped letters and more prefixes and suffixes.
- M5, L1: the Python user site is used only from outside the repository.
- L2: only absolute `PATH` entries are searched for the interpreter.
- L3, L4, L6: the no-PyYAML scan ignores an escaped backslash, and catches a lone CR after a
  backslash, a `#` line closing a quoted value, and a non-ASCII letter in a top-level key.
- L8, L10: `jira-sprint-lib.sh` clears an inherited memo and reports only a real refusal.
- L9: the config is read as UTF-8 with an optional byte-order mark.
- L11: `tracker_write` does not run its command when the mode has been unset.
- L12: the documentation now states the exception.

**Not fixed** (Low, same in v0.76.4): L7, a submodule or other nested `.git` stops the upward
search.

**Testing**: one or more new cases per finding; each fix was removed in a scratch copy to confirm a
test fails.

**QA Verification**: [security review 2](bug.34.security.2.access-needs-pyyaml.md): 0 High,
3 Medium, 6 Low. Not passed.

### Iteration 3

**Date**: 2027-01-01
**Developer**: Claude Code

**Fix Description** (finding numbers are review 2's):

- M1, L1: a config above the current directory no longer halts. It is resolved where it is and the
  stricter access level applies. This replaces iteration 2's answer to review 1's M3.
- M2: the JavaScript gate passes `PYTHONUSERBASE` and the interpreter managers' variables to the
  reader.
- M3: the board Estimate helper reads the config with `python3 -I`; the state poller sources the
  resolver.
- L2: the JavaScript pre-check reads every line of a `tracker:` block, and indented keys.
- L3: a home directory that is a repository keeps its `--user` PyYAML unless git tracks it.
- L4: a relative `SKILLS_CONFIG_FILE` no longer reads a package config as well.
- L5: a config that is not UTF-8 is read in the locale's encoding.
- L6: a line-end backslash counts only after a double quote; `aces` is no longer a misspelling.

**Not fixed** (Low): without PyYAML, `tracker : {…}` and `"tracker": {…}` are not seen (same in
v0.76.4).

**QA Verification**: [security review 3](bug.34.security.3.access-needs-pyyaml.md): 0 High,
1 Medium, 7 Low. Not passed.

### Iteration 4

**Date**: 2027-01-01
**Developer**: Claude Code

**Fix Description** (finding numbers are review 3's):

- M1, L5, L6: every directory change in the sourced scripts uses `builtin cd` with its output
  discarded, so a caller's `cd` alias, wrapper or `chpwd` hook cannot steer or pollute an answer. The
  parent resolve also refuses anything that is not a mode.
- L1: the JavaScript gate passes the variables that pick a python under `mise`, `asdf` and XDG.
- L2: only tracked files under `~/.local/lib` switch the user site off.

**Not fixed** (Low): L3 and L4, two halts on a host without PyYAML; L7, repository code through a
symlink into a submodule (same in v0.76.4).

**QA Verification**: [security review 4](bug.34.security.4.access-needs-pyyaml.md): 0 High,
1 Medium, 4 Low. Not passed.

### Iteration 5

**Date**: 2027-01-01
**Developer**: Claude Code

**Fix Description** (finding numbers are review 4's):

- M1, L1: the interpreter lookup removes the caller's alias in its own subshell.
- L2: every `pwd` in the sourced scripts is `builtin pwd`.
- L3: a `~/` entry in `PATH` is searched.
- L4: the JavaScript gate passes every `MISE_`, `ASDF_` and `PYENV_` variable.

**QA Verification**: [security review 5](bug.34.security.5.access-needs-pyyaml.md): 0 High,
1 Medium, 1 Low. Not passed.

### Iteration 6

**Date**: 2027-01-01
**Developer**: Claude Code

**Fix Description** (finding numbers are review 5's):

- M1: the four new refusals work out `TRACKER` and `VCS` before failing, so the installer can still
  install and update, with older copies of it too.
- L1: the halt message says `PYTHONPATH` is not read.

**QA Verification**: [security review 6](bug.34.security.6.access-needs-pyyaml.md): 0 High,
0 Medium, 3 Low. **Passed.**

---

## Status History

| Date       | Status | Changed By  | Notes                                      |
| ---------- | ------ | ----------- | ------------------------------------------ |
| 2027-01-01 | New    | Claude Code | Bug created                                |
| 2027-01-01 | Closed | Claude Code | Fixed; review 6 found nothing High or Medium |

---

## Resolution Summary

**Final Status**: Closed
**Total Iterations**: 6
**Final Fix Details**: an access level is read only with a YAML parser; a config that mentions
`access` halts without one. Near spellings, unread configs and stray keys halt, a config above the
current directory can only tighten, and the reader runs no code from the repository. The Low findings
left open are [bug 35](../bug.35.access-reader-low-findings/bug.35.access-reader-low-findings.md).
