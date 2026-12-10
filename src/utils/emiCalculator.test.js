import { describe, expect, it } from 'vitest';
import {
  calculateEmi,
  formatINR,
  validateAllInputs,
  validateAmount,
  validateRate,
  validateTenure,
} from './emiCalculator.js';

describe('emiCalculator utilities', () => {
  describe('calculateEmi', () => {
    it('calculates default loan EMI and totals accurately', () => {
      const result = calculateEmi({
        principal: 500000,
        annualRate: 10.5,
        tenure: 5,
        tenureUnit: 'years',
      });

      expect(result.emi).toBe(10747);
      expect(result.totalInterest).toBe(144817);
      expect(result.totalPayable).toBe(644817);
      expect(formatINR(result.emi)).toBe('₹10,747');
      expect(formatINR(result.totalInterest)).toBe('₹1,44,817');
    });

    it('handles 0% interest without division-by-zero NaN', () => {
      const result = calculateEmi({
        principal: 120000,
        annualRate: 0,
        tenure: 12,
        tenureUnit: 'months',
      });

      expect(result.emi).toBe(10000);
      expect(result.totalInterest).toBe(0);
      expect(result.totalPayable).toBe(120000);
      expect(result.principalShare).toBe(100);
      expect(result.interestShare).toBe(0);
    });
  });

  describe('sanitization & comma rejection', () => {
    it('trims leading and trailing whitespace cleanly', () => {
      expect(validateAmount(' 500000 ')).toEqual({
        valid: true,
        value: 500000,
        error: '',
      });
      expect(validateRate(' 8.75 ')).toEqual({
        valid: true,
        value: 8.75,
        error: '',
      });
      expect(validateTenure(' 12 ', 'months')).toEqual({
        valid: true,
        value: 12,
        error: '',
      });
    });

    it('rejects comma-formatted and malformed comma inputs with clear guidance', () => {
      const commaMsg = 'Enter digits only without commas (e.g., 500000).';
      expect(validateAmount('5,00,000')).toEqual({ valid: false, error: commaMsg });
      expect(validateAmount('5,,,000')).toEqual({ valid: false, error: commaMsg });
    });

    it('rejects scientific notation, negatives, multiple decimals, and empty strings', () => {
      expect(validateAmount('5e5').valid).toBe(false);
      expect(validateAmount('-100').valid).toBe(false);
      expect(validateAmount('+500000').valid).toBe(false);
      expect(validateAmount('500 000').valid).toBe(false);
      expect(validateAmount('500000.').valid).toBe(false);
      expect(validateAmount('₹500000').valid).toBe(false);
      expect(validateRate('10.5.2').valid).toBe(false);
      expect(validateRate('.5').valid).toBe(false);
      expect(validateAmount('').valid).toBe(false);
      expect(validateAmount('   ').valid).toBe(false);
    });
  });

  describe('boundary rules', () => {
    it('enforces loan amount bounds (1,000 to 10,00,00,000)', () => {
      expect(validateAmount('0').valid).toBe(false);
      expect(validateAmount('999').valid).toBe(false);
      expect(validateAmount('1000').valid).toBe(true);
      expect(validateAmount('100000000').valid).toBe(true);
      expect(validateAmount('100000001').valid).toBe(false);
    });

    it('enforces interest rate bounds (0% to 40%, max 2 decimals)', () => {
      expect(validateRate('0').valid).toBe(true);
      expect(validateRate('0.01').valid).toBe(true);
      expect(validateRate('8.75').valid).toBe(true);
      expect(validateRate('40.00').valid).toBe(true);
      expect(validateRate('40').valid).toBe(true);
      expect(validateRate('40.01').valid).toBe(false);
      expect(validateRate('8.755').valid).toBe(false);
      expect(validateRate('-1').valid).toBe(false);
    });

    it('enforces whole-integer tenure bounds for years and months', () => {
      expect(validateTenure('0', 'years').valid).toBe(false);
      expect(validateTenure('1', 'years').valid).toBe(true);
      expect(validateTenure('5.5', 'years').valid).toBe(false);
      expect(validateTenure('30', 'years').valid).toBe(true);
      expect(validateTenure('31', 'years').valid).toBe(false);
      expect(validateTenure('0', 'months').valid).toBe(false);
      expect(validateTenure('1', 'months').valid).toBe(true);
      expect(validateTenure('60', 'months').valid).toBe(true);
      expect(validateTenure('360', 'months').valid).toBe(true);
      expect(validateTenure('361', 'months').valid).toBe(false);
    });

    it('handles maximum boundary EMI calculation cleanly without overflow or NaN', () => {
      const result = calculateEmi({
        principal: 100000000,
        annualRate: 40,
        tenure: 30,
        tenureUnit: 'years',
      });

      expect(Number.isFinite(result.emi)).toBe(true);
      expect(Number.isFinite(result.totalInterest)).toBe(true);
      expect(Number.isFinite(result.totalPayable)).toBe(true);
      expect(result.principalShare + result.interestShare).toBe(100);
    });

    it('flags invalid tenure immediately when unit switches from months to years', () => {
      const monthsValid = validateAllInputs({
        amount: '500000',
        rate: '10.5',
        tenure: '60',
        tenureUnit: 'months',
      });
      expect(monthsValid.isValid).toBe(true);

      const yearsInvalid = validateAllInputs({
        amount: '500000',
        rate: '10.5',
        tenure: '60',
        tenureUnit: 'years',
      });
      expect(yearsInvalid.isValid).toBe(false);
      expect(yearsInvalid.errors.tenure).toMatch(/Max 30 years/i);
    });
  });

  describe('security, adversarial & performance resilience', () => {
    it('rejects SQL injection, XSS, prototype keys, Unicode digits, and emojis', () => {
      const payloads = [
        "' OR 1=1 --",
        '500000; DROP TABLE loans;--',
        '<script>alert(1)</script>',
        '<img src=x onerror=alert(1)>',
        '__proto__',
        'constructor',
        '५०००००',
        '500000💸',
        'NaN',
        'Infinity',
      ];

      for (const payload of payloads) {
        expect(validateAmount(payload).valid).toBe(false);
        expect(validateRate(payload).valid).toBe(false);
        expect(validateTenure(payload, 'years').valid).toBe(false);
      }
    });

    it('handles oversized inputs and high-volume calculations in linear time without hang', () => {
      const hugeInput = '9'.repeat(10000);
      const start = performance.now();

      expect(validateAmount(hugeInput).valid).toBe(false);
      for (let i = 0; i < 1000; i += 1) {
        calculateEmi({
          principal: 500000 + i,
          annualRate: 10.5,
          tenure: 5,
          tenureUnit: 'years',
        });
      }

      const elapsedMs = performance.now() - start;
      expect(elapsedMs).toBeLessThan(250);
    });
  });
});
