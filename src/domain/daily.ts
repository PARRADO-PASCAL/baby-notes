import { timeFromInput } from './age.ts';
import type { Row } from './records.ts';

export const live = (rows: Row[]) => rows.filter((row) => !row.deleted);

export function lastFeeding(feedings: Row[]): Row | undefined {
  return live(feedings).sort((a, b) => String(b.time).localeCompare(String(a.time)))[0];
}

export function minutesSince(moment: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - Date.parse(moment)) / 60_000));
}

export function nextFeedingAt(lastTime: string, intervalMinutes: number): Date {
  return new Date(Date.parse(lastTime) + intervalMinutes * 60_000);
}

export function runningSleep(sleeps: Row[]): Row | undefined {
  return live(sleeps).find((row) => row.start && !row.end);
}

/** Minutes slept since local midnight, counting a sleep still running up to now. */
export function sleepMinutesToday(sleeps: Row[], now: Date): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let total = 0;
  for (const row of live(sleeps)) {
    const start = Math.max(Date.parse(String(row.start)), midnight);
    const end = Math.min(row.end ? Date.parse(String(row.end)) : now.getTime(), now.getTime());
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) total += Math.floor((end - start) / 60_000);
  }
  return total;
}

export type Entry = { tab: 'Feedings' | 'Sleep' | 'Diapers'; time: string; row: Row };

/** Daily entries of all three kinds, most recent first. */
export function timeline(feedings: Row[], sleeps: Row[], diapers: Row[]): Entry[] {
  const entries: Entry[] = [
    ...live(feedings).map((row) => ({ tab: 'Feedings' as const, time: String(row.time), row })),
    ...live(sleeps).map((row) => ({ tab: 'Sleep' as const, time: String(row.start), row })),
    ...live(diapers).map((row) => ({ tab: 'Diapers' as const, time: String(row.time), row })),
  ];
  return entries.sort((a, b) => b.time.localeCompare(a.time));
}

export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`;
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** File name of an exported report, in local time so it matches what the parent sees. */
export function exportFileName(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return `baby-notes-${day}-${two(now.getHours())}${two(now.getMinutes())}.pdf`;
}

/**
 * The moment an entry is logged at: now when the field is empty, otherwise today at the typed
 * time (HH:MM). A time still ahead of now means the evening before, for a night feed typed after midnight.
 */
export function momentFromInput(text: string, now: Date): string | null {
  if (!text.trim()) return now.toISOString();
  const time = timeFromInput(text);
  if (!time) return null;
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  const moment = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes);
  if (moment.getTime() > now.getTime() + 60_000) moment.setDate(moment.getDate() - 1);
  return moment.toISOString();
}

/** The calendar day of one date joined to the clock time of another, as two pickers give them. */
export function combineDayAndTime(day: Date, time: Date): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes());
}
