#!/usr/bin/env node
// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/bug-moved-since.js. Regenerate via `npm run bundle`.
"use strict";
/**
 * bug-moved-since.js — has the code a bug report names moved since the bug was filed?
 *
 * review-bug's stale pre-pass (Agent B) reads the current code and judges whether the defect is
 * still there. When it cannot tell, it answers `unknown`, and an already-fixed bug passes the
 * review (bug.28, task 372: the fixing commit was one `git log` away). This engine asks the cheap
 * question first, deterministically: which commits changed the files the bug names since the bug
 * was filed? It never decides the verdict. It lists evidence, and Agent B reads the diffs.
 *
 * Baseline: the commit that added this bug on <head>. That is the newest add of its path, so a path
 * an earlier document once held does not lend that document's add. When that add is a rename, it
 * walks back through the rename only if the source names the same bug (`bug.28`, `task.67.bug.3`,
 * from bug-doc.js's resolveBugMode); a bug filed from a template that deletes another bug is its
 * own add, never the deleted bug's. Identity that cannot be shown stops the walk: a later baseline
 * lists fewer commits, and the static read still runs. A bug that is not in <head>'s tree, being
 * uncommitted (review-bug runs on a freshly written report), falls back to its `created` date, read
 * through bug-doc.js, from local midnight. Named shas in the body are never parsed as a baseline: a sha in a bug report is as
 * likely to be the fix or a reference as the baseline.
 *
 * Named files: every backticked token in the body that, with a trailing `:N` or `:N-M` line anchor
 * removed, EQUALS a tracked file. Exact set membership, never a pathspec: `git ls-files
 * --error-unmatch` accepts directories, globs and `.`, which would turn one token into the whole
 * repository. The bug file itself and its own directory (its reports) are not named files.
 *
 * Usage:
 *   bug-moved-since.js --file <bug.md> [--head <ref>] [--json]
 *
 * The bug's text is read from the file on disk; `--head` pins only the history searched. A
 * `--head` that starts with `-` or holds a reflog selector (`@{`) is refused as usage.
 *
 * Exit codes and `reason` (the tracker-comment-contract.md shape):
 *   0  moved      a commit changed a named file since the baseline
 *   0  unmoved    no commit did
 *   0  no-files   the report names no tracked file
 *   1  no-baseline  no add commit and no `created` date
 *   1  shallow      a shallow clone: git names the shallow boundary as the add commit, with exit 0
 *   1  git-failed   a git call failed (the first stderr line is in `error`)
 *   2  usage
 *
 * The process exits through `process.exitCode`, never `process.exit()`, so piped JSON is not
 * truncated at the pipe buffer.
 */

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const {
  splitFrontmatter,
  parseBugHeaderBlock,
  readBugFields,
  resolveBugMode,
} = require("./bug-doc.js");

const EXIT = {
  moved: 0,
  unmoved: 0,
  "no-files": 0,
  "no-baseline": 1,
  shallow: 1,
  "git-failed": 1,
  usage: 2,
};

class GitError extends Error {}

// Every path this engine hands git is a file name, never a pattern. Without literal pathspecs a
// named `app/[id]/page.tsx` also matches `app/i/page.tsx`, and a commit to the unrelated file reads
// as `moved` (QA cycle 2, T372-QA-4). Set once here, so no call can be added without it.
const GIT_ENV = { ...process.env, GIT_LITERAL_PATHSPECS: "1" };

function git(args, cwd) {
  try {
    return execFileSync("git", args, {
      cwd,
      env: GIT_ENV,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 256 * 1024 * 1024,
    });
  } catch (e) {
    const first = String((e.stderr && e.stderr.toString()) || e.message || "")
      .split("\n")
      .find((l) => l.trim());
    throw new GitError(`git ${args[0]} failed: ${first || `exit ${e.status}`}`);
  }
}

function parseArgs(argv) {
  const opts = { file: null, head: "HEAD", json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") opts.json = true;
    else if (a === "--file" || a === "--head") {
      const v = argv[i + 1];
      if (v === undefined || v === "") return { error: `${a} needs a value` };
      opts[a.slice(2)] = v;
      i++;
    } else return { error: `unknown argument: ${a}` };
  }
  if (!opts.file) return { error: "--file <bug.md> is required" };
  // A ref is passed to git as an argument; one that starts with `-` would be read as an option.
  if (opts.head.startsWith("-"))
    return { error: `--head must be a ref, not an option: ${opts.head}` };
  // A reflog selector (`@{-1}`, `HEAD@{2}`, `main@{yesterday}`) names a commit by this checkout's
  // local history, so the same call answers differently in another clone (QA cycle 1, T372-QA-3).
  if (opts.head.includes("@{"))
    return {
      error: `--head must not be a reflog selector (@{...}): ${opts.head}`,
    };
  return { opts };
}

const BACKTICK_SPAN = /`([^`\n]+)`/g;
const LINE_ANCHOR = /:\d+(?:-\d+)?$/;

// The tracked files the body names, in document order, de-duplicated.
function namedFiles(body, tracked, bugRel) {
  const ownDir = path.posix.dirname(bugRel) + "/";
  const seen = new Set();
  const out = [];
  for (const m of body.matchAll(BACKTICK_SPAN)) {
    const token = m[1].trim().replace(LINE_ANCHOR, "");
    if (!tracked.has(token)) continue;
    if (token === bugRel || token.startsWith(ownDir)) continue;
    if (seen.has(token)) continue;
    seen.add(token);
    out.push(token);
  }
  return out;
}

const DATE = /^(\d{4}-\d{2}-\d{2})(?![\d-])/;

const MAX_RENAME_HOPS = 32;

// The bug's identity, from its filename: `bug.28`, `task.67.bug.3`, `story.1.2.3.bug.4`. Null when
// the name matches no bug pattern, which stops a rename walk rather than guessing.
function bugIdOf(rel) {
  const m = resolveBugMode(rel);
  return m.mode === "unknown" ? null : m.bugId;
}

// The commit that added this bug on <head>, or null when <head>'s tree does not hold it.
//
// Not `git log --follow`: it decides a rename by content similarity, so a bug filed by renaming a
// deleted bug into a template (similar text, a different bug) took the deleted bug's add as its
// own (QA cycle 2, T372-QA-5). Instead: the NEWEST add of the path (a path an older document once
// held does not lend its add), then back through a rename only when its source names the same bug.
// Any doubt stops the walk at the later commit, which narrows the range and never widens it.
function addCommitOf(top, head, bugRel) {
  try {
    git(["cat-file", "-e", `${head}:${bugRel}`], top);
  } catch {
    return null; // not committed at <head>: an uncommitted report, or a path reused in the tree
  }
  const id = bugIdOf(bugRel);
  let rel = bugRel;
  let rev = head;
  let found = null;
  for (let hop = 0; hop <= MAX_RENAME_HOPS; hop++) {
    const sha = git(
      [
        "log",
        rev,
        "--no-renames",
        "--diff-filter=A",
        "--format=%H",
        "-1",
        "--",
        rel,
      ],
      top,
    ).trim();
    if (!sha) return found;
    found = sha;
    if (!id || hop === MAX_RENAME_HOPS) return found;
    const fields = git(
      [
        "diff-tree",
        "-z",
        "-M",
        "-r",
        "--root",
        "--no-commit-id",
        "--name-status",
        sha,
      ],
      top,
    ).split("\0");
    let from = null;
    for (let i = 0; i < fields.length;) {
      const status = fields[i];
      if (!status) break;
      if (/^[RC]/.test(status)) {
        if (status[0] === "R" && fields[i + 2] === rel) from = fields[i + 1];
        i += 3;
      } else i += 2;
    }
    if (!from || bugIdOf(from) !== id) return found;
    try {
      git(["rev-parse", "--verify", "--quiet", `${sha}^`], top);
    } catch {
      return found;
    }
    rel = from;
    rev = `${sha}^`;
  }
  return found;
}

function run(argv) {
  const parsed = parseArgs(argv);
  const base = { baseline: null, files: [], commits: [] };
  if (parsed.error)
    return { reason: "usage", exitCode: 2, error: parsed.error, ...base };
  const { file, head } = parsed.opts;

  const abs = path.resolve(file);
  let content;
  try {
    content = fs.readFileSync(abs, "utf8");
  } catch (e) {
    return {
      reason: "usage",
      exitCode: 2,
      error: `cannot read ${file}: ${e.code || e.message}`,
      ...base,
    };
  }

  const fail = (reason, error) => ({
    reason,
    exitCode: EXIT[reason],
    ...(error ? { error } : {}),
    ...base,
  });

  try {
    const dir = path.dirname(abs);
    const top = fs.realpathSync(
      git(["rev-parse", "--show-toplevel"], dir).trim(),
    );
    const bugRel = path
      .relative(top, fs.realpathSync(abs))
      .split(path.sep)
      .join("/");
    if (bugRel.startsWith("../"))
      return fail("git-failed", `${file} is outside the repository ${top}`);

    // First: in a shallow clone every answer below is wrong and looks right.
    if (git(["rev-parse", "--is-shallow-repository"], top).trim() === "true")
      return fail(
        "shallow",
        "shallow clone: git names the shallow boundary as the add commit",
      );

    git(["rev-parse", "--verify", "--quiet", `${head}^{commit}`], top);

    const { frontmatter, body } = splitFrontmatter(content);
    const tracked = new Set(
      git(["ls-files", "-z"], top).split("\0").filter(Boolean),
    );
    const files = namedFiles(body, tracked, bugRel);
    if (files.length === 0)
      return { reason: "no-files", exitCode: 0, ...base, file: bugRel };

    // Baseline: this bug's add commit on <head>, else `created` (see addCommitOf).
    const add = addCommitOf(top, head, bugRel);
    let baseline;
    if (add) baseline = { ref: add, source: "add-commit" };
    else {
      const created = readBugFields(
        frontmatter,
        parseBugHeaderBlock(body),
      ).created;
      const d = DATE.exec(created || "");
      if (!d)
        return {
          ...fail(
            "no-baseline",
            "the bug file has no add commit and no created date",
          ),
          file: bugRel,
          files,
        };
      baseline = { ref: d[1], source: "created-date" };
    }

    // `T00:00:00` is required: a bare --since=<date> is that date at the CURRENT clock time.
    const range =
      baseline.source === "add-commit"
        ? [`${baseline.ref}..${head}`]
        : [`--since=${baseline.ref}T00:00:00`, head];
    const commits = git(
      ["log", "--format=%H%x09%s", ...range, "--", ...files],
      top,
    )
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const tab = line.indexOf("\t");
        const sha = line.slice(0, tab);
        // `-z`, as `ls-files -z` above: without it git C-quotes a non-ASCII name, which then
        // never equals the raw tracked name (QA cycle 1, T372-QA-1).
        const touched = new Set(
          git(
            [
              "diff-tree",
              "-z",
              "-m",
              "-r",
              "--no-commit-id",
              "--name-only",
              sha,
              "--",
              ...files,
            ],
            top,
          )
            .split("\0")
            .filter(Boolean),
        );
        return {
          sha,
          subject: line.slice(tab + 1),
          files: files.filter((f) => touched.has(f)),
        };
      });

    return {
      reason: commits.length ? "moved" : "unmoved",
      exitCode: 0,
      file: bugRel,
      head,
      baseline,
      files,
      commits,
    };
  } catch (e) {
    if (e instanceof GitError) return fail("git-failed", e.message);
    throw e;
  }
}

function main(argv) {
  const result = run(argv.slice(2));
  const json = argv.includes("--json");
  if (json) process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  else if (result.exitCode === 0) {
    const lines = [`${result.reason}`];
    if (result.baseline)
      lines[0] += ` (baseline ${result.baseline.ref}, ${result.baseline.source})`;
    for (const c of result.commits)
      lines.push(`${c.sha} ${c.subject} [${c.files.join(", ")}]`);
    process.stdout.write(lines.join("\n") + "\n");
  }
  if (!json && result.exitCode !== 0)
    process.stderr.write(
      `bug-moved-since: ${result.reason}: ${result.error || ""}\n`,
    );
  return result.exitCode;
}

if (require.main === module) {
  process.exitCode = main(process.argv);
} else {
  module.exports = { run, namedFiles, EXIT };
}
