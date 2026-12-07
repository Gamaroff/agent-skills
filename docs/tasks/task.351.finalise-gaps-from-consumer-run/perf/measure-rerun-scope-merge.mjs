// Task 351 Performance 1: finalise-rerun-scope.js merge, v0.74.0 vs head, 10 paired interleaved runs.
import { spawnSync } from "node:child_process";

const [repo, scratch, doc] = process.argv.slice(2);
const versions = {
  v074: {
    js: `${scratch}/v074/shared/resources/finalise-rerun-scope.js`,
    scope: `${scratch}/scope.v074.json`,
  },
  head: {
    js: `${repo}/shared/resources/finalise-rerun-scope.js`,
    scope: `${scratch}/scope.head.json`,
  },
};
const once = (v) => {
  const t0 = process.hrtime.bigint();
  const r = spawnSync(
    process.execPath,
    [
      v.js,
      "merge",
      "--scope",
      v.scope,
      "--result",
      `${scratch}/agent.yaml`,
      "--doc",
      doc,
      "--json",
    ],
    { cwd: repo, encoding: "utf8" },
  );
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  if (JSON.parse(r.stdout).reason !== "merged")
    throw new Error(`not merged: ${r.stdout}`);
  return ms;
};
once(versions.v074);
once(versions.head); // warm the page cache
const pairs = [];
for (let i = 0; i < 10; i++) {
  // Interleaved, alternating which goes first, so drift in host load hits both alike.
  const order = i % 2 === 0 ? ["v074", "head"] : ["head", "v074"];
  const t = {};
  for (const k of order) t[k] = once(versions[k]);
  pairs.push({ v074: t.v074, head: t.head, ratio: t.head / t.v074 });
}
const ratios = pairs.map((p) => p.ratio).sort((a, b) => a - b);
const median = (ratios[4] + ratios[5]) / 2;
for (const [i, p] of pairs.entries())
  console.log(
    `pair ${i + 1}: v0.74.0 ${p.v074.toFixed(1)} ms, head ${p.head.toFixed(1)} ms, ratio ${p.ratio.toFixed(3)}`,
  );
console.log(
  `median per-pair ratio: ${median.toFixed(3)} (${median <= 1.1 ? "within" : "OUTSIDE"} the 10% bound)`,
);
