import { capsLetterSpacing, fs, radius, space } from '../typography';

describe('typography tokens', () => {
  it('enforces the 12px minimum font size floor', () => {
    expect(fs.xs).toBe(12);
    expect(Math.min(...Object.values(fs))).toBe(12);
  });

  it('computes uppercase letter spacing at 0.12em rounded to 2 decimals', () => {
    expect(capsLetterSpacing(12)).toBe(1.44);
    expect(capsLetterSpacing(13)).toBe(1.56);
    expect(capsLetterSpacing(14)).toBe(1.68);
    expect(capsLetterSpacing(16)).toBe(1.92);
    expect(capsLetterSpacing(20)).toBe(2.4);
  });

  it('exports radius and spacing grid tokens', () => {
    expect(radius).toEqual({ sm: 6, md: 8 });
    expect(space).toEqual({ xs: 4, sm: 8, md: 12, lg: 16, xl: 20 });
  });
});
