# Pool counts on the assessment list

The admin's assessment cards now show, for each paper, how many questions an attempt is dealt from and how many it takes:

    Pool: 86 Simple → 20 per attempt
    Pool: Simple 40 · Medium 50 · Complex 30 → 4 / 4 / 12 of 20 per attempt

For a **live** pool the real number is the stored questions plus the bank's matches today (BACKEND_LIVE_POOL.md §C.3), which
only the server can count. Please add two fields to each row of `GET /api/v1/evaluation/assessments` (and the detail):

| Field | Value |
|---|---|
| `pool_size` | The number of live questions a **new** attempt would be dealt from now: §C.3 steps 1–2 (stored ids + rule matches, minus deleted). For a `fixed` paper, its live stored ids. |
| `pool_by_difficulty` | The same questions counted by difficulty: `{ "easy": 86, "medium": 0, "hard": 0 }` (as stored on the question). |

Same rule as the attempt start uses (`pool_ids_for` / `live_question_ids`), including `pool_filter.language` and `difficulty`.
If it is costly for hundreds of rows, a grouped count per assessment is enough, or the fields may be computed only for
`pool_mode = 'live'` rows and for fixed rows from their stored ids.

Until the fields arrive the portal counts the questions the paper was made with (when the row carries them) and, for a live
pool, shows the figure as "at least".

Acceptance: a Simple practice paper of 20 questions per attempt whose unit has 86 live Simple questions returns
`pool_size: 86, pool_by_difficulty: {easy: 86, medium: 0, hard: 0}`; upload 10 more Simple questions to that unit and the
next list call returns 96.

## 2. Mixed papers should draw from the whole unit (found on the SSC CHSL cards)

A "Mixed" unit paper (and a full mock) is **composed**: the frontend picks exactly 20 questions to the 20/20/60 mix and saves
them as a `fixed` paper. So every attempt gets the **same 20** (only shuffled), while the unit holds hundreds more
(SSC CHSL Tier-1 Vocabulary: 226 Complex, 205 Medium on the same cards). Attempts after the first add no new questions.

Asked: a **blend-aware live draw** (BACKEND_LIVE_POOL.md §C.3a, "not in this phase").

- The paper is created with `pool_mode: 'live'`, its `pool_filter` (unit, language, …, no single `difficulty`), and its
  `difficulty_blend` (e.g. `{easy: 20, medium: 20, hard: 60}`), and `question_count` (20).
- At each new attempt: take the live pool (§C.3 steps 1–2), split it by difficulty, and deal `round(question_count × %)`
  of each level (largest remainders so they add up to `question_count`: 20 at 20/20/60 → 4 / 4 / 12). If a level has too
  few, deal all of it and fill the rest from the nearest level, and report `blend_shortfall` in the start response.
- `pool_size` / `pool_by_difficulty` (part 1) then describe the whole unit, and the card shows
  "Pool: Simple 86 · Medium 205 · Complex 226 → 4 / 4 / 12 of 20 per attempt".

When this is live, tell the portal team: the assessment form will then send Mixed papers as live pools.
