/** WHO Child Growth Standards, LMS method. Tables give L, M, S for each month from 0 to 24. */
export type Lms = [number, number, number];
export type Measure = 'weight' | 'length' | 'head';

/** Value of the curve at `z` standard deviations. */
export function valueAt([l, m, s]: Lms, z: number): number {
  return l === 0 ? m * Math.exp(s * z) : m * Math.pow(1 + l * s * z, 1 / l);
}

export function zScore([l, m, s]: Lms, value: number): number {
  return l === 0 ? Math.log(value / m) / s : (Math.pow(value / m, l) - 1) / (l * s);
}

/** Linear interpolation between two months; null outside the table. */
export function lmsAt(table: number[][], months: number): Lms | null {
  if (months < 0 || months > table.length - 1) return null;
  const low = Math.floor(months);
  const high = Math.min(low + 1, table.length - 1);
  const part = months - low;
  return [0, 1, 2].map((i) => table[low]![i]! + (table[high]![i]! - table[low]![i]!) * part) as Lms;
}

/** Percentile (0-100) of a z-score, from the normal distribution. */
export function percentile(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf =
    1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return 50 * (1 + Math.sign(z) * erf);
}

export const AVERAGE_MONTH_DAYS = 30.4375;
/** 3rd, 15th, 50th, 85th and 97th percentiles. */
export const CURVES = [-1.881, -1.036, 0, 1.036, 1.881];
