---
type: bug
status: new # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Minor'
priority: 'Low'
created: '2027-01-01'
related: 'none — cross-cutting (no single owner)'
description: 'Low findings left open by the bug 34 reviews: false halts or a false manual in a few setups, and shapes the access reader still does not see'
---

**Bug ID**: bug.35.access-reader-low-findings
**Related**: None — cross-cutting bug (no single owner)
**Status**: 🆕 New
**Priority**: Low
**Severity**: Minor
**Created**: 2027-01-01
**Assigned To**: unassigned
**QA Engineer**: unassigned

---

## Bug Description

**Summary**: The security reviews of
[bug 34](../bug.34.access-needs-pyyaml/bug.34.access-needs-pyyaml.md) left these Low findings open.
Bug 34 was released with them on the owner's decision.

**Expected Behavior**: The declared level, or a refusal only where one is needed.

**Actual Behavior**: See the table.

**Impact**: A false halt, a wrong install choice, or a restriction missed in a contrived layout.

---

## Reproduction Steps

**Environment**: v0.77.0 as prepared from `366a9fe5b`. The shortest input for each finding is in the
review named beside it.

**Steps to Reproduce**:

| # | Setup | Result | Found by |
| --- | --- | --- | --- |
| 1 | An active virtual environment without PyYAML, `access: {tracker: full}`, PyYAML only in the system Python | Halt | Review 6 L3 |
| 2 | No PyYAML, a config with a byte-order mark, `tracker: jira`, no `JIRA_URL` | The installer picks the GitHub skills | Review 6 L1 |
| 3 | `SKILLS_CONFIG_FILE` set, `jsm_resolve_access` run from a directory with its own config | `manual` | Review 6 L2 |
| 4 | No PyYAML, a parent config that only mentions `access` | Halt | Review 3 L3 |
| 5 | No PyYAML, a trailing backslash after a double quote | Halt | Review 3 L4 |
| 6 | No PyYAML, `tracker : {mode: manual}` or `"tracker": {mode: manual}` | Not seen (same in v0.76.4) | Review 2 |
| 7 | A submodule's own `.git`, or repository code reached through a symlink into a submodule | The upward search stops, or the code runs (same in v0.76.4) | Review 1 L7, review 3 L7 |

**Row 1 is fixed** (2027-01-01): every `python3` and `python` on `PATH` is tried, and after the first
only those outside the repository. The other rows are open. Three limits of that fix, left as they are:
a link outside the repository that the user points at a script inside it is run; a repository at `/`
holds every Python, so none is passed over there; and "the repository" is found from the current
directory, so a Python in the project is run when the project is not a git checkout and the config is
read from a subfolder, or when `SKILLS_CONFIG_FILE` points into another repository. Each needs the
user to have put that folder on `PATH` by its full path.

**Frequency**: Always, in the setup named
**Reproducible**: Yes

---

## Evidence

[Review 3](../bug.34.access-needs-pyyaml/bug.34.security.3.access-needs-pyyaml.md) and
[review 6](../bug.34.access-needs-pyyaml/bug.34.security.6.access-needs-pyyaml.md).

**Related Files**: `shared/resources/read-config.sh`, `shared/resources/resolve-platform.sh`,
`shared/resources/jira-sprint-lib.sh`.

---

## Scope & Impact

**Reference**: every skill that sources `resolve-platform.sh`, and the installer. No single story or
task owns it.

---

## Status History

| Date       | Status | Changed By  | Notes       |
| ---------- | ------ | ----------- | ----------- |
| 2027-01-01 | New    | Claude Code | Bug created |
