# Bug Registry

**Purpose:** Central tracking for all general (cross-cutting) bug numbers in this repo.
**Last Updated:** 2027-01-01
**Next Available Bug Number:** **39**

## How to use

### Filing a new general bug

1. Read **Next Available Bug Number** above — that's your `bug.{N}`.
2. Run `/create-bug-report` (General Bug mode). It will create:
   - `docs/bugs/bug.{N}.{name}/bug.{N}.{name}.md`
3. Add a row to the table below for the new bug.
4. Increment **Next Available Bug Number**.
5. Commit the registry update **in the same commit** as the new bug files (atomic).

### Rules

- Bug numbers are globally unique. Never reuse a number, even for a closed/cancelled bug.
- If a merge conflict on the next-number occurs, the higher number wins; the loser bumps to the next free slot.
- General bugs have no parent story/task (that's what story/task bug reports are for).

---

## Registry

| #   | Title | Status | Severity | Priority | Created | Area |
| --- | ----- | ------ | -------- | -------- | ------- | ---- |
| 1 | [`ready-for-development` cannot match a Jira column named "Ready for Development"](bug.1.ready-for-development-candidates/bug.1.ready-for-development-candidates.md) | closed | Minor | Medium | 2026-08-04 | jira-sync / status mapping |
| 2 | [`npm test` runs `node --test` unbounded, so spawn-heavy suites time out for environmental reasons](bug.2.unbounded-test-concurrency/bug.2.unbounded-test-concurrency.md) | closed | Major | High | 2026-08-29 | test harness / CI |
| 3 | [Three CLIs call `process.exit()` after an async stdout write, truncating piped output at ~64KB](bug.3.stdout-truncation-on-exit/bug.3.stdout-truncation-on-exit.md) | closed | Major | Critical | 2026-09-01 | CLI output / test harness |
| 4 | [Snippet engine silently no-ops when invoked through a symlinked path](bug.4.snippet-engine-symlink-noop/bug.4.snippet-engine-symlink-noop.md) | closed | Major | High | 2026-09-01 | qa-task / Step 4b snippet engine |
| 5 | [access-config parity JS probe records a timeout as a real answer](bug.5.access-parity-js-probe-conflates-timeout/bug.5.access-parity-js-probe-conflates-timeout.md) | closed | Major | High | 2026-09-01 | test harness / config reader |
| 6 | [Ten more fail-open routes past the snippet classifier, plus two over-refusals](bug.6.snippet-classifier-ten-more-fail-open-routes/bug.6.snippet-classifier-ten-more-fail-open-routes.md) | closed | Major | High | 2026-09-02 | qa-execute-snippets / classifier |
| 7 | [`zero-blocks-executed` fires on skills whose every documented command is correctly refused](bug.7.zero-blocks-executed-fires-on-correct-refusal/bug.7.zero-blocks-executed-fires-on-correct-refusal.md) | closed | Minor | Medium | 2026-09-02 | qa-task Step 4b / snippet engine |
| 8 | [A bug status outside the lifecycle is silently invisible to selection](bug.8.bug-status-outside-lifecycle-is-invisible/bug.8.bug-status-outside-lifecycle-is-invisible.md) | closed | Major | High | 2026-09-02 | selection / bug authoring / validation |
| 9 | [The registry frontier ignores the `Depends on` column, so it can nominate work whose prerequisite is unbuilt](bug.9.registry-frontier-ignores-depends-on/bug.9.registry-frontier-ignores-depends-on.md) | closed | Major | High | 2026-09-02 | selection / task registry |
| 10 | [sed's `w` write flag is only caught when a space follows it, leaving seven glued forms fail-open](bug.10.sed-w-glued-filename/bug.10.sed-w-glued-filename.md) | closed | Major | High | 2026-09-05 | qa-execute-snippets / classifier |
| 11 | [finalise's Document-link re-point regresses a card out of the terminal status it just set, stranding the resolution](bug.11.finalise-relink-regresses-terminal-status/bug.11.finalise-relink-regresses-terminal-status.md) | closed | Major | High | 2026-09-06 | finalise Step 7 / sync-jira status drive |
| 12 | [Three review-* body/link-only syncs still re-resolve status after the ladder has moved the card](bug.12.review-syncs-relink-without-no-transition/bug.12.review-syncs-relink-without-no-transition.md) | closed | Major | Medium | 2026-09-06 | review-story 9.6 / review-task 8.6 / review-epic |
| 13 | [change-log.js drops prose and nested `###` on the un-migrated (`hasMarkers:false`) path](bug.13.change-log-unmigrated-path-drops-prose/bug.13.change-log-unmigrated-path-drops-prose.md) | closed | Major | High | 2026-09-12 | change-log engine |
| 14 | [PreCompact hook posts bare `gh issue comment` / `gh pr comment`, bypassing the comment contract and the access gate](bug.14.precompact-hook-bare-tracker-comment/bug.14.precompact-hook-bare-tracker-comment.md) | closed | Major | High | 2026-09-12 | pipeline hooks / tracker comments |
| 15 | [`observation-log doctor`'s activation check is cwd-relative and false-negatives silently](bug.15.doctor-activation-check-cwd-relative/bug.15.doctor-activation-check-cwd-relative.md) | closed | Minor | Medium | 2026-09-12 | observation log |
| 16 | [The `main` guard is a silent no-op when the script is reached through a symlink](bug.16.main-guard-silent-noop-under-symlink/bug.16.main-guard-silent-noop-under-symlink.md) | closed | Major | Medium | 2026-09-23 | CLI entry points (6 files, 5 skills) |
| 17 | [Under zsh, `choose_candidate()` accepts a candidate directory with an embedded NUL](bug.17.zsh-nul-truncates-candidate-directory/bug.17.zsh-nul-truncates-candidate-directory.md) | closed | Minor | Low | 2026-09-30 | pipeline lock (`advance-pipeline-lock.sh`) |
| 18 | [`develop-next` and `develop-batch` hardcode the Phase 0d base branch, overriding `epic-integration`](bug.18.autonomous-runs-hardcode-base-branch/bug.18.autonomous-runs-hardcode-base-branch.md) | closed | Major | High | 2026-10-09 | autonomous orchestrators (`develop-next`, `develop-batch`) |
| 19 | [`registry-tick` reports `no-row` when `parseRegistry` rejects every row of a plain-title registry](bug.19.registry-tick-malformed-row-reported-as-no-row/bug.19.registry-tick-malformed-row-reported-as-no-row.md) | closed | Major | Medium | 2026-10-14 | registry tick + parser (`registry-tick`, `select-next`) |
| 20 | [`upsertChangeLog` moves a blank-date continuation row above every dated row on the next write](bug.20.change-log-blank-date-row-floats-to-top/bug.20.change-log-blank-date-row-floats-to-top.md) | closed       | Minor | Low | 2026-11-05 | change log engine (`change-log.js`) |
| 21 | [The PreCompact hook claims the pause with `mkdir`, which is not exclusive on some kernels, so two runs both append a pause block and CI Test is red](bug.21.precompact-claim-mkdir-not-exclusive/bug.21.precompact-claim-mkdir-not-exclusive.md) | closed       | Major | High | 2026-11-11 | pause hook (`develop-pipeline-on-precompact.sh`) |
| 22 | [`excludedPrds` matches only the first folder under `docs/prd/`, the domain in a domain-grouped tree, so a PRD-folder entry never excludes anything](bug.22.excluded-prds-misses-domain-grouped-tree/bug.22.excluded-prds-misses-domain-grouped-tree.md) | closed       | Minor | Medium | 2026-11-11 | UAT registry (`qa-next/scripts/uat-status.mjs`) |
| 23 | [`setup-consumer.sh` reads existing credentials only from `./.env`, so a repo keeping them in `.secrets/tooling.env` is prompted for blank values it already holds](bug.23.installer-prompts-ignore-secrets-file/bug.23.installer-prompts-ignore-secrets-file.md) | closed       | Major | High | 2026-11-30 | installer (`scripts/setup-consumer.sh`) |
| 24 | [`finalise-rerun-at-head.js` answers `none-named` when a readable criterion stands in the section and a listed command stands only under an AC heading](bug.24.rerun-misses-ac-heading-command/bug.24.rerun-misses-ac-heading-command.md) | closed       | Minor | Low | 2026-12-07 | `/finalise` re-run at head (`shared/resources/finalise-rerun-at-head.js`) |
| 25 | [A `skills-config.yaml` whose second document is indented whole is read as the defaults](bug.25.config-indent-mid-file-document/bug.25.config-indent-mid-file-document.md) | closed       | Minor | Low | 2026-12-07 | `skills-config.yaml` reader (`shared/resources/ci-tree-equivalence.js`) |
| 26 | [Repo-wide git calls in tests, evals and scripts cap their output at Node's 1 MiB default `maxBuffer`](bug.26.git-output-default-maxbuffer/bug.26.git-output-default-maxbuffer.md) | closed       | Major | High | 2026-12-08 | test/eval/script git calls (`shared/resources/tests/git-output-bounded.test.mjs` guard scope) |
| 27 | [`lockctl.sh` takes the `test:remote` lock with `mkdir`, which lets more than one process win under uutils coreutils, so CI Test goes red at random](bug.27.lockctl-mkdir-not-atomic/bug.27.lockctl-mkdir-not-atomic.md) | closed       | Major | High | 2026-12-11 | `test:remote` runner (`scripts/remote-test/lockctl.sh`) |
| 28 | [Two `tests/test-colab-runner.test.js` tests are red on a clean `develop` in the LAN server container](bug.28.colab-runner-tests-red-on-lan-server/bug.28.colab-runner-tests-red-on-lan-server.md) | closed      | Major | Medium | 2026-12-14 | `tests/test-colab-runner.test.js` |
| 29 | [After a killed run, `run-with-untracked-visible.sh` unstages a file the owner staged since](bug.29.killed-run-recovery-unstages-restaged-file/bug.29.killed-run-recovery-unstages-restaged-file.md) | closed       | Minor | Low | 2026-12-29 | `qa-fix` (`shared/resources/run-with-untracked-visible.sh`) |
| 30 | [Under PyYAML 6.0.5 the config reader drops all but the last `<<` line in a mapping, so an `access:` restriction can resolve to `full`](bug.30.pyyaml-605-drops-merge-source/bug.30.pyyaml-605-drops-merge-source.md) | closed | Blocker | Critical | 2026-12-31 | config reader (`shared/resources/read-config.sh`) |
| 31 | [An alias used as a key under `<<` drops a local override, so `access.tracker: manual` resolves to `full`](bug.31.alias-key-drops-merge-override/bug.31.alias-key-drops-merge-override.md) | closed | Major | Medium | 2026-12-31 | config reader (`shared/resources/read-config.sh`) |
| 32 | [Access restrictions the config reader did not read can resolve to `full`](bug.32.config-fails-open-on-unread-access/bug.32.config-fails-open-on-unread-access.md) | closed | Major | High | 2027-01-01 | config reader (`shared/resources/read-config.sh`, `resolve-platform.sh`) |
| 33 | [Access restrictions the no-dependency config reader skipped can resolve to `full`](bug.33.access-restrictions-read-as-full/bug.33.access-restrictions-read-as-full.md) | closed | Major | High | 2027-01-01 | config reader (`shared/resources/read-config.sh`, `resolve-platform.sh`) |
| 34 | [Access levels are read only with a YAML parser; near spellings and unread configs halt](bug.34.access-needs-pyyaml/bug.34.access-needs-pyyaml.md) | closed | Major | High | 2027-01-01 | config reader (`shared/resources/read-config.sh`, `resolve-platform.sh`, `defer-mutation.js`) |
| 35 | [Low findings left open by the bug 34 reviews](bug.35.access-reader-low-findings/bug.35.access-reader-low-findings.md) | new | Minor | Low | 2027-01-01 | config reader (`shared/resources/read-config.sh`, `resolve-platform.sh`) |
| 36 | [A config that is not UTF-8 is not parsed on Python 3.15](bug.36.latin1-config-on-python-315/bug.36.latin1-config-on-python-315.md) | ready-for-qa | Minor | High | 2027-01-01 | config reader (`shared/resources/read-config.sh`) |
| 37 | [Ten `python3` calls import from the current directory, so a file in the repository can run as code](bug.37.python-calls-import-from-cwd/bug.37.python-calls-import-from-cwd.md) | ready-for-qa | Major | Medium | 2027-01-01 | Bitbucket and Jira paths (`pr-read.sh`, `qa-ci-read.sh`, `tick-pr.sh`, `finalise`, `qa-fix`, `review-pr`) |
| 38 | [`registry-tick` writes `accepted` into the wrong column when the title column is headed `Task`](bug.38.registry-tick-wrong-column/bug.38.registry-tick-wrong-column.md) | ready-for-qa | Major | Medium | 2027-01-01 | registry parser (`select-next.mjs`, `registry-tick.js`) |

---

## Notes

Registry bootstrapped 2026-08-04 alongside bug 1, the first general bug filed in this repo.
