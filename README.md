[![make.fun](https://make.fun/badge/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52.svg)](https://make.fun/bounty/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-first-note-badge-presentation-sprint-43a29b52) [![rank](https://make.fun/badge/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52/quintana111/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52/rank.svg)](https://make.fun/bounty/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-first-note-badge-presentation-sprint-43a29b52) [![reward](https://make.fun/badge/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52/quintana111/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52/reward.svg)](https://make.fun/bounty/u-akun-cuan-first-note-badge-presentation-sprint-43a29b52?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-first-note-badge-presentation-sprint-43a29b52)

# FIRST NOTE: Badge Presentation Sprint

A 1024×1024 profile-screen illustration of the FIRST NOTE stamp in the Detail Passport section of a Soundcheck profile page, drawn procedurally by `main.ts` (Node 22, stdlib only, no dependencies).

The image shows the SOUNDCHECK wordmark, avatar "Q" with @quintana33, a large gold FIRST NOTE stamp with a musical note, and a details card with NAME quintana33, PRELUDE PASS No. 004217, and the 8-note personal melody C E G A C E G B.

No live Soundcheck account or FIRST NOTE badge was available to screenshot — this is a freshly rendered profile-screen illustration built to the kit spec.

## Run

```sh
node main.ts
```

Output goes to `MAKEFUN_OUTPUT_DIR/entry.png`, else `argv[2]` (a directory gets `entry.png` inside it, a file path is used directly), else `/output/entry.png`. The output is deterministic: every run produces byte-identical PNG bytes.
