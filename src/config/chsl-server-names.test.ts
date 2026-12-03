import { describe, expect, it } from 'vitest';
import { ntpcLabel } from './rrb-ntpc';
import { registerPair } from '@/lib/bilingual';

describe('SSC CHSL names from the server', () => {
  it('server Tamil and Hindi win over the built-in list', () => {
    registerPair('Analogy', null, 'ஒப்புமை (சர்வர்)', 'सादृश्यता (सर्वर)');
    expect(ntpcLabel('Analogy', 'tamil')).toBe('ஒப்புமை (சர்வர்)');
    expect(ntpcLabel('Analogy', 'hindi')).toBe('सादृश्यता (सर्वर)');
  });
  it('built-in list still answers when the server sent nothing', () => {
    expect(ntpcLabel('Classification', 'tamil')).toBe('வகைப்படுத்துதல்');
  });
  it('English Language section stays English whatever the server sends', () => {
    registerPair('Vocabulary', null, 'Vocabulary', 'Vocabulary');
    expect(ntpcLabel('Vocabulary', 'tamil')).toBe('Vocabulary');
    expect(ntpcLabel('Vocabulary', 'hindi')).toBe('Vocabulary');
  });
});

describe('section names from the syllabus response', () => {
  it('registers them so Hindi and Tamil papers show the server wording', async () => {
    const { syllabusNamePairs, registerServerNames } = await import('@/lib/bilingual');
    registerServerNames(
      syllabusNamePairs({
        units: [],
        sections: [{ name: 'Quantitative Aptitude', name_en: 'Quantitative Aptitude', name_ta: 'அளவுசார் திறனறிவு (சர்வர்)', name_hi: 'मात्रात्मक योग्यता (सर्वर)' }],
      }),
    );
    expect(ntpcLabel('Quantitative Aptitude', 'tamil')).toBe('அளவுசார் திறனறிவு (சர்வர்)');
    expect(ntpcLabel('Quantitative Aptitude', 'hindi')).toBe('मात्रात्मक योग्यता (सर्वर)');
  });
  it('a null Tamil name (TNPSC) leaves the existing name alone', async () => {
    const { syllabusNamePairs, registerServerNames } = await import('@/lib/bilingual');
    registerServerNames(syllabusNamePairs({ units: [], sections: [{ name: 'Classification', name_en: 'Classification', name_ta: null, name_hi: null }] }));
    expect(ntpcLabel('Classification', 'tamil')).toBe('வகைப்படுத்துதல்');
  });
});
