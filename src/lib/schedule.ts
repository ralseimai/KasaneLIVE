// Shared advertisement schedule rules, used by the display (rotation filter)
// and the studio (status labels). All windows are evaluated against the local
// clock of the device running the code — the screen, not the server, decides
// when a scheduled advert is live.

export type ScheduleSpec = {
  /** Date-window start (ms epoch; only the local calendar day matters). */
  scheduleStart?: number | null;
  /** Date-window end (ms epoch; the whole end day is included). */
  scheduleEnd?: number | null;
  /** Time-of-day window start, minutes from local midnight (0–1439). */
  timeStart?: number | null;
  /** Time-of-day window end, minutes from local midnight (0–1439). */
  timeEnd?: number | null;
};

/** True when any scheduling constraint is configured. */
export function hasSchedule(s: ScheduleSpec): boolean {
  return (
    (s.scheduleStart ?? null) !== null ||
    (s.scheduleEnd ?? null) !== null ||
    (s.timeStart ?? null) !== null ||
    (s.timeEnd ?? null) !== null
  );
}

/**
 * Is the advert live at `now` (local time)?
 *  - Date window: from the start day 00:00 through the end day 23:59 inclusive.
 *  - Time window: between the two minute marks; when end < start the window
 *    wraps past midnight (e.g. 22:00 → 02:00).
 * A one-sided time window fills the rest of the day (from → 23:59, or 00:00 → to).
 */
export function isWithinSchedule(s: ScheduleSpec, now: Date): boolean {
  const startMs = s.scheduleStart ?? null;
  const endMs = s.scheduleEnd ?? null;
  const ts = s.timeStart ?? null;
  const te = s.timeEnd ?? null;
  if (startMs === null && endMs === null && ts === null && te === null)
    return true;

  // Date window, inclusive of both endpoint days.
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  const dayMs = day.getTime();
  if (startMs !== null) {
    const from = new Date(startMs);
    from.setHours(0, 0, 0, 0);
    if (dayMs < from.getTime()) return false;
  }
  if (endMs !== null) {
    const to = new Date(endMs);
    to.setHours(23, 59, 59, 999);
    if (dayMs > to.getTime()) return false;
  }

  // Time-of-day window, minutes since local midnight.
  if (ts !== null || te !== null) {
    const mins = now.getHours() * 60 + now.getMinutes();
    const from = ts ?? 0;
    const to = te ?? 24 * 60 - 1;
    const inWindow =
      from <= to ? mins >= from && mins <= to : mins >= from || mins <= to;
    if (!inWindow) return false;
  }
  return true;
}

/** "HH:MM" for a minutes-since-midnight value. */
export function minutesToTime(mins: number | undefined | null): string {
  if (mins === undefined || mins === null || !Number.isFinite(mins)) return "";
  const m = Math.min(1439, Math.max(0, Math.round(mins)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Minutes since midnight for a "HH:MM" input value, or undefined when empty/invalid. */
export function timeToMinutes(value: string): number | undefined {
  if (!value) return undefined;
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return undefined;
  const mins = Number(m[1]) * 60 + Number(m[2]);
  return Number.isFinite(mins) && mins >= 0 && mins <= 1439 ? mins : undefined;
}

/** Local "YYYY-MM-DD" for a ms epoch (the date part only). */
export function toDateInput(ms: number | undefined | null): string {
  if (!ms) return "";
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight (ms epoch) for a "YYYY-MM-DD" input value. */
export function dateToMidnight(value: string): number | undefined {
  if (!value) return undefined;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return undefined;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
}
