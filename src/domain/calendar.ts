import { addDays } from './age.ts';
import type { Row } from './records.ts';

/** 7 days, 1 day and 1 hour before. */
export const REMINDER_MINUTES = [7 * 24 * 60, 24 * 60, 60];

/** Google Calendar accepts ids made of the characters 0-9 and a-v: a UUID without dashes qualifies. */
export function eventId(row: Row): string {
  return row.id.toLowerCase().replace(/[^0-9a-v]/g, '');
}

function plusOneHour(day: string, time: string): string {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  const next = hours + 1;
  const nextDay = next >= 24 ? addDays(day, 1) : day;
  return `${nextDay}T${String(next % 24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;
}

/** The event for an appointment, or for a task (Sunday of its week, 09:00). Null when it has no date. */
export function eventFor(tab: 'Appointments' | 'Tasks', row: Row, timeZone: string) {
  const written = String(row[tab === 'Tasks' ? 'week' : 'date'] ?? '');
  // A week is stored as its Monday: the task is due by its Sunday.
  const day = tab === 'Tasks' && /^\d{4}-\d{2}-\d{2}$/.test(written) ? addDays(written, 6) : written;
  const time = tab === 'Tasks' ? '09:00' : String(row.time || '09:00');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{1,2}:\d{2}$/.test(time)) return null;
  return {
    id: eventId(row),
    status: 'confirmed',
    summary: String(row.title ?? 'baby-notes'),
    description: String(row.notes ?? ''),
    start: { dateTime: `${day}T${time.padStart(5, '0')}:00`, timeZone },
    end: { dateTime: plusOneHour(day, time), timeZone },
    reminders: {
      useDefault: false,
      overrides: REMINDER_MINUTES.map((minutes) => ({ method: 'popup', minutes })),
    },
  };
}
