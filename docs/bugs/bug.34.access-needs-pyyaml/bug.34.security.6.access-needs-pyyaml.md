---
type: security-review
created: '2027-01-01'
description: 'Sixth independent review of the bug 34 fix (through 366a9fe5b), compared with v0.76.4'
---

# Security review 6: bug 34, reading access levels needs PyYAML

**Subject**: `bugfix/bug.34.access-needs-pyyaml` at `366a9fe5b`. Follows
[review 1](bug.34.security.1.access-needs-pyyaml.md),
[review 2](bug.34.security.2.access-needs-pyyaml.md),
[review 3](bug.34.security.3.access-needs-pyyaml.md),
[review 4](bug.34.security.4.access-needs-pyyaml.md) and
[review 5](bug.34.security.5.access-needs-pyyaml.md), with the same controls:

1. A restriction someone declared, or clearly meant to declare, is never resolved as `full` and never
   leads to a tracker write.
2. Reading the config never runs code the repository supplies.
3. A legitimate setup is not newly refused or newly tightened, compared with v0.76.4.

## Result

**Passed.** 0 High, 0 Medium, 3 Low.

No path found that resolves a declared restriction as `full`, writes to a tracker, or runs repository
code.

| # | Grade | Finding | Against v0.76.4 |
| --- | --- | --- | --- |
| L1 | Low | Without PyYAML, the installer can now pick `github` for a `tracker: jira` config the line reader cannot read | New, from `366a9fe5b` |
| L2 | Low | The sprint library says `manual` for a relative `SKILLS_CONFIG_FILE` run from a directory with its own config | New |
| L3 | Low | An active virtual environment without PyYAML halts a config that mentions `access` | New |

## Low

### L1. The installer picks the wrong platform

A refusal now resolves `TRACKER` before it fails. Without PyYAML, that value comes from the line
reader, including for files it has just reported it cannot read. The warning about that is suppressed
after a refusal. When it misses the `tracker:` line it answers `github`, and the installer installs
for `github`.

Run with each of these configs, all declaring `tracker: jira` and an access level: a UTF-8
byte-order mark, an indented document, a one-line flow document, a quoted `"tracker":` key,
`tracker : jira`, and a UTF-16 file. The branch gives `rc=0 tracker=github`. v0.76.4 and `2bb142d26`
(run with the byte-order mark) give `rc=2` and stop.

```bash
(cd "$(mktemp -d)" && git init -q && printf '\357\273\277tracker: jira\naccess:\n  tracker: read-only\n' >skills-config.yaml && env -i PATH=/usr/bin:/bin HOME=/nonexistent SETUP_CONSUMER_NO_MAIN=1 AGENT_SKILLS_CONFIG_TIER=awk REPO=/home/gamaroff/Development/agent-skills bash --noprofile --norc -c 'source "$REPO/scripts/setup-consumer.sh"; rc=0; t=$(_resolve_install_tracker "$REPO" 2>/dev/null) || rc=$?; echo "rc=$rc tracker=$t"')
```

Low because it needs no PyYAML, an unusual layout and no `JIRA_URL`: with `JIRA_URL` in `.env` the
same command gives `jira`. The installer also prints the refusal, and no access level is granted.

Not applied: after a refusal, leave `TRACKER` unset when `_config_subset_refuses` is true, or when the
tracker would come from the default rather than from the file, `.env` or the environment.

### L2. Relative redirect in the sprint library

This is review 2's L4 in the third entry. The JavaScript gate skips the nested-config lookup when
`SKILLS_CONFIG_FILE` is set. `jsm_resolve_access` does not: it `cd`s into the nearest directory with
its own config, where the relative path names nothing.

```bash
(cd "$(mktemp -d)" && git init -q && mkdir ci pkg && printf 'tracker: jira\n' >ci/s.yaml && printf 'tracker: jira\n' >pkg/skills-config.yaml && cd pkg && env -i PATH=/usr/bin:/bin HOME=/nonexistent SKILLS_CONFIG_FILE=ci/s.yaml bash --noprofile --norc -c 'source "$0"; jsm_resolve_access 2>/dev/null; echo $JSM_ACCESS_MODE' /home/gamaroff/Development/agent-skills/shared/resources/jira-sprint-lib.sh)
```

Output: `manual`. v0.76.4: `full`. It fails closed, and needs an uncommon combination.

### L3. Virtual environment without PyYAML

The probe asks only the first `python3` and `python` on `PATH`. With a project environment active
and no PyYAML in it, the system's PyYAML is not used.

```bash
(V=$(mktemp -d) && python3 -I -m venv --without-pip "$V" && cd "$(mktemp -d)" && git init -q && printf 'access:\n  tracker: full\n' >skills-config.yaml && env -i PATH=$V/bin:/usr/bin:/bin HOME=/nonexistent bash --noprofile --norc -c "source /home/gamaroff/Development/agent-skills/shared/resources/resolve-platform.sh 2>/dev/null; echo rc=\$? \$ACCESS_TRACKER")
```

Output: `rc=1`. v0.76.4: `rc=0 full`. `defer-mutation.js --resolve-access` in the same environment
prints `manual` (v0.76.4: `full`).

This follows from the design. The message's `python3 -m pip install pyyaml` works in an ordinary
environment, but not in one without `pip` (as `uv venv` makes, not run here), and a system package
does not help inside it. Not applied: say so in the message, or try the system interpreter as well.

## Held

| Attack | Result |
| --- | --- |
| Refusal flag in bash and zsh: after a good source, sourced again, and under `set -eu` | Always returns 1 with `ACCESS_TRACKER` unset; `tracker_write` left from the good source defers |
| Readers under `set -euo pipefail` with no `HOME`, bash and zsh | Resolve normally |
| The agent's own shell (`expand_aliases` on, `grep` a function) | `manual` resolved |
| Bundled copies of `resolve-platform.sh`, `read-config.sh`, `defer-mutation.js`, `jira-sync.js`, `jira-sprint-lib.sh` and the board helpers | Same as their sources |
| Release installer on the shapes in L1 | Stops; see L1 for the branch |

By reading only: every shell caller of the resolver checks its status, and no skill branches on a
leftover `TRACKER` after a failure.

## Note, not counted

`platform-detection.md` now says a halt about access leaves `ACCESS_TRACKER` unset. The `access.vcs`
halts leave it set (`access: {vcs: read-only}` gives `rc=1` and `ACCESS_TRACKER=full`). v0.76.4 does
the same, and no caller reads it after a failure.

## Limits

- The probe engine (`security-probe.mjs`) was not used, so there is no run record or machine block.
- Environment: bash 5.3, zsh, Python 3.14, gawk. "Without PyYAML" was forced with
  `AGENT_SKILLS_CONFIG_TIER=awk`, except in L3.
- Not tested: macOS (bash 3.2, BSD awk), Windows. `mawk` and BusyBox awk were not run in this round.
- No real tracker was written to, and no Jira call was made. `gh` was a fake, and was never called.
- The repository's test suites were not run.
