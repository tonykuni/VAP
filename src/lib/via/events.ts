/** Event matrix. Start and end are calendar dates; charts draw both as vertical lines. */

export type MatrixEvent = { name: string; start: string; end: string; color: string };

export type EventBand = { from: number; to: number; color: string; name: string };

const BASE: MatrixEvent[] = [
  { name: "法說", start: "2026-01-15", end: "2026-01-16", color: "#c4943a" },
  { name: "除息", start: "2026-03-18", end: "2026-03-18", color: "#4c78a8" },
  { name: "財報", start: "2026-04-16", end: "2026-04-17", color: "#7a6daa" },
  { name: "法說", start: "2026-07-16", end: "2026-07-17", color: "#c4943a" },
  { name: "除息", start: "2026-09-16", end: "2026-09-16", color: "#4c78a8" },
  { name: "財報", start: "2026-10-15", end: "2026-10-16", color: "#7a6daa" },
];

function shift(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function eventsFor(code: string): MatrixEvent[] {
  const n = Number(code.replace(/\D/g, "")) || 0;
  const days = n % 5;
  return BASE.map((event) => ({ ...event, start: shift(event.start, days), end: shift(event.end, days) }));
}

/** Bands whose interval overlaps the visible sessions. Single-day events stay one session wide. */
export function bandsFor(dates: string[], code: string): EventBand[] {
  const bands: EventBand[] = [];
  for (const event of eventsFor(code)) {
    const from = dates.findIndex((date) => date >= event.start);
    let to = -1;
    for (let index = dates.length - 1; index >= 0; index -= 1) {
      if (dates[index] <= event.end) {
        to = index;
        break;
      }
    }
    if (from < 0 || to < 0 || from > to) continue;
    if (dates[from] > event.end || dates[to] < event.start) continue;
    bands.push({ from, to, color: event.color, name: event.name });
  }
  return bands;
}
