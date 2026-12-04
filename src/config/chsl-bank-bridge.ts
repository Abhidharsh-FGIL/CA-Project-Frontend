/**
 * Placing the question bank's existing NTPC and TNPSC questions in SSC CHSL units.
 *
 * CHSL is a new exam, so no question in the bank is tagged with a CHSL unit yet. What the bank does hold — 34,000 questions —
 * is RRB NTPC's (subject "Mathematics", topic "Number System"; subject "General Awareness", topic "History of India") and
 * TNPSC's (subject "English", "Aptitude", "General Studies"). Their subject matter overlaps CHSL's, and
 * `SSC_CHSL_Question_Match_NTPC_TNPSC.xlsx` lists which NTPC and TNPSC topic stands for which CHSL topic. This is that list,
 * written as rules the unit picker can apply, so a CHSL paper can be built from questions that already exist.
 *
 * A rule names the words a question's own tags must contain and the CHSL units they point to. It is a bridge, not a re-tag:
 * a question stays in the bank under its own subject and topic, and the picker simply also offers it to the CHSL unit.
 * A question that names a CHSL unit itself (`c1-…`, `c2-…`, or a subject and topic that say so) never reaches this file.
 *
 * Deliberately left out, because the match sheet says so: everything Tamil Nadu-specific (state history, geography, economy,
 * current affairs), the Tamil paper, English literature and technical terms, and the railway-flavoured NTPC topics.
 *
 * Only Computer Knowledge (Tier II) still borrows: NTPC's computer questions. English Language, General Intelligence and
 * Reasoning, Quantitative Aptitude and General Awareness take CHSL's own uploaded questions only (`lib/unit-pool.ts` keeps
 * every other route out of them too), so their maths, reasoning and awareness rules are gone. Their units stay in `U`
 * because they are CHSL's.
 */

/** A CHSL unit's id without its tier prefix (`c1-` / `c2-`): the subject's name and the unit's name, slugged. */
const U = {
  // English Language
  vocabulary: 'english-language-vocabulary',
  spelling: 'english-language-spelling',
  grammar: 'english-language-grammar',
  transformation: 'english-language-sentence-transformation',
  comprehension: 'english-language-comprehension',
  // General Intelligence and Reasoning
  analogy: 'general-intelligence-and-reasoning-analogy',
  classification: 'general-intelligence-and-reasoning-classification',
  series: 'general-intelligence-and-reasoning-series-and-patterns',
  coding: 'general-intelligence-and-reasoning-coding-and-operations',
  spatial: 'general-intelligence-and-reasoning-spatial-and-non-verbal-reasoning',
  logical: 'general-intelligence-and-reasoning-logical-and-analytical-reasoning',
  social: 'general-intelligence-and-reasoning-intelligence-and-social-reasoning',
  // Quantitative Aptitude
  numbers: 'quantitative-aptitude-number-systems',
  arithmetic: 'quantitative-aptitude-fundamental-arithmetic',
  algebra: 'quantitative-aptitude-algebra',
  geometry: 'quantitative-aptitude-geometry',
  mensuration: 'quantitative-aptitude-mensuration',
  trigonometry: 'quantitative-aptitude-trigonometry',
  dataInterpretation: 'quantitative-aptitude-data-interpretation',
  statistics: 'quantitative-aptitude-statistics-and-probability',
  // General Awareness
  currentAffairs: 'general-awareness-current-affairs',
  history: 'general-awareness-history',
  geography: 'general-awareness-geography',
  polity: 'general-awareness-indian-polity-and-general-policy',
  economy: 'general-awareness-economy',
  science: 'general-awareness-general-science',
  culture: 'general-awareness-culture-and-miscellaneous-general-knowledge',
  // Computer Knowledge (Tier II)
  computers: 'computer-knowledge-computer-fundamentals',
  operatingSystems: 'computer-knowledge-operating-systems',
  office: 'computer-knowledge-microsoft-office',
  internet: 'computer-knowledge-internet-and-email',
} as const;

/** Every unit id (without tier prefix) the bridge can name. Exported so a test can check each exists in the catalog. */
export const BRIDGE_UNIT_KEYS: string[] = Object.values(U);

type Unit = (typeof U)[keyof typeof U];
interface Rule {
  /** Normalised phrases; the rule fires when any appears as whole words in the question's tags. */
  any: string[];
  units: Unit[];
}

const COMPUTER_UNITS: Unit[] = [U.computers, U.operatingSystems, U.office, U.internet];

/** NTPC's computer questions (General Awareness → "Basics of Computers and Computer Applications"): the one borrowing left. */
const COMPUTERS: Rule[] = [
  { any: ['basics of computers and computer applications', 'basics of computers', 'computer applications', 'computers', 'computer'], units: COMPUTER_UNITS },
];

/** What a unit id of another exam stands for, when its tags say nothing more. Keyed by the id without its exam prefix. */
const UNIT_FALLBACK: Record<string, Unit[]> = {
  // RRB NTPC (`n1-`, `n2-`, `ng-`)
  'ga-computers': COMPUTER_UNITS,
};

/** Tags that rule a question out wherever they appear: content CHSL does not examine, or too narrow to be worth it. */
const EXCLUDED = [
  'phobias', 'transport systems', 'public sector organizations', 'public sector organisations',
  // TNPSC's Tamil Nadu history unit, its English paper's translation, letters and set texts.
  'socio political movements of tamil nadu', 'translation', 'letter writing', 'types of letters', 'literary works', 'prescribed poems',
  'prescribed prose', 'technical terms',
];

/**
 * Tamil Nadu content is state-specific and SSC asks national content. Read from the most specific tag: TNPSC's economy unit is
 * printed "Indian Economy and Development Administration in Tamil Nadu", and most of its topics (RBI, GST, five-year plans) are
 * national; only a topic that itself names Tamil Nadu is left out. A question whose only tag names Tamil Nadu is left out too.
 */
const STATE = ['tamil nadu', 'tamilnadu'];

/** Lower-case words with single spaces and a space at each end, so a phrase is found only as whole words. */
function key(s: unknown): string {
  if (typeof s !== 'string') return ' ';
  const k = s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  return k ? ` ${k} ` : ' ';
}

const has = (hay: string, phrase: string) => hay.includes(` ${phrase} `);

type Group = 'maths' | 'reasoning' | 'aptitude' | 'awareness';

/** Which family of bank questions a Subject belongs to, or null when it is none of the ones CHSL can borrow from. */
function groupOf(subject: string): Group | null {
  if (!subject.trim()) return null;
  // English (TNPSC's General English) is not borrowed: CHSL's English Language units take CHSL's own questions only.
  if (has(subject, 'english')) return null;
  if (has(subject, 'aptitude') && !has(subject, 'quantitative')) return 'aptitude';
  if (['mathematics', 'maths', 'quantitative aptitude', 'arithmetic'].some(p => has(subject, p))) return 'maths';
  if (['reasoning', 'general intelligence'].some(p => has(subject, p))) return 'reasoning';
  const awareness = [
    'general awareness', 'general studies', 'current affairs', 'current events', 'general science', 'general knowledge', 'geography', 'history',
    'indian polity', 'polity', 'indian economy', 'economy', 'science',
  ];
  return awareness.some(p => has(subject, p)) ? 'awareness' : null;
}

/** Maths, reasoning and aptitude questions are no longer borrowed; of General Awareness, only computers. */
const RULES: Record<Group, Rule[]> = {
  maths: [],
  reasoning: [],
  aptitude: [],
  awareness: COMPUTERS,
};

export interface BankTags {
  subject?: string | null;
  chapter?: string | null;
  topic?: string | null;
  subtopic?: string | null;
  /** The unit a question names when it names one of another exam's (`n1-ma-algebra`, `g4-gs-indian-polity`, or the other tier's `c2-…`). */
  unitId?: string | null;
}

const CACHE = new Map<string, string[]>();

/**
 * The CHSL units (ids without tier prefix) a bank question belongs to, by the tags it already carries. Empty when its tags are
 * not ones the match sheet bridges.
 */
export function chslUnitKeys(tags: BankTags): string[] {
  const cacheKey = [tags.subject, tags.chapter, tags.topic, tags.subtopic, tags.unitId].map(v => v ?? '').join('\u0001');
  const hit = CACHE.get(cacheKey);
  if (hit) return hit;
  const out = compute(tags);
  CACHE.set(cacheKey, out);
  return out;
}

function compute(tags: BankTags): string[] {
  // The other tier's own id ("c2-english-language-grammar" while building Tier I) is the same unit.
  const unitId = (tags.unitId ?? '').trim();
  const sibling = /^c[12]-(.+)$/.exec(unitId);
  if (sibling) return BRIDGE_UNIT_KEYS.includes(sibling[1]) ? [sibling[1]] : [];

  const subject = key(tags.subject);
  // Most specific first: the sub-topic, then the topic, then the chapter, and the Subject last.
  const levels = [key(tags.subtopic), key(tags.topic), key(tags.chapter)].filter(k => k.trim());
  const hay = [subject, ...levels].join('');
  if (EXCLUDED.some(p => has(hay, p))) return [];
  const statewide = (k: string) => STATE.some(p => has(k, p));
  if (levels.length > 0 ? statewide(levels[0]) : statewide(subject)) return [];

  const found = new Set<string>();
  const group = groupOf(subject);
  if (group) {
    /*
     * The first tag that names anything decides, so "Writing Skills → Jumbled sentences" is Sentence Transformation alone and
     * not every unit "Writing Skills" could mean. Within it the longest phrase wins: "Phrasal verbs" is Vocabulary, not
     * Grammar for its "verbs". Rules naming the same phrase ("Geometry and Trigonometry") all stand.
     */
    for (const text of [...levels, subject]) {
      let best = 0;
      const hits: Array<{ rule: Rule; len: number }> = [];
      for (const rule of RULES[group]) {
        const len = Math.max(0, ...rule.any.filter(p => has(text, p)).map(p => p.length));
        if (len > 0) hits.push({ rule, len });
        best = Math.max(best, len);
      }
      if (best > 0) {
        hits.filter(h => h.len === best).forEach(h => h.rule.units.forEach(u => found.add(u)));
        break;
      }
    }
  }

  if (found.size === 0 && unitId) {
    const family = unitId.replace(/^(?:n[12g]|g\d+)-/, '');
    (UNIT_FALLBACK[family] ?? []).forEach(u => found.add(u));
  }
  return [...found];
}

/** Whether a question's tags name content CHSL leaves out (Tamil Nadu, translation, set texts…), whichever route would place it. */
export function chslExcluded(tags: BankTags): boolean {
  const subject = key(tags.subject);
  const levels = [key(tags.subtopic), key(tags.topic), key(tags.chapter)].filter(k => k.trim());
  if (EXCLUDED.some(p => has([subject, ...levels].join(''), p))) return true;
  return STATE.some(p => has(levels.length > 0 ? levels[0] : subject, p));
}

/** The bridge's tables, read-only, for exporting the mapping to the backend team. */
export const CHSL_BRIDGE_TABLES = { rules: RULES, excluded: EXCLUDED, state: STATE, unitFallback: UNIT_FALLBACK } as const;
