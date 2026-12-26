import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { eventFor } from './calendar.ts';
import { combineDayAndTime, duration, escapeHtml, exportFileName, lastFeeding, momentFromInput, nextFeedingAt, runningSleep, sleepMinutesToday, timeline } from './daily.ts';
import { lmsAt, percentile, valueAt, zScore } from './growth.ts';
import { createRow } from './records.ts';

const who = JSON.parse(readFileSync(new URL('../content/who-growth.json', import.meta.url), 'utf8'));
const row = (id: string, fields: Record<string, string>) => createRow(fields, 'a@example.com', id, new Date(0));

test('WHO medians match the published standards', () => {
  assert.equal(valueAt(lmsAt(who.boys.weight, 0)!, 0), 3.3464);
  assert.equal(valueAt(lmsAt(who.girls.weight, 0)!, 0), 3.2322);
  assert.equal(valueAt(lmsAt(who.boys.length, 0)!, 0), 49.8842);
  assert.equal(valueAt(lmsAt(who.girls.head, 0)!, 0), 33.8787);
  assert.equal(lmsAt(who.boys.weight, 25), null);
});

test('z-score and percentile', () => {
  const lms = lmsAt(who.girls.weight, 6.5)!;
  assert.ok(Math.abs(zScore(lms, valueAt(lms, 1.5)) - 1.5) < 1e-9);
  assert.ok(Math.abs(percentile(0) - 50) < 1e-6);
  assert.ok(Math.abs(percentile(1.881) - 97) < 0.05);
});

test('last feeding, next feeding, running sleep and timeline', () => {
  const feedings = [row('a', { time: '2026-01-01T08:00:00.000Z' }), row('b', { time: '2026-01-01T11:00:00.000Z' })];
  assert.equal(lastFeeding(feedings)!.id, 'b');
  assert.equal(nextFeedingAt('2026-01-01T11:00:00.000Z', 180).toISOString(), '2026-01-01T14:00:00.000Z');
  const sleeps = [row('s', { start: '2026-01-01T09:00:00.000Z' })];
  assert.equal(runningSleep(sleeps)!.id, 's');
  assert.deepEqual(timeline(feedings, sleeps, []).map((e) => e.row.id), ['b', 's', 'a']);
  assert.equal(duration(125), '2 h 05');
  assert.equal(escapeHtml('<a>'), '&#60;a&#62;');
});

test('calendar events carry the three reminders and a stable id', () => {
  const appointment = row('1b4e28ba-2fa1-11d2-883f-0016d3cca427', { title: 'Visit', date: '2026-03-01', time: '23:30' });
  const event = eventFor('Appointments', appointment, 'Europe/Paris')!;
  assert.match(event.id, /^[0-9a-v]+$/);
  assert.equal(event.end.dateTime, '2026-03-02T00:30:00');
  assert.deepEqual(event.reminders.overrides.map((o) => o.minutes), [10080, 1440, 60]);
  assert.equal(eventFor('Tasks', row('t', { title: 'x' }), 'UTC'), null);
  assert.equal(eventFor('Tasks', row('t', { week: '2026-12-21' }), 'UTC')!.start.dateTime, '2026-12-27T09:00:00');
});

test('sleep of the day counts only time since local midnight, running sleep included', () => {
  const now = new Date(2026, 5, 10, 12, 0);
  const at = (h: number, m = 0, day = 10) => new Date(2026, 5, day, h, m).toISOString();
  const sleeps = [
    row('a', { start: at(22, 0, 9), end: at(1, 0) }), // started yesterday: only 1 h counts
    row('b', { start: at(9, 0), end: at(10, 30) }), // 1 h 30
    row('c', { start: at(11, 30) }), // still running: 30 min
  ];
  assert.equal(sleepMinutesToday(sleeps, now), 60 + 90 + 30);
  assert.equal(sleepMinutesToday([], now), 0);
});

test('exported reports get a dated, sortable file name in local time', () => {
  assert.equal(exportFileName(new Date(2026, 11, 6, 9, 5)), 'baby-notes-2026-12-06-0905.pdf');
  assert.notEqual(exportFileName(new Date(2026, 11, 6, 9, 5)), exportFileName(new Date(2026, 11, 6, 9, 6)));
});

test('the time typed for an entry is today, or yesterday when it is still ahead of now', () => {
  const now = new Date(2026, 5, 10, 12, 0);
  assert.equal(momentFromInput('', now), now.toISOString());
  assert.equal(momentFromInput('11:30', now), new Date(2026, 5, 10, 11, 30).toISOString());
  assert.equal(momentFromInput('9h05', now), new Date(2026, 5, 10, 9, 5).toISOString());
  // Typed at 00:10 for a feed at 23:40: that was last evening.
  assert.equal(momentFromInput('23:40', new Date(2026, 5, 11, 0, 10)), new Date(2026, 5, 10, 23, 40).toISOString());
  assert.equal(momentFromInput('25:00', now), null);
  assert.equal(momentFromInput('abc', now), null);
});

test('a day picker and a time picker give one moment', () => {
  const moment = combineDayAndTime(new Date(2026, 5, 9, 18, 45), new Date(2020, 0, 1, 7, 15));
  assert.equal(moment.getTime(), new Date(2026, 5, 9, 7, 15).getTime());
});
