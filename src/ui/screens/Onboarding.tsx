import { useState } from 'react';
import { Alert } from 'react-native';

import type { Family } from '../../app/family';
import { DRIVE_SCOPE, pickFiles, token } from '../../auth/google';
import { accountEmail, createFamily, isFamilySheet } from '../../data/google';
import { t } from '../../i18n';
import { attempt, Body, Button, Card, Title } from '../kit';
import { BabyForm } from './BabyForm';

export function Onboarding({ family }: { family: Family }) {
  const [email, setEmail] = useState('');
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  // Blocks a second tap that would create a second sheet.
  const once = (task: () => Promise<void>, onCancel?: () => void) => {
    if (busy) return;
    setBusy(true);
    attempt(() => task().finally(() => setBusy(false)), onCancel);
  };

  const signIn = () =>
    once(
      async () => {
        setEmail(await accountEmail(await token(DRIVE_SCOPE, null, true)));
      },
      () => Alert.alert(t('start.signInCancelled')),
    );

  const join = () =>
    once(async () => {
      const [spreadsheetId] = await pickFiles(email, { mimeTypes: 'application/vnd.google-apps.spreadsheet' });
      if (!spreadsheetId) return;
      if (!(await isFamilySheet(email, spreadsheetId))) return Alert.alert(t('start.notFamily'));
      family.open({ email, spreadsheetId });
    });

  return (
    <>
      <Title>{t('start.title')}</Title>
      <Body>{t('start.intro')}</Body>
      <Body soft>{t('notice.doctor')}</Body>
      {!email ? (
        <Button label={t('start.signIn')} onPress={signIn} />
      ) : (
        <>
          <Body soft>{t('start.signedIn', { email })}</Body>
          {creating ? (
            <BabyForm
              onSave={(fields) =>
                once(async () => {
                  const { spreadsheetId, folderId } = await createFamily(email);
                  family.open({ email, spreadsheetId });
                  family.save('Baby', { ...fields, photos_folder_id: folderId }, 'baby');
                })
              }
            />
          ) : (
            <>
              <Button label={t('start.create')} onPress={() => setCreating(true)} />
              <Button quiet label={t('start.join')} onPress={join} />
              <Body soft>{t('start.joinHelp')}</Body>
            </>
          )}
        </>
      )}
      <Card>
        <Title>{t('start.guideTitle')}</Title>
        <Body>{t('start.guide1')}</Body>
        <Body>{t('start.guide2')}</Body>
        <Body>{t('start.guide3')}</Body>
      </Card>
    </>
  );
}
