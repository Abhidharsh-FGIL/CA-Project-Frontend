/**
 * "From how many questions, and how many of them per attempt": the line on each assessment card.
 *
 *   Pool: 86 Simple → 20 per attempt
 *   Pool: Simple 40 · Medium 50 · Complex 30 → 6 / 6 / 8 of 20 per attempt
 *
 * The pool is what an attempt is dealt from. For a live pool that is the stored questions **plus** whatever in the bank
 * matches the paper's rule today (BACKEND_LIVE_POOL.md §C.3), which only the server can count — so the server's figures
 * (`pool_size`, `pool_by_difficulty`, see BACKEND_POOL_COUNTS.md) are used when it sends them. Until then the questions
 * the paper was made with are counted, and for a live pool that is a floor ("at least"), since the bank may have grown.
 */
import { asQuestionDifficulty, type QuestionDifficulty } from '@/lib/eval-difficulty';
import { storedBlend } from '@/lib/assessment-blend';
import { blendTargets } from '@/lib/difficulty-blend';
import { readTnpscTag } from '@/lib/tnpscAdminApi';

export type Level = Extract<QuestionDifficulty, 'easy' | 'medium' | 'hard'>;
export const LEVELS: Level[] = ['easy', 'medium', 'hard'];
export const LEVEL_NAME: Record<Level, string> = { easy: 'Simple', medium: 'Medium', hard: 'Complex' };

export interface PoolSummary {
  /** Questions an attempt can be dealt from; null when nothing says. */
  total: number | null;
  /** The same, by difficulty; null when the difficulties are not known. */
  byLevel: Record<Level, number> | null;
  /** Questions per attempt. */
  perAttempt: number;
  /** How many of each difficulty an attempt takes: the paper's mix, or all of its one level; null when neither is set. */
  needed: Record<Level, number> | null;
  /** The counts came from the server (true) or from the questions the paper was made with (false). */
  fromServer: boolean;
  /** A live pool counted from its stored questions: the real pool may be larger. */
  atLeast: boolean;
  /** Difficulties the pool has fewer of than an attempt needs. */
  short: Level[];
  /** The pool is exactly one attempt's worth: every attempt gets the same questions (only their order may change). */
  sameEveryAttempt: boolean;
  /** Questions are dealt in a new order each attempt. */
  shuffled: boolean;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);

function levelsOf(raw: unknown): Record<Level, number> | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const easy = num(r.easy ?? r.simple);
  const medium = num(r.medium);
  const hard = num(r.hard ?? r.complex);
  return easy == null && medium == null && hard == null ? null : { easy: easy ?? 0, medium: medium ?? 0, hard: hard ?? 0 };
}

/** The stored questions by difficulty, when the row carries them with their difficulties. */
function storedLevels(row: any): { counts: Record<Level, number>; total: number } | null {
  const qs: any[] = Array.isArray(row?.questions) ? row.questions : [];
  if (qs.length === 0) return null;
  const counts: Record<Level, number> = { easy: 0, medium: 0, hard: 0 };
  let known = 0;
  for (const q of qs) {
    const d = asQuestionDifficulty(q?.difficulty);
    if (d === 'easy' || d === 'medium' || d === 'hard') {
      counts[d] += 1;
      known += 1;
    }
  }
  // Only trusted when every question says its difficulty; otherwise the split would be short.
  return known === qs.length ? { counts, total: qs.length } : null;
}

export function poolSummary(row: any): PoolSummary | null {
  const perAttempt = num(row?.question_count) ?? 0;
  if (!perAttempt) return null;
  const live = row?.pool_mode === 'live';

  let total = num(row?.pool_size);
  let byLevel = levelsOf(row?.pool_by_difficulty);
  const fromServer = total != null || byLevel != null;
  if (byLevel && total == null) total = byLevel.easy + byLevel.medium + byLevel.hard;

  if (!fromServer) {
    const stored = storedLevels(row);
    if (stored) {
      byLevel = stored.counts;
      total = stored.total;
    } else {
      const ids = Array.isArray(row?.question_ids) ? row.question_ids.length : num(row?.stored_question_count);
      total = ids || (Array.isArray(row?.questions) && row.questions.length ? row.questions.length : null);
    }
  }

  const blend = storedBlend(row);
  const single = asQuestionDifficulty(row?.difficulty);
  const needed: Record<Level, number> | null = blend
    ? blendTargets(perAttempt, blend)
    : single === 'easy' || single === 'medium' || single === 'hard'
      ? { easy: 0, medium: 0, hard: 0, [single]: perAttempt }
      : null;

  const short = byLevel && needed ? LEVELS.filter(l => needed[l] > byLevel![l]) : [];
  const shuffled = row?.shuffle_questions !== false;
  if (total == null && !byLevel) return { total: null, byLevel: null, perAttempt, needed, fromServer, atLeast: false, short: [], sameEveryAttempt: false, shuffled };
  const atLeast = live && !fromServer;
  return { total, byLevel, perAttempt, needed, fromServer, atLeast, short, sameEveryAttempt: !atLeast && total === perAttempt, shuffled };
}

/** The card line: "Pool: 86 Simple → 20 per attempt", or null when the pool is not known. */
export function poolLine(s: PoolSummary | null): string | null {
  if (!s || s.total == null) return null;
  const pre = s.atLeast ? 'at least ' : '';
  // A composed paper (a Mixed set, a full mock) holds exactly one attempt's questions: it is not a pool to draw from.
  if (s.sameEveryAttempt) {
    const mix = s.byLevel ? `: ${LEVELS.filter(l => s.byLevel![l] > 0).map(l => `${LEVEL_NAME[l]} ${s.byLevel![l]}`).join(' · ')}` : '';
    return `Same ${s.total} questions every attempt${mix}${s.shuffled ? ' (order shuffled)' : ''}`;
  }
  const usedLevels = s.needed ? LEVELS.filter(l => s.needed![l] > 0) : [];

  // One difficulty: "86 Simple → 20 per attempt".
  if (usedLevels.length === 1 && s.byLevel) {
    const l = usedLevels[0];
    return `Pool: ${pre}${s.byLevel[l]} ${LEVEL_NAME[l]} → ${s.perAttempt} per attempt`;
  }
  // A mix: "Simple 40 · Medium 50 · Complex 30 → 6 / 6 / 8 of 20 per attempt".
  if (s.byLevel) {
    const pool = LEVELS.map(l => `${LEVEL_NAME[l]} ${s.byLevel![l]}`).join(' · ');
    const take = s.needed ? `${LEVELS.map(l => s.needed![l]).join(' / ')} of ${s.perAttempt}` : `${s.perAttempt}`;
    return `Pool: ${pre}${pool} → ${take} per attempt`;
  }
  return `Pool: ${pre}${s.total} questions → ${s.perAttempt} per attempt`;
}

/** Why the pool cannot fill an attempt, or null when it can. */
export function poolWarning(s: PoolSummary | null): string | null {
  if (!s || s.total == null || s.atLeast) return null;
  if (s.total < s.perAttempt) return `Only ${s.total} questions for ${s.perAttempt} per attempt.`;
  if (s.short.length && s.byLevel && s.needed) {
    return s.short.map(l => `${LEVEL_NAME[l]}: ${s.byLevel![l]} for ${s.needed![l]}`).join(' · ') + ' — not enough to keep the mix.';
  }
  return null;
}

// ─── A Mixed paper's unit counts, from the single-level papers beside it ───────────────────────────────────────────

/** Where a paper is placed and in which language: papers that share it draw from the same questions. */
export function poolPlaceKey(row: any): string | null {
  const t = readTnpscTag(row);
  if (!t.stage_id || !(t.unit_id || t.section_name)) return null;
  const lang = (typeof t.ntpc_language === 'string' && t.ntpc_language !== 'both' ? t.ntpc_language : null) ?? t.language ?? '';
  return [t.stage_id, t.track ?? '', t.scope ?? '', t.unit_id ?? '', t.topic_id ?? '', t.section_name ?? '', lang].join('|');
}

/**
 * For each place, how many questions of each difficulty it holds — read off the papers there that draw from one difficulty
 * ("Vocabulary · Complex": 226 Complex). A level no paper there draws from is left out (unknown, not zero).
 */
export function placeLevelCounts(rows: any[]): Map<string, Partial<Record<Level, number>>> {
  const out = new Map<string, Partial<Record<Level, number>>>();
  for (const row of rows ?? []) {
    const key = poolPlaceKey(row);
    const s = poolSummary(row);
    if (!key || !s || s.total == null || s.sameEveryAttempt || !s.needed) continue;
    const used = LEVELS.filter(l => s.needed![l] > 0);
    if (used.length !== 1) continue;
    const l = used[0];
    const n = s.byLevel ? s.byLevel[l] : s.total;
    const prev = out.get(key) ?? {};
    prev[l] = Math.max(prev[l] ?? 0, n);
    out.set(key, prev);
  }
  return out;
}

/** A Mixed paper's counts as the unit has them: "Unit has Simple 86 · Medium 205 · Complex 226 → 4 / 4 / 12 of 20 per attempt". */
export function unitPoolLine(s: PoolSummary | null, unit: Partial<Record<Level, number>> | undefined): string | null {
  if (!s || !s.needed || !unit) return null;
  const used = LEVELS.filter(l => s.needed![l] > 0);
  if (used.length < 2 || !used.some(l => unit[l] != null)) return null;
  const has = used.map(l => `${LEVEL_NAME[l]} ${unit[l] ?? '—'}`).join(' · ');
  return `Unit has ${has} → ${used.map(l => s.needed![l]).join(' / ')} of ${s.perAttempt} per attempt`;
}

/**
 * A paper's unit counts: those of papers in its own language first, then — for any difficulty still missing — those of
 * papers on the same unit made for every language ("SSC CHSL Tier-1 — Vocabulary · Simple" names none), which draw from
 * the same questions.
 */
export function unitCountsFor(map: Map<string, Partial<Record<Level, number>>>, row: any): Partial<Record<Level, number>> | undefined {
  const key = poolPlaceKey(row);
  if (!key) return undefined;
  const anyLanguage = key.replace(/\|[^|]*$/, '|');
  const own = map.get(key);
  const shared = key === anyLanguage ? undefined : map.get(anyLanguage);
  if (!own && !shared) return undefined;
  return { ...shared, ...own };
}
