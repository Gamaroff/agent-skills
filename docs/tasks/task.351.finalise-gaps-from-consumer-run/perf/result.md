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
