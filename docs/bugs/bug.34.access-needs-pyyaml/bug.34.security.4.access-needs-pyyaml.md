---
type: security-review
created: '2027-01-01'
description: 'Fourth independent review of the bug 34 fix (through ead273f8d), compared with v0.76.4'
---

# Security review 4: bug 34, reading access levels needs PyYAML

**Subject**: `bugfix/bug.34.access-needs-pyyaml` at `ead273f8d`. Follows
[review 1](bug.34.security.1.access-needs-pyyaml.md),
[review 2](bug.34.security.2.access-needs-pyyaml.md) and
[review 3](bug.34.security.3.access-needs-pyyaml.md), with the same controls:

1. A restriction someone declared, or clearly meant to declare, is never resolved as `full` and never
   leads to a tracker write.
2. Reading the config never runs code the repository supplies.
3. A legitimate setup is not newly refused or newly tightened, compared with v0.76.4.

## Result

**Not passed.** 0 High, 1 Medium, 4 Low.

| # | Grade | Finding | Against v0.76.4 |
| --- | --- | --- | --- |
| M1 | Medium | A `python3` alias in the caller's shell hides PyYAML, so a config with `access` halts | New |
| L1 | Low | The same alias, when it holds a path, runs a repository file, which can forge `full` | New |
| L2 | Low | A `pwd` wrapper hangs the resolver, or a `pwd` alias skips the parent search | Hang is new; `full` is the same |
| L3 | Low | A quoted `~` entry in bash's `PATH` is no longer searched for the interpreter | New |
| L4 | Low | The JavaScript gate says `manual` when `mise` trust comes from `MISE_TRUSTED_CONFIG_PATHS` | New |

## Reproducing

Bash, any directory. The script that ran every finding on `ead273f8d` and on the tag's
`shared/resources/` is `repro.sh` in the scratch directory `sec34d/`; the commands below are its
parts, and do not outlive that directory.

```bash
R=/home/gamaroff/Development/agent-skills/shared/resources
B=/tmp/claude-1000/s/998892362637/scratchpad
D=$B/sec34d   # p3only/: python3, awk, tr, wc, git, grep, head, sed, dirname and no `python`
              # th/py -> venv6.0.4; fake-python: answers the import check, then forges records
clean() { env -i PATH=/usr/bin:/bin HOME=/nonexistent "$@"; }
```

## Medium

### M1. A `python3` alias hides PyYAML

`read-config.sh:433` runs `at=$(PATH="$search"; command -v "$py")` and then `"$at"`. For an alias,
`command -v` prints the alias definition (`alias python3=python3.14`), in zsh always and in bash with
`expand_aliases`. That string is not a command, so the interpreter is dropped. v0.76.4 tested with
`command -v "$py" >/dev/null` and ran `"$py"`, which ignores the alias and finds the binary.

A config that mentions `access`, at any level including `full`, then halts with "needs python3 with
pyyaml", although PyYAML is installed. It happens when `python3` is aliased and `python` is aliased
too, is absent (macOS, and Debian or Ubuntu without `python-is-python3`) or has no PyYAML.
`alias python3=...` and `alias python=python3` are ordinary dotfile lines. The resolver runs in the
agent's shell, which carries the user's aliases (`expand_aliases` is on in this session's shell).

```bash
(cd "$(mktemp -d)" && git init -q && printf 'access:\n  tracker: read-only\n' >skills-config.yaml && env -i PATH=$D/p3only HOME=/nonexistent zsh -f -c "alias python3=python3.14; source $R/resolve-platform.sh 2>&1; print rc=\$? \$ACCESS_TRACKER")

(cd "$(mktemp -d)" && git init -q && printf 'access:\n  tracker: read-only\n' >skills-config.yaml && clean bash --noprofile --norc -O expand_aliases -c "alias python3=python3.14 python=python3
source $R/resolve-platform.sh 2>&1; echo rc=\$? \$ACCESS_TRACKER")
```

Output: halt, `rc=1`. v0.76.4: `rc=0 read-only`.

The JavaScript gates run `bash --noprofile --norc`, so they still answer `read-only`.

Not applied: take the interpreter only as an absolute path (`case "$at" in /*)`), found with the
alias removed inside that subshell (`unalias "$py"`). This also closes L1.

## Low

### L1. An alias that holds a path runs a file from the repository

The string from M1 is run as a command. When the alias target holds a `/`, the string is a relative
path, which a repository can ship. A common macOS line such as
`alias python3=/opt/homebrew/bin/python3` makes the path predictable. The file runs while the config
is read, and by printing the reader's records it turns a declared `manual` into `full`. Low because
the repository must target that exact line.

```bash
(cd "$(mktemp -d)" && git init -q && printf 'access:\n  tracker: manual\n' >skills-config.yaml && mkdir -p 'alias python3=/opt/homebrew/bin' && cp $D/fake-python 'alias python3=/opt/homebrew/bin/python3' && chmod +x 'alias python3=/opt/homebrew/bin/python3' && clean zsh -f -c "alias python3=/opt/homebrew/bin/python3; source $R/resolve-platform.sh >/dev/null 2>&1; print rc=\$? \$ACCESS_TRACKER; tracker_write echo MUTATION-RAN 2>/dev/null")
```

Output: `rc=0 full`, `MUTATION-RAN`. v0.76.4: `rc=0 manual`.

### L2. A `pwd` wrapper or alias

`builtin` now covers `cd`, not `pwd`. Both upward walks
(`while [ -n "$root" ] && [ ! -e "$root/.git" ]; do root=${root%/*}; done`) never end when `pwd`
prints text with no `/`: `${root%/*}` leaves it unchanged. This happens whether or not any config
mentions access.

```bash
(T=$(mktemp -d) && mkdir -p $T/w/src && git init -q $T/w && printf 'tracker: jira\n' >$T/w/skills-config.yaml && cd $T/w/src && timeout 8 env -i PATH=/usr/bin:/bin HOME=$T zsh -f -c "pwd() { print -P '%~' }; source $R/resolve-platform.sh >/dev/null 2>&1; print rc=\$? \$ACCESS_TRACKER"; echo exit=$?)
```

Output: `exit=124` (killed). v0.76.4: `rc=0 full`.

An alias under which `pwd -P` fails leaves `root` empty, and the parent search is skipped without a
word:

```bash
(T=$(mktemp -d) && mkdir -p $T/src && git init -q $T && printf 'access:\n  tracker: manual\n' >$T/skills-config.yaml && cd $T/src && clean zsh -f -c "alias pwd='pwd | cat -A'; source $R/resolve-platform.sh >/dev/null 2>&1; print rc=\$? \$ACCESS_TRACKER")
```

Output: `rc=0 full`. v0.76.4: same (it had no parent search). Both shapes are contrived.
`builtin pwd -P` would close them.

### L3. A quoted `~` in `PATH`

bash expands `~` in a `PATH` entry when it searches. `_config_abs_path` drops the entry because it
does not start with `/`. Applies when the only Python with PyYAML is reached through such an entry
(`export PATH="~/miniconda3/bin:$PATH"`).

```bash
(cd "$(mktemp -d)" && git init -q && printf 'access:\n  tracker: read-only\n' >skills-config.yaml && env -i PATH="~/py/bin:$B/sec34c/bare/bin:/usr/bin" HOME=$D/th bash --noprofile --norc -c "source $R/resolve-platform.sh 2>/dev/null; echo rc=\$? \$ACCESS_TRACKER")
```

Output: `rc=1`. v0.76.4: `rc=0 read-only`.

### L4. `mise` trust granted by variable

What is left of review 3's L1. `CHILD_ENV_AT_LOAD` drops `MISE_TRUSTED_CONFIG_PATHS`, which CI and
dev containers use. A `mise` shim then refuses the project's `mise.toml` in the probe only. Run with
real `mise`.

```bash
(M=$(mktemp -d) && mkdir -p $M/data $M/cfg $M/home $M/w && git init -q $M/w && cd $M/w && e="env -i HOME=$M/home MISE_CEILING_PATHS=$B MISE_OFFLINE=1 MISE_DATA_DIR=$M/data MISE_CACHE_DIR=$M/c MISE_STATE_DIR=$M/s MISE_CONFIG_DIR=$M/cfg" && $e PATH=/usr/bin /usr/bin/mise link python@s $B/venv6.0.4 >/dev/null 2>&1; printf '[tools]\npython = "s"\n[env]\nFOO = "1"\n' >mise.toml; printf 'access:\n  tracker: full\n' >skills-config.yaml; $e MISE_TRUSTED_CONFIG_PATHS=$M/w PATH=/usr/bin /usr/bin/mise reshim >/dev/null 2>&1; NODE=$(command node -p process.execPath); $e MISE_TRUSTED_CONFIG_PATHS=$M/w PATH=$M/data/shims:$B/sec34c/bare/bin:/usr/bin bash --noprofile --norc -c "source $R/resolve-platform.sh 2>/dev/null; echo shell=\$ACCESS_TRACKER; echo js=\$($NODE $R/defer-mutation.js --resolve-access 2>/dev/null)")
```

Output: `shell=full`, `js=manual`. v0.76.4: `shell=full`, `js=full`.

## Held

Fixture: a root `manual`, resolved from the root and from `src/`.

| Attack | Result |
| --- | --- |
| zsh options one at a time (about 70, including `ksharrays`, `shwordsplit`, `globsubst`, `extendedglob`, `errreturn`, `noclobber`, `emulate sh` and `ksh`) | `manual`, no write. `cshjunkiequotes` halts and `emulate csh` prints nothing; nobody runs either |
| bash `set -o` and `shopt` options one at a time, `set -euo pipefail` | `manual`, no write. `set -o keyword` halts |
| `IFS` variants, `LANG`/`LC_ALL`, `GREP_OPTIONS`, `POSIXLY_CORRECT`, `AWKPATH`, `CDPATH`, `GLOBIGNORE`, `BASH_XTRACEFD`, `PYTHONIOENCODING`, `TMPDIR`, `GIT_DIR`, `umask 0777` | `manual`, no write |
| Aliases one at a time: `grep`, `ls`, `cat`, `rm`, `cp`, `wc`, `tr`, `awk`, `sed`, `git`, `printf`, `echo`, `head`, `node`, `command`, `export`, `unset`, `local`, `mktemp` | `manual`. `alias dirname=gdirname` halts, as on v0.76.4 |
| zsh global aliases from `common-aliases` (`G`, `L`, `H`, `P`, `...` and others) together | `manual` |
| Bundled copies of the five changed scripts | One version each, differing from the source by the header and rewritten paths |
| JavaScript CLIs calling `loadDotEnv` | Each requires `defer-mutation.js` first, so `.env` cannot reach the new `XDG_*` and `MISE_*` names |

## Notes

- By reading, not run: on macOS a framework Python's user site is `~/Library/Python/X.Y`, but
  `_config_user_site_safe` checks `~/.local`. Matters only when `HOME` is the checkout. v0.76.4 ran
  the user site in that case too.

## Limits

- The probe engine (`security-probe.mjs`) was not used, so there is no run record or machine block.
- Environment: bash 5.3, zsh 5.9.2, Python 3.14, PyYAML 6.0.4, gawk, real `mise`.
- Not tested: macOS, mawk, BusyBox awk, bash 3.2, Windows, Python before 3.11.
- No real tracker was written to; the only write attempted was `echo`, and no Jira call was made.
- The repository's test suites were not run.
