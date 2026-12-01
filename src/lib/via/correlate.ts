export type Corr = { r: number; n: number };

export function windowPairs(left: number[], right: number[], window: number | "all"): [number, number][] {
  const size = Math.min(left.length, right.length);
  const start = window === "all" ? 0 : Math.max(0, size - window);
  const pairs: [number, number][] = [];
  for (let i = start; i < size; i += 1) {
    if (Number.isFinite(left[i]) && Number.isFinite(right[i])) pairs.push([left[i], right[i]]);
  }
  return pairs;
}

export function pearsonPairs(pairs: [number, number][]): Corr | null {
  const n = pairs.length;
  if (n < 5) return null;
  let sx = 0;
  let sy = 0;
  for (const [x, y] of pairs) {
    sx += x;
    sy += y;
  }
  const mx = sx / n;
  const my = sy / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (const [x, y] of pairs) {
    const a = x - mx;
    const b = y - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  if (dx === 0 || dy === 0) return null;
  return { r: num / Math.sqrt(dx * dy), n };
}

/** Average ranks. Ties share the mean of the ranks they occupy. */
export function averageRanks(values: number[]): number[] {
  const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value || a.index - b.index);
  const ranks = new Array<number>(values.length);
  let i = 0;
  while (i < order.length) {
    let j = i + 1;
    while (j < order.length && order[j].value === order[i].value) j += 1;
    const rank = (i + 1 + j) / 2;
    for (let k = i; k < j; k += 1) ranks[order[k].index] = rank;
    i = j;
  }
  return ranks;
}

/** Spearman ρ = Pearson correlation of average ranks. Tie-safe. */
export function spearmanPairs(pairs: [number, number][]): Corr | null {
  if (pairs.length < 5) return null;
  const xr = averageRanks(pairs.map((pair) => pair[0]));
  const yr = averageRanks(pairs.map((pair) => pair[1]));
  const ranked = xr.map((x, index) => [x, yr[index]] as [number, number]);
  return pearsonPairs(ranked);
}
