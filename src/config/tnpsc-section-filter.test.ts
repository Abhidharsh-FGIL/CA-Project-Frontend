import { describe, expect, it } from 'vitest';
import { TNPSC_GROUPS, sectionForOrdering, sectionForSubject } from './tnpsc';

const g4 = TNPSC_GROUPS.find(g => g.id === 'group-4')!.stages[0];

describe('test-screen section of a TNPSC question', () => {
  it('finds Group 4 sections from the display map', () => {
    expect(sectionForOrdering(g4, 'General Tamil')?.name).toBe('General Tamil');
    expect(sectionForOrdering(g4, 'Aptitude & Mental Ability')?.name).toBe('Aptitude & Mental Ability');
  });
  it('leaves marking untouched: no marked section for TNPSC', () => {
    expect(sectionForSubject(g4, 'General Tamil')).toBeUndefined();
  });
});
