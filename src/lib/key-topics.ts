/**
 * Key topics — the printed topics of a syllabus unit, and what the question bank holds for each.
 *
 * A key-topic paper is a practice paper about one topic of one unit. The question bank is tagged
 * by subject and chapter (the sheet's "Topic" column is stored as `chapter`), so the bridge from
 * "Citizenship, Fundamental Rights and Fundamental Duties" to the questions that carry it is the
 * chapter's *name*. This reads the bank and says, per topic, how many questions it can supply —
 * so an admin picks a topic the bank can fill, and the paper is then drawn from that topic alone.
 */
import { unitTopics, type TnpscStage, type TnpscSyllabusUnit, type TnpscTopic } from '@/config/tnpsc';
import { questionInUnit } from '@/lib/unit-pool';

/** Compare names the way a reader would: case, punctuation and "&" are noise. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/\band\b/g, ' ')
    // Unicode-aware so Tamil survives; combining marks are kept because Tamil vowel signs are
    // marks, not letters, and dropping them folds different words together.
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A name with and without its parenthetical gloss: "இலக்கணம் (Grammar)" → both forms. */
function spellings(raw: string): string[] {
  const out = new Set([norm(raw), norm(raw.replace(/\([^)]*\)/g, ' '))]);
  out.delete('');
  return [...out];
}

const topicKeyCache = new WeakMap<TnpscTopic, Set<string>>();

/** Every spelling under which a tag may name this topic. */
function topicKeys(topic: TnpscTopic): Set<string> {
  let keys = topicKeyCache.get(topic);
  if (!keys) {
    keys = new Set([...spellings(topic.name), ...spellings(topic.id.replace(/-/g, ' '))]);
    topicKeyCache.set(topic, keys);
  }
  return keys;
}

/** What a question's own tags call its topic — the chapter first, then the topic and subtopic. */
function tagLabels(q: any): string[] {
  const labels: string[] = [];
  for (const v of [q?.chapter, q?.topic, q?.subtopic]) {
    if (typeof v !== 'string' || !v.trim()) continue;
    labels.push(...spellings(v));
    // "Writing Skills – Prepositions": the leading piece names the group, the rest the topic.
    for (const piece of v.split(/\s[–—-]\s|:\s/)) labels.push(...spellings(piece));
  }
  return labels;
}

/** Whether a bank question is about this topic, by the name its tags give it. */
export function questionInTopic(q: any, topic: TnpscTopic): boolean {
  const keys = topicKeys(topic);
  return tagLabels(q).some(label => keys.has(label));
}

/**
 * Whether a bank question belongs to a key topic, given the topic as the admin chose it (a category name such as
 * "Synonyms and antonyms", or its code "synonyms-and-antonyms").
 *
 * The question may carry that topic in `category` — as the name or as the code — or, as SSC CHSL's sheets upload it,
 * in its subtopic, topic or chapter. Case, punctuation, "&"/"and" and hyphens are ignored. An exact `category` match
 * (how TNPSC's questions are tagged) still matches. Build once per topic and test each question with the result.
 */
export function keyTopicMatcher(wanted: string): (q: any) => boolean {
  const keys = new Set<string>();
  const add = (s: string) => {
    for (const k of [...spellings(s), ...spellings(s.replace(/-/g, ' '))]) {
      keys.add(k);
      // "Synonym" / "Synonyms", "Idiom" / "Idioms": a sheet may use either.
      if (/[a-z]s$/.test(k)) keys.add(k.slice(0, -1));
      else if (/[a-z]$/.test(k)) keys.add(`${k}s`);
    }
  };
  add(wanted);
  // A combined topic ("Synonyms and antonyms", "Idioms & phrases") also takes questions tagged with one of its parts,
  // as the sheets often file them separately ("Synonyms", "Antonyms").
  const parts = wanted.split(/\s+(?:and|&)\s+/i).map(p => p.trim()).filter(Boolean);
  if (parts.length > 1) parts.forEach(add);
  if (keys.size === 0) return () => false;
  return (q: any) => {
    for (const v of [q?.category, q?.sub_category, q?.subcategory, q?.subtopic, q?.topic, q?.chapter]) {
      if (typeof v !== 'string' || !v.trim()) continue;
      for (const s of [...spellings(v), ...spellings(v.replace(/-/g, ' '))]) if (keys.has(s)) return true;
      // "Writing Skills – Prepositions": the leading piece names the group, the rest the topic.
      for (const piece of v.split(/\s[–—-]\s|:\s/)) for (const s of spellings(piece)) if (keys.has(s)) return true;
    }
    return false;
  };
}

/** The most specific name a question's own tags give its topic. */
function ownTopicName(q: any): string | null {
  for (const v of [q?.subtopic, q?.sub_category, q?.subcategory, q?.category, q?.chapter, q?.topic]) {
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return null;
}

/**
 * The names the bank files a unit's questions under that no key topic picks up, with how many each holds — most
 * first. What an admin checks when a topic reads 0: these are the names to merge into it on the Topic Names page.
 */
export function unmatchedTopicNames(
  inUnit: any[],
  topicNames: string[],
): Array<{ name: string; count: number }> {
  const matchers = topicNames.map(keyTopicMatcher);
  const counts = new Map<string, number>();
  for (const q of inUnit) {
    if (matchers.some(m => m(q))) continue;
    const name = ownTopicName(q) ?? '(no topic)';
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * How many bank questions each of a unit's topics can supply, by topic id.
 *
 * Only questions the bank places in the unit are counted, so a chapter of the same name in another
 * unit's subject is not.
 */
export function bankTopicCounts(
  stage: TnpscStage | undefined,
  unit: TnpscSyllabusUnit | undefined,
  questions: any[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  if (!stage || !unit) return counts;
  const topics = unitTopics(stage, unit);
  for (const t of topics) counts[t.id] = 0;
  if (topics.length === 0) return counts;
  for (const q of questions) {
    if (!questionInUnit(stage, q, unit)) continue;
    for (const t of topics) {
      if (questionInTopic(q, t)) counts[t.id] += 1;
    }
  }
  return counts;
}

/**
 * The chapter names, exactly as the bank spells them, that carry this topic's questions.
 *
 * What a paper filters its pool by: choosing the topic selects these chapters, so the paper is
 * drawn from that topic and nothing else in the unit.
 */
export function chaptersForTopic(questions: any[], topic: TnpscTopic): string[] {
  const chapters = new Set<string>();
  for (const q of questions) {
    const chapter = typeof q?.chapter === 'string' ? q.chapter.trim() : '';
    if (chapter && questionInTopic(q, topic)) chapters.add(q.chapter);
  }
  return [...chapters];
}

/**
 * The key-topic choices for a unit: its official categories (from the uploaded sheets), in syllabus order, each
 * with how many bank questions carry exactly that name. A name the sheets never used is not offered — it is
 * fixed on the Topic Names page instead. Null when the unit has no official list yet, so the caller falls back
 * to the bank's own categories.
 *
 * What a key-topic paper is chosen from: the category is the tag on a question (e.g. அணியிலக்கணம்), so a paper
 * drawn from one category takes that category's questions.
 */
export function officialCategoryOptions(
  official: Array<{ name: string }>,
  bank: Array<{ name: string; count: number }>,
): Array<{ name: string; count: number }> | null {
  if (official.length === 0) return null;
  const counts = new Map(bank.map(c => [c.name, c.count]));
  return official.map(c => ({ name: c.name, count: counts.get(c.name) ?? 0 }));
}

/**
 * The categories the question bank gives a unit's questions, with how many each holds — most first.
 *
 * The admin's key-topic choices before the unit has an official list (and the counts shown beside it after).
 */
export function bankCategoryCounts(
  stage: TnpscStage | undefined,
  unit: TnpscSyllabusUnit | undefined,
  questions: any[],
): Array<{ name: string; count: number }> {
  if (!stage || !unit) return [];
  const counts = new Map<string, number>();
  for (const q of questions) {
    const name = typeof q?.category === 'string' ? q.category.trim() : '';
    if (!name || !questionInUnit(stage, q, unit)) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
