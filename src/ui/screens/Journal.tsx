import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { Family } from '../../app/family';
import { live, timeline } from '../../domain/daily';
import { escapeHtml } from '../../domain/daily';
import { dayToInput } from '../../domain/age';
import { t } from '../../i18n';
import { clock, dayLabel, describe } from '../entry';
import { attempt, Body, Button, Card, DeleteButton, Row, Title } from '../kit';
import { View } from 'react-native';

export function Journal({ family }: { family: Family }) {
  const { view, baby, remove } = family;
  const entries = timeline(view.Feedings, view.Sleep, view.Diapers);
  const days = [...new Set(entries.map((entry) => dayLabel(entry.time)))].slice(0, 14);

  async function exportPdf() {
    const list = (title: string, lines: string[]) =>
      lines.length ? `<h2>${escapeHtml(title)}</h2><ul>${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>` : '';
    const html =
      `<meta charset="utf-8"><body style="font-family:sans-serif"><h1>${escapeHtml(String(baby?.first_name ?? 'baby-notes'))}</h1>` +
      list(
        t('health.growth'),
        live(view.Growth)
          .sort((a, b) => String(a.date).localeCompare(String(b.date)))
          .map((g) => `${dayToInput(String(g.date))} · ${g.weight_kg ?? '-'} kg · ${g.length_cm ?? '-'} cm · ${g.head_cm ?? '-'} cm`),
      ) +
      list(t('health.discuss'), live(view.Tasks).filter((x) => x.kind === 'discuss' && !x.done).map((x) => String(x.title))) +
      days
        .map((day) => list(day, entries.filter((e) => dayLabel(e.time) === day).map((e) => `${clock(e.time)} · ${describe(e)}`)))
        .join('') +
      `<p>${escapeHtml(t('notice.doctor'))}</p></body>`;
    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
  }

  return (
    <>
      <Button label={t('journal.export')} onPress={() => attempt(exportPdf)} />
      {!entries.length && <Body soft>{t('journal.empty')}</Body>}
      {days.map((day) => (
        <Card key={day}>
          <Title>{day}</Title>
          {entries
            .filter((entry) => dayLabel(entry.time) === day)
            .map((entry) => (
              <Row key={entry.row.id}>
                <View style={{ flex: 1 }}>
                  <Body>{`${clock(entry.time)} · ${describe(entry)}`}</Body>
                  <Body soft>{t('common.by', { name: entry.row.author })}</Body>
                </View>
                <DeleteButton onConfirm={() => remove(entry.tab, entry.row)} />
              </Row>
            ))}
        </Card>
      ))}
    </>
  );
}
