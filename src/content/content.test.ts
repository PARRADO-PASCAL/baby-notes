import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const load = (name: string) => JSON.parse(readFileSync(new URL(`./${name}.json`, import.meta.url), 'utf8'));
const sources = load('sources');
const bilingual = (text: { fr: string; en: string }) => assert.ok(text.fr && text.en);

test('every lesson cites a source and has a valid quiz', () => {
  const lessons = load('lessons');
  assert.ok(lessons.length >= 10);
  for (const lesson of lessons) {
    for (const id of [lesson.sourceId, ...(lesson.extraSourceIds ?? [])]) assert.ok(sources[id], `${lesson.id}: ${id}`);
    bilingual(lesson.title);
    bilingual(lesson.body);
    assert.equal(lesson.status, 'to-be-reviewed');
    for (const q of lesson.questions) assert.ok(q.options[q.answer]);
  }
});

test('every food guide cites a source and never targets a baby under 4 months', () => {
  const guides = load('food-guides');
  assert.ok(guides.length >= 20);
  for (const guide of guides) {
    assert.ok(sources[guide.sourceId], guide.id);
    bilingual(guide.title);
    bilingual(guide.body);
    assert.ok(guide.minMonths >= 4);
    assert.equal(guide.status, 'to-be-reviewed');
  }
});

test('every weekly plan item cites a source', () => {
  for (const phase of load('weekly-plan')) {
    for (const item of phase.items) {
      assert.ok(sources[item.sourceId], `${phase.id}: ${item.sourceId}`);
      bilingual(item.text);
    }
  }
});

test('sources are https links', () => {
  for (const source of Object.values<{ url: string }>(sources)) assert.match(source.url, /^https:\/\//);
});
