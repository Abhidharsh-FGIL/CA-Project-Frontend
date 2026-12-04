import { describe, expect, it } from 'vitest';
import { SSC_CHSL_GROUPS } from '@/config/ssc-chsl';
import { BRIDGE_UNIT_KEYS } from '@/config/chsl-bank-bridge';
import { TNPSC_GROUPS, stageUnits } from '@/config/tnpsc';
import { inLanguageSubjectUnit, inSelectedUnits, subjectIdForQuestion, unitBankCounts, unitIdsOf, unitWeightsFromSyllabus } from './unit-pool';

const tier1 = SSC_CHSL_GROUPS[0].stages[0];
const tier2 = SSC_CHSL_GROUPS[1].stages[0];
const ids = (stage: typeof tier1, q: any) => unitIdsOf(stage, q).map(id => id.replace(/^c[12]-/, ''));
const stageHolding = (unitId: string) => TNPSC_GROUPS.flatMap(g => g.stages).find(st => stageUnits(st).some(u => u.unit.id === unitId))!;

/**
 * SSC CHSL's English Language, General Intelligence and Reasoning, Quantitative Aptitude and General Awareness take CHSL's
 * own uploaded questions only. Only Computer Knowledge (Tier II) still borrows, from NTPC's computer questions.
 */
describe('SSC CHSL units take their own questions', () => {
  it('every unit the bridge names exists in the catalog', () => {
    const all = new Set([...stageUnits(tier1), ...stageUnits(tier2)].map(x => x.unit.id.replace(/^c[12]-/, '')));
    for (const k of BRIDGE_UNIT_KEYS) expect(all.has(k), k).toBe(true);
  });

  it("places CHSL's own questions by their CHSL Subject and unit name", () => {
    expect(ids(tier1, { subject: 'English Language', topic: 'Vocabulary', subtopic: 'Synonyms and antonyms' })).toEqual(['english-language-vocabulary']);
    expect(ids(tier1, { subject: 'General Intelligence and Reasoning', topic: 'Analogy' })).toEqual(['general-intelligence-and-reasoning-analogy']);
    expect(ids(tier1, { subject: 'Quantitative Aptitude', topic: 'Fundamental Arithmetic', subtopic: 'Percentages' })).toEqual([
      'quantitative-aptitude-fundamental-arithmetic',
    ]);
    expect(ids(tier1, { subject: 'General Awareness', topic: 'History' })).toEqual(['general-awareness-history']);
    expect(ids(tier2, { subject: 'Quantitative Aptitude', topic: 'Statistics and Probability' })).toEqual(['quantitative-aptitude-statistics-and-probability']);
  });

  it("places CHSL's own questions by their CHSL unit id, the other tier's as the same unit", () => {
    expect(ids(tier1, { unit_id: 'c1-general-awareness-geography' })).toEqual(['general-awareness-geography']);
    expect(ids(tier1, { unit_id: 'c2-english-language-grammar' })).toEqual(['english-language-grammar']);
    expect(unitIdsOf(tier2, { unit_id: 'c1-quantitative-aptitude-algebra' })).toEqual(['c2-quantitative-aptitude-algebra']);
    // A question that names a CHSL unit itself is not moved by its other tags.
    expect(unitIdsOf(tier1, { unit_id: 'c1-english-language-grammar', subject: 'Mathematics' })).toEqual(['c1-english-language-grammar']);
  });

  it('takes no RRB NTPC question in Reasoning, Quantitative Aptitude or General Awareness', () => {
    for (const stage of [tier1, tier2]) {
      // With NTPC's unit id, as the bank's NTPC questions carry it …
      expect(ids(stage, { subject: 'Mathematics', chapter: 'Percentage', unit_id: 'n1-ma-percentage' })).toEqual([]);
      expect(ids(stage, { subject: 'General Intelligence & Reasoning', chapter: 'Analogies', unit_id: 'n1-gi-analogies' })).toEqual([]);
      expect(ids(stage, { subject: 'General Awareness', chapter: 'History of India', unit_id: 'ng-ga-history' })).toEqual([]);
      expect(ids(stage, { unit_id: 'n2-ma-algebra' })).toEqual([]);
      // … and by NTPC's subject names alone.
      expect(ids(stage, { subject: 'Mathematics', chapter: 'Number System' })).toEqual([]);
      expect(ids(stage, { subject: 'Mathematics', chapter: 'Elementary Statistics' })).toEqual([]);
      expect(ids(stage, { subject: 'General Intelligence & Reasoning', chapter: 'Syllogism' })).toEqual([]);
      expect(ids(stage, { subject: 'General Intelligence & Reasoning', chapter: 'Maps and Graph Interpretation' })).toEqual([]);
    }
  });

  it('takes no TNPSC question in any section', () => {
    for (const stage of [tier1, tier2]) {
      expect(ids(stage, { subject: 'Aptitude', chapter: 'Percentage' })).toEqual([]);
      expect(ids(stage, { subject: 'Aptitude and Mental Ability', chapter: 'Reasoning', unit_id: 'g4-apt-reasoning' })).toEqual([]);
      expect(ids(stage, { subject: 'General Studies', chapter: 'Indian Polity', unit_id: 'g4-gs-indian-polity' })).toEqual([]);
      expect(ids(stage, { subject: 'Indian Economy and Development Administration in Tamil Nadu', chapter: 'Reserve Bank of India' })).toEqual([]);
      expect(ids(stage, { subject: 'General English', chapter: 'Grammar', unit_id: 'g4-en-grammar' })).toEqual([]);
      expect(ids(stage, { subject: 'English', chapter: 'Vocabulary', subtopic: 'Synonyms' })).toEqual([]);
      expect(ids(stage, { subject: 'தமிழ்', chapter: 'இலக்கணம்' })).toEqual([]);
    }
  });

  it("an own-section Subject on a question filed under another exam's unit is still that exam's", () => {
    expect(ids(tier1, { subject: 'General Awareness', topic: 'History', unit_id: 'n1-ga-history' })).toEqual([]);
    expect(ids(tier1, { subject: 'Quantitative Aptitude', topic: 'Algebra', unit_id: 'n1-ma-algebra' })).toEqual([]);
    expect(ids(tier1, { subject: 'English Language', topic: 'Grammar', unit_id: 'g4-en-grammar' })).toEqual([]);
  });

  it("ignores the server's CHSL unit for a borrowed question, and follows it for CHSL's own", () => {
    const history = ['c1-general-awareness-history', 'c2-general-awareness-history'];
    expect(unitIdsOf(tier1, { subject: 'General Awareness', chapter: 'History of India', unit_id: 'n1-ga-history', chsl_unit_ids: history })).toEqual([]);
    expect(unitIdsOf(tier1, { subject: 'Mathematics', chapter: 'Percentage', chsl_unit_ids: history })).toEqual([]);
    expect(unitIdsOf(tier2, { subject: 'General Awareness', topic: 'History', chsl_unit_ids: history })).toEqual(['c2-general-awareness-history']);
    // Null: the mapping gave it no CHSL unit, and the portal does not guess.
    expect(unitIdsOf(tier1, { subject: 'General Awareness', topic: 'History', chsl_unit_ids: null })).toEqual([]);
    // CHSL's own questions carry null and keep their own id, either tier's.
    expect(unitIdsOf(tier1, { unit_id: 'c1-english-language-grammar', chsl_unit_ids: null })).toEqual(['c1-english-language-grammar']);
    expect(unitIdsOf(tier1, { unit_id: 'c2-general-awareness-economy', chsl_unit_ids: null })).toEqual(['c1-general-awareness-economy']);
  });

  it('counts a question with two CHSL units under the first of the tier\'s, as the server does', () => {
    const two = ['c1-quantitative-aptitude-geometry', 'c2-quantitative-aptitude-geometry', 'c1-quantitative-aptitude-trigonometry', 'c2-quantitative-aptitude-trigonometry'];
    expect(unitIdsOf(tier1, { subject: 'Quantitative Aptitude', chsl_unit_ids: two })).toEqual(['c1-quantitative-aptitude-geometry']);
    expect(unitIdsOf(tier2, { subject: 'Quantitative Aptitude', chsl_unit_ids: two })).toEqual(['c2-quantitative-aptitude-geometry']);
  });

  it("keeps an already-taken paper's result, whose unit_id is the CHSL unit", () => {
    expect(unitIdsOf(tier1, { subject: 'General English', unit_id: 'c1-english-language-grammar', own_unit_id: 'g4-en-grammar' })).toEqual(['c1-english-language-grammar']);
    expect(unitIdsOf(tier1, { subject: 'Mathematics', unit_id: 'c1-quantitative-aptitude-trigonometry', own_unit_id: 'n1-ma-geometry-and-mensuration' })).toEqual([
      'c1-quantitative-aptitude-trigonometry',
    ]);
    expect(subjectIdForQuestion(tier1, { subject: 'Mathematics', chapter: 'Percentage', unit_id: 'c1-english-language-grammar' })).toBe('chsl-english');
  });

  it('still borrows NTPC computer questions for Tier II Computer Knowledge, and nowhere in Tier I', () => {
    const q = { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' };
    expect(ids(tier2, q)).toEqual(['computer-knowledge-computer-fundamentals']);
    expect(ids(tier2, { subject: 'General Awareness', unit_id: 'n1-ga-computers' })).toEqual(['computer-knowledge-computer-fundamentals']);
    expect(ids(tier1, q)).toEqual([]);
  });

  it('marks English Language questions as English whatever the paper language, and nothing else', () => {
    expect(inLanguageSubjectUnit(tier1, { subject: 'English Language', topic: 'Vocabulary' })).toBe(true);
    expect(inLanguageSubjectUnit(tier2, { unit_id: 'c2-english-language-grammar' })).toBe(true);
    expect(inLanguageSubjectUnit(tier1, { subject: 'Quantitative Aptitude', topic: 'Fundamental Arithmetic' })).toBe(false);
    expect(inLanguageSubjectUnit(undefined, { subject: 'English Language', topic: 'Vocabulary' })).toBe(false);
  });

  it('counts only own questions per unit and selects by unit', () => {
    const bank = [
      { subject: 'Quantitative Aptitude', topic: 'Number Systems' },
      { subject: 'Quantitative Aptitude', topic: 'Number Systems', subtopic: 'Decimals and fractions' },
      { subject: 'Mathematics', chapter: 'Number System', unit_id: 'n1-ma-number-system' },
      { subject: 'English Language', topic: 'Vocabulary' },
      { subject: 'General English', chapter: 'Vocabulary', unit_id: 'g4-en-vocabulary' },
    ];
    const counts = unitBankCounts(tier1, bank);
    expect(counts.byUnit['c1-quantitative-aptitude-number-systems']).toBe(2);
    expect(counts.byUnit['c1-english-language-vocabulary']).toBe(1);
    const numbers = stageUnits(tier1).find(x => x.unit.id === 'c1-quantitative-aptitude-number-systems')!.unit;
    expect(bank.filter(q => inSelectedUnits(tier1, q, [numbers]))).toHaveLength(2);
  });

  it('gives own questions their CHSL section on the test screen', () => {
    const sec = (q: any) => subjectIdForQuestion(tier1, q);
    expect(sec({ subject: 'English Language', topic: 'Vocabulary' })).toBe('chsl-english');
    expect(sec({ subject: 'Quantitative Aptitude', topic: 'Data Interpretation' })).toBe('chsl-quant');
    expect(sec({ subject: 'General Intelligence and Reasoning', topic: 'Coding and Operations' })).toBe('chsl-reasoning');
    expect(sec({ subject: 'General Awareness', topic: 'Indian Polity and General Policy' })).toBe('chsl-general-awareness');
  });

  it("weights follow Tier I's unit split, and Tier II's section sizes 30/30/40/20/15 of 135", () => {
    const w1 = unitWeightsFromSyllabus(stageUnits(tier1).map(x => x.unit), tier1);
    expect(Object.values(w1).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);
    expect(w1['c1-english-language-vocabulary']).toBe(6);
    expect(w1['c1-quantitative-aptitude-fundamental-arithmetic']).toBe(13);
    expect(w1['c1-quantitative-aptitude-algebra']).toBe(1);
    const sectionSum = (w: Record<string, number>, prefix: string) =>
      Object.entries(w).filter(([k]) => k.startsWith(prefix)).reduce((a, [, v]) => a + v, 0);
    expect(sectionSum(w1, 'c1-general-awareness-')).toBeCloseTo(25, 1);
    const w2 = unitWeightsFromSyllabus(stageUnits(tier2).map(x => x.unit), tier2);
    expect(sectionSum(w2, 'c2-english-language-')).toBeCloseTo((40 / 135) * 100, 1);
    expect(sectionSum(w2, 'c2-computer-knowledge-')).toBeCloseTo((15 / 135) * 100, 1);
  });
});

/** The questions CHSL no longer borrows are untouched in their own exams. */
describe('TNPSC and RRB NTPC keep their questions', () => {
  it('RRB NTPC places its maths, reasoning and awareness questions in its own units', () => {
    const ntpc = stageHolding('n1-ma-percentage');
    expect(unitIdsOf(ntpc, { subject: 'Mathematics', chapter: 'Percentage', unit_id: 'n1-ma-percentage' })).toEqual(['n1-ma-percentage']);
    expect(unitIdsOf(ntpc, { subject: 'General Awareness', chapter: 'History of India', unit_id: 'n1-ga-history' })).toEqual(['n1-ga-history']);
    expect(unitIdsOf(ntpc, { subject: 'General Intelligence & Reasoning', unit_id: 'n1-gi-syllogism' })).toEqual(['n1-gi-syllogism']);
  });

  it('TNPSC Group 4 places its English, aptitude and general studies questions in its own units', () => {
    const g4 = stageHolding('g4-en-grammar');
    expect(unitIdsOf(g4, { subject: 'General English', chapter: 'Grammar' })).toEqual(['g4-en-grammar']);
    expect(unitIdsOf(g4, { subject: 'Aptitude', unit_id: 'g4-apt-aptitude' })).toEqual(['g4-apt-aptitude']);
    expect(unitIdsOf(g4, { subject: 'General Studies', unit_id: 'g4-gs-indian-polity' })).toEqual(['g4-gs-indian-polity']);
  });
});
