/** Dates are calendar days written YYYY-MM-DD, handled in UTC to ignore daylight saving. */
const DAY = 86_400_000;

export function parseDay(day: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(year, month - 1, date);
  const check = new Date(time);
  return check.getUTCMonth() === month - 1 && check.getUTCDate() === date ? time : null;
}

export function formatDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/** The local calendar day of a moment. */
export function localDay(moment: Date): string {
  return formatDay(Date.UTC(moment.getFullYear(), moment.getMonth(), moment.getDate()));
}

export function daysBetween(from: string, to: string): number {
  return Math.round(((parseDay(to) ?? 0) - (parseDay(from) ?? 0)) / DAY);
}

export function addDays(day: string, days: number): string {
  return formatDay((parseDay(day) ?? 0) + days * DAY);
}

/** Full calendar months. A child born on the 31st turns one month old on the last day of a shorter month. */
export function fullMonths(birth: string, today: string): number {
  const from = new Date(parseDay(birth) ?? 0);
  const to = new Date(parseDay(today) ?? 0);
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
  const lastDay = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 0)).getUTCDate();
  if (to.getUTCDate() < Math.min(from.getUTCDate(), lastDay)) months -= 1;
  return months;
}

export type Age =
  | { phase: 'pregnancy'; weeks: number; daysLeft: number }
  | { phase: 'born'; days: number; weeks: number; months: number };

/** `date` is the birth date once born, the due date before. A term pregnancy counts 41 weeks from the last period. */
export function ageOf(date: string, born: boolean, today: string): Age {
  if (!born) {
    const daysLeft = daysBetween(today, date);
    return { phase: 'pregnancy', weeks: Math.max(0, Math.floor((287 - daysLeft) / 7)), daysLeft };
  }
  const days = Math.max(0, daysBetween(date, today));
  return { phase: 'born', days, weeks: Math.floor(days / 7), months: Math.max(0, fullMonths(date, today)) };
}

/** Monday of the week containing `day`. */
export function weekStart(day: string): string {
  const weekday = new Date(parseDay(day) ?? 0).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

/** Food can be suggested from 4 months, once the parents say the child no longer drinks only milk. */
export function foodAllowed(age: Age, solidsStarted: boolean): boolean {
  return age.phase === 'born' && age.months >= 4 && solidsStarted;
}

/** "31/12/2026" as typed by the user to "2026-12-31", or null. */
export function dayFromInput(text: string): string | null {
  const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text.trim());
  if (!match) return null;
  const day = `${match[3]}-${match[2]!.padStart(2, '0')}-${match[1]!.padStart(2, '0')}`;
  return parseDay(day) === null ? null : day;
}

export function dayToInput(day: string): string {
  return parseDay(day) === null ? '' : day.split('-').reverse().join('/');
}

export function timeFromInput(text: string): string | null {
  const match = /^(\d{1,2})[:h](\d{2})$/.exec(text.trim());
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return `${match[1]!.padStart(2, '0')}:${match[2]}`;
}
