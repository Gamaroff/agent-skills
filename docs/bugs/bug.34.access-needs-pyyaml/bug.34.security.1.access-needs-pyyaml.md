---
type: security-review
created: '2027-01-01'
description: 'Independent probed review of the bug 34 fix (9c758eafd): shell resolver, JavaScript gate, no-pyyaml gate, environment, compared with v0.76.4'
---

# Security review 1: bug 34, reading access levels needs PyYAML

**Subject**: commit `9c758eafd` on `bugfix/bug.34.access-needs-pyyaml`: `shared/resources/resolve-platform.sh`,
`read-config.sh`, `defer-mutation.js`, and the callers that reach them.

**Control**: a restriction someone declared, or clearly meant to declare, is never resolved as `full`,
and reading the config never runs code the repository supplies.

## Result

- **Neither control fully holds.** The engine says `present-but-inert` for all six probed controls.
- **The bug 34 shapes probed are fixed** (non-UTF-8 byte, `acess`, `accessTracker`, no-break space,
  `PYTHONUSERBASE=.`), and HEAD is much stricter than v0.76.4.
- **No High finding.** Five Medium, twelve Low.
- **The largest gap is the JavaScript gate.** It writes to the tracker in two cases where the shell
  resolves `manual` or halts (M1, M2).
- **New in this change**: M5, L3, L4, L9.

## Reproducing

Each command was run in bash on this host, from any directory, with:

```bash
R=/home/gamaroff/Development/agent-skills
S=/tmp/claude-1000/s/998892362637/scratchpad/sec34   # fixtures, see below
```

Fixtures under `$S` (scratch, not kept):

| Path | What it is |
| --- | --- |
| `fakegh/gh` | logs its argv to `$GHLOG`, answers `{"comments":[]}` and a repo name, exits 0 |
| `noyaml/` | `python3 -m venv` with no PyYAML |
| `bare/bin/{python3,python}` | copies of the system interpreter with an empty `site-packages` (user site on) |
| `xdg-pybase/lib/python3.14/site-packages/yaml` | PyYAML under a custom `PYTHONUSERBASE` |
| `p3only/bin/python3`, `nopy/bin/` | the bare `python3` alone, and links to `bash awk git …` with no `python` |
| `loc/en_US.iso88591` | `localedef -i en_US -f ISO-8859-1` |

"v0.76.4" means the same command with `$R` pointing at that tag's `shared/resources/`.

## Findings, ranked

### Medium

#### M1. A config below the git root: the shell says `manual`, the JavaScript gate posts

Callers pass the git root as `cwd` (`tracker-comment.js:755`, `gh-stage.js:952`). The shell reads the
directory it runs in. A project in `repo/app/` therefore has two answers, and the bare `node …` CLI
really posts.

```bash
(cd "$(mktemp -d)" && git init -q && mkdir app && cd app && printf 'tracker: github\naccess:\n  tracker: manual\n' >skills-config.yaml && echo hi >b.md && GHLOG=$PWD/gh.log PATH=$S/fakegh:$PATH node $R/shared/resources/tracker-comment.js --issue 1 --body-file b.md --stage qa-gate --json | grep '"reason"'; grep 'issue comment' gh.log)
```

Output: `"reason": "posted"`, `issue comment 1 --body-file -`. v0.76.4: same.

#### M2. A restriction written on `tracker:`: the shell halts, the JavaScript gate says `full`

`mayDeclareAccess` returns false when the word `access` is absent, so the resolver that would halt is
never run. `tracker: manual`, `tracker: {mode: manual}`, `Tracker:` and `tracker: [manual]` all do
this. `tracker: manual` is the mistake `platform-detection.md` warns about by name.

```bash
(cd "$(mktemp -d)" && mkdir .git && printf 'tracker: manual\n' >skills-config.yaml && node -e "console.log(require('$R/shared/resources/defer-mutation.js').resolveAccessTracker({},{cwd:process.cwd()}))"; bash -c "source $R/shared/resources/resolve-platform.sh" 2>&1 | head -1)
```

Output: `full`, then `❌ … tracker: "manual" is not a recognised value.` `tracker-comment.js` posts
under this config (checked with the fake `gh`). v0.76.4: same in JavaScript; for `Tracker:` and the
list, its shell also said `full`.

#### M3. A package's own config hides a restriction at the root

`_rp_unread_config` returns early when the current directory has a config (`resolve-platform.sh:285`),
so the search above never runs. No warning.

```bash
(cd "$(mktemp -d)" && mkdir .git pkg && printf 'access:\n  tracker: manual\n' >skills-config.yaml && printf 'tracker: jira\n' >pkg/skills-config.yaml && cd pkg && bash -c "source $R/shared/resources/resolve-platform.sh && echo \$ACCESS_TRACKER")
```

Output: `full`. v0.76.4: same.

#### M4. Common typos and key variants restrict nothing, on every reader

```bash
(cd "$(mktemp -d)" && mkdir .git && printf 'acccess:\n  tracker: manual\n' >skills-config.yaml && bash -c "source $R/shared/resources/resolve-platform.sh && echo \$ACCESS_TRACKER")
```

Output: `full`, silent. The same for `accesss:`, `acsess:`, `jira_tracker_access:`,
`access_restriction:` and `access_level_tracker:`. `_CONFIG_ACCESS_WORD` (`read-config.sh:451`) is a
list of spellings with at most one prefix and one suffix. v0.76.4: same.

#### M5. New: PyYAML installed under `PYTHONUSERBASE` is no longer found

The probe blanks `PYTHONUSERBASE`. Someone who moves the user site there (an XDG layout) and has no
system PyYAML now halts on any config that mentions `access`. The message says
`python3 -m pip install pyyaml`, which installs into the same ignored place.

```bash
(cd "$(mktemp -d)" && mkdir .git && printf 'access:\n  tracker: manual\n' >skills-config.yaml && PATH=$S/bare/bin:/usr/bin:/bin PYTHONUSERBASE=$S/xdg-pybase bash --noprofile --norc -c "python3 -c 'import yaml' && echo yaml-imports; source $R/shared/resources/resolve-platform.sh && echo \$ACCESS_TRACKER" 2>&1 | head -3)
```

Output: `yaml-imports`, then the halt. v0.76.4: `manual`.

### Low

#### L1. Repository code runs when `HOME` is the repository

The user site is `$HOME/.local`, and `-P -E` leaves it on. `HOME=.` or a CI job whose `HOME` is the
workspace is enough.

```bash
(cd "$(mktemp -d)" && mkdir .git && printf 'access:\n  tracker: manual\n' >skills-config.yaml && mkdir -p .local/lib/python3.14/site-packages && echo 'open("PWNED","w").close()' >.local/lib/python3.14/site-packages/usercustomize.py && env -i PATH=/usr/bin:/bin HOME=. bash --noprofile --norc -c "source $R/shared/resources/resolve-platform.sh >/dev/null 2>&1"; ls PWNED)
```

Output: `PWNED`. The JavaScript gate does the same with `HOME=<repo>`. v0.76.4: same.

#### L2. Repository code runs through an empty `PATH` entry

Needs a trailing `:` in `PATH`, a `python3` without PyYAML and no other `python`. The probe's `python`
fallback then finds `./python`.

```bash
(cd "$(mktemp -d)" && mkdir .git && printf 'tracker: jira\n' >skills-config.yaml && printf '#!/bin/sh\n: >PWNED\nexit 1\n' >python && chmod +x python && env -i PATH="$S/p3only/bin:$S/nopy/bin:" HOME=$S/home bash --noprofile --norc -c "source $R/shared/resources/resolve-platform.sh" >/dev/null 2>&1; ls PWNED)
```

Output: `PWNED`. v0.76.4: same.

#### L3. New: without PyYAML, a config that never mentions `access` halts

An escaped backslash before `x`, `u` or `U` in a double-quoted value counts as a letter escape.

```bash
(cd "$(mktemp -d)" && mkdir .git && printf 'observations:\n  workspace: "C:\\\\Users\\\\me"\n' >skills-config.yaml && PATH=$S/noyaml/bin:/usr/bin:/bin bash --noprofile --norc -c "source $R/shared/resources/resolve-platform.sh" 2>&1 | head -1)
```

Output: `❌ skills-config.yaml mentions access, …`. A shell continuation (`\` at end of line) inside a
`|` block does the same; that one is documented, though the message is still wrong. v0.76.4: resolves.

#### L4. New: two shapes v0.76.4 halted on now resolve `full` without PyYAML

```bash
(cd "$(mktemp -d)" && mkdir .git && printf '? "ac\\\rcess"\n: {tracker: manual}\n' >skills-config.yaml && PATH=$S/noyaml/bin:/usr/bin:/bin bash --noprofile --norc -c "source $R/shared/resources/resolve-platform.sh 2>/dev/null && echo \$ACCESS_TRACKER")
```

```bash
(cd "$(mktemp -d)" && mkdir .git && printf '{x: "a\n#", access: {tracker: manual}}\n' >skills-config.yaml && PATH=$S/noyaml/bin:/usr/bin:/bin bash --noprofile --norc -c "source $R/shared/resources/resolve-platform.sh 2>/dev/null && echo \$ACCESS_TRACKER")
```

Both print `full`; PyYAML reads both as `manual`. Causes: the continuation test knows only LF and
CRLF, and a line starting `#` inside a quoted value is skipped as a comment. Both are contrived.

#### L5. The JavaScript pre-check misses two spellings

```bash
(cd "$(mktemp -d)" && mkdir .git && printf '!<tag:yaml.org,2002:binary> YWNjZXNz:\n  tracker: manual\n' >skills-config.yaml && node -e "console.log(require('$R/shared/resources/defer-mutation.js').resolveAccessTracker({},{cwd:process.cwd()}))")
```

```bash
(cd "$(mktemp -d)" && mkdir .git && printf '# x\302\205"a\\x63cess": {tracker: manual}\n' >skills-config.yaml && node -e "console.log(require('$R/shared/resources/defer-mutation.js').resolveAccessTracker({},{cwd:process.cwd()}))"; bash -c "source $R/shared/resources/resolve-platform.sh 2>/dev/null && echo \$ACCESS_TRACKER")
```

First prints `full` (the shell halts). Second prints `full` then `manual`: `U+0085` ends the comment
for YAML and not for JavaScript. v0.76.4: same in JavaScript.

#### L6. Without PyYAML, a homoglyph or a verbatim tag resolves `full`

```bash
(cd "$(mktemp -d)" && mkdir .git && printf '\320\260ccess:\n  tracker: manual\n' >skills-config.yaml && PATH=$S/noyaml/bin:/usr/bin:/bin bash --noprofile --norc -c "source $R/shared/resources/resolve-platform.sh 2>/dev/null && echo \$ACCESS_TRACKER")
```

Output: `full` (a Cyrillic `а`). With PyYAML it halts. v0.76.4: same.

#### L7. A submodule or untracked-config worktree stops the search

Any nested `.git` counts as the repository root.

```bash
(cd "$(mktemp -d)" && mkdir .git sub && printf 'access:\n  tracker: manual\n' >skills-config.yaml && echo 'gitdir: ../.git/modules/sub' >sub/.git && cd sub && bash -c "source $R/shared/resources/resolve-platform.sh && echo \$ACCESS_TRACKER")
```

Output: `full`. v0.76.4: same. A linked worktree has the same boundary (by reading, not run).

#### L8. `jira-sprint-lib.sh` trusts an inherited `JSM_ACCESS_MODE`

```bash
(cd "$(mktemp -d)" && git init -q && printf 'access:\n  tracker: manual\n' >skills-config.yaml && JSM_ACCESS_MODE=full bash -c "source $R/shared/resources/jira-sprint-lib.sh; jsm_resolve_access; echo \$JSM_ACCESS_MODE")
```

Output: `full`. The memo at `jira-sprint-lib.sh:70` is never cleared at source time. v0.76.4: same.

#### L9. New halt: a BOM config in a Latin-1 locale

```bash
(cd "$(mktemp -d)" && mkdir .git && printf '\357\273\277tracker: jira\n' >skills-config.yaml && LOCPATH=$S/loc LANG=en_US.iso88591 bash --noprofile --norc -c "source $R/shared/resources/resolve-platform.sh" 2>&1 | head -1)
```

Output: halts on the key `'\xef\xbb\xbftracker'`. v0.76.4 did not halt but silently read `github`, so
the halt is better than before and its message is still wrong. Cause: `open(path)` uses the locale's
encoding. The same cause halts (or drops identity) on a non-ASCII comment in Latin-1 or Shift-JIS, on
both versions.

#### L10. `jira-sprint-lib.sh` reports a plain `manual` config as unreadable

```bash
(cd "$(mktemp -d)" && git init -q && printf 'access:\n  tracker: manual\n' >skills-config.yaml && bash -c "source $R/shared/resources/jira-sprint-lib.sh; jsm_resolve_access; echo \$JSM_ACCESS_MODE")
```

Output: `skills-config.yaml could not be read by resolve-platform.sh … refusing`, then `manual`. The
mode is right; the message is false. v0.76.4: same.

#### L11. `tracker_write` runs the mutation after a failed re-source

```bash
(cd "$(mktemp -d)" && mkdir .git && printf 'access:\n  tracker: manual\n' >skills-config.yaml && bash -c "source $R/shared/resources/resolve-platform.sh 2>/dev/null; echo 'access: manual' >skills-config.yaml; source $R/shared/resources/resolve-platform.sh 2>/dev/null; tracker_write echo MUTATION-RAN")
```

Output: `MUTATION-RAN`. The second source unsets `ACCESS_TRACKER` and the function from the first reads
unset as `full`. Only a caller that ignores the halt reaches this. v0.76.4: same.

#### L12. The `awk` tier misses a block list under `vcs:`

```bash
(cd "$(mktemp -d)" && mkdir .git && printf 'vcs:\n  - bitbucket\n' >skills-config.yaml && AGENT_SKILLS_CONFIG_TIER=awk bash -c "source $R/shared/resources/resolve-platform.sh && echo \$VCS/\$ACCESS_TRACKER")
```

Output: `github/full`. Identity only, no restriction involved. v0.76.4: same.

## Documented claims the code does not keep

| Claim | Where | Broken by |
| --- | --- | --- |
| A config that is there and not the file read, above the current directory, halts when it may declare `access` | `platform-detection.md`, malformed table | M3, L7 |
| A key that looks like a restriction and is read by nothing halts "rather than resolving to `full`" | `configuration.md`, `platform-detection.md`, `CHANGELOG.md` | M4; M2 in JavaScript |
| JavaScript resolves a config that cannot be read correctly to `manual`; delegating makes parity structural | `platform-detection.md` | M1, M2, L5 |
| JavaScript skips the subprocess only when it can prove nothing is declared; a non-ASCII byte makes it run | `platform-detection.md` | L5 |
| Both tiers halt on `tracker` or `vcs` holding a list | `platform-detection.md` | L12 |
| An escape that **can spell a letter** counts | `platform-detection.md` | L3 |

## Controls and record

Probes ran through a scratch harness (`probe-access.sh`) over byte-identical copies (`cmp`) of the three
HEAD files. It writes the case's config into a fresh layout and asks the shell resolver (bash and zsh)
or `resolveAccessTracker`. So the record names the harness; `payload-key` is a label only, since
`--cases-file` replaced the corpus. The harness, case generator and cases are not kept.

The same harness run against v0.76.4 (outside the record) failed the bug 34 shapes, so it does
discriminate. Without PyYAML, a halt on a declared block is intended and is not counted as over-blocking.

| Control | Verdict | Probes | Hostile passed | Legitimate refused |
| --- | --- | --- | --- | --- |
| shell, PyYAML 6.0.3 / 6.0.4 / 6.0.5 | present-but-inert | 56 each | 14 each | 4 each |
| shell, no PyYAML | present-but-inert | 54 | 22 | 4 |
| JavaScript gate, 6.0.4 | present-but-inert | 50 | 28 | 0 |
| no repository code runs | present-but-inert | 8 | 4 | 0 |

The engine's `severity: high` follows its verdict. The grades above are by likelihood.

Command, one per control:

```bash
command node .claude/skills/review-security/references/security-probe.mjs \
  --sink payload-key --entry shell-argv:probe-access.sh \
  --argv '["<shell|js|code>","<6.0.3|6.0.4|6.0.5|noyaml>","head","{input}"]' \
  --cases-file <scratch>/cases/<set>.json --repo-root <scratch>/proberoot \
  --record <scratch>/rec/head.run.json --name "<control>" --call-site <site>
```

The record was written in scratch and copied here: `bug.34.security.1.run.json` and its entry directory
`bug.34.security.1.run.json.d/`, which `--emit-block` requires.

## Machine block

```yaml
security_review:
  mode: diff
  probes_executed: 280
  escaped: 0
  evidence: measured    # computed by security-probe.mjs from the run record
  observation_limits:
    - "what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held"
  controls:
    - name: "shell resolver, 6.0.5"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:610
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 56
      escaped: 0
      shells: [bash, zsh]
      argv: ["shell","6.0.5","head","{input}"]
    - name: "shell resolver, 6.0.4"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:610
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 56
      escaped: 0
      shells: [bash, zsh]
      argv: ["shell","6.0.4","head","{input}"]
    - name: "shell resolver, 6.0.3"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:610
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 56
      escaped: 0
      shells: [bash, zsh]
      argv: ["shell","6.0.3","head","{input}"]
    - name: "no repository code runs"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/read-config.sh:420
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 8
      escaped: 0
      shells: [bash, zsh]
      argv: ["code","6.0.4","head","{input}"]
    - name: "JavaScript gate, 6.0.4"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/defer-mutation.js:1023
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 50
      escaped: 0
      shells: [bash, zsh]
      argv: ["js","6.0.4","head","{input}"]
    - name: "shell resolver, noyaml"
      verdict: present-but-inert
      severity: high
      call_site: shared/resources/resolve-platform.sh:610
      entry: shell-argv:probe-access.sh
      sink: payload-key
      reason: a-hostile-case-passed-a-control-that-rejects-others
      probes_executed: 54
      escaped: 0
      shells: [bash, zsh]
      argv: ["shell","noyaml","head","{input}"]
```

## Limits and what was not tested

1. A named entry point behaves correctly on the inputs supplied. The case set is not complete.
2. Environment: bash 5.3, zsh 5.9, Python 3.14.10, PyYAML 6.0.3 / 6.0.4 / 6.0.5, gawk only.
3. Not tested: macOS (bash 3.2, BSD awk), mawk, BusyBox awk, Windows, Python before 3.11 (the `-I`
   path), a Python 2 `python` fallback.
4. Not tested: interpreter shims that need variables the JavaScript child environment drops
   (`LD_LIBRARY_PATH`, `PYENV_ROOT`, `MISE_*`, `ASDF_DATA_DIR`), hangs, probe timeouts, merge bombs.
5. Only `tracker-comment.js` was driven to a real write, against a fake `gh`. The Jira HTTP gate, the
   board-field helpers and the PreCompact hook were read, not run.
6. Bundled copies were not probed; `npm run bundle:check` reports 130 skills, 0 problems.
7. The repository's test suites were not run.
