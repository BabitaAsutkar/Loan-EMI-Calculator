import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import EmiCalculator from './EmiCalculator.jsx';

describe('EmiCalculator component', () => {
  it('starts with empty inputs, example placeholders, and neutral prompt', () => {
    render(<EmiCalculator />);

    expect(screen.getByTestId('amount-input')).toHaveValue('');
    expect(screen.getByTestId('amount-input')).toHaveAttribute('placeholder', 'e.g. 500000');
    expect(screen.getByTestId('rate-input')).toHaveValue('');
    expect(screen.getByTestId('rate-input')).toHaveAttribute('placeholder', 'e.g. 10.5');
    expect(screen.getByTestId('tenure-input')).toHaveValue('');
    expect(screen.getByTestId('tenure-input')).toHaveAttribute('placeholder', 'e.g. 5 (1 to 30)');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('results-placeholder')).toBeInTheDocument();
    expect(screen.queryByTestId('emi-result')).not.toBeInTheDocument();
  });

  it('shows loading activity then all required field errors when Calculate EMI is clicked with empty inputs', async () => {
    const user = userEvent.setup();
    render(<EmiCalculator />);

    const calculateBtn = screen.getByTestId('calculate-button');
    await user.click(calculateBtn);

    expect(screen.getByTestId('loading-indicator')).toBeInTheDocument();
    expect(calculateBtn).toBeDisabled();

    expect(await screen.findByTestId('amount-error')).toHaveTextContent(
      'Please enter loan amount.'
    );
    expect(screen.getByTestId('rate-error')).toHaveTextContent('Please enter interest rate.');
    expect(screen.getByTestId('tenure-error')).toHaveTextContent('Please enter loan tenure.');
    expect(screen.queryByTestId('emi-result')).not.toBeInTheDocument();
  });

  it('calculates EMI and breakdown only after clicking Calculate EMI', async () => {
    const user = userEvent.setup();
    render(<EmiCalculator />);

    await user.type(screen.getByTestId('amount-input'), '500000');
    await user.type(screen.getByTestId('rate-input'), '10.5');
    await user.type(screen.getByTestId('tenure-input'), '5');

    // Result stays hidden until user explicitly clicks Calculate EMI
    expect(screen.queryByTestId('emi-result')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('calculate-button'));
    expect(screen.getByTestId('loading-indicator')).toBeInTheDocument();

    expect(await screen.findByTestId('emi-result')).toHaveTextContent('₹10,747');
    expect(screen.getByTestId('interest-result')).toHaveTextContent('₹1,44,817');
    expect(screen.getByTestId('total-payable-result')).toHaveTextContent('₹6,44,817');
    expect(screen.getByTestId('breakdown-bar')).toBeInTheDocument();
  });

  it('computes 0% interest loan accurately in months mode', async () => {
    const user = userEvent.setup();
    render(<EmiCalculator />);

    await user.type(screen.getByTestId('amount-input'), '120000');
    await user.type(screen.getByTestId('rate-input'), '0');
    await user.click(screen.getByTestId('tenure-unit-months'));
    await user.type(screen.getByTestId('tenure-input'), '12');
    await user.click(screen.getByTestId('calculate-button'));

    expect(await screen.findByTestId('emi-result')).toHaveTextContent('₹10,000');
    expect(screen.getByTestId('interest-result')).toHaveTextContent('₹0');
  });

  it('accepts padded whitespace and rejects commas with guidance', async () => {
    const user = userEvent.setup();
    render(<EmiCalculator />);

    const amountInput = screen.getByTestId('amount-input');
    const calculateBtn = screen.getByTestId('calculate-button');

    await user.type(screen.getByTestId('rate-input'), '10.5');
    await user.type(screen.getByTestId('tenure-input'), '5');

    await user.type(amountInput, ' 500000 ');
    await user.click(calculateBtn);
    expect(await screen.findByTestId('emi-result')).toHaveTextContent('₹10,747');
    expect(screen.queryByTestId('amount-error')).not.toBeInTheDocument();

    // Editing to invalid comma input immediately clears previous output (zero stale data)
    await user.clear(amountInput);
    await user.type(amountInput, '5,00,000');
    expect(screen.getByTestId('amount-error')).toHaveTextContent(
      'Enter digits only without commas (e.g., 500000).'
    );
    expect(screen.queryByTestId('emi-result')).not.toBeInTheDocument();
    expect(screen.getByTestId('results-placeholder')).toBeInTheDocument();

    await user.clear(amountInput);
    await user.type(amountInput, '5,,,000');
    expect(screen.getByTestId('amount-error')).toHaveTextContent(
      'Enter digits only without commas (e.g., 500000).'
    );
  });

  it('re-validates tenure immediately and clears stale results when toggling from Months to Years', async () => {
    const user = userEvent.setup();
    render(<EmiCalculator />);

    await user.type(screen.getByTestId('amount-input'), '500000');
    await user.type(screen.getByTestId('rate-input'), '10.5');

    const tenureInput = screen.getByTestId('tenure-input');
    const monthsBtn = screen.getByTestId('tenure-unit-months');
    const yearsBtn = screen.getByTestId('tenure-unit-years');
    const calculateBtn = screen.getByTestId('calculate-button');

    await user.click(monthsBtn);
    expect(monthsBtn).toHaveAttribute('aria-pressed', 'true');

    await user.type(tenureInput, '60');
    await user.click(calculateBtn);
    expect(await screen.findByTestId('emi-result')).toBeInTheDocument();
    expect(screen.queryByTestId('tenure-error')).not.toBeInTheDocument();

    await user.click(yearsBtn);
    expect(yearsBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('tenure-error')).toHaveTextContent('Max 30 years allowed.');
    expect(screen.getByTestId('tenure-input')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByTestId('emi-result')).not.toBeInTheDocument();
    expect(screen.getByTestId('results-placeholder')).toBeInTheDocument();

    // Switching back to Months clears error and lets user recalculate cleanly
    await user.click(monthsBtn);
    expect(screen.queryByTestId('tenure-error')).not.toBeInTheDocument();
    await user.click(calculateBtn);
    expect(await screen.findByTestId('emi-result')).toHaveTextContent('₹10,747');
  });

  it('shows required field error on blur when left empty', async () => {
    const user = userEvent.setup();
    render(<EmiCalculator />);

    await user.click(screen.getByTestId('amount-input'));
    await user.tab();

    expect(screen.getByTestId('amount-error')).toHaveTextContent('Please enter loan amount.');
    expect(screen.getByTestId('amount-input')).toHaveAttribute('aria-invalid', 'true');
  });

  it('hides results and shows errors on invalid or cleared inputs', async () => {
    const user = userEvent.setup();
    render(<EmiCalculator />);

    const amountInput = screen.getByTestId('amount-input');
    const rateInput = screen.getByTestId('rate-input');
    const tenureInput = screen.getByTestId('tenure-input');

    await user.type(rateInput, '10.5');
    await user.type(tenureInput, '5');

    await user.type(amountInput, '5e5');
    expect(screen.getByTestId('amount-error')).toBeInTheDocument();
    expect(screen.queryByTestId('emi-result')).not.toBeInTheDocument();

    await user.clear(amountInput);
    expect(screen.getByTestId('amount-error')).toHaveTextContent('Please enter loan amount.');

    await user.type(amountInput, '-100');
    expect(screen.getByTestId('amount-error')).toBeInTheDocument();

    await user.clear(amountInput);
    await user.type(amountInput, '500000');
    await user.clear(tenureInput);
    await user.type(tenureInput, '5.5');
    expect(screen.getByTestId('tenure-error')).toHaveTextContent('Loan tenure must be a whole number.');
    expect(screen.queryByTestId('emi-result')).not.toBeInTheDocument();
  });

  it('clears all inputs, results, loading state, and errors on Reset', async () => {
    const user = userEvent.setup();
    render(<EmiCalculator />);

    const amountInput = screen.getByTestId('amount-input');
    const rateInput = screen.getByTestId('rate-input');
    const tenureInput = screen.getByTestId('tenure-input');

    await user.type(amountInput, '0');
    await user.type(rateInput, '45');
    await user.click(screen.getByTestId('tenure-unit-months'));
    await user.type(tenureInput, '400');

    expect(screen.getByTestId('amount-error')).toBeInTheDocument();
    expect(screen.getByTestId('rate-error')).toBeInTheDocument();
    expect(screen.getByTestId('tenure-error')).toBeInTheDocument();

    await user.click(screen.getByTestId('calculate-button'));
    expect(screen.getByTestId('loading-indicator')).toBeInTheDocument();

    await user.click(screen.getByTestId('reset-button'));

    expect(screen.queryByTestId('loading-indicator')).not.toBeInTheDocument();
    expect(amountInput).toHaveValue('');
    expect(rateInput).toHaveValue('');
    expect(tenureInput).toHaveValue('');
    expect(screen.getByTestId('tenure-unit-years')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('results-placeholder')).toBeInTheDocument();
  });
});
