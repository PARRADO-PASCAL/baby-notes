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
