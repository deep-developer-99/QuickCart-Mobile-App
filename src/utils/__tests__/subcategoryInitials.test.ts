import { subcategoryInitials } from '../subcategoryInitials';

describe('subcategory image initials', () => {
  it('uses the first two trimmed characters rather than word initials', () => {
    expect(subcategoryInitials('Milk')).toBe('MI');
    expect(subcategoryInitials('Fresh Fruits')).toBe('FR');
    expect(subcategoryInitials('  Paneer  ')).toBe('PA');
  });

  it('handles single characters and invalid values', () => {
    expect(subcategoryInitials('x')).toBe('X');
    expect(subcategoryInitials('  ')).toBe('??');
    expect(subcategoryInitials(null)).toBe('??');
  });
});
