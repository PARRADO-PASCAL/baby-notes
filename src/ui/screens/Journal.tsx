import { File } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, View } from 'react-native';

import type { Family } from '../../app/family';
import { deleteExport, listExports, saveExport, type ExportedFile } from '../../data/google';
import { escapeHtml, exportFileName, live, timeline } from '../../domain/daily';
import { dayToInput } from '../../domain/age';
import { language, t } from '../../i18n';
import { clock, dayLabel, describe } from '../entry';
import { attempt, Body, Button, Card, DeleteButton, Row, Title } from '../kit';

export function Journal({ family }: { family: Family }) {
  const { view, baby, remove, session } = family;
  const folderId = String(baby?.photos_folder_id ?? '');
  const [exports, setExports] = useState<ExportedFile[] | null>(null);
  const [exportsFailed, setExportsFailed] = useState(false);

  const refreshExports = useCallback(async () => {
    if (!session || !folderId) return;
    try {
      setExports(await listExports(session.email, folderId));
      setExportsFailed(false);
    } catch {
      setExportsFailed(true);
    }
  }, [session, folderId]);

  useEffect(() => {
    void refreshExports();
  }, [refreshExports]);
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
    // A copy goes to the family Drive first; a failure must not stop the share sheet.
    if (session && folderId) {
      try {
        await saveExport(session.email, folderId, exportFileName(new Date()), await new File(uri).bytes());
        await refreshExports();
      } catch (error) {
        Alert.alert('baby-notes', t('journal.exportNotSaved', { message: (error as Error).message }));
      }
    }
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
  }

  return (
    <>
      <Button label={t('journal.export')} onPress={() => attempt(exportPdf)} />
      {!!folderId && (
        <Card>
          <Title>{t('journal.exports')}</Title>
          {exportsFailed && <Body soft>{t('journal.exportsUnavailable')}</Body>}
          {!exportsFailed && exports?.length === 0 && <Body soft>{t('journal.exportsEmpty')}</Body>}
          {(exports ?? []).map((file) => (
            <Row key={file.id}>
              <View style={{ flex: 1 }}>
                <Body>{file.name}</Body>
                <Body soft>{new Date(file.createdTime).toLocaleString(language())}</Body>
              </View>
              <Button quiet label={t('common.open')} onPress={() => void Linking.openURL(file.webViewLink)} />
              <DeleteButton
                onConfirm={() =>
                  attempt(async () => {
                    await deleteExport(session!.email, file.id);
                    await refreshExports();
                    Alert.alert(t('journal.exportDeleted'));
                  })
                }
              />
            </Row>
          ))}
        </Card>
      )}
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
