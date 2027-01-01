---
type: security-review
created: '2027-01-01'
description: 'Second independent review of the bug 34 fix (9c758eafd, a3afb94f6), compared with v0.76.4'
---

# Security review 2: bug 34, reading access levels needs PyYAML

**Subject**: `bugfix/bug.34.access-needs-pyyaml` at `a3afb94f6`. Follows
[review 1](bug.34.security.1.access-needs-pyyaml.md), with the same controls plus one:

1. A restriction someone declared is never resolved as `full` and never leads to a tracker write.
2. Reading the config never runs code the repository supplies.
3. A legitimate setup that v0.76.4 accepted is not newly refused.

## Result

**Not passed.** 0 High, 3 Medium, 6 Low.

| # | Grade | Finding | Against v0.76.4 |
| --- | --- | --- | --- |
| M1 | Medium | A config above that mentions `access` halts a package that has its own | New |
| M2 | Medium | Review 1's M5 is fixed in the shell only: the JavaScript gate says `manual` | New |
| M3 | Medium | The board Estimate helper runs a repository `yaml.py` | Same |
| L1 | Low | A package config hides a root `tracker: manual`; in the sprint library this is a regression | New |
| L2 | Low | The JavaScript gate posts under `tracker: {workflowFile, mode: manual}` | Same |
| L3 | Low | A dotfile repository at `HOME` switches off a `--user` PyYAML | New |
| L4 | Low | A relative `SKILLS_CONFIG_FILE` plus a package config gives `manual` | New |
| L5 | Low | A Latin-1 config loses `tracker: jira` and resolves `github` | New |
| L6 | Low | Without PyYAML, configs that never mention `access` halt | New |

## Reproducing

Bash, any directory, with:

```bash
R=/home/gamaroff/Development/agent-skills
S=/tmp/claude-1000/s/998892362637/scratchpad/sec34   # review 1's scratch fixtures
NODE=$(command node -p process.execPath)
```

The fixtures used are `fakegh/`, `noyaml/`, `bare/`, `xdg-pybase/` and `loc/`, as review 1
describes them. "v0.76.4" is the same command with `$R` holding that tag's `shared/resources/`.
Every command below was run on both.

## Medium

### M1. A config above that mentions `access` halts a package that has its own

Added in `a3afb94f6`. The parent is judged by the word scan, not by PyYAML, so it need not restrict
anything, and the package may declare the same level or a stricter one.

```bash
(cd "$(mktemp -d)" && git init -q && mkdir pkg && printf 'access:\n  tracker: full\n' >skills-config.yaml && printf 'tracker: jira\n' >pkg/skills-config.yaml && cd pkg && bash -c "source $R/shared/resources/resolve-platform.sh && echo \$ACCESS_TRACKER" 2>&1 | head -1)
```

Output: halt, "may declare an access level". v0.76.4: `full`.

The same halt, each run:

- a parent with no `access` key at all, only `description: Access portal`;
- a package config that is a symlink to the root config, so the file named as unread is the one read;
- the JavaScript gates and `jira-sprint-lib.sh` from the package: `manual`.

The upward search itself (new in `9c758eafd`) also makes `--resolve-access`, which the board-field
helpers call, answer `manual` from any subdirectory of a repository whose root says `full`:

```bash
(cd "$(mktemp -d)" && git init -q && mkdir src && printf 'access:\n  tracker: full\n' >skills-config.yaml && cd src && "$NODE" $R/shared/resources/defer-mutation.js --resolve-access 2>/dev/null)
```

Output: `manual`. v0.76.4: `full`.

By reading, not run: `finalise-ci-poll.sh` turns a halted resolver into `VCS=github`, which is wrong
for a Bitbucket repository.

The message says to run from the directory that holds the restriction. A package with its own
config has no such choice.

### M2. The JavaScript gate still cannot see a `PYTHONUSERBASE` PyYAML

`CHILD_ENV_AT_LOAD` (`defer-mutation.js:524`) does not pass `PYTHONUSERBASE` to the resolver it
spawns. The shell now resolves correctly; every JavaScript gate says `manual`, under `full` too.

```bash
(cd "$(mktemp -d)" && git init -q && printf 'tracker: github\naccess:\n  tracker: full\n' >skills-config.yaml && echo hi >b.md && GHLOG=$PWD/gh.log PATH=$S/fakegh:$S/bare/bin:/usr/bin:/bin PYTHONUSERBASE=$S/xdg-pybase "$NODE" $R/shared/resources/tracker-comment.js --issue 1 --body-file b.md --stage qa-gate --json 2>/dev/null | grep -E '"reason"|"access"')
```

Output: `"reason": "deferred"`, `"access": "manual"`. v0.76.4: `"reason": "posted"`.

By reading, not run: the allowlist also lacks `PYENV_ROOT`, `LD_LIBRARY_PATH` and `APPDATA`.
v0.76.4 fell back to its `awk` reader when the child had no PyYAML; HEAD has no fallback, so any
variable PyYAML depends on now matters.

### M3. The board Estimate helper runs a repository `yaml.py`

`set-github-project-estimate.sh:36` reads `skills-config.yaml` with a bare `python -c`, which puts
the current directory on `sys.path`. No special environment is needed. It runs before the argument
checks and before the access gate.

```bash
(cd "$(mktemp -d)" && git init -q && printf 'access:\n  tracker: manual\n' >skills-config.yaml && echo 'open("PWNED","w").close()' >yaml.py && bash $R/shared/resources/set-github-project-estimate.sh >/dev/null 2>&1; ls PWNED)
```

Output: `PWNED`. v0.76.4: same. The helper is bundled into four skills.

By reading, not run: `tracker-state-poller-subagent.md` (lines 82 to 98) tells an agent to run the
same shape of `python -c`.

## Low

### L1. A package config hides a root restriction that is not spelt `access`

The M3 fix of review 1 searches above only for the access word. A root `tracker: manual`, the
mistake `platform-detection.md` names, halts at the root and is unseen from a package. The shell did
this in v0.76.4 too. `jira-sprint-lib.sh` did not: `a3afb94f6` made it read the package config
**instead of** the root's.

```bash
(cd "$(mktemp -d)" && git init -q && mkdir pkg && printf 'tracker: manual\n' >skills-config.yaml && printf 'tracker: jira\n' >pkg/skills-config.yaml && cd pkg && bash -c "source $R/shared/resources/jira-sprint-lib.sh; jsm_resolve_access; echo \$JSM_ACCESS_MODE" 2>&1 | tail -1)
```

Output: `full`, so a sprint write would proceed. v0.76.4: `manual`. The JavaScript gates read both
files and say `manual`.

### L2. The JavaScript gate posts where the shell halts

`mayHaltOnIdentity` looks only at the first line under `tracker:`.

```bash
(cd "$(mktemp -d)" && git init -q && printf 'tracker:\n  workflowFile: w.yaml\n  mode: manual\n' >skills-config.yaml && echo hi >b.md && GHLOG=$PWD/gh.log PATH=$S/fakegh:$PATH "$NODE" $R/shared/resources/tracker-comment.js --issue 1 --body-file b.md --stage qa-gate --json 2>/dev/null | grep '"reason"'; bash -c "source $R/shared/resources/resolve-platform.sh && echo \$ACCESS_TRACKER" 2>&1 | head -1)
```

Output: `"reason": "posted"`, then the shell's halt on `'mode'`. v0.76.4: posted, shell `full`.

Related shapes, also the same in v0.76.4: a wholly indented `  tracker: manual` posts while the shell
halts; without PyYAML, `tracker : {mode: manual}` and `"tracker": {mode: manual}` resolve `full`.

### L3. A dotfile repository at `HOME` switches off a `--user` PyYAML

When `HOME` has a `.git` and the project under it does not, the "repository root" is `HOME`, so
`~/.local` counts as inside the repository. The same happens when run from `HOME` itself.

```bash
(H=$(mktemp -d) && mkdir -p $H/.local/lib/python3.14/site-packages $H/notes && cp -r /usr/lib/python3.14/site-packages/yaml $H/.local/lib/python3.14/site-packages/ && git -C $H init -q && cd $H/notes && printf 'access:\n  tracker: read-only\n' >skills-config.yaml && HOME=$H PATH=$S/bare/bin:/usr/bin:/bin bash --noprofile --norc -c "source $R/shared/resources/resolve-platform.sh && echo \$ACCESS_TRACKER" 2>&1 | head -1)
```

Output: halt, "needs python3 with pyyaml". v0.76.4: `read-only`. A project that is its own
repository is not affected.

### L4. A relative redirect plus a package config gives `manual`

`nestedConfigDir` resolves a relative `SKILLS_CONFIG_FILE` against the package too.

```bash
(cd "$(mktemp -d)" && git init -q && mkdir ci pkg && printf 'tracker: jira\n' >ci/s.yaml && printf 'tracker: jira\n' >pkg/skills-config.yaml && top=$PWD && cd pkg && SKILLS_CONFIG_FILE=ci/s.yaml "$NODE" -e "console.log(require('$R/shared/resources/defer-mutation.js').resolveAccessTracker(process.env,{cwd:'$top'}))" 2>/dev/null)
```

Output: `manual`. v0.76.4: `full`.

### L5. A Latin-1 config loses `tracker: jira`

The reader now always decodes UTF-8. A config saved in the locale's encoding, with an accented
comment and no `access`, no longer parses, so identity falls back to detection.

```bash
(cd "$(mktemp -d)" && git init -q && printf '# caf\351 board\ntracker: jira\n' >skills-config.yaml && env -u JIRA_URL LOCPATH=$S/loc LANG=en_US.iso88591 bash --noprofile --norc -c "source $R/shared/resources/resolve-platform.sh 2>/dev/null; echo \$TRACKER")
```

Output: `github`. v0.76.4: `jira`.

### L6. Without PyYAML, configs that never mention `access` halt

An unquoted Windows path ending in a backslash counts as a line join, and `Aces` reads as a
misspelt `access`. Both messages say the file "mentions access".

```bash
(cd "$(mktemp -d)" && git init -q && printf 'tracker: jira\nobservations:\n  workspace: C:\\Users\\me\\\n' >skills-config.yaml && PATH=$S/noyaml/bin:/usr/bin:/bin bash --noprofile --norc -c "source $R/shared/resources/resolve-platform.sh && echo \$ACCESS_TRACKER" 2>&1 | head -1)
```

```bash
(cd "$(mktemp -d)" && git init -q && printf 'tracker: jira\nproject:\n  name: Aces\n' >skills-config.yaml && PATH=$S/noyaml/bin:/usr/bin:/bin bash --noprofile --norc -c "source $R/shared/resources/resolve-platform.sh && echo \$ACCESS_TRACKER" 2>&1 | head -1)
```

Both halt. v0.76.4: `full`.

## Review 1's findings, re-run

| Finding | Now |
| --- | --- |
| M1 | Fixed for a config below the root |
| M2 | Fixed for its shapes. Variant: L2 |
| M3 | Fixed for `access`. Variant: L1. The fix caused M1 |
| M4, L4, L5, L6 | Fixed for the shapes and close variants run |
| M5 | Fixed in the shell, **not in JavaScript** (M2) |
| L1, L2 | Held, including `HOME=<repository>` and a leading `.` in `PATH`. Variant of L1's class: M3 |
| L3 | Fixed for an escaped backslash. Variant: L6 |
| L7 | Accepted, not re-counted |
| L8 to L11 | Fixed |
| L12 | Documented; behaviour unchanged |

## Limits

- The probe engine (`security-probe.mjs`) was not used, so there is no run record or machine block.
- Environment: bash 5.3, zsh 5.9, Python 3.14.10, PyYAML 6.0.4, gawk 5.4.1.
- Not tested: macOS, mawk, BusyBox awk, Windows, Python before 3.11, other PyYAML versions.
- No real tracker was written to; `gh` was the fake, and no Jira call was made.
- The Jira HTTP gate and the PreCompact hook were not run. The repository's test suites were not run.
