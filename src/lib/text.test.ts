import { describe, expect, it } from 'vitest';
import { keepNumbers } from './text';

describe('keepNumbers', () => {
  it('ties a range and its unit together', () => {
    expect(keepNumbers('אופים 6-8 דקות')).toBe('אופים 6\u2060-\u20608\u00a0דקות');
    expect(keepNumbers('½ כוס')).toBe('½\u00a0כוס');
  });
  it('leaves other text as is', () => {
    expect(keepNumbers('מערבבים היטב - ומגישים')).toBe('מערבבים היטב - ומגישים');
  });
});
