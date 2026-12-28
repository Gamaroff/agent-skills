"use strict";

/**
 * Does a test's source read this repository's own docs/ or CHANGELOG.md?
 *
 * The decision behind tests/docs-check-coverage.test.js, which fails when such a
 * test is missing from `npm run test:docs`. A `false` for a real reader drops
 * that test from the docs-only check.
 *
 * `readsDocsInSource` takes the test's source text. It answers direct spellings
 * only, a path written in the test. A read made by a script the test runs is not
 * visible here: list that test in the guard's HAND map.
 */

const ROOTISH = "(?:REPO|ROOT|REPO_ROOT|repoRoot)";
const DOC = "[\"'`](?:docs(?:\\/[^\"'`]*)?|CHANGELOG\\.md)[\"'`]";

/** How test source usually names the repository's own documents. */
const DETECTORS = [
  new RegExp(`(?:join|resolve)\\(\\s*${ROOTISH}\\s*,[^()]*?${DOC}`),
  new RegExp(
    `(?:join|resolve)\\(\\s*__dirname\\s*,(?:\\s*["']\\.\\.["']\\s*,)+\\s*${DOC}`,
  ),
  new RegExp(`\\bread(?:Outside|Doc)?\\(\\s*${DOC}`),
  /["'](?:ls-files|grep)["'][^\]]{0,200}?["'](?:docs(?:\/[^"']*)?|(?:\*\*?\/)?\*[\w.-]*\.md)["']/,
  /\$\{?(?:HERE|ROOT|REPO_ROOT)\}?(?:\/\.\.)*\/(?:docs\/|CHANGELOG\.md)/,
];

/**
 * `root` is usually a fixture tree in these tests, so it counts only in a file
 * that binds it to a path built from the test's own location.
 */
const ROOT_BOUND_TO_REPO =
  /\b(?:const|let|var)\s+root\s*=\s*(?:(?:path\.)?(?:resolve|join)\(\s*(?:__dirname|HERE)\b|fileURLToPath\(\s*new URL\(\s*["']\.\.)/;
const ROOT_READ = new RegExp(`(?:join|resolve)\\(\\s*root\\s*,[^()]*?${DOC}`);

const readsDocsInSource = (source) =>
  DETECTORS.some((re) => re.test(source)) ||
  (ROOT_BOUND_TO_REPO.test(source) && ROOT_READ.test(source));

module.exports = { readsDocsInSource };
