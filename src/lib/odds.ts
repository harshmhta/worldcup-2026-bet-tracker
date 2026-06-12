// Odds + expected-value math. Decimal odds are the internal canonical form;
// everything else converts to/from decimal here so the rest of the app never
// has to think about format.

/** Decimal odds (e.g. 2.50) → American (+150 / -200), as a display string. */
export function decimalToAmerican(decimal: number): string {
  if (!Number.isFinite(decimal) || decimal <= 1) return "—";
  if (decimal >= 2) {
    return `+${Math.round((decimal - 1) * 100)}`;
  }
  return `${Math.round(-100 / (decimal - 1))}`;
}

/** American odds (+150 / -200) → decimal. Accepts number or string. */
export function americanToDecimal(american: number | string): number {
  const n = typeof american === "string" ? parseInt(american, 10) : american;
  if (!Number.isFinite(n) || n === 0) return NaN;
  return n > 0 ? n / 100 + 1 : 100 / -n + 1;
}

/** Decimal odds → fractional display string (e.g. 2.5 → "3/2"). */
export function decimalToFractional(decimal: number): string {
  if (!Number.isFinite(decimal) || decimal <= 1) return "—";
  const frac = decimal - 1;
  // Approximate to a tidy denominator.
  const denom = 100;
  let num = Math.round(frac * denom);
  const g = gcd(num, denom);
  return `${num / g}/${denom / g}`;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** Combined decimal odds for a parlay = product of each leg's decimal odds. */
export function parlayOdds(legOdds: number[]): number {
  return legOdds.reduce((acc, o) => acc * o, 1);
}

/** Implied win probability from decimal odds (includes the book's margin). */
export function impliedProbability(decimal: number): number {
  if (!Number.isFinite(decimal) || decimal <= 1) return 0;
  return 1 / decimal;
}

/**
 * Expected value per $1 staked, given decimal odds and a true win probability.
 * Positive means +EV. profit-if-win = (decimal - 1); loss-if-lose = 1.
 */
export function expectedValue(decimal: number, trueProb: number): number {
  const profit = decimal - 1;
  return trueProb * profit - (1 - trueProb) * 1;
}

/**
 * Fractional Kelly stake as a fraction of bankroll. `fraction` lets us be
 * conservative (e.g. 0.25 = quarter-Kelly). Clamped at 0 for -EV bets.
 */
export function kellyFraction(decimal: number, trueProb: number, fraction = 0.25): number {
  const b = decimal - 1;
  if (b <= 0) return 0;
  const edge = b * trueProb - (1 - trueProb);
  const full = edge / b;
  return Math.max(0, full * fraction);
}

/** Profit (not total return) for a won bet of `stake` at `decimal` odds. */
export function profitOnWin(stake: number, decimal: number): number {
  return stake * (decimal - 1);
}

/** Total return (stake + profit) for a won bet. */
export function returnOnWin(stake: number, decimal: number): number {
  return stake * decimal;
}

/** Format a USD amount for display, with sign for deltas when requested. */
export function formatUsd(amount: number, opts: { sign?: boolean } = {}): string {
  const sign = opts.sign && amount > 0 ? "+" : "";
  const formatted = Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? "-" : sign}$${formatted}`;
}
