---
type: security-review
created: '2027-01-01'
description: 'Fifth independent review of the bug 34 fix (through 2bb142d26), compared with v0.76.4'
---

# Security review 5: bug 34, reading access levels needs PyYAML

**Subject**: `bugfix/bug.34.access-needs-pyyaml` at `2bb142d26`. Follows
[review 1](bug.34.security.1.access-needs-pyyaml.md),
[review 2](bug.34.security.2.access-needs-pyyaml.md),
[review 3](bug.34.security.3.access-needs-pyyaml.md) and
[review 4](bug.34.security.4.access-needs-pyyaml.md), with the same controls:

1. A restriction someone declared, or clearly meant to declare, is never resolved as `full` and never
   leads to a tracker write.
2. Reading the config never runs code the repository supplies.
3. A legitimate setup is not newly refused or newly tightened, compared with v0.76.4.

This round spent most of its effort on the callers of the resolver, not on the reader.

## Result

**Not passed.** 0 High, 1 Medium, 1 Low.

| # | Grade | Finding | Against v0.76.4 |
| --- | --- | --- | --- |
| M1 | Medium | The installer installs no skills when the resolver now halts: without PyYAML and with an `access:` block, including the block the wizard itself writes | New |
| L1 | Low | A PyYAML reachable only through `PYTHONPATH` now halts a config that mentions `access` | New |

## Medium

### M1. `setup-consumer.sh` cannot install or update

`_resolve_install_tracker` (`scripts/setup-consumer.sh`) sources the resolver from the release it
has just downloaded. Its contract is that a refusal about another key still leaves `TRACKER` set, so
it warns and installs. The new halts (no PyYAML, `_rp_unread_config`, a stray key, an unknown
`tracker:` child) all return **before** `TRACKER=` is assigned. The installer gets nothing, reports
`No usable tracker could be resolved` and stops.

Effects, each run with a local tarball, a fake `curl` and `gh`, and a `python3` with no PyYAML:

| Path | Config | v0.76.4 | Branch |
| --- | --- | --- | --- |
| `--update` | `tracker: jira`, `access: {tracker: read-only}` | 122 skills installed | 0 installed, `Setup failed`, `rc 2` |
| Wizard (`write_skills_config`, then `install_skills`), access answer `read-only` | written by the wizard | 122 skills installed | 0 installed, just after warning that skills "will stop until" PyYAML is installed |
| `--update`, **with** PyYAML | `tracker: jira`, `jira: {access: public}` | 122 skills installed | 0 installed |

`main()` calls `install_skills` under `set -e`, so by reading (not run) the wizard also skips
`tracker-workflow.yaml`, the agent links and the hooks. `--update` is how a consumer would receive
this release. A stock macOS or Homebrew `python3` has no PyYAML.

It fails closed, so no restriction is lost. The harm is that install and update stop working for a
setup the release accepted.

The installer's tracker step alone (`$B` is the session scratch directory):

```bash
(cd "$(mktemp -d)" && git init -q && printf 'tracker: jira\naccess:\n  tracker: read-only\n' >skills-config.yaml && env -i PATH=$B/sec34c/bare/bin:/usr/bin:/bin HOME=/nonexistent SETUP_CONSUMER_NO_MAIN=1 REPO=/home/gamaroff/Development/agent-skills bash -c 'source "$REPO/scripts/setup-consumer.sh"; rc=0; t=$(_resolve_install_tracker "$REPO" 2>/dev/null) || rc=$?; echo "rc=$rc tracker=$t"')
```

Output: `rc=2 tracker=`. With `"$REPO"` replaced by an extract of `v0.76.4`'s `shared/resources`:
`rc=0 tracker=jira`.

Not applied: either the resolver assigns `TRACKER` before the halts about access, or the installer
reads the tracker in a way those halts do not block. Either needs a test that runs
`_resolve_install_tracker` on a host without PyYAML.

## Low

### L1. PyYAML from `PYTHONPATH`

`-E` ignores `PYTHONPATH`. v0.76.4 emptied it too, but then read the level with awk. A Nix dev shell,
an HPC module or `pip install --target` can provide PyYAML only this way. Every level halts,
`full` included. `platform-detection.md` states that such a PyYAML is not used, but the halt message
does not: it says to install `pyyaml`, which these users believe they have.

```bash
(P=$(mktemp -d) && cp -r /usr/lib/python3.14/site-packages/yaml $P/ && cd "$(mktemp -d)" && git init -q && printf 'access:\n  tracker: full\n' >skills-config.yaml && env -i PATH=$B/sec34c/bare/bin:/usr/bin:/bin HOME=/nonexistent PYTHONPATH=$P bash --noprofile --norc -c "source /home/gamaroff/Development/agent-skills/shared/resources/resolve-platform.sh 2>/dev/null; echo rc=\$? \$ACCESS_TRACKER")
```

Output: `rc=1`. v0.76.4: `rc=0 full`.

## Held

| Attack | Result |
| --- | --- |
| 49 config blocks extracted from the tracked docs, both resolvers, with PyYAML | Same tracker, vcs, access and exit status as v0.76.4 |
| The same without PyYAML (gawk and BusyBox awk) | Only the blocks that declare `access` differ: they halt |
| The wizard's own config with access `full`, without PyYAML | `jira full` |
| `acces:`, `AGENT_SKILLS_ACCESS_TRACKER:`, a list under `access:`, a dedented `tracker:`, `access=manual`, `access.jira`, `no`, a split quoted key, flow with no space, tabs, `ACCESS:`, two documents | Shell (from a subdirectory) halts, JavaScript says `manual` |
| Merge by alias, CR-only line breaks | `manual` in both |

## Limits

- The probe engine (`security-probe.mjs`) was not used, so there is no run record or machine block.
- Environment: bash 5.3, zsh present but not re-run, Python 3.14, PyYAML 6.0.4, gawk, BusyBox awk.
- Not tested: macOS, mawk, bash 3.2, Windows.
- No real tracker was written to, and no Jira call was made. `gh` and `curl` were fakes in the
  installer runs.
- The repository's test suites were not run.
