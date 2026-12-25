import { describe, expect, it } from 'vitest';
import { cookSteps } from './steps';

describe('cookSteps', () => {
  it('attaches a header to the steps after it and does not count it as a step', () => {
    expect(cookSteps(['לבצק:', 'לשים', 'מתפיחים', 'למילוי:', 'מערבבים'])).toEqual([
      { text: 'לשים', section: 'לבצק' },
      { text: 'מתפיחים', section: 'לבצק' },
      { text: 'מערבבים', section: 'למילוי' },
    ]);
  });
  it('keeps plain steps as they are', () => {
    expect(cookSteps(['קוצצים', 'מגישים'])).toEqual([{ text: 'קוצצים' }, { text: 'מגישים' }]);
    expect(cookSteps([])).toEqual([]);
  });
});
