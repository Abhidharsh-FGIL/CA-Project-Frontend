import { describe, expect, it } from 'vitest';
import { canResume } from './resume';

describe('canResume', () => {
  it('follows can_resume when the server sends it', () => {
    expect(canResume({ can_resume: true })).toBe(true);
    expect(canResume({ can_resume: false, in_progress_attempt_id: 'a1' })).toBe(false);
  });

  it('falls back to an open attempt id', () => {
    expect(canResume({ in_progress_attempt_id: 'a1' })).toBe(true);
    expect(canResume({ in_progress_attempt_id: null })).toBe(false);
    expect(canResume({})).toBe(false);
    expect(canResume(null)).toBe(false);
  });
});
