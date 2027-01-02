import { formatPrice } from './format-price';

describe('formatPrice', () => {
  it('formats minor units as rubles without unnecessary decimals', () => {
    expect(formatPrice(240000).replace(/\s/g, '')).toBe('2400₽');
    expect(formatPrice(150).replace(/\s/g, '')).toBe('1,5₽');
  });
});
