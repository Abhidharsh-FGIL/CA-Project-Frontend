import { describe, expect, it } from 'vitest';
import { keyTopicMatcher, unmatchedTopicNames } from './key-topics';

describe('keyTopicMatcher', () => {
  const synonyms = keyTopicMatcher('Synonyms and antonyms');

  it('matches an exact category, as TNPSC questions are tagged', () => {
    expect(synonyms({ category: 'Synonyms and antonyms' })).toBe(true);
    expect(keyTopicMatcher('அணியிலக்கணம்')({ category: 'அணியிலக்கணம்' })).toBe(true);
  });

  it('matches the topic as a code, or in another case or with "&"', () => {
    expect(synonyms({ category: 'synonyms-and-antonyms' })).toBe(true);
    expect(synonyms({ category: 'SYNONYMS & ANTONYMS' })).toBe(true);
    expect(keyTopicMatcher('synonyms-and-antonyms')({ category: 'Synonyms and antonyms' })).toBe(true);
  });

  it("matches SSC CHSL questions that carry the topic in their subtopic, topic or chapter", () => {
    expect(synonyms({ category: null, topic: 'Vocabulary', subtopic: 'Synonyms and antonyms' })).toBe(true);
    expect(synonyms({ chapter: 'Vocabulary – Synonyms and Antonyms' })).toBe(true);
  });

  it('does not match another topic of the unit', () => {
    expect(synonyms({ topic: 'Vocabulary', subtopic: 'Homonyms' })).toBe(false);
    expect(synonyms({ category: 'Idioms and phrases' })).toBe(false);
    expect(synonyms({})).toBe(false);
  });

  it('matches a combined topic by either of its parts, singular or plural', () => {
    expect(synonyms({ subtopic: 'Synonyms' })).toBe(true);
    expect(synonyms({ category: 'Antonym' })).toBe(true);
    expect(synonyms({ chapter: 'Vocabulary – Antonyms' })).toBe(true);
    expect(keyTopicMatcher('Idioms and phrases')({ category: 'Idioms' })).toBe(true);
    expect(keyTopicMatcher('One-word substitution')({ category: 'One word substitutions' })).toBe(true);
  });
});

describe('SSC CHSL key topics, as the upload sheets name them', () => {
  it('keeps Synonyms and Antonyms apart', () => {
    expect(keyTopicMatcher('Synonyms')({ category: 'Vocabulary', sub_category: 'Synonyms' })).toBe(true);
    expect(keyTopicMatcher('Synonyms')({ category: 'Vocabulary', sub_category: 'Antonyms' })).toBe(false);
    expect(keyTopicMatcher('Antonyms')({ sub_category: 'Antonyms', topic: 'Antonyms in context' })).toBe(true);
  });
});

describe('unmatchedTopicNames', () => {
  it('lists the names no key topic picks up, most first', () => {
    const qs = [
      { subtopic: 'Synonyms' },
      { subtopic: 'Spelling' },
      { subtopic: 'Spelling' },
      { subtopic: 'Word usage' },
      { category: 'Homonyms' },
    ];
    expect(unmatchedTopicNames(qs, ['Synonyms and antonyms', 'Homonyms', 'Correct usage of words'])).toEqual([
      { name: 'Spelling', count: 2 },
      { name: 'Word usage', count: 1 },
    ]);
  });
});
