import { describe, expect, it } from 'vitest';
import { reportLevels } from './report-levels';

describe('reportLevels', () => {
  const unit_id = 'c1-quantitative-aptitude-number-systems';

  it('moves an SSC CHSL question filed one level too high up to its key topic', () => {
    expect(reportLevels({ unit_id, category: 'Number systems', subtopic: 'Computation of whole numbers', topic: 'Simplification (BODMAS)' }))
      .toEqual({ category: 'Computation of whole numbers', subtopic: 'Simplification (BODMAS)' });
    expect(reportLevels({ unit_id, category: 'Decimals and fractions', subtopic: 'Decimals and fractions', topic: 'Number Systems' }))
      .toEqual({ category: 'Decimals and fractions', subtopic: null });
    expect(reportLevels({ category: 'Number systems', subtopic: 'Relationship between numbers', chapter: 'HCF' }))
      .toEqual({ category: 'Relationship between numbers', subtopic: 'HCF' });
  });

  it('leaves a question already under its key topic, or of another exam, as it is', () => {
    expect(reportLevels({ unit_id, category: 'Computation of whole numbers', subtopic: 'Divisibility' }))
      .toEqual({ category: 'Computation of whole numbers', subtopic: 'Divisibility' });
    expect(reportLevels({ unit_id: 'g4-ta-grammar', category: 'அணியிலக்கணம்', subtopic: 'உவமை அணி' }))
      .toEqual({ category: 'அணியிலக்கணம்', subtopic: 'உவமை அணி' });
  });
});
