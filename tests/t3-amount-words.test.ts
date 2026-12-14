import { describe, expect, it } from 'vitest';
import { numberToWords } from '../src/tools/ParameterizedEngines';

describe('T3: Amount in words (Indian Lakh/Crore + Paise & International)', () => {
  it('formats 1234567.50 in Indian INR words with Paise', () => {
    expect(numberToWords(1234567.5)).toBe(
      'Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven Rupees and Fifty Paise Only',
    );
  });

  it('handles 0, 1, 100000, 10000000, and negative amounts in Indian system', () => {
    expect(numberToWords(0)).toBe('Zero Rupees Only');
    expect(numberToWords(1)).toBe('One Rupee Only');
    expect(numberToWords(100000)).toBe('One Lakh Rupees Only');
    expect(numberToWords(10000000)).toBe('One Crore Rupees Only');
    expect(numberToWords(-2500.75)).toBe(
      'Minus Two Thousand Five Hundred Rupees and Seventy Five Paise Only',
    );
  });

  it('keeps International system as an option', () => {
    expect(numberToWords(1234567, 'international')).toBe(
      'One Million Two Hundred Thirty Four Thousand Five Hundred Sixty Seven',
    );
    expect(numberToWords(0, 'international')).toBe('Zero');
  });
});
