/**
 * The two levels a report shows a question under: its key topic (the category) and the topic under that.
 *
 * Some SSC CHSL questions come back one level too high. The server files them under an older key topic as their
 * category ("Number systems") with the sheet's Sub-category ("Computation of whole numbers") as their sub-category,
 * when the Sub-category *is* the unit's key topic. Where a question's sub-category is one of its unit's key topics
 * and its category is not, the report moves both up a level: the key topic becomes the category, and the sheet's
 * Topic ("Simplification (BODMAS)") — or "General" when there is none — sits under it.
 */
import { SSC_CHSL_GROUPS } from '@/config/ssc-chsl';
import { TNPSC_GROUPS, stageUnits, type TnpscSyllabusUnit } from '@/config/tnpsc';

const norm = (s: string | null | undefined) =>
  (s ?? '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();

let unitIndex: Map<string, TnpscSyllabusUnit> | null = null;
function unitById(id: string): TnpscSyllabusUnit | undefined {
  if (!unitIndex) {
    unitIndex = new Map();
    for (const g of TNPSC_GROUPS) for (const st of g.stages) for (const { unit } of stageUnits(st)) unitIndex.set(unit.id, unit);
  }
  return unitIndex.get(id);
}

let chslUnits: TnpscSyllabusUnit[] | null = null;
function sscChslUnits(): TnpscSyllabusUnit[] {
  if (!chslUnits) chslUnits = SSC_CHSL_GROUPS.flatMap(g => g.stages.flatMap(st => stageUnits(st).map(x => x.unit)));
  return chslUnits;
}

const keyTopics = (u: TnpscSyllabusUnit) => new Set((u.topics ?? []).map(t => norm(t.name)));

export interface ReportLevelInput {
  category?: string | null;
  subtopic?: string | null;
  subtopic_name?: string | null;
  topic?: string | null;
  chapter?: string | null;
  unit_id?: string | null;
  unit_name?: string | null;
}

/** The category and sub-category to show; either is null when the question has none. */
export function reportLevels(q: ReportLevelInput): { category: string | null; subtopic: string | null } {
  const category = (q.category ?? '').trim() || null;
  const subtopic = (q.subtopic ?? q.subtopic_name ?? '').trim() || null;
  const asIs = { category, subtopic };
  if (!subtopic) return asIs;

  // The question's own unit when the server names it; otherwise only SSC CHSL's units, which this is about.
  const own = q.unit_id ? unitById(q.unit_id) : undefined;
  const units = own ? [own] : q.unit_id ? [] : sscChslUnits();
  const sub = norm(subtopic);
  // Its sub-category is a key topic of its unit, and its category is either not one or the same one repeated.
  const unit = units.find(u => keyTopics(u).has(sub) && (!keyTopics(u).has(norm(category)) || norm(category) === sub));
  if (!unit) return asIs;

  // What sits under the key topic: the sheet's Topic, when the question carries one that is not just a level above.
  const above = new Set([sub, norm(category), norm(unit.name), norm(q.unit_name)]);
  const below = [q.topic, q.chapter].map(v => (v ?? '').trim()).find(v => v && !above.has(norm(v))) ?? null;
  return { category: subtopic, subtopic: below };
}
