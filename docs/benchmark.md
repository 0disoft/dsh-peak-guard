# Decision update benchmark

Run `npm run benchmark` for the working tree, or `npm run benchmark -- --compare` in a checkout containing commit `405eb47` to include the 1.11.0 encoder. Run `npm test` for projection equivalence, React commits, stale-read rejection and package checks. Timing is diagnostic only.

## Method

Windows, Node 26.15.1. Five separate processes compared both encoders in alternating order. Each process discarded two warm-up rounds and ran nine rounds of 24 trials per case. Each trial primed the host with an owner snapshot, then measured one or three requests from windows sharing that starting cursor. Each count includes unchanged approvals, one replacement and bulk revocation. The encoder and client merge timers exclude fixture generation, parsing and assertions. Payloads are UTF-8 JSON body bytes before compression, excluding headers.

All five protected providers appear in the action table. Approval targets rotate through those providers, alternating timed and single-use grants. Reminder-only providers cannot own grants. The full path sends no cursor. The cursor path includes validation against a shadow merge and falls back to full JSON when smaller or necessary. The baseline and current shared merge implementations are identical.

## Host encoding

Median of per-process p50 / p95, in microseconds. Each row pools 2,592 measured requests per process and version. Three-window cases contribute three requests per trial.

| Sessions | Full, baseline | Full, current | Cursor, baseline | Cursor, current |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 4.2 / 5.6 | 3.3 / 4.5 | 15.3 / 27.0 | 10.7 / 16.5 |
| 20 | 6.8 / 10.9 | 5.6 / 9.4 | 31.8 / 63.0 | 21.6 / 46.8 |
| 100 | 15.5 / 33.6 | 17.3 / 31.5 | 90.4 / 179.4 | 52.1 / 119.1 |

Cursor p95 fell 33.6% for 100 sessions and 38.9% for one session. Full encoding still costs less CPU. Its 100-session median increased by 1.8 µs. The extra validation on cursor requests buys smaller responses. Larger projections compare ordered immutable grant references and serialize the remaining metadata. The smaller cases keep the direct JSON comparison.

## Payload, merge and rendering

Per response in the three-window case. The last column counts React session commits per window in a separate test with three independent client fixtures, one warm-up and five measured rounds. Its one-change case revokes one grant to ensure a visible transition. The encoder benchmark replaces one grant. The 100-session bulk revoke sends full JSON, so there is no client merge.

| Sessions | Change | Full bytes | Cursor bytes | Merge p50 / p95 µs | Commits |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | None | 678 | 237 | 1.9 / 3.1 | 0 |
| 1 | One | 678 | 355 | 1.8 / 3.1 | 1 |
| 1 | All revoked | 575 | 248 | 1.4 / 2.3 | 1 |
| 20 | None | 2663 | 238 | 4.7 / 9.0 | 0 |
| 20 | One | 2663 | 356 | 4.9 / 9.1 | 1 |
| 20 | All revoked | 575 | 486 | 4.1 / 6.9 | 20 |
| 100 | None | 11063 | 239 | 14.2 / 29.2 | 0 |
| 100 | One | 11063 | 357 | 14.8 / 32.5 | 1 |
| 100 | All revoked | 575 | 575 | — | 100 |

A separate temporary profile measured 60 quota debits after five warm-ups. Median process p50 / p95 was 8.18 / 9.87 ms including disk verification, flush and atomic replacement. This storage cost is machine-dependent. None of these measurements includes network latency, external model calls or desktop painting.
