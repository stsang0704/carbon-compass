export type PotentialBar = {
  originalKg: number;
  nextKg: number;
  savingsKg: number;
  coloredPercent: number;
  greyPercent: number;
  inconsistent: boolean;
};

/**
 * One category bar for a possible future footprint.
 * The colored share is the footprint after selected changes.
 * The grey share is the potential reduction.
 * Together they fill the original category footprint.
 */
export function potentialCategoryBar(originalKg: number, scenarioKg: number): PotentialBar {
  const original = finiteKg(originalKg);
  const scenario = Number.isFinite(scenarioKg) ? scenarioKg : original;
  const rawSavings = original - scenario;
  const savingsKg = Math.max(0, rawSavings);
  const inconsistent = savingsKg > original + 0.5;
  const nextKg = Math.max(0, original - savingsKg);
  if (original <= 0) {
    return {
      originalKg: original,
      nextKg: 0,
      savingsKg,
      coloredPercent: 0,
      greyPercent: 0,
      inconsistent,
    };
  }
  const coloredPercent = clampPercent((nextKg / original) * 100);
  const greyPercent = clampPercent(Math.min(100 - coloredPercent, (Math.min(savingsKg, original) / original) * 100));
  return { originalKg: original, nextKg, savingsKg, coloredPercent, greyPercent, inconsistent };
}

/** Tonnes for one footprint. Small footprints stay in tonnes. */
export function formatPotentialTonnes(kg: number): string {
  const tonnes = finiteKg(kg) / 1000;
  const digits = tonnes >= 10 ? 0 : tonnes >= 1 ? 1 : 2;
  return `${trimTonnes(tonnes, digits)} t`;
}

/** Before and after labels. Adds decimals when rounding would hide a real change. */
export function formatPotentialPair(originalKg: number, nextKg: number): { original: string; next: string } {
  const original = finiteKg(originalKg) / 1000;
  const next = finiteKg(nextKg) / 1000;
  const originalBase = tonneDigits(original);
  const nextBase = tonneDigits(next);
  let extra = 0;
  while (
    extra < 3 &&
    original !== next &&
    trimTonnes(original, Math.max(originalBase, extra)) === trimTonnes(next, Math.max(nextBase, extra))
  ) {
    extra += 1;
  }
  return {
    original: `${trimTonnes(original, extra > 0 ? Math.max(originalBase, extra) : originalBase)} t`,
    next: `${trimTonnes(next, extra > 0 ? Math.max(nextBase, extra) : nextBase)} t`,
  };
}

export function formatPotentialKg(kg: number): string {
  return Math.round(finiteKg(kg)).toLocaleString("en-US");
}

/** Savings as a share of the original category. Empty when there is no original footprint or no reduction. */
export function formatPotentialShare(savingsKg: number, originalKg: number): string {
  const original = finiteKg(originalKg);
  const savings = finiteKg(savingsKg);
  if (original <= 0 || savings <= 0) return "";
  const raw = Math.min(100, (savings / original) * 100);
  if (!Number.isFinite(raw) || raw <= 0) return "";
  const percent = raw >= 10 ? Math.round(raw) : Math.round(raw * 10) / 10;
  if (percent <= 0) return "";
  return percent < 0.1 ? "<0.1%" : `${percent}%`;
}

function finiteKg(kg: number): number {
  if (!Number.isFinite(kg) || kg < 0) return 0;
  return kg;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(100, value);
}

function tonneDigits(tonnes: number): number {
  if (tonnes >= 10) return 0;
  if (tonnes >= 1) return 1;
  return 2;
}

function trimTonnes(tonnes: number, digits: number): string {
  return tonnes
    .toFixed(digits)
    .replace(/\.0+$/, "")
    .replace(/(\.\d)0$/, "$1");
}
