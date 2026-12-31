# Performance 1 measurement — task 351 (2026-12-07)

Command (from the repository root, after `git archive v0.74.0 shared/resources | tar -x -C $S/v074`, a `scope --head HEAD` per version, and an all-PASS agent YAML of the 12 criteria):

    command node docs/tasks/task.351.finalise-gaps-from-consumer-run/perf/measure-rerun-scope-merge.mjs "$PWD" "$S" docs/tasks/task.351.finalise-gaps-from-consumer-run/task.351.finalise-gaps-from-consumer-run.md

uptime before: 13:44:14 up 3:43, 1 user, load average: 2.10, 2.43, 2.63

```
pair 1: v0.74.0 126.7 ms, head 113.6 ms, ratio 0.897
pair 2: v0.74.0 123.4 ms, head 115.9 ms, ratio 0.939
pair 3: v0.74.0 118.0 ms, head 127.8 ms, ratio 1.084
pair 4: v0.74.0 123.4 ms, head 113.5 ms, ratio 0.920
pair 5: v0.74.0 123.6 ms, head 111.7 ms, ratio 0.904
pair 6: v0.74.0 114.0 ms, head 117.5 ms, ratio 1.031
pair 7: v0.74.0 112.4 ms, head 109.2 ms, ratio 0.972
pair 8: v0.74.0 121.0 ms, head 109.5 ms, ratio 0.905
pair 9: v0.74.0 107.9 ms, head 111.6 ms, ratio 1.034
pair 10: v0.74.0 113.1 ms, head 118.3 ms, ratio 1.046
median per-pair ratio: 0.955 (within the 10% bound)
```

uptime after: 13:44:16 up 3:43, 1 user, load average: 2.09, 2.42, 2.62

## Re-measured at the PR head (QA cycle 1)

Head `8650ed0a0c7f35fbdffcff1c94292f10dc982c58`, same command. The machine was busier (a code-review subagent session was running), so the per-pair spread is wider; pairs are interleaved, which is why the median ratio still holds.

uptime before: 14:16:46 up 4:15, 1 user, load average: 4.74, 3.55, 3.11

```
pair 1: v0.74.0 151.7 ms, head 117.4 ms, ratio 0.774
pair 2: v0.74.0 137.0 ms, head 121.3 ms, ratio 0.885
pair 3: v0.74.0 129.8 ms, head 136.6 ms, ratio 1.052
pair 4: v0.74.0 129.4 ms, head 124.1 ms, ratio 0.959
pair 5: v0.74.0 127.9 ms, head 144.5 ms, ratio 1.130
pair 6: v0.74.0 130.1 ms, head 136.2 ms, ratio 1.047
pair 7: v0.74.0 124.6 ms, head 165.9 ms, ratio 1.331
pair 8: v0.74.0 328.1 ms, head 152.9 ms, ratio 0.466
pair 9: v0.74.0 302.8 ms, head 343.4 ms, ratio 1.134
pair 10: v0.74.0 300.0 ms, head 313.3 ms, ratio 1.044
median per-pair ratio: 1.046 (within the 10% bound)
```

uptime after: 14:16:50 up 4:16, 1 user, load average: 5.16, 3.66, 3.15
