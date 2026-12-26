import { duration, minutesSince, type Entry } from '../domain/daily';
import { language, t } from '../i18n';

export const clock = (moment: string | Date) =>
  new Date(moment).toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' });

export const dayLabel = (moment: string) =>
  new Date(moment).toLocaleDateString(language(), { weekday: 'long', day: 'numeric', month: 'long' });

export function describe({ tab, row }: Entry): string {
  if (tab === 'Diapers') {
    const kind = t(`diaper.${row.kind as 'wet' | 'dirty' | 'both'}`);
    const stool = String(row.stool ?? '');
    // "Normal" is the default and not worth repeating on every line.
    if (!stool || stool === 'normal') return t('journal.diaper', { kind });
    return t('journal.diaperStool', { kind, stool: t(`stool.${stool as 'soft' | 'diarrhea' | 'constipated'}`).toLowerCase() });
  }
  if (tab === 'Sleep') {
    if (!row.end) return t('journal.sleeping', { duration: duration(minutesSince(String(row.start), new Date())) });
    return t('journal.sleep', { duration: duration(minutesSince(String(row.start), new Date(String(row.end)))) });
  }
  if (row.kind === 'bottle') return t('journal.bottle', { ml: Number(row.volume_ml ?? 0) });
  return t('journal.breast', {
    side: t(row.side === 'right' ? 'today.right' : 'today.left').toLowerCase(),
    minutes: Number(row.duration_min ?? 0),
  });
}
