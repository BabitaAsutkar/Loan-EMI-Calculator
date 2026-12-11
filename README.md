# Loan EMI Calculator
**[GitHub Repository](https://github.com/BabitaAsutkar/Loan-EMI-calculator)** | **[Open in CodeSandbox](https://codesandbox.io/p/github/BabitaAsutkar/Loan-EMI-calculator/main)**


A clean, zero-UI-dependency Loan EMI Calculator built with React, Vite, and plain responsive CSS. Designed with strict input validation, predictable rounding, accessible loading/error feedback, and unit, component, and E2E test coverage.

---
## Project Structure

- `src/utils/emiCalculator.js` — Pure functions for input sanitization, boundary validation, EMI math, and `en-IN` INR formatting.
- `src/components/EmiCalculator.jsx` — Accessible React component with `Calculate EMI` loading feedback, `Years`/`Months` toggle, and `Reset`.
- `src/components/EmiCalculator.css` — Mobile-first responsive CSS tested at `375px`, `768px`, and `1280px` with zero horizontal overflow.
- `src/utils/emiCalculator.test.js` & `src/components/EmiCalculator.test.jsx` — Vitest + React Testing Library unit and integration tests (`21` tests).
- `tests/emi.spec.js` — Standalone Playwright E2E suite for desktop, tablet, and mobile viewports.


## How to Run Locally

```bash
npm install
npm run dev
```

Run the Vitest unit and component test suite:

```bash
npm test
```

Run the Playwright E2E smoke suite (requires Playwright browsers installed via `npx playwright install` if running locally):

```bash
npm run test:e2e
```

---

## Formula & Rounding Assumptions

Monthly EMI is calculated using the standard reducing-balance formula:

```
EMI = [P * r * (1 + r)^n] / [(1 + r)^n - 1]
```

Where:
- `P` = Principal loan amount
- `r` = Monthly interest rate (`annualRate / 12 / 100`)
- `n` = Tenure in months (`years * 12` or `months`)

**Rounding & Zero-Interest Rules:**
- When `annualRate === 0`, the calculator short-circuits to `EMI = P / n` and `Total Interest = 0` to avoid division-by-zero (`NaN`).
- Total Payable is computed from the **unrounded** monthly EMI (`unroundedEmi * n`), and `Total Interest = totalPayable - P`.
- Monthly EMI, Total Interest, and Total Payable are rounded to the nearest rupee (`Math.round`) for display and formatted in Indian Rupees (`en-IN`).

---

## QA Test Matrix

| Category | Scenario | Input / Action | Expected Outcome |
| :--- | :--- | :--- | :--- |
| **Positive** | Standard reducing-balance loan | `500000`, `10.5%`, `5 Years` + `Calculate EMI` | EMI `₹10,747`, Interest `₹1,44,817`, Total `₹6,44,817` |
| **Positive** | Zero-interest edge case | `120000`, `0%`, `12 Months` + `Calculate EMI` | EMI `₹10,000`, Interest `₹0`, Total `₹1,20,000` |
| **Sanitization** | Leading/trailing whitespace | `" 500000 "` | Trimmed cleanly; valid calculation shown |
| **Negative** | Empty submit | Click `Calculate EMI` with empty fields | Field-specific required errors shown; results hidden |
| **Negative** | Comma-separated or malformed commas | `"5,00,000"`, `"5,,,000"` | Error: `"Enter digits only without commas (e.g., 500000)."` |
| **Negative** | Scientific notation / negatives / decimals in tenure | `"5e5"`, `"-100"`, `"5.5"` tenure, `""` | Field-specific error shown; results hidden |
| **Boundary** | Loan amount limits | `999` vs `1000` to `100000000` vs `100000001` | Rejects `< 1,000` and `> 10,00,00,000` |
| **Boundary** | Interest rate limits & precision | `0` to `40`, `8.75` vs `8.755` / `40.01` | Allows up to 2 decimals; rejects `> 40` or `> 2` decimals |
| **Cross-Field** | Unit toggle re-validation | `60` in `Months` → click `Years` | Immediate `"Max 30 years allowed."` error; results hidden |
| **Recovery** | Reset action | Click `Reset` from error state | Clears all inputs back to example placeholders and clears errors |
| **Responsive** | Mobile viewport layout | `375x812` viewport | Zero horizontal overflow (`scrollWidth <= clientWidth`) |

---

## Engineering & QA Decisions

- **`type="text"` + `inputMode` over `type="number"`:** Chromium browsers allow `e`, `E`, `+`, and `-` in `<input type="number">` and silently report an empty string on invalid characters. Using `type="text"` with `inputMode="decimal"` / `"numeric"` backed by string state preserves exact user input for deterministic validation.
- **Strict sanitization without silent mutation:** Leading/trailing whitespace is trimmed automatically, while commas are explicitly rejected with actionable guidance instead of being stripped—preventing malformed values like `"5,,,000"` from being misparsed.
- **Zero-stale-data guarantee:** Validation runs synchronously on every render. Any invalid field immediately hides the numeric results panel and renders a neutral placeholder, preventing stale numbers, `NaN`, or `Infinity` from ever appearing.
- **0% interest handling:** Handled via an explicit branch before computing `(1 + r)^n - 1` so zero-interest loans work cleanly.
- **Testability & tool isolation:** Pure business logic lives in `src/utils/emiCalculator.js` with zero React coupling. Every interactive element, error alert (`role="alert"`), and output value exposes a stable `data-testid` and proper ARIA attributes (`aria-invalid`, `aria-describedby`, `aria-pressed`). Vitest is scoped to `src/` so `npm test` never collides with Playwright's `tests/` directory.
