import { useEffect, useRef, useState } from 'react';
import {
  DEFAULTS,
  calculateEmi,
  formatINR,
  validateAllInputs,
} from '../utils/emiCalculator.js';
import './EmiCalculator.css';

const CALCULATION_DELAY_MS = 250;

function EmiCalculator() {
  const [amount, setAmount] = useState(DEFAULTS.amount);
  const [rate, setRate] = useState(DEFAULTS.rate);
  const [tenure, setTenure] = useState(DEFAULTS.tenure);
  const [tenureUnit, setTenureUnit] = useState(DEFAULTS.tenureUnit);
  const [touched, setTouched] = useState({
    amount: false,
    rate: false,
    tenure: false,
  });
  const [hasCalculated, setHasCalculated] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const validation = validateAllInputs({ amount, rate, tenure, tenureUnit });
  const { errors, isValid, values } = validation;
  const results = !isCalculating && hasCalculated && isValid ? calculateEmi(values) : null;

  const visibleErrors = {
    amount: touched.amount ? errors.amount : '',
    rate: touched.rate ? errors.rate : '',
    tenure: touched.tenure ? errors.tenure : '',
  };

  const hasVisibleErrors = Boolean(
    visibleErrors.amount || visibleErrors.rate || visibleErrors.tenure
  );

  function clearPendingCalculation() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsCalculating(false);
  }

  function markTouched(field) {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  }

  function handleUnitChange(unit) {
    clearPendingCalculation();
    setTenureUnit(unit);
    setHasCalculated(false);
    if (tenure.trim() !== '') {
      markTouched('tenure');
    }
  }

  function handleCalculate(e) {
    e.preventDefault();
    clearPendingCalculation();
    setHasCalculated(false);
    setIsCalculating(true);

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      const latest = validateAllInputs({ amount, rate, tenure, tenureUnit });
      setTouched({ amount: true, rate: true, tenure: true });
      setHasCalculated(latest.isValid);
      setIsCalculating(false);
    }, CALCULATION_DELAY_MS);
  }

  function handleReset() {
    clearPendingCalculation();
    setAmount(DEFAULTS.amount);
    setRate(DEFAULTS.rate);
    setTenure(DEFAULTS.tenure);
    setTenureUnit(DEFAULTS.tenureUnit);
    setTouched({ amount: false, rate: false, tenure: false });
    setHasCalculated(false);
  }

  return (
    <section className="emi-card" aria-labelledby="emi-heading">
      <header className="emi-header">
        <div>
          <h1 id="emi-heading" className="emi-title">
            Loan EMI Calculator
          </h1>
          <p className="emi-subtitle">
            Estimate your monthly installment and total interest payable
          </p>
        </div>
        <button
          type="button"
          className="reset-btn"
          onClick={handleReset}
          data-testid="reset-button"
        >
          Reset
        </button>
      </header>

      <div className="emi-grid">
        <form className="emi-form" onSubmit={handleCalculate} noValidate>
          <div className="field-group">
            <label htmlFor="loan-amount" className="field-label">
              Loan Amount (₹)
            </label>
            <input
              id="loan-amount"
              type="text"
              inputMode="decimal"
              className={`field-input ${visibleErrors.amount ? 'field-input--error' : ''}`}
              value={amount}
              onChange={(e) => {
                clearPendingCalculation();
                setAmount(e.target.value);
                setHasCalculated(false);
                markTouched('amount');
              }}
              onBlur={() => markTouched('amount')}
              placeholder="e.g. 500000"
              aria-invalid={visibleErrors.amount ? 'true' : 'false'}
              aria-describedby={visibleErrors.amount ? 'amount-error' : undefined}
              data-testid="amount-input"
            />
            {visibleErrors.amount && (
              <p
                id="amount-error"
                className="field-error"
                role="alert"
                data-testid="amount-error"
              >
                {visibleErrors.amount}
              </p>
            )}
          </div>

          <div className="field-group">
            <label htmlFor="interest-rate" className="field-label">
              Annual Interest Rate (% p.a.)
            </label>
            <input
              id="interest-rate"
              type="text"
              inputMode="decimal"
              className={`field-input ${visibleErrors.rate ? 'field-input--error' : ''}`}
              value={rate}
              onChange={(e) => {
                clearPendingCalculation();
                setRate(e.target.value);
                setHasCalculated(false);
                markTouched('rate');
              }}
              onBlur={() => markTouched('rate')}
              placeholder="e.g. 10.5"
              aria-invalid={visibleErrors.rate ? 'true' : 'false'}
              aria-describedby={visibleErrors.rate ? 'rate-error' : undefined}
              data-testid="rate-input"
            />
            {visibleErrors.rate && (
              <p
                id="rate-error"
                className="field-error"
                role="alert"
                data-testid="rate-error"
              >
                {visibleErrors.rate}
              </p>
            )}
          </div>

          <div className="field-group">
            <div className="tenure-label-row">
              <label htmlFor="loan-tenure" className="field-label">
                Loan Tenure
              </label>
              <div
                className="unit-toggle"
                role="group"
                aria-label="Tenure unit"
              >
                <button
                  type="button"
                  className={`unit-btn ${tenureUnit === 'years' ? 'unit-btn--active' : ''}`}
                  aria-pressed={tenureUnit === 'years'}
                  onClick={() => handleUnitChange('years')}
                  data-testid="tenure-unit-years"
                >
                  Years
                </button>
                <button
                  type="button"
                  className={`unit-btn ${tenureUnit === 'months' ? 'unit-btn--active' : ''}`}
                  aria-pressed={tenureUnit === 'months'}
                  onClick={() => handleUnitChange('months')}
                  data-testid="tenure-unit-months"
                >
                  Months
                </button>
              </div>
            </div>
            <input
              id="loan-tenure"
              type="text"
              inputMode="numeric"
              className={`field-input ${visibleErrors.tenure ? 'field-input--error' : ''}`}
              value={tenure}
              onChange={(e) => {
                clearPendingCalculation();
                setTenure(e.target.value);
                setHasCalculated(false);
                markTouched('tenure');
              }}
              onBlur={() => markTouched('tenure')}
              placeholder={
                tenureUnit === 'years' ? 'e.g. 5 (1 to 30)' : 'e.g. 60 (1 to 360)'
              }
              aria-invalid={visibleErrors.tenure ? 'true' : 'false'}
              aria-describedby={visibleErrors.tenure ? 'tenure-error' : undefined}
              data-testid="tenure-input"
            />
            {visibleErrors.tenure && (
              <p
                id="tenure-error"
                className="field-error"
                role="alert"
                data-testid="tenure-error"
              >
                {visibleErrors.tenure}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="calculate-btn"
            disabled={isCalculating}
            aria-busy={isCalculating}
            data-testid="calculate-button"
          >
            {isCalculating ? (
              <span className="btn-loading">
                <span className="spinner spinner--sm" aria-hidden="true" />
                Calculating...
              </span>
            ) : (
              'Calculate EMI'
            )}
          </button>
        </form>

        <div className="results-panel" data-testid="results-panel">
          {isCalculating ? (
            <div
              className="results-loading"
              role="status"
              aria-live="polite"
              data-testid="loading-indicator"
            >
              <span className="spinner" aria-hidden="true" />
              <p className="results-loading-text">Calculating EMI...</p>
            </div>
          ) : results ? (
            <>
              <div className="emi-highlight">
                <span className="emi-highlight-label">Monthly EMI</span>
                <strong className="emi-highlight-value" data-testid="emi-result">
                  {formatINR(results.emi)}
                </strong>
              </div>

              <dl className="breakdown-list">
                <div className="breakdown-row">
                  <dt className="breakdown-term">
                    <span className="dot dot--principal" aria-hidden="true" />
                    Principal Amount
                  </dt>
                  <dd className="breakdown-val" data-testid="principal-result">
                    {formatINR(values.principal)}
                  </dd>
                </div>
                <div className="breakdown-row">
                  <dt className="breakdown-term">
                    <span className="dot dot--interest" aria-hidden="true" />
                    Total Interest
                  </dt>
                  <dd className="breakdown-val" data-testid="interest-result">
                    {formatINR(results.totalInterest)}
                  </dd>
                </div>
                <div className="breakdown-row breakdown-row--total">
                  <dt className="breakdown-term">Total Payable</dt>
                  <dd className="breakdown-val" data-testid="total-payable-result">
                    {formatINR(results.totalPayable)}
                  </dd>
                </div>
              </dl>

              <div className="bar-section">
                <div
                  className="breakdown-bar"
                  role="img"
                  aria-label={`Principal ${results.principalShare}%, Total Interest ${results.interestShare}%`}
                  data-testid="breakdown-bar"
                >
                  <div
                    className="bar-segment bar-segment--principal"
                    style={{ width: `${results.principalShare}%` }}
                  />
                  <div
                    className="bar-segment bar-segment--interest"
                    style={{ width: `${results.interestShare}%` }}
                  />
                </div>
                <div className="bar-legend">
                  <span>Principal ({results.principalShare}%)</span>
                  <span>Interest ({results.interestShare}%)</span>
                </div>
              </div>

              <p className="rounding-note">
                Note: Monthly EMI and totals are rounded to the nearest rupee for display.
              </p>
            </>
          ) : (
            <div className="results-empty" data-testid="results-placeholder">
              <p className="results-empty-title">
                {hasVisibleErrors ? 'Calculation paused' : 'Ready to calculate'}
              </p>
              <p className="results-empty-text">
                {hasVisibleErrors
                  ? 'Fix the highlighted input fields and click Calculate EMI.'
                  : 'Enter loan amount, interest rate, and tenure, then click Calculate EMI.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default EmiCalculator;
