# Contributing to agent-skills

## Ways to Contribute

- **New skills** — add a skill for a workflow, domain, or toolchain not yet covered
- **Improve existing skills** — sharpen descriptions, add patterns, fix errors
- **Reference docs** — add or update reference material used by skills
- **Bug reports** — open an issue if a skill produces incorrect or unhelpful output

## Adding a New Skill

Scaffold the skill directory:

```bash
python3 skills/create-skill/scripts/init_skill.py <skill-name> --path skills/
```

Validate it:

```bash
python3 skills/create-skill/scripts/quick_validate.py skills/<skill-name>
```

Package it:

```bash
python3 skills/create-skill/scripts/package_skill.py skills/<skill-name>
```

### Skill Quality Bar

- `description` field (frontmatter) must clearly state **when** to use the skill — this is what the agent sees to decide whether to activate it
- Skills should be self-contained; reference docs go in `references/`
- If the skill shares resources with others, put them in `shared/resources/` — the packager auto-bundles them
- No hardcoded project names, server addresses, or credentials

## Pull Requests

- **Target `develop`, not `main`** — see below
- One skill or change per PR
- Keep SKILL.md descriptions generic — no project-specific names or private infra
- Run `npm run generate-catalog` after adding or editing skills (regenerates `docs/reference/skill-catalog.md`)
- Run `quick_validate.py` before submitting

### Base branch

`develop` is the integration branch. `main` only receives release-ready code, promoted by `scripts/release.sh` — which depends on that direction, since it advances `main` from `develop` and never the reverse.

Only three branches may open a PR into `main`: `develop` (release promotion), `hotfix/*`, and `release/*`. The **Branch Policy** workflow rejects anything else and tells you how to retarget, and `main` is protected so a rejected PR cannot be merged anyway. This exists because six feature PRs merged straight into `main` on 2026-08-14–17, putting `main` ahead of `develop` and inverting the promotion direction; `release.sh` guarded the release end but nothing guarded this one.

`develop` is the repo's **default branch**, so `gh pr create` with no `--base` already targets it and the common case needs no flag. Pass it explicitly when you want to be sure:

```bash
gh pr create --base develop
```

Full model: [`docs/contributing/releases.md`](./docs/contributing/releases.md#branch-flow).

### One CI run per change: open the PR last

**Open the PR once, when the change is finished.** A push to a branch with no open PR starts no CI. Every push to an open PR starts all of it, and the test job alone takes about 13 minutes.

1. Fix, review and fix again on the branch, with no PR open. To show someone the work early, send them the branch.
2. Merge the latest `develop`, then run the gates in [the next section](#before-you-open-a-pr) on the merged result. Run the whole lanes, not a hand-picked list of test files.
3. Open the PR and merge it when it is green. If CI finds something, fix it, repeat step 2, and push once.

Put closing records (a status change, a DoD file) in the last commit before you open the PR where you can. A PR that changes only `docs/` and `CHANGELOG.md`, or a push that adds only those to a green PR, runs the tests that read them (`npm run test:docs`) in place of the full suite. Any other file, every `SKILL.md` included, gets the full suite.

The `/develop-*` pipelines open the PR at Step 4 and review after it. Before Step 4, run `/review-code develop...HEAD`, fix what it finds, and do step 2.

### Before you open a PR

Run the gates locally — CI runs the same ones and rejects regressions. See [`docs/contributing/evals/README.md`](./docs/contributing/evals/README.md) for the full reference. One command runs every lane CI runs:

```bash
npm run ci                            # every CI lane: format:check, npm test, eval:all, validate:all, check:generated, bundle:check, lint:shell, lint:secrets
```

It is slow (the replay evals dominate). The minimum on every push, and what the develop loop runs per iteration, is the fast tier:

```bash
npm run ci:fast                       # format:check + npm test (L1 unit + L2 fixture + L3 protocol + L4 replay)
npm run format                        # CI fails on unformatted JavaScript — this fixes it
```

The pre-commit hook refuses a commit whose staged files Prettier would rewrite, so this usually
surfaces at commit time rather than in CI.

The sections below say which extra lane each kind of change needs; `npm run ci` runs all of them.

**If you touched `shared/resources/` or any `SKILL.md`**, the pre-commit hook re-bundles for you, but
one file it cannot: verify with the check CI runs, which is a per-file comparison rather than a
regenerate-and-diff.

```bash
npm run bundle -- --check             # or: npm run bundle:check
```

An `AMBIGUOUS` verdict is almost always `skills/create-skill/references/skill-dependencies.json` —
JSON carries no provenance banner, so the bundler cannot tell a stale copy from an authored file and
leaves it alone. Copy it across by hand and re-check. Details:
[`docs/contributing/packaging.md`](./docs/contributing/packaging.md).

**If you added or changed an `invokes:` key** in a `SKILL.md`, regenerate the call graph and commit
it — CI fails on drift:

```bash
npm run generate-skill-deps           # writes shared/resources/skill-dependencies.json
npm run skill-deps:candidates         # advisory — skills your prose mentions but `invokes:` does not
```

**If you touched a shell script**, run ShellCheck too — the `ShellCheck` workflow gates every PR at
`--severity=warning` and will reject a new warning-tier finding. `npm run lint:shell`
(`scripts/lint-shell.sh`) is the lane's local twin — same file list, guards and severity — and prints
a skip message rather than passing silently when no `shellcheck` binary is installed. The expanded
form, for reference:

```bash
# The lane lints SOURCES ONLY — the grep is what makes it a source list, so do not
# drop it. The great majority of what `git ls-files '*.sh'` returns is bundled copies
# under skills/*/references/, written by `npm run bundle`; linting those reports every
# shared finding once per copy, a several-fold inflation whose only available "fix" is
# to edit a generated file. (Counts move every time a skill is added — run the two
# `git ls-files` forms if you want today's.)
shellcheck --severity=warning $(git ls-files '*.sh' | grep -v '^skills/[^/]*/references/')

# No `shellcheck` binary? Most contributors will not have one. The container is the reference form:
docker run --rm -v "$PWD:/mnt" -w /mnt koalaman/shellcheck:stable \
  --severity=warning $(git ls-files '*.sh' | grep -v '^skills/[^/]*/references/')
```

CI pins **v0.11.0** (see `.github/workflows/shellcheck.yml`), so `koalaman/shellcheck:stable` may drift
ahead of it and report findings CI does not. If a finding is a genuine false positive, add
`# shellcheck disable=SCxxxx` **with a one-line reason on the same line** — a bare disable is a
suppression, and a directive covers only the command immediately after it, so a block of assignments
needs one each.

**Every PR is secret-scanned.** The `Secret scan` workflow runs a pinned gitleaks (**8.30.1**, see
`.github/workflows/secret-scan.yml`) over the tracked files, the PR's commit messages and its body, and
fails on a secret-shaped string. `npm run lint:secrets` (`scripts/lint-secrets.sh`) is its local twin —
the workflow calls it, so the file set is the same — and skips loudly when no `gitleaks` binary is
installed. Before scanning it plants a token generated at runtime and fails if the scanner misses three of them,
so a green result is never the scanner's silence. A sample value that trips it is reworded (task 228),
or carries `gitleaks:allow` with a reason on the same line. The lane pins gitleaks' default rules and
an empty ignore list, so a `.gitleaks.toml` or `.gitleaksignore` in the tree has no effect on it. The
default rules keep gitleaks' own path allowlist (lockfiles, vendored `node_modules/`, images, fonts,
PDFs and similar), and tracked files on it are not scanned. The lane catches a secret committed by
accident; a PR runs its own copy of the workflow and the script, so it is no control against a
deliberate bypass — branch review is. A local binary
of another version may disagree with CI; CI's pin is the authority.

`prettier` is already a devDependency, so `npm ci` provides it. Prettier covers **JavaScript only** — Markdown, YAML and JSON are excluded on purpose in `.prettierignore`, because this repo's documents are hand-wrapped.

**Keep reformatting out of your functional commits.** If your editor formats on save, this is the one to watch. A commit that mixes a whole-file reformat with a 40-line change is unreviewable, walls off `git bisect` and `git log -L`, and attributes the churn to a bugfix in `git blame`. It has happened here twice — the second time while [#179](https://github.com/Gamaroff/agent-skills/issues/179), describing the first, was still open. Run `npm run format` as its own `style:` commit and add that commit's full sha to [`.git-blame-ignore-revs`](./.git-blame-ignore-revs).

Never run Prettier against `skills/*/references/` — those are generated by `npm run bundle` from `shared/resources/`. Format the source and re-bundle; formatting a copy independently of its source is how the two drift.

Add the skill-specific suite when your change touches that skill:

```bash
npm run eval:create-task              # or :create-story, :develop-task, :develop-story
```

For changes to the develop-story / develop-task orchestrators, also run a smoke pass:

```bash
npm run eval:develop-story:smoke      # needs ANTHROPIC_API_KEY
```

For behavioural changes (prompts, step transitions, Phase 0 questions), additionally walk through [`docs/contributing/evals/live-github-test.md`](./docs/contributing/evals/live-github-test.md) (story) or [`live-github-task-test.md`](./docs/contributing/evals/live-github-task-test.md) (task) — these catch model-attention regressions that hermetic tests can't.

If you fix a regression, add a protocol test under `evals/{skill}/protocol/` or a replay scenario under `evals/{skill}/step-isolation/<name>/` so it stays fixed (see [`recipes.md`](./docs/contributing/evals/recipes.md) recipe #9).

## Reporting Issues

Open a GitHub issue. Include the skill name, what you asked it to do, and what went wrong.
