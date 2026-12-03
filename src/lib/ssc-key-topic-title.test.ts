import { describe, expect, it } from 'vitest';
import { findStage } from '@/config/tnpsc';
import { placementFromTitle } from './tnpsc-title-placement';

describe('an SSC CHSL key-topic paper the server saved as a unit paper', () => {
  const stage = findStage('ssc-chsl-tier-1', 'ssc-chsl-tier-1-exam')?.stage;

  it('is read back from its title as the sheet topic', () => {
    const placed = placementFromTitle(stage, 'SSC CHSL Tier-1 — Vocabulary: Antonyms · Mixed');
    expect(placed?.unit_id).toMatch(/vocabulary/);
    expect(placed?.topic?.name).toBe('Antonyms');
    expect(placed?.level).toBeNull();
  });
});
