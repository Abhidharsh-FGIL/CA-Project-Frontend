# Slim assessment list (admin Assessments tab is slow)

`GET /api/v1/evaluation/assessments?org_id=demo-org` currently takes **~21 s** and returns **~6 MB**. Almost all of that
is the full `questions` array (question text, options, answer, marks…) inside every row. The list screen does not show
it; only the "Fixed questions" panel on a card does, and that panel now reads it from the detail endpoint when opened.

## Ask

The portal now sends `include_questions=false` on the list call. When that flag is present:

1. **Do not load or return `questions`** on list rows (omit the key, or send `[]`). Do not join/serialize question rows
   at all — that is where the time goes.
2. **Keep** every other field the list returns today, in particular:
   `id, title, status, due_date, created_at, question_count, max_score, difficulty, difficulty_blend, pool_mode,
   pool_filter, shuffle_questions, negative_marking, negative_mark_value, time_limit_seconds`, the TNPSC/placement fields,
   and `question_ids` (ids only — small).
3. If available, add `pool_size` and `pool_by_difficulty` (see BACKEND_POOL_COUNTS.md) computed with a grouped
   `COUNT(*) … GROUP BY assessment_id, difficulty`, not by loading questions.

Without the flag, behave as today (other callers may still expect `questions`).

`GET /api/v1/evaluation/assessments/{id}` (detail) must keep returning `questions` — the card loads them from there.

## Also worth checking

- The list should be **one query** (or a fixed few), not one query per assessment (N+1) for questions, stats or tags.
- Index `evaluation_assessments(org_id, created_at)` if the list sorts by date.

## Acceptance

- `GET /api/v1/evaluation/assessments?org_id=demo-org&include_questions=false` returns the same rows minus `questions`,
  in well under 1 s and a few hundred KB.
- The Assessments tab shows the cards; opening "Fixed questions" on a fixed paper lists its questions (from the detail).
