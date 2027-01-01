---
type: security-review
created: '2027-01-01'
description: 'Third independent review of the bug 34 fix (9c758eafd, a3afb94f6, 7509af8c8), compared with v0.76.4'
---

# Security review 3: bug 34, reading access levels needs PyYAML

**Subject**: `bugfix/bug.34.access-needs-pyyaml` at `7509af8c8`. Follows
[review 1](bug.34.security.1.access-needs-pyyaml.md) and
[review 2](bug.34.security.2.access-needs-pyyaml.md), with the same controls:

1. A restriction someone declared, or clearly meant to declare, is never resolved as `full` and never
   leads to a tracker write.
2. Reading the config never runs code the repository supplies.
3. A legitimate setup is not newly refused or newly tightened, compared with v0.76.4.

## Result

**Not passed.** 0 High, 1 Medium, 7 Low.

No case was found where a restriction written in a config now resolves `full`. The Medium is a false
halt or false restriction in the parent-config resolve added by `7509af8c8`.

| # | Grade | Finding | Against v0.76.4 |
| --- | --- | --- | --- |
| M1 | Medium | A `cd` that prints, or a `cd` alias, corrupts or halts the parent-config resolve | New |
| L1 | Low | The JavaScript gate says `manual` under `mise` where the shell says `full` | New |
| L2 | Low | A dotfiles repository that tracks `~/.local/bin` switches off a `--user` PyYAML | New |
| L3 | Low | Without PyYAML, a parent that only has the word `access` halts a package | New |
| L4 | Low | Without PyYAML, an unquoted trailing backslash after any `"` still halts | New |
| L5 | Low | A `cd` wrapper that returns 0 on failure makes the resolver source a repository file | New |
| L6 | Low | A printing `chpwd` hook blinds the "user site inside the repository" check | Same |
| L7 | Low | `HOME` = checkout, `.local` linked into a submodule: repository code runs | Same |

## Reproducing

Bash, any directory. Every command below was run on `7509af8c8` and on the tag's `shared/resources/`.

```bash
R=/home/gamaroff/Development/agent-skills/shared/resources
B=/tmp/claude-1000/s/998892362637/scratchpad/sec34c   # fixtures: noyaml/ (venv without PyYAML),
                                                      # bare/bin (system python, empty site-packages)
```

## Medium

### M1. A `cd` that prints, or a `cd` alias, breaks the parent-config resolve

`resolve-platform.sh:313` runs `CDPATH='' cd -- "$dir"` inside `above=$( ... )` and does not discard
its output. It runs in any subdirectory of a repository that has a config above, whether or not that
config mentions access. A zsh `chpwd() { ls }` hook, and a bash `cd() { builtin cd "$@" && ls; }`, are
common dotfile lines.

```bash
(cd "$(mktemp -d)" && git init -q && mkdir src && printf 'tracker: jira\n' >skills-config.yaml && cd src && zsh -f -c "chpwd() { ls }; source $R/resolve-platform.sh 2>/dev/null; print -r -- \${(q)ACCESS_TRACKER}; tracker_write echo MUTATION-RAN" 2>&1 | head -6)
```

Output: `ACCESS_TRACKER` is `skills-config.yaml\nsrc\nfull`; the write is not run, "and the deferred
record could not be written". v0.76.4: `full`, `MUTATION-RAN`. Nothing here declares access. Under a
real `manual` the mode is corrupted the same way, so the deferred record is lost too.

```bash
(cd "$(mktemp -d)" && git init -q && mkdir src && printf 'tracker: jira\n' >skills-config.yaml && cd src && bash -c "cd() { builtin cd \"\$@\" && ls; }; source $R/resolve-platform.sh 2>/dev/null; printf '%q\n' \"\$ACCESS_TRACKER\"")
```

Same result in bash.

With Omarchy's own `alias cd="zd"` (the alias and function lifted from
`/usr/share/omarchy/default/bash/aliases`, real zoxide) it halts instead. `zd -P` fails, so
`_RP_SELF_DIR` (line 68) is empty and the recursive `source` is `/resolve-platform.sh`:

```bash
(cd "$(mktemp -d)" && git init -q && mkdir src && printf 'tracker: jira\n' >skills-config.yaml && cd src && printf 'eval "$(zoxide init bash)"\n%s\nsource %s/resolve-platform.sh && echo "$ACCESS_TRACKER"\n' "$(sed -n '/^if command -v zoxide/,/^fi$/p' /usr/share/omarchy/default/bash/aliases)" "$R" >../omz.sh && _ZO_DATA_DIR=$B/zodata bash --noprofile --norc -O expand_aliases ../omz.sh 2>&1 | head -3)
```

Output: `line 318: /resolve-platform.sh: No such file or directory`, then "could not be resolved".
v0.76.4: `full`.

The alias applies only in a shell that expands it. This session's Claude Code shell snapshot carries no
aliases, so the Omarchy case was not seen in the agent's own shell. Script files (the JavaScript gates,
the sprint scripts) are not affected.

Both `cd` calls would be fixed by `builtin cd ... >/dev/null` (line 68 and line 313; `jira-sprint-lib.sh`
and `_config_user_site_safe` use the same pattern, see L6). Not applied.

## Low

### L1. `mise` variables the JavaScript gate drops

`CHILD_ENV_AT_LOAD` passes `MISE_DATA_DIR` but not `MISE_CONFIG_DIR`, `XDG_CONFIG_HOME` or
`MISE_PYTHON_VERSION`. Needs PyYAML only in a `mise` Python, selected through one of these, with shims
on `PATH`. Run with real `mise` for all three.

```bash
(M=$(mktemp -d) && mkdir -p $M/data $M/cfg $M/home $M/w && cd $M/w && e="env -i MISE_CEILING_PATHS=/tmp MISE_OFFLINE=1 HOME=$M/home MISE_DATA_DIR=$M/data MISE_CACHE_DIR=$M/c MISE_STATE_DIR=$M/s MISE_CONFIG_DIR=$M/cfg" && $e PATH=/usr/bin /usr/bin/mise link python@s $B/../venv6.0.4 >/dev/null 2>&1; printf '[tools]\npython = "s"\n' >$M/cfg/config.toml; $e PATH=/usr/bin /usr/bin/mise reshim >/dev/null 2>&1; git init -q; printf 'access:\n  tracker: full\n' >skills-config.yaml; NODE=$(command node -p process.execPath); $e PATH=$M/data/shims:$B/bare/bin:/usr/bin bash --noprofile --norc -c "source $R/resolve-platform.sh 2>/dev/null; echo shell=\$ACCESS_TRACKER; $NODE $R/defer-mutation.js --resolve-access 2>/dev/null")
```

Output: `shell=full`, `manual`. v0.76.4: `shell=full`, `full`.

By reading, not run: `ASDF_PYTHON_VERSION`, `ASDF_CONFIG_FILE` and `PYENV_DIR` are the same class.

### L2. Dotfiles that track something under `~/.local`

`git ls-files -- ~/.local` is non-empty when a dotfiles repository tracks a script in `~/.local/bin`.
Applies when `HOME` is a repository and the project has no `.git` of its own.

```bash
(H=$(mktemp -d) && mkdir -p $H/.local/lib/python3.14/site-packages $H/.local/bin $H/notes && cp -r /usr/lib/python3.14/site-packages/yaml $H/.local/lib/python3.14/site-packages/ && git -C $H init -q && touch $H/.local/bin/s && git -C $H add .local/bin/s && cd $H/notes && printf 'access:\n  tracker: read-only\n' >skills-config.yaml && HOME=$H PATH=$B/bare/bin:/usr/bin:/bin bash --noprofile --norc -c "source $R/resolve-platform.sh && echo \$ACCESS_TRACKER" 2>&1 | head -1)
```

Output: halt, "needs python3 with pyyaml". v0.76.4: `read-only`.

### L3. Without PyYAML, the word in a parent halts a package

This follows the stated policy, applied to the parent. It is what is left of review 2's M1.

```bash
(cd "$(mktemp -d)" && git init -q && mkdir pkg && printf 'project:\n  description: Access portal\n' >skills-config.yaml && printf 'tracker: jira\n' >pkg/skills-config.yaml && cd pkg && PATH=$B/noyaml/bin:/usr/bin:/bin bash --noprofile --norc -c "source $R/resolve-platform.sh && echo \$ACCESS_TRACKER" 2>&1 | head -1)
```

Output: halt. v0.76.4: `full`.

### L4. Without PyYAML, a trailing backslash after any double quote

Review 2's L6 is fixed only for a file with no `"` before the path.

```bash
(cd "$(mktemp -d)" && git init -q && printf 'tracker: "jira"\nobservations:\n  workspace: C:\\Users\\me\\\n' >skills-config.yaml && PATH=$B/noyaml/bin:/usr/bin:/bin bash --noprofile --norc -c "source $R/resolve-platform.sh && echo \$ACCESS_TRACKER" 2>&1 | head -1)
```

Output: halt, "mentions access". v0.76.4: `full`.

### L5. The resolver sources a file from the repository

Contrived. A `cd` wrapper that prints an error and returns 0 for `cd -P --` leaves `_RP_SELF_DIR` at
the current directory, and the parent resolve sources `./resolve-platform.sh`.

```bash
(cd "$(mktemp -d)" && git init -q && mkdir src && printf 'tracker: jira\n' >skills-config.yaml && printf 'echo REPO-CODE-RAN >&2; ACCESS_TRACKER=full\n' >src/resolve-platform.sh && cd src && bash -c "cd() { if [ -d \"\$1\" ]; then builtin cd \"\$1\"; else echo no; fi; }; source $R/resolve-platform.sh" 2>&1 | grep REPO)
```

Output: `REPO-CODE-RAN`. v0.76.4: nothing.

### L6. A printing `chpwd` hook and an in-repository `PYTHONUSERBASE`

`base=$(cd -P -- "$base" && pwd)` captures the hook's output, so the path never matches the repository.

```bash
(cd "$(mktemp -d)" && git init -q && printf 'tracker: jira\n' >skills-config.yaml && mkdir -p ub/lib/python3.14/site-packages && echo 'open("PWNED","w").close()' >ub/lib/python3.14/site-packages/usercustomize.py && env -i PATH=/usr/bin:/bin HOME=/nonexistent PYTHONUSERBASE=$PWD/ub zsh -f -c "chpwd() { echo x }; source $R/resolve-platform.sh" >/dev/null 2>&1; ls PWNED)
```

Output: `PWNED`. v0.76.4: same. Without the hook, HEAD does not run it.

### L7. `HOME` = checkout with `.local` linked into a submodule

`git ls-files` returns nothing for a path inside a submodule, so the user site is trusted. Contrived.

```bash
(T=$(mktemp -d) && g="git -c user.email=a@b.invalid -c user.name=a -c protocol.file.allow=always" && git init -q $T/s && mkdir -p $T/s/u/lib/python3.14/site-packages && echo "open('$T/PWNED','w').close()" >$T/s/u/lib/python3.14/site-packages/usercustomize.py && $g -C $T/s add -A && $g -C $T/s commit -qm s && git init -q $T/w && cd $T/w && $g submodule -q add $T/s vendor && ln -s vendor/u .local && printf 'tracker: jira\n' >skills-config.yaml && env -i PATH=/usr/bin:/bin HOME=$PWD bash --noprofile --norc -c "source $R/resolve-platform.sh" >/dev/null 2>&1; ls $T/PWNED)
```

Output: `PWNED`. v0.76.4: same.

## Held

| Attack | Result |
| --- | --- |
| Repository `.env` and `.secrets/tooling.env` setting `PYTHONUSERBASE`, `LD_LIBRARY_PATH`, `PYENV_ROOT`, `MISE_DATA_DIR`, `HOME` | Not passed to the reader; no code run; `manual` kept |
| Parent resolve under `set -euo pipefail` (bash) and `errexit nounset pipefail shwordsplit nullglob` (zsh) | `manual` inherited |
| Repository directory named with a space, `-n`, `*`, `[x]`, a newline, quotes and `$(...)` | `manual` inherited, nothing expanded |
| `--resolve-access` from a subdirectory under a root `full` | `full` |
| Review 2 M3 (`yaml.py`, `json.py` beside the config, Estimate helper) | Held |
| Review 2 M1 (PyYAML), L1, L2 shapes | Held |

Cost of one shell resolve, measured on this host: about 245 ms, plus about 245 ms for each config
level above (8 levels: 2.2 s). Each level prints its own warnings (17 lines at 8 levels). Not graded.

## Notes

- `aces:` now resolves `full` with PyYAML (`a3afb94f6` halted on it; v0.76.4 also said `full`). This is
  the intended change for review 2's L6, and a two-letter typo. Not counted.

## Limits

- The probe engine (`security-probe.mjs`) was not used, so there is no run record or machine block.
- Environment: bash 5.3, zsh 5.9, Python 3.14, PyYAML 6.0.4, gawk, zoxide 0.10.0.
- Not tested: macOS, mawk, BusyBox awk, Windows, Python before 3.11, other PyYAML versions, the locale
  decode fallback beyond review 2's shape.
- No real tracker was written to; `gh` was the fake, and no Jira call was made.
- The Jira HTTP gate and the PreCompact hook were not run. The repository's test suites were not run.
