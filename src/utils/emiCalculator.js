export const DEFAULTS = {
  amount: '',
  rate: '',
  tenure: '',
  tenureUnit: 'years',
};

export const LIMITS = {
  amount: { min: 1000, max: 100000000 },
  rate: { min: 0, max: 40 },
  tenure: {
    years: { min: 1, max: 30 },
    months: { min: 1, max: 360 },
  },
};

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(value) {
  if (!Number.isFinite(value)) return '₹0';
  return CURRENCY_FORMATTER.format(value);
}

/**
 * Trims whitespace and checks common malformed number patterns before numeric parsing.
 */
function parseSanitizedNumber(rawValue, { allowDecimals, fieldLabel }) {
  const trimmed = String(rawValue ?? '').trim();
  const labelCap = fieldLabel.charAt(0).toUpperCase() + fieldLabel.slice(1);

  if (trimmed === '') {
    return { error: `Please enter ${fieldLabel}.` };
  }

  if (trimmed.includes(',')) {
    return { error: 'Enter digits only without commas (e.g., 500000).' };
  }

  if (trimmed.startsWith('-')) {
    return { error: `${labelCap} cannot be negative.` };
  }

  if (!allowDecimals && trimmed.includes('.')) {
    return { error: `${labelCap} must be a whole number.` };
  }

  const pattern = allowDecimals ? /^\d+(\.\d+)?$/ : /^\d+$/;
  if (!pattern.test(trimmed)) {
    return { error: `Enter a valid numeric ${fieldLabel}.` };
  }

  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return { error: `Enter a valid numeric ${fieldLabel.toLowerCase()}.` };
  }

  return { value, trimmed };
}

export function validateAmount(rawAmount) {
  const parsed = parseSanitizedNumber(rawAmount, {
    allowDecimals: true,
    fieldLabel: 'loan amount',
  });
  if (parsed.error) return { valid: false, error: parsed.error };

  const { min, max } = LIMITS.amount;
  if (parsed.value < min) {
    return { valid: false, error: `Minimum loan amount is ${formatINR(min)}.` };
  }
  if (parsed.value > max) {
    return { valid: false, error: `Maximum loan amount is ${formatINR(max)}.` };
  }

  return { valid: true, value: parsed.value, error: '' };
}

export function validateRate(rawRate) {
  const parsed = parseSanitizedNumber(rawRate, {
    allowDecimals: true,
    fieldLabel: 'interest rate',
  });
  if (parsed.error) return { valid: false, error: parsed.error };

  if (!/^\d+(\.\d{1,2})?$/.test(parsed.trimmed)) {
    return { valid: false, error: 'Interest rate can have up to 2 decimal places.' };
  }

  const { min, max } = LIMITS.rate;
  if (parsed.value < min || parsed.value > max) {
    return { valid: false, error: `Interest rate must be between ${min}% and ${max}%.` };
  }

  return { valid: true, value: parsed.value, error: '' };
}

export function validateTenure(rawTenure, unit) {
  const parsed = parseSanitizedNumber(rawTenure, {
    allowDecimals: false,
    fieldLabel: 'loan tenure',
  });
  if (parsed.error) return { valid: false, error: parsed.error };

  const bounds = LIMITS.tenure[unit] ?? LIMITS.tenure.years;
  const unitLabel = unit === 'months' ? 'months' : 'years';

  if (parsed.value < bounds.min) {
    return { valid: false, error: `Minimum tenure is ${bounds.min} ${unit === 'months' ? 'month' : 'year'}.` };
  }
  if (parsed.value > bounds.max) {
    return { valid: false, error: `Max ${bounds.max} ${unitLabel} allowed.` };
  }

  return { valid: true, value: parsed.value, error: '' };
}

export function validateAllInputs({ amount, rate, tenure, tenureUnit }) {
  const amountResult = validateAmount(amount);
  const rateResult = validateRate(rate);
  const tenureResult = validateTenure(tenure, tenureUnit);

  const errors = {
    amount: amountResult.error,
    rate: rateResult.error,
    tenure: tenureResult.error,
  };

  const isValid = amountResult.valid && rateResult.valid && tenureResult.valid;

  return {
    isValid,
    errors,
    values: isValid
      ? {
          principal: amountResult.value,
          annualRate: rateResult.value,
          tenure: tenureResult.value,
          tenureUnit,
        }
      : null,
  };
}

/**
 * Calculates reducing-balance EMI and totals.
 * Computes totals from the unrounded EMI before rounding each display figure.
 */
export function calculateEmi({ principal, annualRate, tenure, tenureUnit }) {
  const months = tenureUnit === 'years' ? tenure * 12 : tenure;
  const monthlyRate = annualRate / 12 / 100;

  if (monthlyRate === 0) {
    const unroundedEmi = principal / months;
    return {
      emi: Math.round(unroundedEmi),
      totalInterest: 0,
      totalPayable: Math.round(principal),
      principalShare: 100,
      interestShare: 0,
    };
  }

  const growthFactor = Math.pow(1 + monthlyRate, months);
  const unroundedEmi = (principal * monthlyRate * growthFactor) / (growthFactor - 1);
  const totalPayable = unroundedEmi * months;
  const totalInterest = totalPayable - principal;

  const roundedPayable = Math.round(totalPayable);
  const roundedInterest = Math.round(totalInterest);
  const principalShare = roundedPayable > 0 ? Math.round((principal / totalPayable) * 100) : 0;

  return {
    emi: Math.round(unroundedEmi),
    totalInterest: roundedInterest,
    totalPayable: roundedPayable,
    principalShare,
    interestShare: 100 - principalShare,
  };
}
