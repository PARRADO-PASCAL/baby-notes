import type { Row } from './records.ts';
import type { TabName } from './schema.ts';

export type Operation = { tab: TabName; row: Row };

/** What synchronization needs from the sheet. */
export type SheetPort = {
  /** Every data row of a tab, in sheet order: index 0 is the first line under the header. */
  read(tab: TabName): Promise<(Row | null)[]>;
  append(tab: TabName, row: Row): Promise<void>;
  update(tab: TabName, index: number, row: Row): Promise<void>;
};

export function isNewer(a: Row, b: Row): boolean {
  return a.updated_at > b.updated_at;
}

/** Keeps one row per id, the most recently updated one. */
export function merge(...lists: (Row | null)[][]): Row[] {
  const byId = new Map<string, Row>();
  for (const list of lists) {
    for (const row of list) {
      if (!row) continue;
      const known = byId.get(row.id);
      if (!known || isNewer(row, known)) byId.set(row.id, row);
    }
  }
  return [...byId.values()];
}

/** Adds an operation to the queue. Several changes to one row collapse into the latest one. */
export function enqueue(queue: Operation[], operation: Operation): Operation[] {
  const same = (other: Operation) => other.tab === operation.tab && other.row.id === operation.row.id;
  const known = queue.find(same);
  if (!known) return [...queue, operation];
  if (isNewer(known.row, operation.row)) return queue;
  return queue.map((other) => (same(other) ? operation : other));
}

/**
 * Sends one queued row. The id is looked up first, so sending the same operation twice
 * (for example after a lost response) never creates a second line.
 */
export async function send(sheet: SheetPort, { tab, row }: Operation): Promise<void> {
  const rows = await sheet.read(tab);
  const index = rows.findIndex((other) => other?.id === row.id);
  if (index < 0) await sheet.append(tab, row);
  else if (isNewer(row, rows[index]!)) await sheet.update(tab, index, row);
  // Otherwise the sheet already holds this version or a more recent one.
}

/**
 * Sends the queue in order. `done` is called after each success so that the caller can
 * remove the operation at once; the first failure stops the run and keeps the rest.
 */
export async function flush(
  sheet: SheetPort,
  queue: Operation[],
  done: (operation: Operation) => void,
): Promise<void> {
  for (const operation of queue) {
    await send(sheet, operation);
    done(operation);
  }
}

/** Removes a sent operation, unless the row was changed again while it was being sent. */
export function acknowledge(queue: Operation[], sent: Operation): Operation[] {
  return queue.filter(
    (other) => !(other.tab === sent.tab && other.row.id === sent.row.id && !isNewer(other.row, sent.row)),
  );
}

/** Runs one call at a time; a call made while another runs waits for it. */
export function serialized<T>(task: () => Promise<T>): () => Promise<T> {
  let last: Promise<unknown> = Promise.resolve();
  return () => {
    const next = last.then(task, task);
    last = next.catch(() => undefined);
    return next;
  };
}
