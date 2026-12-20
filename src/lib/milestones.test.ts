import { describe, expect, it } from 'vitest';
import { cookedMilestone } from './milestones';

describe('cookedMilestone', () => {
  it('celebrates round numbers with her name and stays quiet otherwise', () => {
    expect(cookedMilestone(1)).toContain('פרח');
    expect(cookedMilestone(10)).toContain('10 ארוחות');
    expect(cookedMilestone(200)).toContain('200');
    expect(cookedMilestone(2)).toBeNull();
    expect(cookedMilestone(150)).toBeNull();
  });
});
