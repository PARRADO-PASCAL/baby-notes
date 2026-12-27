import en from './en.json';
import fr from './fr.json';

export type Language = 'fr' | 'en';
export type Key = keyof typeof fr;

const texts: Record<Language, Record<Key, string>> = { fr, en };
let current: Language = 'fr';

export function setLanguage(choice: 'auto' | Language) {
  const device = Intl.DateTimeFormat().resolvedOptions().locale;
  current = choice === 'auto' ? (device.startsWith('fr') ? 'fr' : 'en') : choice;
}

export const language = () => current;

export function t(key: Key, values: Record<string, string | number> = {}): string {
  return texts[current][key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
}

/** Picks the text of the current language in a content entry. */
export const pick = (text: { fr: string; en: string }) => text[current];
