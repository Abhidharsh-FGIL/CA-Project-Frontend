import { describe, expect, it } from 'vitest';
import { SSC_CHSL_GROUPS } from '@/config/ssc-chsl';
import { BRIDGE_UNIT_KEYS } from '@/config/chsl-bank-bridge';
import { stageUnits } from '@/config/tnpsc';
import { inLanguageSubjectUnit, inSelectedUnits, subjectIdForQuestion, unitBankCounts, unitIdsOf, unitWeightsFromSyllabus } from './unit-pool';

const tier1 = SSC_CHSL_GROUPS[0].stages[0];
const tier2 = SSC_CHSL_GROUPS[1].stages[0];
const ids = (stage: typeof tier1, q: any) => unitIdsOf(stage, q).map(id => id.replace(/^c[12]-/, ''));

/**
 * CHSL is new, so the bank holds no question tagged with a CHSL unit. What it holds is RRB NTPC's and TNPSC's, and these pin
 * which CHSL units those are offered to (SSC_CHSL_Question_Match_NTPC_TNPSC.xlsx).
 */
describe('CHSL units over the existing NTPC and TNPSC bank', () => {
  it('every unit the bridge names exists in the catalog', () => {
    const all = new Set([...stageUnits(tier1), ...stageUnits(tier2)].map(x => x.unit.id.replace(/^c[12]-/, '')));
    for (const k of BRIDGE_UNIT_KEYS) expect(all.has(k), k).toBe(true);
  });

  it('puts NTPC maths questions in the matching quantitative units', () => {
    expect(ids(tier1, { subject: 'Mathematics', chapter: 'Number System' })).toEqual(['quantitative-aptitude-number-systems']);
    expect(ids(tier1, { subject: 'Mathematics', chapter: 'Percentage' })).toEqual(['quantitative-aptitude-fundamental-arithmetic']);
    expect(ids(tier1, { subject: 'Mathematics', chapter: 'Time, Speed, and Distance' })).toEqual(['quantitative-aptitude-fundamental-arithmetic']);
    expect(ids(tier1, { subject: 'Mathematics', chapter: 'Mensuration' })).toEqual(['quantitative-aptitude-mensuration']);
    expect(ids(tier1, { subject: 'Mathematics', chapter: 'Elementary Algebra' })).toEqual(['quantitative-aptitude-algebra']);
  });

  it('puts statistics in Data Interpretation for Tier I and Statistics and Probability for Tier II', () => {
    const q = { subject: 'Mathematics', chapter: 'Elementary Statistics' };
    expect(ids(tier1, q)).toEqual(['quantitative-aptitude-data-interpretation']);
    expect(ids(tier2, q)).toEqual(['quantitative-aptitude-statistics-and-probability']);
  });

  it('puts NTPC reasoning topics in the reasoning units', () => {
    expect(ids(tier1, { subject: 'General Intelligence & Reasoning', chapter: 'Analogies' })).toEqual(['general-intelligence-and-reasoning-analogy']);
    expect(ids(tier1, { subject: 'General Intelligence & Reasoning', chapter: 'Number Series' })).toEqual(['general-intelligence-and-reasoning-series-and-patterns']);
    expect(ids(tier1, { subject: 'General Intelligence & Reasoning', chapter: 'Syllogism' })).toEqual(['general-intelligence-and-reasoning-logical-and-analytical-reasoning']);
    expect(ids(tier1, { subject: 'General Intelligence & Reasoning', chapter: 'Venn Diagrams' })).toEqual(['general-intelligence-and-reasoning-spatial-and-non-verbal-reasoning']);
  });

  it('puts NTPC general awareness topics in the awareness units', () => {
    const ga = (chapter: string) => ids(tier1, { subject: 'General Awareness', chapter });
    expect(ga('History of India')).toEqual(['general-awareness-history']);
    expect(ga('Indian Polity and Governance')).toEqual(['general-awareness-indian-polity-and-general-policy']);
    expect(ga('Indian Economy')).toEqual(['general-awareness-economy']);
    expect(ga('Games and Sports')).toEqual(['general-awareness-current-affairs']);
    expect(ga('Life Science')).toEqual(['general-awareness-general-science']);
    expect(ga('Art and Culture of India')).toEqual(['general-awareness-culture-and-miscellaneous-general-knowledge']);
  });

  it('puts TNPSC Aptitude questions in the matching units', () => {
    expect(ids(tier1, { subject: 'Aptitude', chapter: 'Percentage' })).toEqual(['quantitative-aptitude-fundamental-arithmetic']);
    expect(ids(tier1, { subject: 'Aptitude and Mental Ability', chapter: 'Reasoning' })).toContain('general-intelligence-and-reasoning-logical-and-analytical-reasoning');
  });

  it('puts computer basics in the Tier II computer units, and nowhere in Tier I', () => {
    const q = { subject: 'General Awareness', chapter: 'Basics of Computers and Computer Applications' };
    expect(ids(tier2, q)).toContain('computer-knowledge-computer-fundamentals');
    expect(ids(tier1, q)).toEqual([]);
  });

  it('leaves Tamil Nadu content, the Tamil paper and narrow NTPC topics out', () => {
    expect(ids(tier1, { subject: 'General Studies', chapter: 'Tamil Nadu Geography' })).toEqual([]);
    expect(ids(tier1, { subject: 'தமிழ்', chapter: 'இலக்கணம்' })).toEqual([]);
    expect(ids(tier1, { subject: 'General Awareness', chapter: 'List of Phobias' })).toEqual([]);
  });

  it('reads another exam\'s unit id when the tags say nothing, and the other tier\'s id as the same unit', () => {
    expect(ids(tier1, { subject: 'Mathematics', unit_id: 'n1-ma-algebra' })).toEqual(['quantitative-aptitude-algebra']);
    expect(ids(tier1, { unit_id: 'ng-ga-history' })).toEqual(['general-awareness-history']);
    expect(ids(tier1, { unit_id: 'c2-english-language-grammar' })).toEqual(['english-language-grammar']);
    expect(unitIdsOf(tier2, { unit_id: 'c1-english-language-grammar' })).toEqual(['c2-english-language-grammar']);
  });

  it("keeps a Tamil or Hindi NTPC question in its unit: the paper's language decides which are drawn", () => {
    expect(ids(tier1, { subject: 'Mathematics', chapter: 'Percentage', text: 'ஒரு எண்ணின் 20 சதவீதம் 40 எனில் அந்த எண் என்ன?' })).toEqual([
      'quantitative-aptitude-fundamental-arithmetic',
    ]);
  });

  it('marks English Language questions as English whatever the paper language, and nothing else', () => {
    expect(inLanguageSubjectUnit(tier1, { subject: 'English Language', topic: 'Vocabulary' })).toBe(true);
    expect(inLanguageSubjectUnit(tier2, { unit_id: 'c2-english-language-grammar' })).toBe(true);
    expect(inLanguageSubjectUnit(tier1, { subject: 'Mathematics', chapter: 'Percentage' })).toBe(false);
    expect(inLanguageSubjectUnit(undefined, { subject: 'English Language', topic: 'Vocabulary' })).toBe(false);
  });

  it('a question that names a CHSL unit itself is not moved', () => {
    expect(unitIdsOf(tier1, { unit_id: 'c1-english-language-grammar', subject: 'Mathematics' })).toEqual(['c1-english-language-grammar']);
  });

  it('counts the reachable bank per unit and selects by unit', () => {
    const bank = [
      { subject: 'English Language', topic: 'Vocabulary' },
      { subject: 'English Language', topic: 'Vocabulary', subtopic: 'Homonyms' },
      { subject: 'General English', chapter: 'Vocabulary', unit_id: 'g4-en-vocabulary' },
      { subject: 'Mathematics', chapter: 'Number System' },
      { subject: 'தமிழ்', chapter: 'இலக்கணம்' },
    ];
    const counts = unitBankCounts(tier1, bank);
    expect(counts.byUnit['c1-english-language-vocabulary']).toBe(2);
    expect(counts.byUnit['c1-quantitative-aptitude-number-systems']).toBe(1);
    const vocab = stageUnits(tier1).find(x => x.unit.id === 'c1-english-language-vocabulary')!.unit;
    expect(bank.filter(q => inSelectedUnits(tier1, q, [vocab]))).toHaveLength(2);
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

  it('gives every borrowed question its CHSL section on the test screen', () => {
    const sec = (q: any) => subjectIdForQuestion(tier1, q);
    expect(sec({ subject: 'English Language', topic: 'Vocabulary' })).toBe('chsl-english');
    expect(sec({ subject: 'Mathematics', chapter: 'Number System' })).toBe('chsl-quant');
    expect(sec({ subject: 'Aptitude', chapter: 'Percentage' })).toBe('chsl-quant');
    expect(sec({ subject: 'General Studies', chapter: 'Indian Polity' })).toBe('chsl-general-awareness');
    // Drawn for Data Interpretation, so sat in Quantitative Aptitude whatever its Subject says.
    expect(sec({ subject: 'General Intelligence & Reasoning', chapter: 'Maps and Graph Interpretation' })).toBe('chsl-quant');
    expect(sec({ subject: 'General Intelligence & Reasoning', chapter: 'Syllogism' })).toBe('chsl-reasoning');
    // The CHSL unit id the backend now stores wins.
    expect(sec({ subject: 'Mathematics', chapter: 'Percentage', unit_id: 'c1-english-language-grammar' })).toBe('chsl-english');
  });

  it('reads the most specific tag first, and the longest phrase in it', () => {
    expect(ids(tier1, { subject: 'Aptitude and Mental Ability', chapter: 'Reasoning', subtopic: 'Number series' })).toEqual(['general-intelligence-and-reasoning-series-and-patterns']);
    expect(ids(tier1, { subject: 'General Intelligence & Reasoning', chapter: 'Similarities and Differences' })).toEqual(['general-intelligence-and-reasoning-classification']);
  });

  it("keeps TNPSC's national economy topics and leaves the Tamil Nadu ones out, on every route", () => {
    const eco = (chapter: string) => ids(tier1, { subject: 'Indian Economy and Development Administration in Tamil Nadu', chapter });
    expect(eco('Reserve Bank of India')).toEqual(['general-awareness-economy']);
    expect(eco('Goods and Services Tax')).toEqual(['general-awareness-economy']);
    expect(eco('Land reforms and agriculture')).toEqual(['general-awareness-economy']);
    expect(eco('Education and health systems in Tamil Nadu')).toEqual([]);
    expect(ids(tier1, { subject: 'Current Affairs', chapter: 'Tamil Nadu Affairs' })).toEqual([]);
    expect(ids(tier1, { subject: 'General English', chapter: 'Translation', subtopic: 'Tense related translation tasks' })).toEqual([]);
  });

  it("uses the server's chsl_unit_ids when it sends them", () => {
    const both = ['c1-general-awareness-history', 'c2-general-awareness-history'];
    // The server's answer wins over the tags.
    expect(unitIdsOf(tier1, { subject: 'Mathematics', chapter: 'Percentage', unit_id: 'n1-ma-arithmetic', chsl_unit_ids: both })).toEqual(['c1-general-awareness-history']);
    expect(unitIdsOf(tier2, { subject: 'Mathematics', chapter: 'Percentage', chsl_unit_ids: both })).toEqual(['c2-general-awareness-history']);
    // Null: the mapping gave it no CHSL unit, and the portal does not guess.
    expect(unitIdsOf(tier1, { subject: 'Mathematics', chapter: 'Percentage', chsl_unit_ids: null })).toEqual([]);
    // A unit this tier does not print is ignored.
    expect(unitIdsOf(tier1, { subject: 'Mathematics', chsl_unit_ids: ['c2-quantitative-aptitude-statistics-and-probability'] })).toEqual([]);
    // CHSL's own questions carry null and keep their own id, either tier's.
    expect(unitIdsOf(tier1, { unit_id: 'c1-english-language-grammar', chsl_unit_ids: null })).toEqual(['c1-english-language-grammar']);
    expect(unitIdsOf(tier1, { unit_id: 'c2-english-language-grammar', chsl_unit_ids: null })).toEqual(['c1-english-language-grammar']);
    // The test screen's section follows it too.
    expect(subjectIdForQuestion(tier1, { subject: 'Mathematics', chapter: 'Percentage', chsl_unit_ids: both })).toBe('chsl-general-awareness');
    // Without the field, the portal's own rules still decide.
    expect(unitIdsOf(tier1, { subject: 'Mathematics', chapter: 'Percentage' })).toEqual(['c1-quantitative-aptitude-fundamental-arithmetic']);
  });

  it("counts a question with two CHSL units under the first of the tier's, as the server does", () => {
    // Server list: the first id of this tier wins.
    const two = ['c1-quantitative-aptitude-geometry', 'c2-quantitative-aptitude-geometry', 'c1-quantitative-aptitude-trigonometry', 'c2-quantitative-aptitude-trigonometry'];
    expect(unitIdsOf(tier1, { subject: 'Mathematics', chsl_unit_ids: two })).toEqual(['c1-quantitative-aptitude-geometry']);
    expect(unitIdsOf(tier2, { subject: 'Mathematics', chsl_unit_ids: two })).toEqual(['c2-quantitative-aptitude-geometry']);
    // Without the field, the portal's rules give the same first unit.
    expect(unitIdsOf(tier1, { subject: 'Mathematics', chapter: 'Geometry and Trigonometry' })).toEqual(['c1-quantitative-aptitude-geometry']);
    expect(unitIdsOf(tier1, { subject: 'General Intelligence & Reasoning', chapter: 'Decision Making' })).toEqual([
      'c1-general-intelligence-and-reasoning-logical-and-analytical-reasoning',
    ]);
    // The result payload's unit_id is already the CHSL unit the paper counts it under.
    expect(unitIdsOf(tier1, { unit_id: 'c1-quantitative-aptitude-trigonometry', own_unit_id: 'n1-ma-geometry-and-mensuration', chsl_unit_ids: two })).toEqual([
      'c1-quantitative-aptitude-trigonometry',
    ]);
  });

  /** CHSL's English Language units take CHSL's own uploaded questions only; TNPSC's General English is no longer borrowed. */
  describe('English Language units', () => {
    it("places CHSL's own English questions, by tags or by their CHSL unit id", () => {
      expect(ids(tier1, { subject: 'English Language', topic: 'Vocabulary', subtopic: 'Synonyms and antonyms' })).toEqual(['english-language-vocabulary']);
      expect(ids(tier2, { subject: 'English Language', topic: 'Comprehension' })).toEqual(['english-language-comprehension']);
      expect(ids(tier1, { unit_id: 'c1-english-language-grammar' })).toEqual(['english-language-grammar']);
    });

    it('takes no TNPSC English question, by any route', () => {
      for (const stage of [tier1, tier2]) {
        // By unit id (the bank's TNPSC English questions all carry one) …
        expect(ids(stage, { subject: 'General English', chapter: 'Grammar', unit_id: 'g4-en-grammar' })).toEqual([]);
        expect(ids(stage, { subject: 'General English', chapter: 'Vocabulary', unit_id: 'g2-en-vocabulary' })).toEqual([]);
        // … by tags alone …
        expect(ids(stage, { subject: 'General English', chapter: 'Reading Comprehension' })).toEqual([]);
        expect(ids(stage, { subject: 'English', chapter: 'Vocabulary', subtopic: 'Synonyms' })).toEqual([]);
        expect(ids(stage, { subject: 'General English', chapter: 'Writing Skills', subtopic: 'Jumbled sentences' })).toEqual([]);
        // … or by an English Language tag on a question filed under a TNPSC unit.
        expect(ids(stage, { subject: 'English Language', topic: 'Grammar', unit_id: 'g4-en-grammar' })).toEqual([]);
      }
      // Even when the server still sends CHSL English ids for it.
      const server = ['c1-english-language-vocabulary', 'c2-english-language-vocabulary'];
      expect(unitIdsOf(tier1, { subject: 'General English', chapter: 'Vocabulary', unit_id: 'g4-en-vocabulary', chsl_unit_ids: server })).toEqual([]);
    });

    it("keeps an already-taken paper's result, whose unit_id is the CHSL unit", () => {
      expect(unitIdsOf(tier1, { subject: 'General English', unit_id: 'c1-english-language-grammar', own_unit_id: 'g4-en-grammar' })).toEqual([
        'c1-english-language-grammar',
      ]);
    });

    it('leaves the other sections borrowing as before', () => {
      expect(ids(tier1, { subject: 'Aptitude and Mental Ability', chapter: 'Percentage', unit_id: 'g4-apt-aptitude' })).toEqual(['quantitative-aptitude-fundamental-arithmetic']);
      expect(ids(tier1, { subject: 'General Studies', chapter: 'Indian Polity', unit_id: 'g4-gs-indian-polity' })).toEqual(['general-awareness-indian-polity-and-general-policy']);
      expect(ids(tier1, { subject: 'Mathematics', chapter: 'Percentage', unit_id: 'n1-ma-percentage' })).toEqual(['quantitative-aptitude-fundamental-arithmetic']);
    });
  });
});
