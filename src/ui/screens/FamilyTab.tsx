import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, Image, Linking, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import type { Family } from '../../app/family';
import { CONTACT_EMAIL } from '../../config';
import { invite, members, removeMember, type Member } from '../../data/google';
import { store } from '../../data/store';
import { dayFromInput, dayToInput, localDay } from '../../domain/age';
import { live } from '../../domain/daily';
import type { Row as Entry } from '../../domain/records';
import { t } from '../../i18n';
import { attempt, Body, Button, Card, Choice, colors, Field, Row, Title } from '../kit';
import { BabyForm } from './BabyForm';

export function FamilyTab({ family }: { family: Family }) {
  const { baby, save } = family;
  const [editing, setEditing] = useState(false);
  return (
    <>
      <Card>
        <Title>{String(baby?.first_name || t('baby.title'))}</Title>
        {baby && !baby.born && <Button label={t('baby.markBorn')} onPress={() => setEditing(true)} />}
        {editing ? (
          <BabyForm
            initial={baby && !baby.born ? { ...baby, born: true, date: localDay(new Date()) } : baby}
            onSave={(fields) => {
              save('Baby', fields, 'baby');
              setEditing(false);
            }}
          />
        ) : (
          <Button quiet label={t('baby.title')} onPress={() => setEditing(true)} />
        )}
      </Card>
      <Firsts family={family} />
      <Members family={family} />
      <SettingsCard family={family} />
    </>
  );
}

function Firsts({ family }: { family: Family }) {
  const { view, save, remove, addPhoto, baby, allowPhotos } = family;
  const [form, setForm] = useState({ event: '', date: dayToInput(localDay(new Date())), memory: '' });
  const [photo, setPhoto] = useState('');

  async function choose() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true });
    if (!result.canceled) setPhoto(result.assets[0]!.uri);
  }

  function add() {
    const date = dayFromInput(form.date);
    if (!form.event.trim() || !date) return Alert.alert(t('common.invalidDate'));
    const row = save('Firsts', { event: form.event.trim(), date, memory: form.memory });
    if (photo) attempt(() => addPhoto(row.id, photo));
    setForm({ ...form, event: '', memory: '' });
    setPhoto('');
  }

  return (
    <Card>
      <Title>{t('family.firsts')}</Title>
      <Field label={t('family.event')} value={form.event} onChangeText={(event) => setForm({ ...form, event })} />
      <Field label={t('common.date')} value={form.date} onChangeText={(date) => setForm({ ...form, date })} />
      <Field label={t('family.memory')} value={form.memory} onChangeText={(memory) => setForm({ ...form, memory })} multiline />
      {photo ? <Image source={{ uri: photo }} style={{ height: 160, borderRadius: 10 }} /> : null}
      <Button quiet label={t('family.photo')} onPress={() => attempt(choose)} />
      <Button label={t('common.add')} onPress={add} />
      {!!baby?.photos_folder_id && !!store.photos().length && (
        <Button quiet label={t('family.allowPhotos')} onPress={() => attempt(() => allowPhotos(String(baby.photos_folder_id)))} />
      )}
      {live(view.Firsts)
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))
        .map((row) => (
          <Memory key={row.id} row={row} name={String(baby?.first_name ?? '')} onDelete={() => remove('Firsts', row)} />
        ))}
    </Card>
  );
}

/** A memory, with the card that can be shared as a picture. */
function Memory({ row, name, onDelete }: { row: Entry; name: string; onDelete: () => void }) {
  const card = useRef<ComponentRef<typeof View>>(null);
  // The picture itself is only on the phone that took it until it is uploaded.
  const local = store.photos().find((p) => p.rowId === row.id)?.uri;

  async function share() {
    const uri = await captureRef(card, { format: 'png', quality: 1 });
    await Sharing.shareAsync(uri, { mimeType: 'image/png' });
  }

  return (
    <>
      <View ref={card} collapsable={false} style={{ backgroundColor: colors.mainSoft, borderRadius: 14, padding: 16, gap: 6 }}>
        <Title>{String(row.event)}</Title>
        <Body soft>{`${name} · ${dayToInput(String(row.date))}`}</Body>
        {local ? <Image source={{ uri: local }} style={{ height: 180, borderRadius: 10 }} /> : null}
        {row.memory ? <Body>{String(row.memory)}</Body> : null}
      </View>
      {local && <Body soft>{t('family.photoPending')}</Body>}
      <Row>
        <Button quiet label={t('family.share')} onPress={() => attempt(share)} />
        {!!row.photo_link && <Button quiet label={t('family.viewPhoto')} onPress={() => attempt(() => Linking.openURL(String(row.photo_link)))} />}
        <Button quiet label={t('common.delete')} onPress={onDelete} />
      </Row>
    </>
  );
}

function Members({ family }: { family: Family }) {
  const { session, baby } = family;
  const folder = String(baby?.photos_folder_id ?? '');
  const [list, setList] = useState<Member[] | null>(null);
  const [guest, setGuest] = useState('');

  const load = () => {
    if (session && folder) members(session.email, folder).then(setList, () => setList(null));
  };
  useEffect(load, [session?.email, folder]);
  const owner = list?.some((m) => m.role === 'owner' && m.emailAddress === session?.email);

  return (
    <Card>
      <Title>{t('family.members')}</Title>
      <Body soft>{t('family.privacy')}</Body>
      {list ? (
        list.map((member) => (
          <Row key={member.id}>
            <Body>{member.emailAddress}</Body>
            {owner && member.role !== 'owner' && (
              <Button
                quiet
                label={t('family.remove')}
                onPress={() =>
                  Alert.alert(t('family.removeConfirm', { name: member.emailAddress }), undefined, [
                    { text: t('common.cancel'), style: 'cancel' },
                    {
                      text: t('family.remove'),
                      style: 'destructive',
                      onPress: () => attempt(() => removeMember(session!.email, folder, member.id).then(load)),
                    },
                  ])
                }
              />
            )}
          </Row>
        ))
      ) : (
        <Body soft>{t('family.cannotList')}</Body>
      )}
      {owner && (
        <>
          <Field label={t('family.invite')} value={guest} onChangeText={setGuest} autoCapitalize="none" keyboardType="email-address" />
          <Button
            label={t('family.inviteButton')}
            onPress={() => {
              if (!guest.includes('@')) return;
              attempt(async () => {
                await invite(session!.email, folder, guest.trim());
                setGuest('');
                load();
              });
            }}
          />
        </>
      )}
      {!!folder && <Button quiet label={t('family.openDrive')} onPress={() => attempt(() => Linking.openURL(`https://drive.google.com/drive/folders/${folder}`))} />}
    </Card>
  );
}

function SettingsCard({ family }: { family: Family }) {
  const { settings, setSettings, pending, signOut } = family;
  const change = (part: Partial<typeof settings>) => attempt(() => setSettings({ ...settings, ...part }));
  const toggle = (label: string, value: boolean, onPress: () => void) => (
    <Button quiet={!value} label={`${value ? '✓ ' : ''}${label}`} onPress={onPress} />
  );

  function leave() {
    if (!pending) return signOut();
    Alert.alert(t('settings.signOut'), t('settings.signOutWarning', { count: pending }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.signOut'), style: 'destructive', onPress: signOut },
    ]);
  }

  return (
    <Card>
      <Title>{t('settings.title')}</Title>
      {toggle(t('settings.calendar'), settings.calendar, () => change({ calendar: !settings.calendar }))}
      {toggle(t('settings.feedingReminder'), settings.feedingReminder, () => change({ feedingReminder: !settings.feedingReminder }))}
      <Body soft>{t('settings.interval')}</Body>
      <Choice options={[120, 180, 240].map((m) => [m, String(m / 60)])} value={settings.feedingIntervalMinutes} onChange={(m) => change({ feedingIntervalMinutes: m })} />
      <Body soft>{t('settings.language')}</Body>
      <Choice options={[['auto', t('settings.auto')], ['fr', 'Fr'], ['en', 'En']]} value={settings.language} onChange={(language) => change({ language })} />
      {!!CONTACT_EMAIL && <Button quiet label={t('settings.contact')} onPress={() => attempt(() => Linking.openURL(`mailto:${CONTACT_EMAIL}`))} />}
      <Button quiet label={t('settings.signOut')} onPress={leave} />
    </Card>
  );
}
