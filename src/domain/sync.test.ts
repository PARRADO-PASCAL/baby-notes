import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRow, fromCells, toCells, updateRow, type Row } from './records.ts';
import { columnsOf, type TabName } from './schema.ts';
import { acknowledge, enqueue, flush, merge, send, serialized, type Operation, type SheetPort } from './sync.ts';

/** A sheet shared by several phones, with a switch to cut the network. */
function fakeSheet() {
  const tabs = new Map<TabName, Row[]>();
  const rows = (tab: TabName) => tabs.get(tab) ?? tabs.set(tab, []).get(tab)!;
  const state = { online: true, loseResponse: false };
  const check = () => {
    if (!state.online) throw new Error('offline');
  };
  const port: SheetPort = {
    async read(tab) {
      check();
      return rows(tab).map((row) => ({ ...row }));
    },
    async append(tab, row) {
      check();
      rows(tab).push({ ...row });
      if (state.loseResponse) throw new Error('timeout');
    },
    async update(tab, index, row) {
      check();
      rows(tab)[index] = { ...row };
    },
  };
  return { port, state, rows };
}

const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 10, minute));
const bottle = (id: string, ml: number, minute = 0) => createRow({ volume_ml: ml }, 'a@example.com', id, at(minute));

function phone() {
  let queue: Operation[] = [];
  return {
    add: (row: Row) => (queue = enqueue(queue, { tab: 'Feedings', row })),
    sync: (sheet: SheetPort) => flush(sheet, queue, (op) => (queue = acknowledge(queue, op))),
    get queue() {
      return queue;
    },
  };
}

test('an offline entry is sent once when the network returns', async () => {
  const sheet = fakeSheet();
  const device = phone();
  sheet.state.online = false;
  device.add(bottle('1', 90));
  await assert.rejects(device.sync(sheet.port));
  assert.equal(device.queue.length, 1);
  sheet.state.online = true;
  await device.sync(sheet.port);
  await device.sync(sheet.port);
  assert.equal(sheet.rows('Feedings').length, 1);
  assert.equal(device.queue.length, 0);
});

test('a lost response does not create a duplicate', async () => {
  const sheet = fakeSheet();
  const device = phone();
  device.add(bottle('1', 90));
  sheet.state.loseResponse = true;
  await assert.rejects(device.sync(sheet.port));
  sheet.state.loseResponse = false;
  await device.sync(sheet.port);
  assert.equal(sheet.rows('Feedings').length, 1);
});

test('the most recent update wins, whatever the sending order', async () => {
  const sheet = fakeSheet();
  const original = bottle('1', 90);
  await send(sheet.port, { tab: 'Feedings', row: original });
  const early = updateRow(original, { volume_ml: 100 }, at(1));
  const late = updateRow(original, { volume_ml: 120 }, at(2));
  await send(sheet.port, { tab: 'Feedings', row: late });
  await send(sheet.port, { tab: 'Feedings', row: early });
  assert.equal(sheet.rows('Feedings')[0]!.volume_ml, 120);
});

test('a deletion is a flag: the line stays', async () => {
  const sheet = fakeSheet();
  const row = bottle('1', 90);
  await send(sheet.port, { tab: 'Feedings', row });
  await send(sheet.port, { tab: 'Feedings', row: updateRow(row, { deleted: true }, at(1)) });
  assert.equal(sheet.rows('Feedings').length, 1);
  assert.equal(sheet.rows('Feedings')[0]!.deleted, true);
});

test('two phones end with the same rows', async () => {
  const sheet = fakeSheet();
  const first = phone();
  const second = phone();
  first.add(bottle('1', 90));
  second.add(bottle('2', 60, 1));
  await first.sync(sheet.port);
  await second.sync(sheet.port);
  assert.deepEqual(merge(await sheet.port.read('Feedings')).map((r) => r.id), ['1', '2']);
});

test('a change made while its row is being sent stays queued', () => {
  const row = bottle('1', 90);
  const newer = updateRow(row, { volume_ml: 100 }, at(1));
  const queue = enqueue(enqueue([], { tab: 'Feedings', row }), { tab: 'Feedings', row: newer });
  assert.equal(queue.length, 1);
  assert.equal(acknowledge(queue, { tab: 'Feedings', row }).length, 1);
  assert.equal(acknowledge(queue, { tab: 'Feedings', row: newer }).length, 0);
});

test('the update date moves forward even with a late clock', () => {
  const row = bottle('1', 90, 5);
  assert.ok(updateRow(row, {}, at(0)).updated_at > row.updated_at);
});

test('duplicated lines are read once, newest first wins', () => {
  const row = bottle('1', 90);
  const newer = updateRow(row, { volume_ml: 100 }, at(1));
  assert.deepEqual(merge([row, null, newer, row]), [newer]);
});

test('rows survive a round trip through sheet cells', () => {
  const row = createRow({ time: '2026-01-01T10:00:00.000Z', kind: 'bottle', volume_ml: 90 }, 'a@example.com', 'x', at(0));
  const header = columnsOf('Feedings');
  const read = fromCells(header, toCells('Feedings', row).map(String));
  assert.deepEqual(read, row);
  assert.equal(fromCells(header, []), null);
});

test('serialized runs never overlap', async () => {
  let running = 0;
  let max = 0;
  const run = serialized(async () => {
    max = Math.max(max, ++running);
    await new Promise((resolve) => setTimeout(resolve, 5));
    running--;
  });
  await Promise.all([run(), run(), run()]);
  assert.equal(max, 1);
});
