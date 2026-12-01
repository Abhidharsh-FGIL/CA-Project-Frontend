/**
 * Exam catalog — the shape of the aspirant portal.
 *
 *   TNPSC Group 1 ──┬── Prelims  (active)
 *                   └── Mains    (coming soon)
 *   TNPSC Group 4 ──┬── Written  (active)
 *   GAT-B         ──┬── Exam     (active)
 *
 * The types and file are still named `Tnpsc*` for continuity with the backend
 * contract (TNPSC_API_SPEC.md) — a "group" is really any examination the portal
 * prepares for, and GAT-B is one that happens not to be a TNPSC group at all.
 *
 * Each active stage exposes two test tracks:
 *   • Mock Test     — full-length, real exam pattern, gated by level
 *                     (Simple → Medium → Complex, unlocked in order)
 *   • Practice Test — syllabus based, one card per subject/topic, 30–50 questions
 *
 * This file is the *fallback* catalog. When the backend serves
 * GET /api/v1/user/tnpsc/catalog the server payload wins; until then the portal
 * renders from these constants so the hierarchy is always navigable.
 */

import { G4_SUBJECT_ALIASES, splitTag } from './g4-tag-aliases';
import { RRB_NTPC_GROUPS } from './rrb-ntpc';
import { SSC_CHSL_GROUPS } from './ssc-chsl';
import { ntpcCbt1ExamFor, ntpcFixedLevel, ntpcLevelOf } from '@/lib/ntpc-level';

// ─── Ids & levels ──────────────────────────────────────────────────────────────

export type TnpscGroupId = 'group-1' | 'group-2' | 'group-4' | 'gat-b' | 'rrb-ntpc-cbt-1' | 'rrb-ntpc-cbt-1-grad' | 'rrb-ntpc-cbt-2' | 'ssc-chsl-tier-1' | 'ssc-chsl-tier-2';
export type TnpscStageId =
  | 'group-1-prelims'
  | 'group-1-mains'
  | 'group-2-prelims'
  | 'group-2-mains'
  | 'group-4-written'
  | 'gat-b-exam'
  | 'rrb-ntpc-cbt-1-exam'
  | 'rrb-ntpc-cbt-1-grad-exam'
  | 'rrb-ntpc-cbt-2-exam'
  | 'ssc-chsl-tier-1-exam'
  | 'ssc-chsl-tier-2-exam';
export type TnpscLevel = 'simple' | 'medium' | 'complex';
export type TnpscTestType = 'mock' | 'practice';

/** Level order — a level unlocks only when the previous one is cleared. */
export const TNPSC_LEVELS: TnpscLevel[] = ['simple', 'medium', 'complex'];

/**
 * The levels the aspirant is actually offered.
 *
 * Medium and Complex are withheld for now: the papers behind them are not ready,
 * and three headings where only one has tests reads as two broken sections
 * rather than as a roadmap.
 *
 * The student portal reads this, and so does the admin placement form: while the
 * portal shows one level, a full mock is not asked which level it is — it is
 * composed to the 20/30/50 blend and filed under the one group that exists. A
 * mock that already carries another level keeps it. `TNPSC_LEVELS` still carries all three, so
 * question tagging and the coverage panel keep every level available to staff —
 * a paper can be written and tagged Medium today and appear the day this list
 * grows. Restoring a level is one entry here.
 */
export const VISIBLE_LEVELS: TnpscLevel[] = ['simple'];

/** True while the portal shows a single level, so it need not be named as one. */
export const LEVELS_HIDDEN = VISIBLE_LEVELS.length <= 1;

/**
 * What the one visible group is called while the levels are hidden.
 *
 * "Simple Level" is a difficulty, and standing alone it invites the question of
 * where the other two went. These papers are full-length and set to the official
 * pattern, so that is what the heading says.
 */
export const SINGLE_LEVEL_HEADING = 'Exam Pattern';
export const SINGLE_LEVEL_BLURB =
  'Full-length papers set to the official exam pattern — the real question count in one sitting.';

/**
 * The bundled mock pass mark (%): what a level's mock is cleared at until the server's arrives.
 *
 * Pass marks now come from the server (`GET /api/v1/user/tnpsc/pass-marks`, see src/config/pass-marks.ts); this
 * is only the starting value. Read the mark in force with `mockPassPercentage()`, not this constant.
 */
export const LEVEL_PASS_PERCENTAGE = 60;

/**
 * Sequential level progression (Simple → Medium → Complex).
 *
 * OFF: every level is open from the start — aspirants pick any difficulty in any
 * order. Levels still track "cleared" against LEVEL_PASS_PERCENTAGE as a progress
 * marker; it just doesn't gate anything.
 *
 * Flip to `true` to restore the gate. The backend must agree: with the gate off
 * server-side too, `POST .../start` must stop returning 403 LEVEL_LOCKED,
 * otherwise the portal offers a paper the API then refuses.
 */
export const LEVEL_GATE_ENABLED = false;

/**
 * Whether a level the server reports as locked is shown locked.
 *
 * OFF: every level is offered, whatever the payload says — Simple, Medium and
 * Complex are all open from the start.
 *
 * This only controls what the portal *shows*. The server runs its own gate: a
 * level it has closed arrives with `tests: []`, and `POST .../start` answers 403
 * LEVEL_LOCKED however this is set. So the backend's own
 * `TNPSC_LEVEL_GATE_ENABLED` must be off too, or an aspirant is offered a paper
 * the API then refuses. Where the server has closed a level, the empty state says
 * so rather than claiming nothing is published.
 */
export const LEVEL_RESPECT_SERVER_LOCK = false;

/** How many mock tests of a level must be cleared to unlock the next: 'any' | 'all'. */
export const LEVEL_UNLOCK_RULE: 'any' | 'all' = 'any';

/** Question-count band for a syllabus practice test. */
export const PRACTICE_MIN_QUESTIONS = 30;
export const PRACTICE_MAX_QUESTIONS = 50;

/**
 * The fewest questions a unit's practice paper may have to be offered. A unit the bank barely covers — three Common
 * Abbreviations questions — made a three-question "Mixed" paper that read as a real set. Below this the portal lists the
 * unit as "No paper yet", and the admin form will not create one. (Key-topic papers are small by nature and exempt.)
 */
export const MIN_UNIT_PAPER_QUESTIONS = 10;

/** Whether a unit's practice paper is big enough to offer. A paper whose size is unknown is offered. */
export const isOfferableUnitPaper = (questionCount: number | null | undefined): boolean =>
  !(typeof questionCount === 'number' && questionCount > 0 && questionCount < MIN_UNIT_PAPER_QUESTIONS);

export const LEVEL_META: Record<
  TnpscLevel,
  { label: string; order: number; blurb: string; accent: string; chip: string; ring: string }
> = {
  simple: {
    label: 'Simple',
    order: 1,
    blurb: 'Foundation level — direct, factual questions straight from the syllabus.',
    accent: 'from-emerald-500 to-teal-500',
    chip: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    ring: 'border-emerald-200 dark:border-emerald-900',
  },
  medium: {
    label: 'Medium',
    order: 2,
    blurb: 'Exam level — application, matching and statement-based questions.',
    accent: 'from-amber-500 to-orange-500',
    chip: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    ring: 'border-amber-200 dark:border-amber-900',
  },
  complex: {
    label: 'Complex',
    order: 3,
    blurb: 'Topper level — analytical, multi-concept and elimination-heavy questions.',
    accent: 'from-rose-500 to-red-500',
    chip: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    ring: 'border-rose-200 dark:border-rose-900',
  },
};

/**
 * What the fourth unit button is called: the paper that spans every difficulty.
 *
 * It was "Full Unit"; "Mixed" says what is in it — Simple, Medium and Complex together —
 * where "Full Unit" read as a length. One constant so the portal button, the admin's
 * placement card, generated titles and the report chip cannot disagree. Titles written
 * before the rename still say "Full Unit"; `unitLevelFromTitle` reads both.
 */
export const MIXED_LABEL = 'Mixed';

/** Difficulty values used by the existing test/assessment APIs → TNPSC level. */
export const DIFFICULTY_TO_LEVEL: Record<string, TnpscLevel> = {
  easy: 'simple',
  simple: 'simple',
  medium: 'medium',
  moderate: 'medium',
  hard: 'complex',
  complex: 'complex',
  difficult: 'complex',
};

export function levelIndex(level: TnpscLevel): number {
  return TNPSC_LEVELS.indexOf(level);
}

export function previousLevel(level: TnpscLevel): TnpscLevel | null {
  const i = levelIndex(level);
  return i > 0 ? TNPSC_LEVELS[i - 1] : null;
}

// ─── Catalog types ─────────────────────────────────────────────────────────────

export interface TnpscTopic {
  /** Stable slug — sent to the backend as `topic` when listing practice tests. */
  id: string;
  name: string;
}

/**
 * One numbered unit of a published syllabus, with the questions it carries.
 *
 * Units are the level the commission actually publishes counts at, and they do not
 * line up with the catalog's subjects: Group 4's Unit III is one 10-question unit
 * covering what the catalog splits into two subjects, and "Current affairs" is
 * examined inside four units rather than standing as one. Splitting a published
 * count across catalog subjects would be inventing a distribution the syllabus does
 * not state, so the panel shows the units as printed.
 */
export interface TnpscSyllabusUnit {
  id: string;
  /** Numeral as printed, e.g. "I" — rendered as the unit's eyebrow. */
  label?: string;
  name: string;
  name_ta?: string;
  /**
   * Questions this unit carries, straight from the published syllabus. Absent where the syllabus has not
   * been confirmed to split the paper that way (Group 2 starts from Group 4's units, not its counts).
   */
  questions?: number;
  /** Sub-topics as printed under the unit. */
  topics?: TnpscTopic[];
  /** Catalog subjects this unit covers, when its topics come from the catalog instead. */
  subject_ids?: string[];
}

export interface TnpscSubject {
  /** Stable slug — sent to the backend as `subject`. */
  id: string;
  name: string;
  /** Tamil label, shown as a secondary line where available. */
  name_ta?: string;
  /**
   * Other names a paper may tag this subject with.
   *
   * Question papers do not use the catalog's wording — a GAT-B paper tags its
   * cloning questions "Recombinant DNA / Genetic Engineering" where the catalog
   * says "Molecular Biology & rDNA Technology". Matching on the canonical name
   * alone leaves such a question in no section at all, which costs it its section
   * marks and its deduction, and hides the section filter entirely.
   */
  aliases?: string[];
  topics: TnpscTopic[];
}

export interface TnpscExamPattern {
  /** Questions printed in the paper — not necessarily the number answered. */
  total_questions: number;
  /**
   * Questions the candidate actually answers, when the paper offers a choice.
   * Omitted when every printed question is mandatory (both TNPSC stages).
   * GAT-B prints 160 and asks for 120.
   */
  total_attempted?: number;
  total_marks: number;
  duration_minutes: number;
  negative_marking: boolean;
  /** Paper-wide deduction. Sections may override it — see `negative_mark_value` below. */
  negative_mark_value?: number;
  sections: Array<{
    name: string;
    /** Questions printed in this section. */
    questions: number;
    /** Marks the section contributes to `total_marks`. */
    marks?: number;
    /** Answer any `attempt` of `questions`. Omitted when the whole section is mandatory. */
    attempt?: number;
    /**
     * The section this one is sat *instead of*, naming it.
     *
     * Group 4's language paper is taken in Tamil or in English, so the two carry
     * the same 100 questions and only one of them counts toward `total_questions`.
     * A reader that sums section counts must skip one side of such a pair.
     */
    alternative_to?: string;
    /** Marks per correct answer, when sections are not all weighted the same. */
    marks_per_question?: number;
    /** Deduction per wrong answer in this section, overriding the paper-wide value. */
    negative_mark_value?: number;
    /**
     * Subject slugs that belong to this section. Present when sections are marked
     * differently, so a question's subject decides what it is worth and what a wrong
     * answer costs — see `sectionForSubject`. Omitted when the whole paper is
     * uniform, as both TNPSC stages are.
     */
    subject_ids?: string[];
    /**
     * Which subjects this section covers, for the syllabus panel only.
     *
     * Kept separate from `subject_ids` because that field drives *marking*, and a
     * paper whose sections are all worth the same has nothing to say there. Reading
     * it would hand every TNPSC section a marking rule it does not have.
     *
     * Ordering is the exception: `orderBySection` falls back to this map for a paper
     * that declares `order_block`, so Group 4 can print its sections in the published
     * order without pretending its sections are marked differently.
     */
    syllabus_subject_ids?: string[];
    /**
     * Which printed block this section belongs to, lowest first.
     *
     * Present only where the commission fixes the order of the paper. Group 4 prints
     * 100 General Tamil/English questions as Q1-100 and then 100 General Studies and
     * Aptitude questions as Q101-200 — two blocks, so its General Studies and
     * Aptitude sections share block 2 and keep the generator's order between them.
     * That matches the real papers, where aptitude arrives in clusters through the
     * second hundred rather than as a clean tail (see `qbank/pyq/map_2025.csv`).
     *
     * Sections without it sort after those that have it.
     */
    order_block?: number;
    /**
     * The published syllabus units under this section, with their question counts.
     * Present where the commission publishes a unit-wise split; sections without it
     * fall back to listing `syllabus_subject_ids` with no counts.
     */
    units?: TnpscSyllabusUnit[];
    /** Footnote under the section in the syllabus panel. */
    note?: string;
  }>;
}

export interface TnpscStage {
  id: TnpscStageId;
  group_id: TnpscGroupId;
  name: string;
  short_name: string;
  description: string;
  /** 'active' stages are navigable; 'coming_soon' render disabled. */
  status: 'active' | 'coming_soon';
  /** Objective (MCQ) stages support mock + practice; descriptive stages do not yet. */
  paper_type: 'objective' | 'descriptive';
  /**
   * Group 4 papers are printed in two languages — every question repeated in
   * `secondary_language` under the same number. Group 1 Prelims is single-language.
   */
  bilingual: boolean;
  /** The language questions are repeated in when `bilingual`. */
  secondary_language?: 'ta' | 'en' | null;
  pattern?: TnpscExamPattern;
  subjects: TnpscSubject[];
}

export interface TnpscGroup {
  id: TnpscGroupId;
  name: string;
  short_name: string;
  /**
   * The body that conducts the exam, shown as the eyebrow on the group card.
   * Not every group is a TNPSC one, so this cannot be hardcoded in the UI.
   */
  authority: string;
  /**
   * The generator's `test_type` for papers placed under this group. Must be a
   * value in BOARDS (src/constants.ts) and a key of EXAM_SYLLABUS
   * (src/data/examSyllabus.ts) — see `examTypeLabel` in src/lib/tnpscAdminApi.ts.
   */
  exam_type: string;
  tagline: string;
  description: string;
  /** Tailwind gradient used on the group card. */
  accent: string;
  posts: string[];
  stages: TnpscStage[];
}

// ─── TNPSC syllabus ─────────────────────────────────────────────────────────────

const GENERAL_STUDIES_SUBJECTS: TnpscSubject[] = [
  {
    id: 'general-science',
    name: 'General Science',
    name_ta: 'பொது அறிவியல்',
    topics: [
      { id: 'physics', name: 'Physics' },
      { id: 'chemistry', name: 'Chemistry' },
      { id: 'botany', name: 'Botany' },
      { id: 'zoology', name: 'Zoology' },
      { id: 'science-in-everyday-life', name: 'Science in Everyday Life' },
    ],
  },
  {
    id: 'current-events',
    name: 'Current Events',
    name_ta: 'நடப்பு நிகழ்வுகள்',
    topics: [
      { id: 'national-current-affairs', name: 'National Current Affairs' },
      { id: 'international-current-affairs', name: 'International Current Affairs' },
      { id: 'tamil-nadu-current-affairs', name: 'Tamil Nadu Current Affairs' },
      { id: 'sports-and-awards', name: 'Sports & Awards' },
      { id: 'schemes-and-policies', name: 'Government Schemes & Policies' },
    ],
  },
  {
    id: 'geography',
    name: 'Geography of India',
    name_ta: 'இந்திய புவியியல்',
        /**
     * The wording the published Tamil syllabus uses for this unit.
     *
     * A Group 4 booklet tags its questions in Tamil, and the phrasing is the
     * commission's, not the catalog's — without these the report cannot resolve
     * the subject and has no English label to show for it.
     */
    aliases: [
      'புவியியல்',
      'Geography',
    ],
    topics: [
      { id: 'physical-geography', name: 'Physical Geography' },
      { id: 'climate-and-monsoon', name: 'Climate & Monsoon' },
      { id: 'rivers-and-water-resources', name: 'Rivers & Water Resources' },
      { id: 'agriculture-and-minerals', name: 'Agriculture & Minerals' },
      { id: 'tamil-nadu-geography', name: 'Tamil Nadu Geography' },
    ],
  },
  {
    id: 'history-and-culture',
    name: 'History and Culture of India',
    name_ta: 'இந்திய வரலாறு மற்றும் பண்பாடு',
    topics: [
      { id: 'ancient-india', name: 'Ancient India' },
      { id: 'medieval-india', name: 'Medieval India' },
      { id: 'modern-india', name: 'Modern India' },
      { id: 'art-and-architecture', name: 'Art & Architecture' },
    ],
  },
  {
    id: 'indian-polity',
    name: 'Indian Polity',
    name_ta: 'இந்திய அரசியலமைப்பு',
        /**
     * The wording the published Tamil syllabus uses for this unit.
     *
     * A Group 4 booklet tags its questions in Tamil, and the phrasing is the
     * commission's, not the catalog's — without these the report cannot resolve
     * the subject and has no English label to show for it.
     */
    aliases: [
      'இந்திய அரசியல் அமைப்பு',
      'Indian Constitution',
    ],
    topics: [
      { id: 'constitution-basics', name: 'Constitution — Basics & Preamble' },
      { id: 'fundamental-rights-duties', name: 'Fundamental Rights & Duties' },
      { id: 'union-and-state-executive', name: 'Union & State Executive' },
      { id: 'parliament-and-judiciary', name: 'Parliament & Judiciary' },
      { id: 'local-self-government', name: 'Local Self Government' },
    ],
  },
  {
    id: 'indian-economy',
    name: 'Indian Economy',
    name_ta: 'இந்தியப் பொருளாதாரம்',
    topics: [
      { id: 'national-income', name: 'National Income' },
      { id: 'planning-and-niti-aayog', name: 'Planning & NITI Aayog' },
      { id: 'banking-and-finance', name: 'Banking & Finance' },
      { id: 'rural-and-urban-economy', name: 'Rural & Urban Economy' },
      { id: 'tamil-nadu-economy', name: 'Tamil Nadu Economy' },
    ],
  },
  {
    id: 'indian-national-movement',
    name: 'Indian National Movement',
    name_ta: 'இந்திய தேசிய இயக்கம்',
    topics: [
      { id: 'freedom-struggle', name: 'Freedom Struggle' },
      { id: 'national-leaders', name: 'National Leaders' },
      { id: 'role-of-tamil-nadu', name: 'Role of Tamil Nadu in Freedom Struggle' },
    ],
  },
  {
    id: 'tamil-nadu-history-and-society',
    name: 'History, Culture & Socio-Political Movements of Tamil Nadu',
    name_ta: 'தமிழ்நாட்டு வரலாறு மற்றும் சமூக இயக்கங்கள்',
    /**
     * The wording the published Tamil syllabus uses for this unit.
     *
     * A Group 4 booklet tags its questions in Tamil, and the phrasing is the
     * commission's, not the catalog's — without these the report cannot resolve
     * the subject and has no English label to show for it.
     */
    aliases: [
      'தமிழ்நாட்டின் வரலாறு, பண்பாடு, பாரம்பரியம் மற்றும் சமூக-அரசியல் இயக்கங்கள்',
      'History, Culture, Heritage and Socio-Political Movements of Tamil Nadu',
      // The same unit with the words in a different order. One paper tagged some
      // of its questions the Tamil way and others this way, which split the
      // subject into two rows until both wordings resolved here.
      'Tamil Nadu History, Culture & Socio-Political Movements',
      'Tamil Nadu History, Culture and Socio-Political Movements',
    ],
    topics: [
      { id: 'sangam-age', name: 'Sangam Age' },
      { id: 'tamil-society-and-culture', name: 'Tamil Society & Culture' },
      { id: 'dravidian-movement', name: 'Dravidian Movement' },
      { id: 'social-reformers', name: 'Social Reformers of Tamil Nadu' },
    ],
  },
  {
    id: 'development-administration-tn',
    name: 'Development Administration in Tamil Nadu',
    name_ta: 'தமிழ்நாட்டில் வளர்ச்சி நிர்வாகம்',
    topics: [
      { id: 'welfare-schemes-tn', name: 'Welfare Schemes of Tamil Nadu' },
      { id: 'human-development-indicators', name: 'Human Development Indicators' },
      { id: 'e-governance-tn', name: 'e-Governance in Tamil Nadu' },
    ],
  },
];

const APTITUDE_SUBJECT: TnpscSubject = {
  id: 'aptitude-and-mental-ability',
  name: 'Aptitude & Mental Ability',
  name_ta: 'திறனறிவு மற்றும் மனத்திறன்',
  /**
   * The wording the published Tamil syllabus uses for this unit.
   *
   * A Group 4 booklet tags its questions in Tamil, and the phrasing is the
   * commission's, not the catalog's — without these the report cannot resolve
   * the subject and has no English label to show for it.
   */
  aliases: [
    'திறனறிவு மற்றும் மனக்கணக்கு நுண்ணறிவு',
    'Aptitude and Mental Ability Test',
  ],
  topics: [
    { id: 'simplification-and-percentage', name: 'Simplification & Percentage' },
    { id: 'ratio-and-proportion', name: 'Ratio & Proportion' },
    { id: 'time-work-distance', name: 'Time, Work & Distance' },
    { id: 'number-series', name: 'Number Series' },
    { id: 'logical-reasoning', name: 'Logical Reasoning' },
    { id: 'data-interpretation', name: 'Data Interpretation' },
  ],
};

// Kept as two separate subjects on purpose. A Group 4 candidate sits one or the
// other, and the question generator resolves language from the *whole* subject
// name — "General Tamil" produces a Tamil paper on its own, while a combined
// "General Tamil / General English" would match neither rule.
const TAMIL_SUBJECT: TnpscSubject = {
  id: 'general-tamil',
  name: 'General Tamil',
  name_ta: 'பொதுத் தமிழ்',
  /**
   * The wording the published Tamil syllabus uses for this unit.
   *
   * A Group 4 booklet tags its questions in Tamil, and the phrasing is the
   * commission's, not the catalog's — without these the report cannot resolve
   * the subject and has no English label to show for it.
   */
  aliases: [
    'தமிழ் தகுதி மற்றும் மதிப்பீட்டுத் தேர்வு',
    // The shorter wording papers actually use — the full unit title above is what
    // the syllabus prints, but a booklet abbreviates it and the two do not match
    // as strings.
    'தமிழ் தகுதித் தேர்வு',
    'Tamil Eligibility-cum-Scoring Test',
    'Tamil Eligibility Test',
  ],
  topics: [
    { id: 'grammar', name: 'இலக்கணம் (Grammar)' },
    { id: 'literature', name: 'இலக்கியம் (Literature)' },
    { id: 'authors-and-works', name: 'ஆசிரியர்களும் நூல்களும் (Authors & Works)' },
    { id: 'comprehension', name: 'பொருள் உணர்தல் (Comprehension)' },
    { id: 'vocabulary', name: 'சொல்லறிவு (Vocabulary)' },
  ],
};

const ENGLISH_SUBJECT: TnpscSubject = {
  id: 'general-english',
  name: 'General English',
  topics: [
    { id: 'grammar', name: 'Grammar' },
    { id: 'literature', name: 'Literature' },
    { id: 'authors-and-works', name: 'Authors & Works' },
    { id: 'comprehension', name: 'Comprehension' },
    { id: 'vocabulary', name: 'Vocabulary' },
  ],
};

// ─── GAT-B syllabus ─────────────────────────────────────────────────────────────
// Section A is 10+2 level across four sciences; Section B is graduate-level.
// The level is stated once, on the section — carrying "(10+2)" on every subject
// name repeated it on every row for no gain. The old spellings stay in `aliases`
// so a paper tagged "Physics (10+2)" still resolves to this subject.
// biology/biotechnology. Kept as one flat subject list because the portal's
// practice track is per subject — the section split lives in `pattern.sections`
// and the per-subject question counts in src/data/examSyllabus.ts.

const GATB_SECTION_A_SUBJECTS: TnpscSubject[] = [
  {
    id: 'physics-12',
    name: 'Physics',
    aliases: ['Physics (10+2)', 'Physics 10+2', 'General Physics'],
    topics: [
      { id: 'mechanics', name: 'Mechanics' },
      { id: 'thermodynamics-and-kinetic-theory', name: 'Thermodynamics & Kinetic Theory' },
      { id: 'optics-and-waves', name: 'Optics & Waves' },
      { id: 'electricity-and-magnetism', name: 'Electricity & Magnetism' },
      { id: 'modern-physics', name: 'Modern Physics' },
    ],
  },
  {
    id: 'chemistry-12',
    name: 'Chemistry',
    aliases: ['Chemistry (10+2)', 'Chemistry 10+2', 'General Chemistry'],
    topics: [
      { id: 'atomic-structure-and-bonding', name: 'Atomic Structure & Chemical Bonding' },
      { id: 'physical-chemistry', name: 'Physical Chemistry' },
      { id: 'organic-chemistry', name: 'Organic Chemistry' },
      { id: 'inorganic-chemistry', name: 'Inorganic Chemistry' },
      { id: 'biomolecules-basics', name: 'Biomolecules' },
    ],
  },
  {
    id: 'mathematics-12',
    name: 'Mathematics',
    aliases: ['Mathematics (10+2)', 'Mathematics 10+2', 'Maths', 'Math', 'Quantitative Aptitude'],
    topics: [
      { id: 'algebra', name: 'Algebra' },
      { id: 'calculus', name: 'Calculus' },
      { id: 'coordinate-geometry', name: 'Coordinate Geometry' },
      { id: 'probability-and-statistics', name: 'Probability & Statistics' },
      { id: 'matrices-and-determinants', name: 'Matrices & Determinants' },
    ],
  },
  {
    id: 'biology-12',
    name: 'Biology',
    aliases: ['Biology (10+2)', 'Biology 10+2', 'General Biology', 'Basic Biology'],
    topics: [
      { id: 'cell-structure-and-function', name: 'Cell Structure & Function' },
      { id: 'plant-physiology', name: 'Plant Physiology' },
      { id: 'human-physiology', name: 'Human Physiology' },
      { id: 'genetics-and-evolution-basics', name: 'Genetics & Evolution' },
      { id: 'biology-in-human-welfare', name: 'Biology in Human Welfare' },
    ],
  },
];

const GATB_SECTION_B_SUBJECTS: TnpscSubject[] = [
  {
    id: 'biochemistry',
    name: 'Biochemistry',
    aliases: [
      'Biochemistry & Bioenergetics',
      'Biochemistry Bioenergetics', 'Biomolecules', 'Biochemistry and Metabolism', 'Metabolism', 'Enzymology'],
    topics: [
      { id: 'carbohydrates-and-lipids', name: 'Carbohydrates & Lipids' },
      { id: 'proteins-and-amino-acids', name: 'Proteins & Amino Acids' },
      { id: 'enzymes-and-kinetics', name: 'Enzymes & Enzyme Kinetics' },
      { id: 'metabolism-and-bioenergetics', name: 'Metabolism & Bioenergetics' },
      { id: 'vitamins-and-hormones', name: 'Vitamins & Hormones' },
    ],
  },
  {
    id: 'cell-biology',
    name: 'Cell Biology',
    aliases: [
      'Cell Biology & Cell Signalling',
      'Cell Biology Cell Signalling', 'Cell and Molecular Biology', 'Cytology', 'Cell Structure and Function'],
    topics: [
      { id: 'membrane-structure-and-transport', name: 'Membrane Structure & Transport' },
      { id: 'organelles-and-cytoskeleton', name: 'Organelles & Cytoskeleton' },
      { id: 'cell-cycle-and-division', name: 'Cell Cycle & Division' },
      { id: 'cell-signalling', name: 'Cell Signalling' },
      { id: 'apoptosis-and-cancer-biology', name: 'Apoptosis & Cancer Biology' },
    ],
  },
  {
    id: 'genetics',
    name: 'Genetics',
    aliases: [
      'Molecular Biology & Genetics',
      'Molecular Biology Genetics', 'Classical Genetics', 'Mendelian Genetics', 'Genetics and Heredity'],
    topics: [
      { id: 'mendelian-genetics', name: 'Mendelian Genetics' },
      { id: 'linkage-and-mapping', name: 'Linkage & Chromosome Mapping' },
      { id: 'mutations-and-repair', name: 'Mutations & DNA Repair' },
      { id: 'population-genetics', name: 'Population Genetics' },
      { id: 'human-and-medical-genetics', name: 'Human & Medical Genetics' },
    ],
  },
  {
    id: 'molecular-biology-and-rdna',
    name: 'Molecular Biology & rDNA Technology',
    aliases: [
      'Recombinant DNA & Genetic Engineering',
      'Recombinant DNA Technology & Genetic Engineering',
      'Recombinant DNA Genetic Engineering',
      'Recombinant DNA / Genetic Engineering',
      'Recombinant DNA Technology',
      'Genetic Engineering',
      'rDNA Technology',
      'Molecular Biology',
      'Gene Cloning',
      'Molecular Biology and Genetic Engineering',
    ],
    topics: [
      { id: 'dna-replication', name: 'DNA Replication' },
      { id: 'transcription-and-translation', name: 'Transcription & Translation' },
      { id: 'gene-regulation', name: 'Regulation of Gene Expression' },
      { id: 'cloning-vectors-and-hosts', name: 'Cloning Vectors & Host Systems' },
      { id: 'pcr-and-blotting', name: 'PCR, Blotting & Hybridisation' },
      { id: 'sequencing-and-genome-editing', name: 'Sequencing & Genome Editing' },
    ],
  },
  {
    id: 'microbiology',
    name: 'Microbiology',
    aliases: [
      'Microbiology & Virology',
      'Microbiology Virology', 'Microbiology and Virology', 'General Microbiology', 'Virology'],
    topics: [
      { id: 'microbial-classification', name: 'Microbial Classification & Diversity' },
      { id: 'microbial-growth-and-nutrition', name: 'Microbial Growth & Nutrition' },
      { id: 'microbial-genetics', name: 'Microbial Genetics' },
      { id: 'virology', name: 'Virology' },
      { id: 'industrial-and-food-microbiology', name: 'Industrial & Food Microbiology' },
    ],
  },
  {
    id: 'immunology',
    name: 'Immunology',
    aliases: [
      'Immunology',
      'Immunology', 'Immunology and Immunotechnology', 'Immunotechnology'],
    topics: [
      { id: 'innate-and-adaptive-immunity', name: 'Innate & Adaptive Immunity' },
      { id: 'antigens-and-antibodies', name: 'Antigens & Antibodies' },
      { id: 'mhc-and-antigen-presentation', name: 'MHC & Antigen Presentation' },
      { id: 'hypersensitivity-and-autoimmunity', name: 'Hypersensitivity & Autoimmunity' },
      { id: 'vaccines-and-immunotechniques', name: 'Vaccines & Immunotechniques' },
    ],
  },
  {
    id: 'plant-biotechnology',
    name: 'Plant Biotechnology',
    aliases: [
      'Plant Biotechnology',
      'Plant Biotechnology', 'Plant Biotech', 'Plant Tissue Culture', 'Plant Science'],
    topics: [
      { id: 'tissue-culture-and-micropropagation', name: 'Tissue Culture & Micropropagation' },
      { id: 'transgenic-plants', name: 'Transgenic Plants' },
      { id: 'plant-molecular-markers', name: 'Molecular Markers & Crop Improvement' },
      { id: 'secondary-metabolites', name: 'Secondary Metabolites' },
    ],
  },
  {
    id: 'animal-biotechnology',
    name: 'Animal Biotechnology & Cell Culture',
    aliases: [
      'Animal Biotechnology & Cell Culture',
      'Animal Biotechnology',
      'Animal Biotechnology', 'Animal Biotech', 'Animal Cell Culture', 'Animal Science', 'Animal Biotechnology'],
    topics: [
      { id: 'animal-cell-culture', name: 'Animal Cell Culture' },
      { id: 'transgenic-animals', name: 'Transgenic Animals' },
      { id: 'stem-cells-and-cloning', name: 'Stem Cells & Cloning' },
      { id: 'monoclonal-antibodies', name: 'Hybridoma & Monoclonal Antibodies' },
    ],
  },
  {
    id: 'bioprocess-engineering',
    name: 'Bioprocess Engineering & Technology',
    aliases: [
      'Bioprocess Engineering & Industrial Biotechnology',
      'Bioprocess Industrial Biotechnology', 'Bioprocess Technology', 'Bioprocess Engineering', 'Fermentation Technology', 'Bioreactor Design'],
    topics: [
      { id: 'bioreactor-design', name: 'Bioreactor Design & Operation' },
      { id: 'fermentation-and-kinetics', name: 'Fermentation & Growth Kinetics' },
      { id: 'sterilisation-and-media', name: 'Sterilisation & Media Design' },
      { id: 'downstream-processing', name: 'Downstream Processing' },
      { id: 'enzyme-immobilisation', name: 'Enzyme & Cell Immobilisation' },
    ],
  },
  {
    id: 'bioinformatics-and-biostatistics',
    name: 'Bioinformatics & Biostatistics',
    aliases: [
      'Bioinformatics & Computational Biology',
      'Bioinformatics Computational Biology', 'Bioinformatics', 'Biostatistics', 'Computational Biology', 'Biostatistics and Bioinformatics'],
    topics: [
      { id: 'biological-databases', name: 'Biological Databases' },
      { id: 'sequence-alignment', name: 'Sequence Alignment & BLAST' },
      { id: 'phylogenetics', name: 'Phylogenetic Analysis' },
      { id: 'descriptive-statistics', name: 'Descriptive Statistics' },
      { id: 'hypothesis-testing', name: 'Hypothesis Testing & Experimental Design' },
    ],
  },
  {
    id: 'ecology-and-evolution',
    name: 'Ecology, Evolution & Biodiversity',
    aliases: [
      'Ecology, Evolution & Biodiversity',
      'Ecology', 'Evolution', 'Biodiversity', 'Ecology and Biodiversity'],
    topics: [
      { id: 'ecosystems-and-energy-flow', name: 'Ecosystems & Energy Flow' },
      { id: 'population-and-community-ecology', name: 'Population & Community Ecology' },
      { id: 'evolutionary-mechanisms', name: 'Evolutionary Mechanisms' },
      { id: 'conservation-and-biodiversity', name: 'Conservation & Biodiversity' },
    ],
  },
  {
    id: 'analytical-techniques',
    name: 'Analytical Techniques',
    aliases: [
      'Analytical & Biophysical Techniques',
      'Analytical Biophysical Techniques', 'Analytical Techniques and Instrumentation', 'Instrumentation', 'Bioanalytical Techniques', 'Techniques in Biology'],
    topics: [
      { id: 'chromatography', name: 'Chromatography' },
      { id: 'electrophoresis', name: 'Electrophoresis' },
      { id: 'spectroscopy', name: 'Spectroscopy' },
      { id: 'centrifugation', name: 'Centrifugation' },
      { id: 'microscopy-and-imaging', name: 'Microscopy & Imaging' },
    ],
  },
];

// ─── Group 4 published syllabus ────────────────────────────────────────────────
//
// Unit names and question counts are transcribed from the TNPSC Combined Civil
// Services Examination – IV syllabus (Code 496, dated 12.12.2024). Counts are as
// printed and sum to their section: 75 + 25 + 100 = 200.

/**
 * Part A of the published paper.
 *
 * `name_ta` here is a translation supplied for display, not the commission's own
 * wording: the published syllabus prints Parts A and B in English only, and sets
 * out Tamil text for Part C alone. Part C's units (`G4_TAMIL_UNITS`) carry the
 * printed Tamil instead.
 */
const G4_GENERAL_STUDIES_UNITS: TnpscSyllabusUnit[] = [
  {
    id: 'g4-gs-general-science',
    label: 'I',
    name: 'General Science',
    name_ta: 'பொது அறிவியல்',
    questions: 5,
    subject_ids: ['general-science'],
    topics: [
      { id: 'nature-of-universe', name: 'Nature of Universe' },
      { id: 'measurement', name: 'Measurement of physical quantities' },
      { id: 'laws-in-motion', name: 'General scientific laws in motion — force, pressure and energy' },
      { id: 'everyday-physics', name: 'Everyday application of mechanics, electricity, magnetism, light, sound, heat and nuclear physics' },
      { id: 'elements-and-compounds', name: 'Elements and compounds, acids, bases, salts' },
      { id: 'petroleum-fertilizers', name: 'Petroleum products, fertilizers, pesticides' },
      { id: 'metallurgy-adulterants', name: 'Metallurgy and food adulterants' },
      { id: 'life-science', name: 'Main concepts of life science' },
      { id: 'classification-living', name: 'Classification of living organisms' },
      { id: 'evolution-genetics', name: 'Evolution, genetics and physiology' },
      { id: 'nutrition-health', name: 'Nutrition, health and hygiene, human diseases' },
      { id: 'environmental-science', name: 'Environmental science' },
      { id: 'latest-inventions', name: 'Latest inventions in science and technology' },
      { id: 'gs-science-current-affairs', name: 'Current affairs' },
    ],
  },
  {
    id: 'g4-gs-geography',
    label: 'II',
    name: 'Geography',
    name_ta: 'புவியியல்',
    questions: 5,
    subject_ids: ['geography'],
    topics: [
      { id: 'earth-location', name: 'Earth location' },
      { id: 'physical-features', name: 'Physical features' },
      { id: 'monsoon-climate', name: 'Monsoon, rainfall, weather and climate' },
      { id: 'water-resources-rivers', name: 'Water resources and rivers' },
      { id: 'soil-minerals', name: 'Soil, minerals and natural resources' },
      { id: 'forest-wildlife', name: 'Forest and wildlife' },
      { id: 'agriculture-pattern', name: 'Agriculture pattern' },
      { id: 'transport-communication', name: 'Transport and communication' },
      { id: 'population-density', name: 'Population density and distribution in Tamil Nadu and India' },
      { id: 'calamities-disaster', name: 'Calamities and disaster management' },
      { id: 'environment-climate-change', name: 'Environment and climate change' },
      { id: 'geographical-landmarks', name: 'Geographical landmarks' },
      { id: 'gs-geography-current-affairs', name: 'Current affairs' },
    ],
  },
  {
    id: 'g4-gs-history-and-inm',
    label: 'III',
    name: 'History, Culture of India, and Indian National Movement',
    name_ta: 'இந்திய வரலாறு, பண்பாடு மற்றும் இந்திய தேசிய இயக்கம்',
    questions: 10,
    // One printed unit, two catalog subjects — the syllabus states no split between
    // them, so the 10 stays on the unit rather than being halved.
    subject_ids: ['history-and-culture', 'indian-national-movement'],
    topics: [
      { id: 'indus-valley', name: 'Indus Valley Civilization' },
      { id: 'guptas-sultans-mughals', name: 'Guptas, Delhi Sultans, Mughals and Marathas' },
      { id: 'south-indian-history', name: 'South Indian History' },
      { id: 'national-renaissance', name: 'National Renaissance' },
      { id: 'early-uprising', name: 'Early uprising against British Rule' },
      { id: 'indian-national-congress', name: 'Indian National Congress' },
      { id: 'emergence-of-leaders', name: 'Emergence of leaders — Ambedkar, Bhagat Singh, Bharathiar, V.O.C., Periyar, Nehru, Tagore, Kamarajar, Gandhi' },
      { id: 'tn-modes-of-agitation', name: 'Different modes of agitation of Tamil Nadu and movements' },
      { id: 'indian-culture', name: 'Characteristics of Indian culture — unity in diversity, race, language, custom' },
      { id: 'secular-state', name: 'India as a secular state' },
    ],
  },
  {
    id: 'g4-gs-indian-polity',
    label: 'IV',
    name: 'Indian Polity',
    name_ta: 'இந்திய அரசியலமைப்பு',
    questions: 15,
    subject_ids: ['indian-polity'],
    topics: [
      { id: 'constitution-preamble', name: 'Constitution of India — Preamble' },
      { id: 'salient-features', name: 'Salient features of the Constitution' },
      { id: 'union-state-ut', name: 'Union, State and Union Territory' },
      { id: 'citizenship-rights-duties', name: 'Citizenship, Fundamental Rights and Fundamental Duties' },
      { id: 'directive-principles', name: 'Directive Principles of State Policy' },
      { id: 'union-executive-legislature', name: 'Union Executive and Union Legislature' },
      { id: 'state-executive-legislature', name: 'State Executive and State Legislature' },
      { id: 'local-government-panchayat', name: 'Local Governments and Panchayat Raj' },
      { id: 'federalism', name: 'Spirit of federalism — Centre–State relationships' },
      { id: 'election', name: 'Election' },
      { id: 'judiciary-rule-of-law', name: 'Judiciary in India — Rule of Law' },
      { id: 'anti-corruption', name: 'Corruption in public life — Lokpal and Lokayukta' },
      { id: 'right-to-information', name: 'Right to Information' },
      { id: 'empowerment-of-women', name: 'Empowerment of Women' },
      { id: 'consumer-protection', name: 'Consumer Protection Forums' },
      { id: 'human-rights-charter', name: 'Human Rights Charter' },
      { id: 'political-parties', name: 'Political parties and political system in Tamil Nadu and India' },
      { id: 'gs-polity-current-affairs', name: 'Current affairs' },
    ],
  },
  {
    id: 'g4-gs-economy-and-dev-admin',
    label: 'V',
    name: 'Indian Economy and Development Administration in Tamil Nadu',
    name_ta: 'இந்தியப் பொருளாதாரம் மற்றும் தமிழ்நாட்டில் வளர்ச்சி நிர்வாகம்',
    questions: 20,
    subject_ids: ['indian-economy', 'development-administration-tn'],
    topics: [
      { id: 'nature-of-economy', name: 'Nature of Indian economy' },
      { id: 'five-year-plans', name: 'Five-year plan models — an assessment' },
      { id: 'planning-niti-aayog', name: 'Planning Commission and NITI Aayog' },
      { id: 'sources-of-revenue', name: 'Sources of revenue' },
      { id: 'reserve-bank', name: 'Reserve Bank of India' },
      { id: 'finance-commission', name: 'Finance Commission' },
      { id: 'resource-sharing', name: 'Resource sharing between Union and State Governments' },
      { id: 'gst', name: 'Goods and Services Tax' },
      { id: 'employment-generation', name: 'Economic trends — employment generation' },
      { id: 'land-reforms-agriculture', name: 'Land reforms and agriculture' },
      { id: 'science-in-agriculture', name: 'Application of science and technology in agriculture' },
      { id: 'industrial-growth', name: 'Industrial growth' },
      { id: 'rural-welfare', name: 'Rural welfare oriented programmes' },
      { id: 'social-problems', name: 'Social problems — population, education, health, employment, poverty' },
      { id: 'social-justice', name: 'Social justice and social harmony' },
      { id: 'tn-education-health', name: 'Education and health systems in Tamil Nadu' },
      { id: 'tn-geography-economy', name: 'Geography of Tamil Nadu and its impact on economic growth' },
      { id: 'welfare-schemes', name: 'Welfare schemes of Government' },
      { id: 'current-socio-economic', name: 'Current socio-economic issues' },
      { id: 'gs-economy-current-affairs', name: 'Current affairs' },
    ],
  },
  {
    id: 'g4-gs-tamil-nadu-history',
    label: 'VI',
    name: 'History, Culture, Heritage, and Socio-Political Movements of Tamil Nadu',
    name_ta: 'தமிழ்நாட்டின் வரலாறு, பண்பாடு, பாரம்பரியம் மற்றும் சமூக-அரசியல் இயக்கங்கள்',
    questions: 20,
    subject_ids: ['tamil-nadu-history-and-society'],
    topics: [
      { id: 'tamil-society-archaeology', name: 'History of Tamil Society and related archaeological discoveries' },
      { id: 'tamil-literature-sangam', name: 'Tamil literature from Sangam age till contemporary times' },
      { id: 'thirukkural-secular', name: 'Thirukkural — significance as a secular literature' },
      { id: 'thirukkural-everyday', name: 'Thirukkural — relevance to everyday life and impact on humanity' },
      { id: 'thirukkural-values', name: 'Thirukkural and universal values' },
      { id: 'thirukkural-socio-politico', name: 'Thirukkural — relevance to socio-politico-economic affairs' },
      { id: 'thirukkural-philosophy', name: 'Philosophical content in Thirukkural' },
      { id: 'tn-freedom-struggle', name: 'Role of Tamil Nadu in the freedom struggle' },
      { id: 'tn-early-agitations', name: 'Early agitations against British Rule' },
      { id: 'women-freedom-struggle', name: 'Role of women in the freedom struggle' },
      { id: 'social-reformers', name: 'Various social reformers' },
      { id: 'social-reform-movements', name: 'Social reform movements' },
      { id: 'social-transformation-tn', name: 'Social transformation of Tamil Nadu' },
    ],
  },
  {
    // Practice only: the written paper's 75 General Studies questions are already split across units I–VI.
    id: 'g4-gs-current-affairs',
    label: 'VII',
    name: 'Current Affairs',
    name_ta: 'நடப்பு நிகழ்வுகள்',
    questions: 0,
    subject_ids: ['current-events'],
    // The bank's real question categories; the server takes the exact name or the slug.
    topics: [
      { id: 'current-affairs', name: 'Current Affairs' },
      { id: 'sports', name: 'Sports' },
      { id: 'national-affairs', name: 'National Affairs' },
      { id: 'tamil-nadu-affairs', name: 'Tamil Nadu Affairs' },
      { id: 'international-affairs', name: 'International Affairs' },
      { id: 'awards-honours-and-personalities', name: 'Awards Honours and Personalities' },
      { id: 'economy-and-banking', name: 'Economy and Banking' },
      { id: 'environment-and-important-days', name: 'Environment and Important Days' },
      { id: 'science-technology-and-defence', name: 'Science Technology and Defence' },
    ],
  },
];

const G4_APTITUDE_UNITS: TnpscSyllabusUnit[] = [
  {
    id: 'g4-apt-aptitude',
    label: 'I',
    name: 'Aptitude',
    name_ta: 'திறனறிவு',
    questions: 15,
    topics: [
      { id: 'simplification', name: 'Simplification' },
      { id: 'percentage', name: 'Percentage' },
      { id: 'hcf', name: 'Highest Common Factor (HCF)' },
      { id: 'lcm', name: 'Lowest Common Multiple (LCM)' },
      { id: 'ratio-and-proportion', name: 'Ratio and Proportion' },
      { id: 'simple-interest', name: 'Simple interest' },
      { id: 'compound-interest', name: 'Compound interest' },
      { id: 'area', name: 'Area' },
      { id: 'volume', name: 'Volume' },
      { id: 'time-and-work', name: 'Time and Work' },
    ],
  },
  {
    id: 'g4-apt-reasoning',
    label: 'II',
    name: 'Reasoning',
    name_ta: 'தருக்க அறிவு',
    questions: 10,
    topics: [
      { id: 'logical-reasoning', name: 'Logical reasoning' },
      { id: 'puzzles', name: 'Puzzles' },
      { id: 'dice', name: 'Dice' },
      { id: 'visual-reasoning', name: 'Visual reasoning' },
      { id: 'alpha-numeric-reasoning', name: 'Alpha numeric reasoning' },
      { id: 'number-series', name: 'Number series' },
    ],
  },
];

// The Tamil eligibility-cum-scoring paper. Differently abled candidates may sit
// General English instead, whose seven units carry a different split (25 / 15 / 10 /
// 10 / 20 / 5 / 15) — noted on the section rather than listed twice.
const G4_TAMIL_UNITS: TnpscSyllabusUnit[] = [
  {
    id: 'g4-ta-grammar',
    label: 'I',
    name: 'Grammar',
    name_ta: 'இலக்கணம்',
    questions: 25,
    topics: [
      { id: 'pirithu-ezhuthal', name: 'பிரித்து எழுதுதல் (Splitting words)' },
      { id: 'serthu-ezhuthal', name: 'சேர்த்து எழுதுதல் (Joining words)' },
      { id: 'santhi-pizhai', name: 'சந்திப்பிழை (Sandhi errors)' },
      { id: 'kuril-nedil', name: 'குறில் – நெடில் வேறுபாடு' },
      { id: 'la-la-zha', name: 'லகர, ளகர, ழகர வேறுபாடு' },
      { id: 'na-nna', name: 'னகர, ணகர வேறுபாடு' },
      { id: 'ra-rra', name: 'ரகர, றகர வேறுபாடு' },
      { id: 'ina-ezhuthukkal', name: 'இனவெழுத்துகள் அறிதல்' },
      { id: 'suttu-vina-ezhuthukkal', name: 'சுட்டு எழுத்துகள், வினா எழுத்துகள்' },
      { id: 'orumai-panmai', name: 'ஒருமை – பன்மை அறிதல்' },
      { id: 'verchol', name: 'வேர்ச்சொல் அறிதல்' },
      { id: 'vinaimutru-vinaiyechcham', name: 'வினைமுற்று, வினையெச்சம், பெயரெச்சம்' },
      { id: 'vinaiyalanaiyum-peyar', name: 'வினையாலணையும் பெயர்' },
      { id: 'ayarchol-tamizhchol', name: 'அயற்சொல், தமிழ்ச்சொல்' },
      { id: 'ethirchol', name: 'எதிர்ச்சொல்' },
      { id: 'ezhuthu-otru-pizhai', name: 'எழுத்துப் பிழை, ஒற்றுப் பிழை அறிதல்' },
    ],
  },
  {
    id: 'g4-ta-vocabulary',
    label: 'II',
    name: 'Vocabulary',
    name_ta: 'சொல்லகராதி',
    questions: 15,
    topics: [
      { id: 'ethirchol-eduthezhuthal', name: 'எதிர்ச்சொல்லை எடுத்தெழுதுதல்' },
      { id: 'orezhuthu-oru-mozhi', name: 'ஓரெழுத்து ஒரு மொழி' },
      { id: 'oruporul-pala-sorkal', name: 'ஒருபொருள் தரும் பல சொற்கள்' },
      { id: 'porunthaa-sol', name: 'பொருந்தா சொல்லைக் கண்டறிதல்' },
      { id: 'akara-varisai', name: 'அகர வரிசைப்படி சொற்களைச் சீர்செய்தல்' },
      { id: 'oruporul-panmozhi', name: 'ஒருபொருள் பன்மொழி' },
      { id: 'iruporul-sorkal', name: 'இருபொருள் குறிக்கும் சொற்கள்' },
      { id: 'pechu-ezhuthu-vazhakku', name: 'பேச்சு வழக்கு, எழுத்து வழக்கு' },
      { id: 'maruu', name: 'ஊர்ப் பெயர்களின் மரூஉ' },
      { id: 'pizhai-thiruthuthal', name: 'பிழை திருத்துதல்' },
      { id: 'porutthamana-sol', name: 'பொருத்தமான சொல்லைத் தேர்வு செய்தல்' },
    ],
  },
  {
    id: 'g4-ta-writing',
    label: 'III',
    name: 'Writing Skills',
    name_ta: 'எழுதும் திறன்',
    questions: 15,
    topics: [
      { id: 'sorrodar-amaithal', name: 'சொற்களை ஒழுங்குபடுத்திச் சொற்றொடர் அமைத்தல்' },
      { id: 'thodar-vakaikal', name: 'தொடர் வகைகள் – செய்வினை, செயப்பாட்டு வினை' },
      { id: 'thanvinai-piravinai', name: 'தன்வினை, பிறவினை' },
      { id: 'thinai-marabu', name: 'திணை மரபு' },
      { id: 'paal-marabu', name: 'பால் மரபு' },
      { id: 'kaala-marabu', name: 'கால மரபு' },
      { id: 'ilamai-peyar', name: 'இளமைப் பெயர்' },
      { id: 'oli-marabu', name: 'ஒலி மரபு' },
      { id: 'vinai-marabu', name: 'வினை மரபு' },
      { id: 'thogai-marabu', name: 'தொகை மரபு' },
      { id: 'nirutthal-kuriyeedugal', name: 'நிறுத்தற் குறியீடுகள்' },
    ],
  },
  {
    id: 'g4-ta-technical-terms',
    label: 'IV',
    name: 'Technical Terms',
    name_ta: 'கலைச் சொற்கள்',
    questions: 10,
    topics: [
      { id: 'ta-tech-science', name: 'அறிவியல் கலைச் சொற்கள்' },
      { id: 'ta-tech-education', name: 'கல்வி கலைச் சொற்கள்' },
      { id: 'ta-tech-medicine', name: 'மருத்துவம்' },
      { id: 'ta-tech-management', name: 'மேலாண்மை' },
      { id: 'ta-tech-law', name: 'சட்டம்' },
      { id: 'ta-tech-geography', name: 'புவியியல்' },
      { id: 'ta-tech-technology', name: 'தொழில்நுட்பம்' },
      { id: 'ta-tech-media', name: 'ஊடகம்' },
      { id: 'ta-tech-it', name: 'தகவல் தொழில்நுட்பம்' },
    ],
  },
  {
    id: 'g4-ta-comprehension',
    label: 'V',
    name: 'Reading Comprehension',
    name_ta: 'வாசித்தல் – புரிந்து கொள்ளும் திறன்',
    questions: 15,
    topics: [
      { id: 'paththi-vinaakkal', name: 'பத்தியிலிருந்து வினாக்களுக்கு விடை தேர்ந்தெடுத்தல்' },
      { id: 'seythithaal-thalaiyangam', name: 'செய்தித்தாள், தலையங்கம்' },
      { id: 'mugappu-seythikal', name: 'முகப்புச் செய்திகள், அரசு சார்ந்த செய்திகள்' },
      { id: 'katturaikal', name: 'கட்டுரைகள்' },
      { id: 'uvamai-thodar', name: 'உவமைத் தொடரின் பொருளறிதல்' },
      { id: 'marabu-thodar', name: 'மரபுத் தொடரின் பொருளறிதல்' },
      { id: 'pazhamozhikal', name: 'பழமொழிகள் பொருளறிதல்' },
      { id: 'aavana-ullatakkam', name: 'ஆவண உள்ளடக்கங்களைப் புரிந்து கொள்ளுதல்' },
    ],
  },
  {
    id: 'g4-ta-translation',
    label: 'VI',
    name: 'Simple Translation',
    name_ta: 'எளிய மொழி பெயர்ப்பு',
    questions: 5,
    topics: [
      { id: 'inaiyana-tamizh-sorkal', name: 'ஆங்கிலச் சொற்களுக்கு இணையான தமிழ்ச் சொற்கள்' },
      { id: 'mozhipeyarthal', name: 'ஆங்கிலச் சொற்களை மொழிபெயர்த்தல்' },
      { id: 'aavana-thalaippu', name: 'ஆவணங்களின் தலைப்பு' },
      { id: 'koppu-kadithangal', name: 'கோப்புகள், கடிதங்கள், மனுக்கள்' },
      { id: 'mozhipeyarppu-purithal', name: 'மொழிபெயர்ப்பு புரிந்து கொள்ளுதல்' },
    ],
  },
  {
    id: 'g4-ta-literature',
    label: 'VII',
    name: 'Literature, Tamil Scholars and Service to Tamil',
    name_ta: 'இலக்கியம், தமிழ் அறிஞர்களும், தமிழ்த்தொண்டும்',
    questions: 15,
    topics: [
      { id: 'thirukkural', name: 'திருக்குறள் (இருபது அதிகாரங்கள் மட்டும்)' },
      { id: 'naladiyar', name: 'நாலடியார், நான்மணிக்கடிகை' },
      { id: 'pazhamozhi-nanooru', name: 'பழமொழி நானூறு, முதுமொழிக்காஞ்சி' },
      { id: 'thirikadugam', name: 'திரிகடுகம், இன்னா நாற்பது' },
      { id: 'sirupanchamoolam', name: 'சிறுபஞ்சமூலம், ஏலாதி, ஔவையார் பாடல்கள்' },
      { id: 'tamizh-thonmai', name: 'தமிழின் தொன்மை, சிறப்பு' },
      { id: 'dravida-mozhikal', name: 'திராவிட மொழிகள்' },
      { id: 'uve-saminatha-iyer', name: 'உ.வே.சாமிநாத ஐயர், தெ.பொ.மீனாட்சி சுந்தரம்' },
      { id: 'ilakkuvanar-paavaanar', name: 'சி.இலக்குவனார், தேவநேய பாவாணர்' },
      { id: 'gu-pope-veeramamunivar', name: 'ஜி.யு.போப், வீரமாமுனிவர்' },
      { id: 'tamizh-saandror', name: 'தமிழ்ச் சான்றோர்கள்' },
    ],
  },
];

/**
 * The General English paper, for candidates who sit it instead of General Tamil.
 *
 * Seven units in the same order as the Tamil paper, carrying the split the
 * commission publishes for English — 25 / 15 / 10 / 10 / 20 / 5 / 15, which is the
 * figure this file already recorded as a note on the combined section. It differs
 * from Tamil only in Writing Skills (10, not 15) and Reading Comprehension (20,
 * not 15); both papers total 100.
 */
const G4_ENGLISH_UNITS: TnpscSyllabusUnit[] = [
  {
    id: 'g4-en-grammar',
    label: 'I',
    name: 'Grammar',
    questions: 25,
    topics: [
      { id: 'parts-of-speech', name: 'Parts of speech' },
      { id: 'concord', name: 'Concord' },
      { id: 'tense', name: 'Tense' },
      { id: 'voice', name: 'Active and passive voice' },
      { id: 'types-of-sentences', name: 'Types of sentences' },
      { id: 'transformation', name: 'Transformation of sentences' },
      { id: 'verbs', name: 'Main and auxiliary verbs' },
      { id: 'regular-irregular-verbs', name: 'Regular and irregular verbs' },
      { id: 'infinitives-gerunds-participles', name: 'Infinitives, gerunds and participles' },
      { id: 'question-tags', name: 'Question tags' },
      { id: 'sentence-patterns', name: 'Sentence patterns' },
      { id: 'phrases-and-clauses', name: 'Phrases and clauses' },
      { id: 'degrees-of-comparison', name: 'Degrees of comparison' },
      { id: 'direct-indirect', name: 'Direct and indirect speech' },
      { id: 'synthesis-of-sentences', name: 'Synthesis of sentences' },
      { id: 'punctuation', name: 'Punctuation' },
    ],
  },
  {
    id: 'g4-en-vocabulary',
    label: 'II',
    name: 'Vocabulary',
    questions: 15,
    topics: [
      { id: 'synonyms', name: 'Synonyms' },
      { id: 'antonyms', name: 'Antonyms' },
      { id: 'homonyms-homophones', name: 'Homonyms and homophones' },
      { id: 'collocations', name: 'Collocations' },
      { id: 'idioms-and-phrases', name: 'Idioms and phrases' },
      { id: 'phrasal-verbs', name: 'Phrasal verbs' },
      { id: 'spelling', name: 'Spelling of words' },
      { id: 'correct-usage', name: 'Correct usage of words' },
      { id: 'one-word-substitution', name: 'One word substitution' },
      { id: 'word-creation', name: 'Word creation' },
      { id: 'singular-plural', name: 'Singular and plural (including zero plural)' },
      { id: 'derivatives', name: 'Derivatives' },
      { id: 'abbreviations', name: 'Abbreviations' },
      { id: 'british-american-english', name: 'British and American English' },
      { id: 'compound-words', name: 'Compound words' },
      { id: 'figures-of-speech', name: 'Figures of speech' },
    ],
  },
  {
    id: 'g4-en-writing',
    label: 'III',
    name: 'Writing Skills',
    questions: 10,
    topics: [
      { id: 'letter-writing', name: 'Letter writing (formal and informal)' },
      { id: 'types-of-letters', name: 'Types of letters' },
      { id: 'jumbled-sentences', name: 'Jumbled sentences' },
      { id: 'right-order', name: 'Finding the right order of sentences' },
      { id: 'making-queries', name: 'Making queries' },
      { id: 'inferences', name: 'Inferences' },
      { id: 'blanks', name: 'Blanks' },
      { id: 'substitutions', name: 'Substitutions' },
    ],
  },
  {
    id: 'g4-en-technical-terms',
    label: 'IV',
    name: 'Technical Terms',
    questions: 10,
    topics: [
      { id: 'administrative-terms', name: 'Administrative terms' },
      { id: 'department-related', name: 'Department related terms' },
      { id: 'general-official-terms', name: 'General and official terms' },
      { id: 'official-correspondence', name: 'Official correspondence (basics)' },
    ],
  },
  {
    id: 'g4-en-comprehension',
    label: 'V',
    name: 'Reading Comprehension',
    questions: 20,
    topics: [
      { id: 'unseen-passages', name: 'Unseen passages' },
      { id: 'newspaper-headlines', name: 'Newspapers, headlines and editorials' },
      { id: 'government-news', name: 'Government related news' },
      { id: 'strong-weak-questions', name: 'Strong and weak questions' },
      { id: 'match-the-following', name: 'Match the following' },
      { id: 'sentence-completion', name: 'Sentence completion' },
      { id: 'ascertainment-of-facts', name: 'Ascertainment of facts' },
    ],
  },
  {
    id: 'g4-en-translation',
    label: 'VI',
    name: 'Translation',
    questions: 5,
    topics: [
      { id: 'word-translation', name: 'Word translation' },
      { id: 'sentence-translation', name: 'Sentence translation' },
      { id: 'tense-translation', name: 'Tense related translation tasks' },
      { id: 'voice-translation', name: 'Tense / voice related tasks' },
    ],
  },
  {
    id: 'g4-en-literary-works',
    label: 'VII',
    name: 'Literary Works',
    questions: 15,
    topics: [
      { id: 'en-figures-of-speech', name: 'Figures of speech' },
      { id: 'poetry-appreciation', name: 'Appreciation and analysis of poetry' },
      { id: 'lines-of-significance', name: 'Lines of significance' },
      { id: 'prescribed-poems', name: 'Prescribed poems' },
      { id: 'prescribed-prose', name: 'Prescribed prose' },
    ],
  },
];

// ─── Groups ────────────────────────────────────────────────────────────────────

/**
 * Group 2 prelims has the same syllabus units as Group 4 — names, labels, question split and topics — under its
 * own ids: `g2-gs-general-science`, `g2-ta-grammar`, `g2-apt-aptitude`. Those are the ids the server lists for
 * `group-2-prelims` (`GET /syllabus/group-2/group-2-prelims`) and stores on Group 2 papers; a `g4-` id is not a
 * unit of that stage and is refused.
 */
const asGroup2 = (units: TnpscSyllabusUnit[]): TnpscSyllabusUnit[] =>
  units.map(u => ({ ...u, id: u.id.replace(/^g4-/, 'g2-') }));

const G2_GENERAL_STUDIES_UNITS = asGroup2(G4_GENERAL_STUDIES_UNITS);
const G2_APTITUDE_UNITS = asGroup2(G4_APTITUDE_UNITS);
const G2_TAMIL_UNITS = asGroup2(G4_TAMIL_UNITS);
const G2_ENGLISH_UNITS = asGroup2(G4_ENGLISH_UNITS);

export const TNPSC_GROUPS: TnpscGroup[] = [
  {
    id: 'group-1',
    name: 'TNPSC Group 1',
    short_name: 'Group 1',
    authority: 'Tamil Nadu Public Service Commission',
    exam_type: 'TNPSC Group 1',
    tagline: 'Combined Civil Services Examination — I',
    description:
      'Deputy Collector, Deputy Superintendent of Police, Assistant Commissioner and other Group 1 services.',
    accent: 'from-brand-500 via-brand-400 to-brand-400',
    posts: ['Deputy Collector', 'DSP (Category-1)', 'Assistant Commissioner (Commercial Taxes)', 'District Revenue Officer'],
    stages: [
      {
        id: 'group-1-prelims',
        group_id: 'group-1',
        name: 'Preliminary Examination',
        short_name: 'Prelims',
        description: 'Single objective paper of 200 questions — General Studies with Aptitude & Mental Ability.',
        status: 'active',
        paper_type: 'objective',
        // Both objective papers are bilingual — every question repeated in Tamil.
        bilingual: true,
        secondary_language: 'ta',
        pattern: {
          total_questions: 200,
          total_marks: 300,
          duration_minutes: 180,
          negative_marking: false,
          sections: [
            {
              name: 'General Studies',
              questions: 175,
              syllabus_subject_ids: GENERAL_STUDIES_SUBJECTS.map(s => s.id),
            },
            {
              name: 'Aptitude & Mental Ability',
              questions: 25,
              syllabus_subject_ids: [APTITUDE_SUBJECT.id],
            },
          ],
        },
        subjects: [...GENERAL_STUDIES_SUBJECTS, APTITUDE_SUBJECT],
      },
      {
        id: 'group-1-mains',
        group_id: 'group-1',
        name: 'Main Written Examination',
        short_name: 'Mains',
        description: 'Three descriptive papers followed by the interview. Coming soon on the portal.',
        status: 'coming_soon',
        paper_type: 'descriptive',
        bilingual: false,
        secondary_language: null,
        subjects: [],
      },
    ],
  },
  {
    id: 'group-4',
    name: 'TNPSC Group 4',
    short_name: 'Group 4',
    authority: 'Tamil Nadu Public Service Commission',
    exam_type: 'TNPSC Group 4',
    tagline: 'Combined Civil Services Examination — IV (incl. VAO)',
    description:
      'Village Administrative Officer, Junior Assistant, Bill Collector, Typist, Steno-Typist and more.',
    accent: 'from-emerald-500 via-teal-500 to-cyan-600',
    posts: ['Village Administrative Officer', 'Junior Assistant', 'Bill Collector', 'Typist'],
    stages: [
      {
        id: 'group-4-written',
        group_id: 'group-4',
        name: 'Written Examination',
        short_name: 'Written',
        description: 'Single objective paper of 200 questions — General Tamil/English, General Studies and Aptitude.',
        status: 'active',
        paper_type: 'objective',
        // Every question repeated in Tamil.
        bilingual: true,
        secondary_language: 'ta',
        pattern: {
          total_questions: 200,
          total_marks: 300,
          duration_minutes: 180,
          negative_marking: false,
          // Two printed blocks, not three: the language paper is Q1-100 and General
          // Studies with Aptitude is Q101-200. The commission publishes them as three
          // sections but numbers them as two, and the 2024/2025 papers scatter their
          // aptitude questions through the second hundred rather than grouping them
          // at the end — so those two share a block and keep the order they came in.
          sections: [
            // The language paper is one 100-question section the candidate sits in
            // *one* of two languages — never both. It is listed as two sections so
            // each can show its own units and its own practice, which a combined
            // entry could not: the two papers do not share a split. `total_questions`
            // still counts the language once, so the pattern totals stay correct.
            {
              name: 'General Tamil',
              questions: 100,
              order_block: 1,
              alternative_to: 'General English',
              syllabus_subject_ids: [TAMIL_SUBJECT.id],
              units: G4_TAMIL_UNITS,
              note: 'The Tamil Eligibility-cum-Scoring Test is mandatory for all candidates, except those who opt for General English, as candidates cannot take both tests.',
            },
            {
              name: 'General English',
              questions: 100,
              order_block: 1,
              alternative_to: 'General Tamil',
              syllabus_subject_ids: [ENGLISH_SUBJECT.id],
              units: G4_ENGLISH_UNITS,
              note: 'Printed as "General English (For Differently Abled Candidates only)". Sat instead of General Tamil, never alongside it.',
            },
            {
              name: 'General Studies',
              questions: 75,
              order_block: 2,
              syllabus_subject_ids: GENERAL_STUDIES_SUBJECTS.map(s => s.id),
              units: G4_GENERAL_STUDIES_UNITS,
            },
            {
              name: 'Aptitude & Mental Ability',
              questions: 25,
              order_block: 2,
              syllabus_subject_ids: [APTITUDE_SUBJECT.id],
              units: G4_APTITUDE_UNITS,
            },
          ],
        },
        subjects: [TAMIL_SUBJECT, ENGLISH_SUBJECT, ...GENERAL_STUDIES_SUBJECTS, APTITUDE_SUBJECT],
      },
    ],
  },
  {
    id: 'group-2',
    name: 'TNPSC Group 2',
    short_name: 'Group 2',
    authority: 'Tamil Nadu Public Service Commission',
    exam_type: 'TNPSC Group 2',
    tagline: 'Combined Civil Services Examination — II (Interview & Non-Interview Posts)',
    description:
      'Sub-Registrar, Assistant Commercial Tax Officer, Deputy Registrar, Municipal Commissioner and other Group 2 and 2A services.',
    accent: 'from-indigo-500 via-violet-500 to-purple-500',
    posts: ['Sub-Registrar (Grade II)', 'Assistant Commercial Tax Officer', 'Deputy Registrar', 'Municipal Commissioner (Grade II)'],
    stages: [
      {
        id: 'group-2-prelims',
        group_id: 'group-2',
        name: 'Preliminary Examination',
        short_name: 'Prelims',
        description: 'Single objective paper of 200 questions — General Studies with Aptitude & Mental Ability.',
        status: 'active',
        paper_type: 'objective',
        // Bilingual, like the other TNPSC objective papers — every question repeated in Tamil.
        bilingual: true,
        secondary_language: 'ta',
        pattern: {
          total_questions: 200,
          total_marks: 300,
          duration_minutes: 180,
          negative_marking: false,
          sections: [
            // The language paper, as in Group 4: sat in one of two languages, never both, and listed as two
            // sections so each has its own units and practice. Group 2 draws on the same question bank.
            {
              name: 'General Tamil',
              questions: 100,
              order_block: 1,
              alternative_to: 'General English',
              syllabus_subject_ids: [TAMIL_SUBJECT.id],
              units: G2_TAMIL_UNITS,
              note: 'The Tamil Eligibility-cum-Scoring Test is mandatory for all candidates, except those who opt for General English, as candidates cannot take both tests.',
            },
            {
              name: 'General English',
              questions: 100,
              order_block: 1,
              alternative_to: 'General Tamil',
              syllabus_subject_ids: [ENGLISH_SUBJECT.id],
              units: G2_ENGLISH_UNITS,
              note: 'Sat instead of General Tamil, never alongside it.',
            },
            {
              name: 'General Studies',
              questions: 175,
              order_block: 2,
              syllabus_subject_ids: GENERAL_STUDIES_SUBJECTS.map(s => s.id),
              units: G2_GENERAL_STUDIES_UNITS,
            },
            {
              name: 'Aptitude & Mental Ability',
              questions: 25,
              order_block: 2,
              syllabus_subject_ids: [APTITUDE_SUBJECT.id],
              units: G2_APTITUDE_UNITS,
            },
          ],
        },
        subjects: [TAMIL_SUBJECT, ENGLISH_SUBJECT, ...GENERAL_STUDIES_SUBJECTS, APTITUDE_SUBJECT],
      },
      {
        id: 'group-2-mains',
        group_id: 'group-2',
        name: 'Main Written Examination',
        short_name: 'Mains',
        description: 'Tamil eligibility test and descriptive papers. Coming soon on the portal.',
        status: 'coming_soon',
        paper_type: 'descriptive',
        bilingual: false,
        secondary_language: null,
        subjects: [],
      },
    ],
  },
  {
    id: 'gat-b',
    name: 'GAT-B',
    short_name: 'GAT-B',
    authority: 'DBT · Regional Centre for Biotechnology (NTA)',
    exam_type: 'GAT-B',
    tagline: 'Graduate Aptitude Test — Biotechnology',
    description:
      'Entrance to DBT-supported postgraduate biotechnology programmes (M.Sc./M.Tech./M.V.Sc.) across the participating universities, with the DBT-JRF linked studentship.',
    accent: 'from-lime-500 via-green-500 to-emerald-600',
    posts: [
      'M.Sc. Biotechnology',
      'M.Tech. Biotechnology',
      'M.V.Sc. Animal Biotechnology',
      'M.Sc. Agricultural Biotechnology',
    ],
    stages: [
      {
        id: 'gat-b-exam',
        group_id: 'gat-b',
        name: 'Graduate Aptitude Test — Biotechnology',
        short_name: 'GAT-B',
        description:
          'Single objective paper. Section A is 60 compulsory school-level science questions; Section B prints 100 graduate-level questions of which any 60 are answered.',
        status: 'active',
        paper_type: 'objective',
        // English-only paper — no second language, unlike both TNPSC stages.
        bilingual: false,
        secondary_language: null,
        pattern: {
          // 160 printed, 120 answered — the choice lives in Section B.
          total_questions: 160,
          total_attempted: 120,
          total_marks: 240,
          duration_minutes: 180,
          // Unlike TNPSC, GAT-B penalises wrong answers — and the two sections
          // penalise differently, so each carries its own value.
          negative_marking: true,
          sections: [
            {
              name: 'Section A — Basic Sciences',
              questions: 60,
              marks: 60,
              marks_per_question: 1,
              negative_mark_value: 0.5,
              subject_ids: GATB_SECTION_A_SUBJECTS.map(s => s.id),
            },
            {
              name: 'Section B — Biotechnology',
              questions: 100,
              attempt: 60,
              marks: 180,
              marks_per_question: 3,
              negative_mark_value: 1,
              subject_ids: GATB_SECTION_B_SUBJECTS.map(s => s.id),
            },
          ],
        },
        subjects: [...GATB_SECTION_A_SUBJECTS, ...GATB_SECTION_B_SUBJECTS],
      },
    ],
  },
  // RRB NTPC: two computer-based tests, each an exam of its own (see `rrb-ntpc.ts`).
  ...RRB_NTPC_GROUPS,
  // SSC CHSL: Tier I and Tier II, each an exam of its own (see `ssc-chsl.ts`).
  ...SSC_CHSL_GROUPS,
];

// ─── Pattern display ───────────────────────────────────────────────────────────
// A paper that offers a choice prints more questions than it asks for, and its
// sections need not be marked alike. These four keep every surface that renders a
// pattern — stage page, group page, track page — saying the same thing.

/**
 * Questions as shown to the aspirant: "200" when every printed question is
 * answered, "120 of 160" when the paper offers a choice (GAT-B).
 */
export function questionCountLabel(pattern?: TnpscExamPattern): string | null {
  if (!pattern) return null;
  const { total_questions, total_attempted } = pattern;
  return total_attempted && total_attempted !== total_questions
    ? `${total_attempted} of ${total_questions}`
    : `${total_questions}`;
}

/** Questions actually answered in one sitting — the choice count where there is one. */
export function answeredCount(pattern?: TnpscExamPattern): number | undefined {
  return pattern?.total_attempted ?? pattern?.total_questions;
}

/** A section's question line: "75 Qs", or "any 60 of 100" when it offers a choice. */
export function sectionCountLabel(section: TnpscExamPattern['sections'][number]): string {
  return section.attempt && section.attempt !== section.questions
    ? `any ${section.attempt} of ${section.questions}`
    : `${section.questions} Qs`;
}

/**
 * How wrong answers are penalised, or null when they are not. Sections may each
 * carry their own deduction — GAT-B takes 0.5 in Section A and 1 in Section B, so
 * this reads "−0.5 / −1 per wrong answer".
 */
export function negativeMarkingLabel(pattern?: TnpscExamPattern): string | null {
  if (!pattern?.negative_marking) return null;
  const values = [
    ...new Set(
      pattern.sections
        .map(sec => sec.negative_mark_value ?? pattern.negative_mark_value)
        .filter((v): v is number => v != null),
    ),
  ];
  return values.length > 0 ? `−${values.join(' / −')} per wrong answer` : 'Negative marking';
}

/** One entry of `TnpscExamPattern.sections`. */
export type TnpscPatternSection = TnpscExamPattern['sections'][number];

/**
 * The active objective stage a generator `test_type` refers to, e.g. "GAT-B".
 *
 * Reads the bundled catalog rather than the server one: this answers "what does
 * this exam look like", which is a property of the build, and the admin panels
 * need it synchronously while configuring a paper.
 */
export function stageForExamType(examType?: string): TnpscStage | undefined {
  if (!examType) return undefined;
  const group = TNPSC_GROUPS.find(g => g.exam_type === examType);
  return group?.stages.find(st => st.status === 'active');
}

/** A subject's slug, given either the slug or its display name. Case-insensitive. */
/**
 * Compare subject names the way a reader would: case, punctuation, "&" vs "and",
 * slashes and the several spellings of 10+2 are all noise.
 *
 *   "Recombinant DNA / Genetic Engineering" -> "recombinant dna genetic engineering"
 *   "Molecular Biology & rDNA Technology"   -> "molecular biology and rdna technology"
 */
function subjectKey(s: string): string {
  return s
    .toLowerCase()
    // "&" and "and" are the same joiner, and a paper may use either or neither:
    // "Microbiology & Virology", "Microbiology and Virology" and
    // "Microbiology Virology" must all reduce to the same key.
    .replace(/&/g, ' ')
    .replace(/\band\b/g, ' ')
    .replace(/\b(?:10\s*\+\s*2|xii|12th|plus two|higher secondary)\b/g, '12')
    // Unicode-aware on purpose. An ASCII-only class silently emptied every Tamil
    // string, and an empty key resolves to no subject at all - which made every
    // `name_ta` and every Tamil alias in this file unreachable, and left a Group 4
    // booklet's 100 Tamil questions in no section. Marks are kept because Tamil
    // vowel signs are combining marks, not letters: dropping them would fold words
    // that differ only by a vowel onto one key.
    .replace(/[^\p{L}\p{N}\p{M}+]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The subject inside a question-collection name.
 *
 * Papers are built from collections named like `GATB_Section_B_Immunology_250` —
 * exam prefix, section marker, subject, pool size. Strip the wrapper so the
 * subject itself can be matched.
 */
function coreSubjectKey(s: string): string {
  return subjectKey(s)
    .replace(/^gatb\s+/, '')
    .replace(/^section\s+[ab]\s+/, '')
    .replace(/\s+\d+$/, '')
    .trim();
}

/**
 * `resolveSubjectId` answers, per stage and per spelling.
 *
 * It normalises every candidate name of every subject on each call, which is cheap
 * once and ruinous across a question bank: a filter over 20,000 questions called it
 * 40,000 times and froze the page. The answer depends only on the stage and the
 * string, and a bank carries a few hundred distinct spellings, so it is remembered.
 */
const SUBJECT_ID_CACHE = new WeakMap<TnpscStage, Map<string, string | undefined>>();

export function resolveSubjectId(stage: TnpscStage | undefined, subject?: string | null): string | undefined {
  if (!stage || !subject) return undefined;
  let cache = SUBJECT_ID_CACHE.get(stage);
  if (!cache) {
    cache = new Map();
    SUBJECT_ID_CACHE.set(stage, cache);
  }
  if (cache.has(subject)) return cache.get(subject);
  const id = resolveSubjectIdUncached(stage, subject);
  cache.set(subject, id);
  return id;
}

function resolveSubjectIdUncached(stage: TnpscStage, subject: string): string | undefined {
  const needle = subjectKey(subject);
  if (!needle) return undefined;
  const core = coreSubjectKey(subject);

  for (const s of stage.subjects) {
    // `name_ta` belongs in here: a bilingual paper tags its questions in the
    // language it was printed in, so a Group 4 booklet names every subject in
    // Tamil. Without it such a subject resolves to nothing and loses its section,
    // its per-question marks and its English label.
    //
    // The sheet spellings (`G4_SUBJECT_ALIASES`) are tried per stage subject, so they
    // only ever apply to a stage that has the subject — a bare "English" cannot pull
    // a GAT-B paper into Group 4.
    const candidates = [s.id, s.name, s.name_ta, ...(s.aliases ?? []), ...(G4_SUBJECT_ALIASES[s.id] ?? [])].filter(
      Boolean,
    ) as string[];
    if (candidates.some(c => subjectKey(c) === needle || subjectKey(c) === core)) return s.id;
  }

  const fromUnit = subjectFromUnitLabel(stage, needle, core);
  if (fromUnit) return fromUnit;

  // "பொதுத்தமிழ் - பகுதி அ - இலக்கணம்", "Part A – Unit V: Indian Economy…": the subject (or
  // the unit's own name) is one of the pieces. The first that resolves wins.
  const parts = splitTag(subject);
  if (parts.length > 1 || (parts.length === 1 && parts[0] !== subject.trim())) {
    for (const part of parts) {
      const id = resolveSubjectIdUncached(stage, part);
      if (id) return id;
    }
  }

  // "English Grammar": a language word leading a label that says what it is about.
  for (const s of stage.subjects) {
    for (const a of G4_SUBJECT_ALIASES[s.id] ?? []) {
      const lead = subjectKey(a);
      if (lead && needle.startsWith(lead + ' ')) return s.id;
    }
  }
  return undefined;
}

/**
 * The subject a label belongs to when it names a published *unit* instead.
 *
 * The syllabus is written in units and the catalog's subjects are finer or coarser
 * than them: Group 4's Unit V, "Indian Economy and Development Administration in
 * Tamil Nadu", is two subjects, and Aptitude and Reasoning are two units of one.
 * A sheet that copies the unit names off the printed syllabus — which is the
 * obvious thing to do — therefore named nothing the catalog knew, and every such
 * question fell out of its section.
 *
 * A unit stands for its first subject here. That keeps the question inside the
 * unit's own pool, which draws on all of the unit's subjects; it can only blur
 * which of a two-subject unit's halves a question is counted under.
 *
 * Two cases are left unresolved on purpose, because guessing would be worse than
 * not matching:
 *  - A label claimed by units of different subjects.
 *  - An English unit name inside a language paper. Tamil and English repeat each
 *    other's names ("Grammar", "Writing Skills"), so the word alone does not say
 *    which language the question is in. The Tamil printed name does.
 */
function subjectFromUnitLabel(stage: TnpscStage, needle: string, core: string): string | undefined {
  const hits = new Set<string>();
  for (const section of stage.pattern?.sections ?? []) {
    for (const unit of section.units ?? []) {
      const labels = section.alternative_to ? [unit.name_ta] : [unit.name, unit.name_ta];
      const named = labels.some(l => {
        if (!l) return false;
        const key = subjectKey(l);
        // Tamil names are written with and without their internal spaces ("கலைச் சொற்கள்" /
        // "கலைச்சொற்கள்"), and the two are the same word, so spacing is not compared.
        const squash = (k: string) => k.replace(/ /g, '');
        return key === needle || key === core || (squash(key).length >= 4 && squash(key) === squash(needle));
      });
      if (!named) continue;
      const id = subjectForUnit(stage, unit);
      if (id) hits.add(id);
    }
  }
  return hits.size === 1 ? [...hits][0] : undefined;
}

/**
 * The catalog's name for a subject the paper tagged in its own words.
 *
 * Falls back to the paper's wording, which is better than an empty label — but
 * where the syllabus knows the subject, its canonical name is what a filter or a
 * report should show. Two wordings of one subject also collapse onto the same
 * name, so they stop appearing as two entries.
 */
export function subjectDisplayName(stage: TnpscStage | undefined, subject?: string | null): string {
  const raw = (subject ?? '').trim();
  const id = resolveSubjectId(stage, raw);
  if (!id) return raw;
  return stage?.subjects.find(s => s.id === id)?.name ?? raw;
}

/**
 * The section named outright by a label, e.g. `GATB_Section_B_Immunology_250`.
 *
 * The most reliable signal there is: the paper's own collections say which
 * section they belong to, so no subject-name guessing is involved. Only trusted
 * when the stage actually has two sections to choose between.
 */
export function sectionFromLabel(
  stage: TnpscStage | undefined,
  label?: string | null,
): TnpscPatternSection | undefined {
  const sections = stage?.pattern?.sections;
  if (!sections || !label) return undefined;

  // Matched against the normalised key rather than the raw string: in
  // `GATB_Section_B_Immunology_250` the underscore before "Section" is itself a
  // word character, so `\bsection` never fires on the original.
  const m = /\bsection\s+([ab])\b/.exec(subjectKey(label));
  if (!m) return undefined;

  // Resolved by the section's own name, not by position, so this only applies to a
  // paper whose sections really are called "Section A"/"Section B". TNPSC stages
  // have two sections as well — "General Studies" and "Aptitude" — and a label
  // mentioning a section must not silently match those.
  const wanted = new RegExp(`\\bsection\\s+${m[1]}\\b`);
  return sections.find(sec => wanted.test(subjectKey(sec.name)));
}

/**
 * The section a subject sits in, or undefined when the paper does not divide its
 * subjects between sections (both TNPSC stages).
 */
export function sectionForSubject(
  stage: TnpscStage | undefined,
  subject?: string | null,
): TnpscPatternSection | undefined {
  // A label that names its own section beats any name-based mapping.
  const declared = sectionFromLabel(stage, subject);
  if (declared) return declared;

  const id = resolveSubjectId(stage, subject);
  if (!id) return undefined;
  return stage?.pattern?.sections.find(sec => sec.subject_ids?.includes(id));
}

/**
 * What one correct answer in this subject is worth, when sections are weighted
 * differently. Undefined means "use the paper default" — GAT-B answers 1 for a
 * Section A subject and 3 for a Section B one.
 */
export function marksForSubject(stage: TnpscStage | undefined, subject?: string | null): number | undefined {
  return sectionForSubject(stage, subject)?.marks_per_question ?? uniformMarksPerQuestion(stage);
}

/**
 * The mark each question is worth when the whole paper is weighted alike: its total marks over its
 * questions. TNPSC Group 4 and Group 1 Prelims are 300 marks over 200 questions, so 1.5 each. Undefined
 * when a stage's sections are weighted differently (GAT-B), where the section decides.
 */
export function uniformMarksPerQuestion(stage: TnpscStage | undefined): number | undefined {
  const p = stage?.pattern;
  if (!p || !p.total_questions || !p.total_marks) return undefined;
  if (p.sections.some(sec => sec.marks_per_question != null)) return undefined;
  return p.total_marks / p.total_questions;
}

/**
 * The stage a paper belongs to, guessed from its title — "GAT-B-Easy" is a GAT-B
 * paper, "GAT-B-Trial-1" likewise.
 *
 * More reliable than the subject sweep below, because a paper's subject *names*
 * vary with whoever wrote it while the exam in its title does not. Tried first;
 * `stageForSubjects` remains the fallback for papers named without their exam.
 */
export function stageForTitle(title?: string | null): TnpscStage | undefined {
  if (!title) return undefined;
  const key = subjectKey(title);
  if (!key) return undefined;

  for (const group of TNPSC_GROUPS) {
    const needles = [group.exam_type, group.short_name, group.name]
      .map(subjectKey)
      .filter(n => n.length >= 4);
    if (needles.some(n => key.includes(n))) {
      // CBT-1 is two exams with one title: "RRB NTPC CBT-1 (Graduate · English) — …" is the Graduate one.
      const fixed = ntpcFixedLevel(group.id);
      if (fixed) {
        const own = TNPSC_GROUPS.find(g => g.id === ntpcCbt1ExamFor(ntpcLevelOf(title)));
        return (own ?? group).stages.find(st => st.status === 'active');
      }
      return group.stages.find(st => st.status === 'active');
    }
  }
  return undefined;
}

/**
 * The stage a paper belongs to, identified from the subjects its questions carry.
 *
 * The take flow receives an assessment with no exam type on it, so the paper has to
 * identify itself. Returns the active stage matching the most subjects, and only when
 * a majority match — a single stray "Physics" must not drag a TNPSC paper into GAT-B.
 */
export function stageForSubjects(subjects: Array<string | null | undefined>): TnpscStage | undefined {
  const names = subjects.filter((n): n is string => !!n && n.trim() !== '');
  if (names.length === 0) return undefined;

  let best: { stage: TnpscStage; hits: number } | undefined;
  for (const group of TNPSC_GROUPS) {
    for (const stage of group.stages) {
      if (stage.status !== 'active') continue;
      const hits = names.filter(n => resolveSubjectId(stage, n)).length;
      if (hits > 0 && (!best || hits > best.hits)) best = { stage, hits };
    }
  }
  return best && best.hits * 2 >= names.length ? best.stage : undefined;
}

/** Deduction for a wrong answer in this subject, when sections differ. */
export function negativeForSubject(stage: TnpscStage | undefined, subject?: string | null): number | undefined {
  return sectionForSubject(stage, subject)?.negative_mark_value;
}

/**
 * Group questions by section, in the order the pattern lists them.
 *
 * A generated paper interleaves its sections — GAT-B came back with a Section B
 * question at number 1 — but the real paper is sat section by section: Section A's
 * 60 compulsory questions, then Section B's 100. Sorting here means the exam and
 * the report both number them the way the candidate expects.
 *
 * Group 4 is ordered the same way and for the same reason: the commission prints
 * General Tamil/English as Q1-100 and General Studies with Aptitude as Q101-200, but
 * a generated paper interleaves them. It declares `order_block` rather than
 * `subject_ids` because its sections are all marked alike — see `sectionForOrdering`.
 *
 * Stable: questions keep their relative order inside a block, and anything whose
 * section cannot be resolved is left at the end rather than dropped. A no-op for a
 * paper that neither blocks its sections nor divides its subjects between them.
 */
export function orderBySection<T>(
  stage: TnpscStage | undefined,
  items: T[],
  subjectOf: (item: T) => string | null | undefined,
): T[] {
  const sections = stage?.pattern?.sections;
  if (!sections || sections.length < 2) return items;

  // Two ways a paper can fix its order. Blocks win where a paper declares them, so
  // sections sharing a block (Group 4's General Studies and Aptitude) stay merged
  // instead of being split apart by their position in the list.
  const blocked = sections.some(sec => sec.order_block != null);
  if (!blocked && !sections.some(sec => sec.subject_ids?.length)) return items;

  const LAST = Number.MAX_SAFE_INTEGER;
  const rank = new Map(
    sections.map((sec, i) => [sec.name, blocked ? sec.order_block ?? LAST : i] as const),
  );

  return items
    .map((item, i) => {
      const sec = blocked
        ? sectionForOrdering(stage, subjectOf(item))
        : sectionForSubject(stage, subjectOf(item));
      return { item, i, r: (sec ? rank.get(sec.name) : undefined) ?? LAST };
    })
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map(x => x.item);
}

/**
 * The section a subject sits in, for ordering only.
 *
 * Widens `sectionForSubject` to the display-only `syllabus_subject_ids` map, which
 * is the only one a uniformly marked paper fills in. Group 4 needs that to know a
 * Tamil question belongs in the first hundred, but nothing on the marking path may
 * follow it there — reading it in `sectionForSubject` would give every TNPSC
 * question per-section marks and a per-section deduction it does not have.
 */
export function sectionForOrdering(
  stage: TnpscStage | undefined,
  subject?: string | null,
): TnpscPatternSection | undefined {
  const marked = sectionForSubject(stage, subject);
  if (marked) return marked;

  const id = resolveSubjectId(stage, subject);
  if (!id) return undefined;
  return stage?.pattern?.sections.find(sec => sec.syllabus_subject_ids?.includes(id));
}

/**
 * The subjects a section covers, in catalog order.
 *
 * Prefers the marking map when a paper has one (GAT-B), falls back to the
 * display-only map (both TNPSC stages), and returns every subject when a paper
 * declares neither — a single-section paper covers its whole syllabus.
 */
export function sectionSyllabus(
  stage: TnpscStage | undefined,
  section: TnpscPatternSection,
): TnpscSubject[] {
  const ids = section.subject_ids ?? section.syllabus_subject_ids;
  const subjects = stage?.subjects ?? [];
  if (!ids?.length) return (stage?.pattern?.sections.length ?? 0) <= 1 ? subjects : [];
  const wanted = new Set(ids);
  return subjects.filter(sub => wanted.has(sub.id));
}

/**
 * Every published unit of a stage, in printed order, with the section it sits under.
 *
 * The unit is the level the commission publishes question counts against, so it is
 * what a paper should be tagged to. Sections are flattened because an admin picking
 * "Unit IV: Indian Polity" does not need to pick "Part A" first.
 */
export function stageUnits(
  stage: TnpscStage | undefined,
): Array<{ unit: TnpscSyllabusUnit; sectionName: string }> {
  return (stage?.pattern?.sections ?? []).flatMap(section =>
    (section.units ?? []).map(unit => ({ unit, sectionName: section.name })),
  );
}

/**
 * The catalog subject a unit belongs to.
 *
 * A unit states its own `subject_ids` where the mapping is interesting — Unit V
 * covers two — but most do not need to, and the General Tamil units carry none
 * at all: all seven sit under the single subject `general-tamil`, which the
 * *section* already names. Reading only the unit therefore found nothing and
 * left the admin unable to satisfy a required field from the form.
 *
 * So the unit is asked first, then the section that prints it.
 */
export function subjectForUnit(
  stage: TnpscStage | undefined,
  unit: TnpscSyllabusUnit | undefined,
): string | undefined {
  if (!stage || !unit) return undefined;
  if (unit.subject_ids?.length) return unit.subject_ids[0];

  const section = (stage.pattern?.sections ?? []).find(sec =>
    (sec.units ?? []).some(u => u.id === unit.id),
  );
  return section?.syllabus_subject_ids?.[0] ?? section?.subject_ids?.[0];
}

/**
 * Whether a section is the Tamil language paper — printed in Tamil only.
 *
 * A section that still carries both language subjects (an un-split server payload)
 * is not Tamil-only: it names no single paper.
 */
export function isTamilOnlySection(section: {
  syllabus_subject_ids?: string[];
  subject_ids?: string[];
}): boolean {
  const ids = section.syllabus_subject_ids ?? section.subject_ids ?? [];
  return ids.includes('general-tamil') && !ids.includes('general-english');
}

/**
 * The name a unit is shown under.
 *
 * The commission prints the Tamil paper's units in Tamil only — "இலக்கணம்", not
 * "Grammar" — so that is their name, and an English rendering beside it is a gloss
 * the syllabus does not have. It also keeps the two language papers apart: both have
 * a "Grammar" and a "Writing Skills", and a list of papers titled by those words
 * could not say which language each was.
 *
 * Every other unit keeps its printed English name; its `name_ta` is a translation
 * supplied for display, not the commission's wording.
 */
export function unitDisplayName(
  stage: TnpscStage | undefined,
  unit: TnpscSyllabusUnit | undefined,
): string {
  if (!unit) return '';
  if (!unit.name_ta) return unit.name;
  const section = (stage?.pattern?.sections ?? []).find(sec =>
    (sec.units ?? []).some(u => u.id === unit.id),
  );
  return section && isTamilOnlySection(section) ? unit.name_ta : unit.name;
}

/**
 * The name a unit is shown under, from its id alone - for a report that has only the id on a question
 * ("g4-ta-grammar"). Looked for in every exam's stages, since one paper can hold another exam's units
 * (a Group 2 paper built from Group 4 questions). Null when no unit has that id.
 */
export function unitNameForId(unitId: string | null | undefined): string | null {
  if (!unitId) return null;
  for (const group of TNPSC_GROUPS) {
    for (const stage of group.stages) {
      const found = stageUnits(stage).find(u => u.unit.id === unitId);
      if (found) return unitDisplayName(stage, found.unit);
    }
  }
  return null;
}

/** One unit of a stage by id, wherever it sits. */
export function findUnit(
  stage: TnpscStage | undefined,
  unitId: string | null | undefined,
): TnpscSyllabusUnit | undefined {
  if (!unitId) return undefined;
  const units = stageUnits(stage);
  // Exactly, else the stage's own unit of the same family: a study plan written with Group 4's
  // `g4-ta-grammar` finds `g2-ta-grammar` in Group 2. A stage never holds both.
  const family = (id: string) => id.replace(/^g\d+-/, '');
  return (units.find(u => u.unit.id === unitId) ?? units.find(u => family(u.unit.id) === family(unitId)))?.unit;
}

/**
 * The topics printed under a syllabus unit.
 *
 * A unit either lists its own (the Group 4 aptitude units, transcribed from the
 * syllabus) or borrows them from the catalog subjects it covers.
 */
export function unitTopics(stage: TnpscStage | undefined, unit: TnpscSyllabusUnit): TnpscTopic[] {
  if (unit.topics?.length) return unit.topics;
  if (!unit.subject_ids?.length) return [];
  const wanted = new Set(unit.subject_ids);
  return (stage?.subjects ?? []).filter(sub => wanted.has(sub.id)).flatMap(sub => sub.topics);
}

/**
 * True when the sections of this paper disagree about what a wrong answer costs —
 * the case a single paper-wide deduction cannot express.
 */
export function hasPerSectionNegative(pattern?: TnpscExamPattern): boolean {
  if (!pattern?.negative_marking) return false;
  const values = new Set(
    pattern.sections.map(sec => sec.negative_mark_value ?? pattern.negative_mark_value ?? null),
  );
  return values.size > 1;
}

/**
 * The least punitive deduction in the paper.
 *
 * Sent as the flat `negative_mark_value` alongside the per-section list so a backend
 * that does not yet understand sections under-penalises rather than over-penalises —
 * a mock that is too lenient is recoverable, one that invents lost marks is not.
 */
export function leastNegative(pattern?: TnpscExamPattern): number | undefined {
  const values = (pattern?.sections ?? [])
    .map(sec => sec.negative_mark_value ?? pattern?.negative_mark_value)
    .filter((v): v is number => v != null);
  return values.length > 0 ? Math.min(...values) : pattern?.negative_mark_value;
}

// ─── Lookups ───────────────────────────────────────────────────────────────────

export function findGroup(groupId?: string, catalog: TnpscGroup[] = TNPSC_GROUPS): TnpscGroup | undefined {
  return catalog.find(g => g.id === groupId);
}

export function findStage(
  groupId?: string,
  stageId?: string,
  catalog: TnpscGroup[] = TNPSC_GROUPS,
): { group: TnpscGroup; stage: TnpscStage } | undefined {
  const group = findGroup(groupId, catalog);
  const stage = group?.stages.find(s => s.id === stageId);
  return group && stage ? { group, stage } : undefined;
}

/**
 * The language a paper of this exam type is repeated in, or null when it is
 * single-language. `testType` is the generator's value — "TNPSC Group 4".
 *
 * Both Group 1 Prelims and Group 4 Written are bilingual (Tamil alongside English).
 * Group 1 Mains is descriptive and has no generated paper, so it stays null.
 */
export function bilingualLanguageForExamType(testType?: string): 'ta' | 'en' | null {
  if (!testType) return null;
  const group = TNPSC_GROUPS.find(g => g.name === testType || g.short_name === testType);
  const stage = group?.stages.find(s => s.status === 'active' && s.bilingual);
  return stage?.secondary_language ?? null;
}

/** First navigable stage of a group — used when a group card is clicked. */
export function defaultStage(group: TnpscGroup): TnpscStage | undefined {
  return group.stages.find(s => s.status === 'active') ?? group.stages[0];
}
