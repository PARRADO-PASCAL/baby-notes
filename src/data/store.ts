import Storage from 'expo-sqlite/kv-store';

import type { Row } from '../domain/records';
import type { TabName } from '../domain/schema';
import type { Operation } from '../domain/sync';

/** Everything kept on the phone. Writes are synchronous so that an entry is never lost. */
export type Session = { email: string; spreadsheetId: string };
export type Settings = {
  calendar: boolean;
  feedingReminder: boolean;
  feedingIntervalMinutes: number;
  language: 'auto' | 'fr' | 'en';
};
export type PendingPhoto = { rowId: string; uri: string };
export type Data = Partial<Record<TabName, Row[]>>;

const DEFAULT_SETTINGS: Settings = { calendar: false, feedingReminder: false, feedingIntervalMinutes: 180, language: 'auto' };

function read<T>(key: string, fallback: T): T {
  const text = Storage.getItemSync(key);
  return text === null ? fallback : (JSON.parse(text) as T);
}

const write = (key: string, value: unknown) => Storage.setItemSync(key, JSON.stringify(value));

export const store = {
  session: () => read<Session | null>('session', null),
  setSession: (value: Session | null) => write('session', value),
  settings: () => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>('settings', {}) }),
  setSettings: (value: Settings) => write('settings', value),
  data: () => read<Data>('data', {}),
  setData: (value: Data) => write('data', value),
  queue: () => read<Operation[]>('queue', []),
  setQueue: (value: Operation[]) => write('queue', value),
  photos: () => read<PendingPhoto[]>('photos', []),
  setPhotos: (value: PendingPhoto[]) => write('photos', value),
  events: () => read<Record<string, string>>('events', {}),
  setEvents: (value: Record<string, string>) => write('events', value),
  lessonsDone: () => read<string[]>('lessons-done', []),
  setLessonsDone: (value: string[]) => write('lessons-done', value),
  /** Removes the family data from this phone. */
  forgetFamily() {
    for (const key of ['session', 'data', 'queue', 'photos', 'events']) Storage.removeItemSync(key);
  },
};
