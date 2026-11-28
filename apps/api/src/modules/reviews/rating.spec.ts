import { roundRating } from './rating.js';

describe('roundRating', () => {
  it('làm tròn 1 chữ số, null → 0', () => {
    expect(roundRating(4.25)).toBe(4.3);
    expect(roundRating(1.15)).toBe(1.2); // 1.15 * 10 = 11.499999… trong số thực — vẫn phải ra 1.2
    expect(roundRating('3.3333333333')).toBe(3.3);
    expect(roundRating(5)).toBe(5);
    expect(roundRating(null)).toBe(0);
  });
});
