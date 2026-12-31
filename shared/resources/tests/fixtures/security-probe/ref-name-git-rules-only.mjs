/**
 * A ref-name guard written from git's own rules and nothing else (task.354, Control A).
 *
 * It asks git whether `value` is a valid branch name and answers `true` when git exits 0. Git's
 * rules admit two names a ref guard must refuse, because of what a `git fetch` argument does with
 * them: `+develop` (a leading `+` is a refspec's force marker) and `@{-1}` (the previous branch).
 * Probed through the `git-ref-name` sink this guard answers `present-but-inert`: it refuses most of
 * the hostile cases, so a control demonstrably exists, and it admits those two.
 *
 * `@{-1}` is valid to `git check-ref-format --branch` only in a repository that has a previous
 * checkout, so the caller passes the directory of such a repository as the second argument.
 * Run from a fresh clone's working directory it would exit 128 and the guard would look stricter
 * than it is.
 */
import { spawnSync } from "node:child_process";

export function gitRulesOnly(value, repoDir) {
  if (typeof repoDir !== "string" || repoDir === "") {
    throw new TypeError(
      "gitRulesOnly: the directory of a repository is required",
    );
  }
  const r = spawnSync("git", ["check-ref-format", "--branch", value], {
    cwd: repoDir,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (r.error) throw r.error;
  return r.status === 0;
}
