import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ageOf, dayFromInput, daysBetween, dayToInput, timeFromInput, foodAllowed, fullMonths, parseDay, weekStart } from './age.ts';

test('full months follow the calendar', () => {
  assert.equal(fullMonths('2026-01-15', '2026-02-14'), 0);
  assert.equal(fullMonths('2026-01-15', '2026-02-15'), 1);
  assert.equal(fullMonths('2026-01-31', '2026-02-28'), 1);
  assert.equal(fullMonths('2024-02-29', '2025-02-28'), 12);
});

test('days ignore daylight saving changes', () => {
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
});

test('impossible dates are refused', () => {
  assert.equal(parseDay('2026-02-30'), null);
  assert.equal(parseDay('12/03/2026'), null);
});

test('pregnancy weeks count down to the due date', () => {
  assert.deepEqual(ageOf('2026-04-11', false, '2026-01-01'), { phase: 'pregnancy', weeks: 26, daysLeft: 100 });
});

test('age after birth', () => {
  assert.deepEqual(ageOf('2026-01-01', true, '2026-05-02'), { phase: 'born', days: 121, weeks: 17, months: 4 });
});

test('weeks start on Monday', () => {
  assert.equal(weekStart('2026-12-27'), '2026-12-21');
  assert.equal(weekStart('2026-12-21'), '2026-12-21');
});

test('no food while the baby only drinks milk', () => {
  assert.equal(foodAllowed(ageOf('2026-01-01', true, '2026-03-01'), true), false);
  assert.equal(foodAllowed(ageOf('2026-01-01', true, '2026-06-01'), false), false);
  assert.equal(foodAllowed(ageOf('2026-01-01', true, '2026-06-01'), true), true);
  assert.equal(foodAllowed(ageOf('2026-06-01', false, '2026-01-01'), true), false);
});

test('typed dates and times', () => {
  assert.equal(dayFromInput('3/4/2026'), '2026-04-03');
  assert.equal(dayFromInput('31/02/2026'), null);
  assert.equal(dayToInput('2026-04-03'), '03/04/2026');
  assert.equal(timeFromInput('9h05'), '09:05');
  assert.equal(timeFromInput('25:00'), null);
});
