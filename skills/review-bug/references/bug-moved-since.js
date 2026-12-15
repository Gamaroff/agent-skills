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
 * Baseline: the commit that added the bug file on <head>. An uncommitted bug (review-bug runs on a
 * freshly written report) falls back to its `created` date, read through bug-doc.js, from local
 * midnight. Named shas in the body are never parsed as a baseline: a sha in a bug report is as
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

function git(args, cwd) {
  try {
    return execFileSync("git", args, {
      cwd,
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

    // Baseline: the add commit on <head> (last line = the earliest add), else `created`.
    // `--follow`: without it a bug moved after filing reads its rename as the add, and a fix
    // made between filing and the move falls before the baseline (QA cycle 1, T372-QA-2).
    const adds = git(
      ["log", head, "--follow", "--diff-filter=A", "--format=%H", "--", bugRel],
      top,
    )
      .split("\n")
      .filter(Boolean);
    let baseline;
    if (adds.length)
      baseline = { ref: adds[adds.length - 1], source: "add-commit" };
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
