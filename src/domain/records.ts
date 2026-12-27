import { columnsOf, type TabName } from './schema.ts';

export type Value = string | number | boolean;

/** A row of any tab. Fields that are absent or empty are stored as empty cells. */
export type Row = {
  id: string;
  author: string;
  created_at: string;
  updated_at: string;
  deleted: boolean;
  [field: string]: Value | undefined;
};

export type Fields = Record<string, Value | undefined>;

const BOOLEAN_FIELDS = new Set(['deleted', 'born', 'done', 'solids_started']);
const NUMBER_FIELDS = new Set(['volume_ml', 'duration_min', 'weight_kg', 'length_cm', 'head_cm']);

export function createRow(fields: Fields, author: string, id: string, now: Date): Row {
  const stamp = now.toISOString();
  return { ...fields, id, author, created_at: stamp, updated_at: stamp, deleted: false };
}

export function updateRow(row: Row, fields: Fields, now: Date): Row {
  // The update date must move forward even when a phone clock is behind.
  const previous = Date.parse(row.updated_at) || 0;
  const stamp = new Date(Math.max(now.getTime(), previous + 1)).toISOString();
  return { ...row, ...fields, id: row.id, updated_at: stamp };
}

export function toCells(tab: TabName, row: Row): Value[] {
  return columnsOf(tab).map((column) => row[column] ?? '');
}

/** Reads a sheet row using the header of the tab, so added or moved columns do not break reading. */
export function fromCells(header: string[], cells: unknown[]): Row | null {
  const row: Fields = {};
  header.forEach((column, index) => {
    const cell = cells[index];
    if (BOOLEAN_FIELDS.has(column)) row[column] = cell === true || String(cell).toUpperCase() === 'TRUE';
    else if (cell === undefined || cell === null || cell === '') return;
    else if (NUMBER_FIELDS.has(column)) {
      const number = Number(String(cell).replace(',', '.'));
      if (Number.isFinite(number)) row[column] = number;
    } else row[column] = String(cell);
  });
  if (!row.id) return null;
  return { author: '', created_at: '', updated_at: '', deleted: false, ...row } as Row;
}
