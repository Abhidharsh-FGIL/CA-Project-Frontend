import { describe, expect, it } from 'vitest';
import { poolLine, poolSummary, poolWarning } from './assessment-pool-summary';

const qs = (e: number, m: number, h: number) => [
  ...Array.from({ length: e }, () => ({ difficulty: 'easy' })),
  ...Array.from({ length: m }, () => ({ difficulty: 'medium' })),
  ...Array.from({ length: h }, () => ({ difficulty: 'hard' })),
];

describe('the pool line on an assessment card', () => {
  it('a Simple practice set: how many Simple questions, and how many per attempt', () => {
    const s = poolSummary({ question_count: 20, difficulty: 'easy', pool_size: 86, pool_by_difficulty: { easy: 86, medium: 0, hard: 0 } });
    expect(poolLine(s)).toBe('Pool: 86 Simple → 20 per attempt');
    expect(poolWarning(s)).toBeNull();
  });

  it('a mixed paper: the pool by difficulty and the split an attempt takes, from its mix', () => {
    const s = poolSummary({ question_count: 20, difficulty: 'mixed', difficulty_blend: { easy: 20, medium: 20, hard: 60 }, pool_by_difficulty: { simple: 40, medium: 50, complex: 30 } });
    expect(s?.total).toBe(120);
    expect(poolLine(s)).toBe('Pool: Simple 40 · Medium 50 · Complex 30 → 4 / 4 / 12 of 20 per attempt');
  });

  it('warns when a difficulty has fewer questions than an attempt takes', () => {
    const s = poolSummary({ question_count: 20, difficulty_blend: { easy: 20, medium: 20, hard: 60 }, pool_by_difficulty: { easy: 40, medium: 50, hard: 5 } });
    expect(poolWarning(s)).toBe('Complex: 5 for 12 — not enough to keep the mix.');
    expect(poolWarning(poolSummary({ question_count: 20, difficulty: 'easy', pool_size: 12 }))).toBe('Only 12 questions for 20 per attempt.');
  });

  it('without the server’s count, counts the questions the paper was made with — "at least" for a live pool', () => {
    const live = poolSummary({ question_count: 20, difficulty: 'easy', pool_mode: 'live', questions: qs(86, 0, 0) });
    expect(poolLine(live)).toBe('Pool: at least 86 Simple → 20 per attempt');
    expect(poolWarning(live)).toBeNull();
    const fixed = poolSummary({ question_count: 20, difficulty_blend: { easy: 30, medium: 30, hard: 40 }, questions: qs(6, 6, 8) });
    // A composed paper of exactly one attempt's questions is not a pool: every attempt gets the same set.
    expect(poolLine(fixed)).toBe('Same 20 questions every attempt: Simple 6 · Medium 6 · Complex 8 (order shuffled)');
    expect(poolLine(poolSummary({ question_count: 20, shuffle_questions: false, difficulty_blend: { easy: 30, medium: 30, hard: 40 }, questions: qs(6, 6, 8) }))).toBe('Same 20 questions every attempt: Simple 6 · Medium 6 · Complex 8');
  });

  it('falls back to a plain count, and says nothing when nothing is known', () => {
    expect(poolLine(poolSummary({ question_count: 20, question_ids: Array(50).fill('x') }))).toBe('Pool: 50 questions → 20 per attempt');
    expect(poolLine(poolSummary({ question_count: 20 }))).toBeNull();
    expect(poolSummary({ question_count: 0 })).toBeNull();
  });
});

describe('a Mixed paper shows how many of each difficulty its unit has', async () => {
  const { placeLevelCounts, poolPlaceKey, unitPoolLine } = await import('./assessment-pool-summary');
  const place = { tnpsc_group_id: 'ssc-chsl-tier-1', tnpsc_stage_id: 'ssc-chsl-tier-1-exam', track: 'practice', tnpsc_scope: 'unit', tnpsc_unit_id: 'c1-english-language-vocabulary', tnpsc_language: 'hindi', title: 'SSC CHSL Tier-1 (Hindi) — Vocabulary' };
  const rows = [
    { ...place, question_count: 20, difficulty: 'hard', questions: qs(0, 0, 226) },
    { ...place, question_count: 20, difficulty: 'medium', questions: qs(0, 205, 0) },
    { ...place, question_count: 20, difficulty: 'easy', questions: qs(86, 0, 0) },
    { ...place, tnpsc_language: 'english', question_count: 20, difficulty: 'easy', questions: qs(40, 0, 0) },
  ];
  const mixed = { ...place, question_count: 20, difficulty: 'mixed', difficulty_blend: { easy: 20, medium: 20, hard: 60 }, questions: qs(4, 4, 12) };

  it('from the Simple, Medium and Complex papers on the same unit and language', () => {
    const counts = placeLevelCounts([...rows, mixed]).get(poolPlaceKey(mixed)!);
    expect(counts).toEqual({ hard: 226, medium: 205, easy: 86 });
    expect(unitPoolLine(poolSummary(mixed), counts)).toBe('Unit has Simple 86 · Medium 205 · Complex 226 → 4 / 4 / 12 of 20 per attempt');
  });

  it('shows — for a difficulty no paper there draws from, and nothing for a one-difficulty paper', () => {
    const counts = placeLevelCounts(rows.slice(0, 2)).get(poolPlaceKey(mixed)!);
    expect(unitPoolLine(poolSummary(mixed), counts)).toBe('Unit has Simple — · Medium 205 · Complex 226 → 4 / 4 / 12 of 20 per attempt');
    expect(unitPoolLine(poolSummary(rows[0]), counts)).toBeNull();
  });
});

describe('a Mixed paper is created as a live pool the server deals its mix from', async () => {
  const { describePool } = await import('./assessment-pool');
  const base = { source: 'bank' as const, shuffle: true, composed: true, stageId: 'ssc-chsl-tier-1-exam', unitIds: ['c1-english-language-vocabulary'], difficulty: 'hard' as const, language: 'hindi' };
  it('live, with the unit and language and no single difficulty', () => {
    const p = describePool({ ...base, blendLive: true });
    expect(p.mode).toBe('live');
    expect(p.filter).toMatchObject({ unit_ids: ['c1-english-language-vocabulary'], language: 'hindi', difficulty: null });
  });
  it('stays fixed when it is not shuffled, and a mock or full set (no blendLive) stays fixed', () => {
    expect(describePool({ ...base, blendLive: true, shuffle: false }).mode).toBe('fixed');
    expect(describePool(base).mode).toBe('fixed');
  });
  it('the card reads the server’s counts and the stored count from a slim row', () => {
    const live = poolSummary({ question_count: 20, pool_mode: 'live', difficulty_blend: { easy: 20, medium: 20, hard: 60 }, pool_size: 517, pool_by_difficulty: { easy: 86, medium: 205, hard: 226 }, stored_question_count: 20 });
    expect(poolLine(live)).toBe('Pool: Simple 86 · Medium 205 · Complex 226 → 4 / 4 / 12 of 20 per attempt');
    expect(poolLine(poolSummary({ question_count: 20, stored_question_count: 50 }))).toBe('Pool: 50 questions → 20 per attempt');
  });
});

describe('a level made for every language counts for each language’s Mixed paper', async () => {
  const { placeLevelCounts, unitCountsFor, unitPoolLine } = await import('./assessment-pool-summary');
  const place = { tnpsc_group_id: 'ssc-chsl-tier-1', tnpsc_stage_id: 'ssc-chsl-tier-1-exam', track: 'practice', tnpsc_scope: 'unit', tnpsc_unit_id: 'c1-english-language-vocabulary' };
  it('Hindi Medium and Complex, plus the Simple paper that names no language', () => {
    const rows = [
      { ...place, title: 'SSC CHSL Tier-1 (Hindi) — Vocabulary · Complex', question_count: 20, difficulty: 'hard', pool_size: 226 },
      { ...place, title: 'SSC CHSL Tier-1 (Hindi) — Vocabulary · Medium', question_count: 20, difficulty: 'medium', pool_size: 205 },
      { ...place, title: 'SSC CHSL Tier-1 — Vocabulary · Simple', question_count: 20, difficulty: 'easy', pool_size: 199 },
    ];
    const mixed = { ...place, title: 'SSC CHSL Tier-1 (Hindi) — Vocabulary · Mixed', question_count: 20, difficulty_blend: { easy: 20, medium: 20, hard: 60 }, pool_size: 20 };
    const counts = unitCountsFor(placeLevelCounts([...rows, mixed]), mixed);
    expect(unitPoolLine(poolSummary(mixed), counts)).toBe('Unit has Simple 199 · Medium 205 · Complex 226 → 4 / 4 / 12 of 20 per attempt');
  });
});
