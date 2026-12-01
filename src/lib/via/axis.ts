/** Axis lock: 4 intervals, 5 ticks, step family 2 / 2.5 / 5 / 10 × 10ⁿ. */

const FAMILY = [2, 2.5, 5, 10] as const;

export type AxisLock = {
  range: [number, number];
  ticks: number[];
  step: number;
  decimals: number;
};

function snapFamily(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const exp = Math.floor(Math.log10(raw));
  const pow = 10 ** exp;
  const base = raw / pow;
  const pick = FAMILY.find((step) => base <= step + 1e-9) ?? 10;
  return pick * pow;
}

function bump(step: number): number {
  const exp = Math.floor(Math.log10(step));
  const pow = 10 ** exp;
  const base = step / pow;
  const index = FAMILY.findIndex((item) => Math.abs(item - base) < 1e-6);
  if (index >= 0 && index < FAMILY.length - 1) return FAMILY[index + 1] * pow;
  return 2 * 10 ** (exp + 1);
}

export function lockAxis(values: number[], includeZero = true): AxisLock {
  const finite = values.filter((value) => Number.isFinite(value));
  let lo = finite.length ? Math.min(...finite) : 0;
  let hi = finite.length ? Math.max(...finite) : 1;
  if (includeZero) {
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 0);
  }
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  let step = snapFamily((hi - lo) / 4);
  let start = Math.floor(lo / step + 1e-9) * step;
  let guard = 0;
  while (start + step * 4 < hi - 1e-6 && guard < 12) {
    step = bump(step);
    start = Math.floor(lo / step + 1e-9) * step;
    guard += 1;
  }
  const ticks = [0, 1, 2, 3, 4].map((index) => {
    const value = start + index * step;
    return Math.abs(value) < 1e-9 ? 0 : +value.toFixed(8);
  });
  const decimals = step.toString().includes(".") ? step.toString().split(".")[1].length : 0;
  return { range: [ticks[0], ticks[4]], ticks, step, decimals };
}

export function formatTick(value: number, decimals: number): string {
  const text = value.toFixed(decimals);
  return text === "-0" || text === `-0.${"0".repeat(decimals)}` ? (0).toFixed(decimals) : text;
}

export function parseNum(raw: string): number | null {
  const text = raw.replace(/[, ]/g, "").replace(/[$%]/g, "").replace("−", "-").trim();
  if (!/^[-+]?\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}
