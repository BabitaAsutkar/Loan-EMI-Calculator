import { expect, test } from '@playwright/test';

test.describe('Loan EMI Calculator E2E QA Suite', () => {
  test('verifies full calculation, input abuse, boundaries, keyboard submit, and reset on desktop', async ({ page }) => {
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const amountInput = page.getByTestId('amount-input');
    const rateInput = page.getByTestId('rate-input');
    const tenureInput = page.getByTestId('tenure-input');
    const calculateBtn = page.getByTestId('calculate-button');

    // 1. Initial clean state with placeholders and no errors
    await expect(amountInput).toHaveValue('');
    await expect(amountInput).toHaveAttribute('placeholder', 'e.g. 500000');
    await expect(rateInput).toHaveValue('');
    await expect(rateInput).toHaveAttribute('placeholder', 'e.g. 10.5');
    await expect(tenureInput).toHaveValue('');
    await expect(tenureInput).toHaveAttribute('placeholder', 'e.g. 5 (1 to 30)');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByTestId('results-placeholder')).toBeVisible();

    // 2. Submitting empty form shows loading activity then all required errors
    await calculateBtn.click();
    await expect(page.getByTestId('loading-indicator')).toBeVisible();
    await expect(page.getByTestId('amount-error')).toContainText('Please enter loan amount.');
    await expect(page.getByTestId('rate-error')).toContainText('Please enter interest rate.');
    await expect(page.getByTestId('tenure-error')).toContainText('Please enter loan tenure.');

    // 3. Enter values, verify output stays hidden until Calculate EMI is clicked
    await amountInput.fill('500000');
    await rateInput.fill('10.5');
    await tenureInput.fill('5');
    await expect(page.getByTestId('emi-result')).toBeHidden();

    await calculateBtn.click();
    await expect(page.getByTestId('emi-result')).toHaveText('₹10,747');
    await expect(page.getByTestId('principal-result')).toHaveText('₹5,00,000');
    await expect(page.getByTestId('interest-result')).toHaveText('₹1,44,817');
    await expect(page.getByTestId('total-payable-result')).toHaveText('₹6,44,817');
    await expect(page.getByTestId('breakdown-bar')).toBeVisible();

    // 4. 0% interest edge case in Months mode (submitted via Enter key)
    await amountInput.fill('120000');
    await rateInput.fill('0');
    await page.getByTestId('tenure-unit-months').click();
    await tenureInput.fill('12');
    await tenureInput.press('Enter');
    await expect(page.getByTestId('emi-result')).toHaveText('₹10,000');
    await expect(page.getByTestId('interest-result')).toHaveText('₹0');

    // 5. Invalid inputs & zero-stale-data guarantee
    await amountInput.fill('5,00,000');
    await expect(page.getByTestId('amount-error')).toContainText('without commas');
    await expect(page.getByTestId('emi-result')).toBeHidden();

    await amountInput.fill('5e5');
    await expect(page.getByTestId('amount-error')).toBeVisible();
    await expect(page.getByTestId('emi-result')).toBeHidden();

    await amountInput.fill('-100');
    await expect(page.getByTestId('amount-error')).toContainText('cannot be negative');

    await amountInput.fill('999');
    await expect(page.getByTestId('amount-error')).toContainText('Minimum loan amount');

    await amountInput.fill('100000001');
    await expect(page.getByTestId('amount-error')).toContainText('Maximum loan amount');

    // Recover amount with padded whitespace
    await amountInput.fill(' 500000 ');
    await expect(page.getByTestId('amount-error')).toBeHidden();

    // Rate edge cases
    await rateInput.fill('8.755');
    await expect(page.getByTestId('rate-error')).toContainText('up to 2 decimal places');
    await rateInput.fill('40.01');
    await expect(page.getByTestId('rate-error')).toContainText('between 0% and 40%');
    await rateInput.fill('10.5');
    await expect(page.getByTestId('rate-error')).toBeHidden();

    // Tenure decimal rejection & cross-field sync (Months -> Years -> Months)
    await tenureInput.fill('5.5');
    await expect(page.getByTestId('tenure-error')).toContainText('whole number');

    await tenureInput.fill('60');
    await calculateBtn.click();
    await expect(page.getByTestId('emi-result')).toHaveText('₹10,747');

    await page.getByTestId('tenure-unit-years').click();
    await expect(page.getByTestId('tenure-error')).toContainText('Max 30 years');
    await expect(page.getByTestId('emi-result')).toBeHidden();

    await page.getByTestId('tenure-unit-months').click();
    await expect(page.getByTestId('tenure-error')).toBeHidden();
    await calculateBtn.click();
    await expect(page.getByTestId('emi-result')).toHaveText('₹10,747');

    // 6. Reset restores clean empty state and clears all errors
    await page.getByTestId('reset-button').click();
    await expect(amountInput).toHaveValue('');
    await expect(rateInput).toHaveValue('');
    await expect(tenureInput).toHaveValue('');
    await expect(page.getByTestId('tenure-unit-years')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByTestId('results-placeholder')).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('renders cleanly on 375x812 mobile viewport with max boundary values and zero overflow', async ({ page }) => {
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    // Enter maximum allowed boundary values (10 Crore, 40%, 30 Years)
    await page.getByTestId('amount-input').fill('100000000');
    await page.getByTestId('rate-input').fill('40');
    await page.getByTestId('tenure-input').fill('30');
    await page.getByTestId('calculate-button').click();

    await expect(page.getByTestId('emi-result')).toBeVisible();
    await expect(page.getByTestId('total-payable-result')).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('blocks XSS/SQLi payloads cleanly and renders with zero overflow on 768x1024 tablet', async ({ page }) => {
    const consoleErrors = [];
    const pageErrors = [];
    let dialogTriggered = false;

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('dialog', () => {
      dialogTriggered = true;
    });

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');

    await page.getByTestId('amount-input').fill('<script>alert(1)</script>');
    await page.getByTestId('rate-input').fill("' OR 1=1 --");
    await page.getByTestId('tenure-input').fill('<img src=x onerror=alert(1)>');
    await page.getByTestId('calculate-button').click();

    await expect(page.getByTestId('amount-error')).toBeVisible();
    await expect(page.getByTestId('rate-error')).toBeVisible();
    await expect(page.getByTestId('tenure-error')).toBeVisible();
    await expect(page.getByTestId('emi-result')).toBeHidden();

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(dialogTriggered).toBe(false);
    expect(hasHorizontalOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
