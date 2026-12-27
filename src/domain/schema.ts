/** One sheet tab per record type. Column order is the order in the sheet. */
export const BASE_COLUMNS = ['id', 'author', 'created_at', 'updated_at', 'deleted'] as const;

export const TABS = {
  Baby: ['first_name', 'date', 'born', 'sex', 'feeding_mode', 'priorities', 'solids_started', 'photos_folder_id'],
  Feedings: ['time', 'kind', 'volume_ml', 'side', 'duration_min'],
  Sleep: ['start', 'end'],
  Diapers: ['time', 'kind', 'stool'],
  Growth: ['date', 'weight_kg', 'length_cm', 'head_cm'],
  Appointments: ['title', 'date', 'time', 'notes'],
  Tasks: ['title', 'week', 'done', 'kind'],
  Foods: ['food', 'date', 'liked', 'reaction'],
  Firsts: ['event', 'date', 'memory', 'photo_link'],
} as const;

export type TabName = keyof typeof TABS;
export const TAB_NAMES = Object.keys(TABS) as TabName[];

export function columnsOf(tab: TabName): string[] {
  return [...BASE_COLUMNS, ...TABS[tab]];
}
