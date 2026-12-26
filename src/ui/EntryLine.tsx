import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Alert, Modal, Pressable, View } from 'react-native';

import type { Family } from '../app/family';
import { combineDayAndTime, type Entry } from '../domain/daily';
import { language, t } from '../i18n';
import { clock, describe } from './entry';
import { Body, Button, Card, Title } from './kit';

type Moment = { field: 'time' | 'start' | 'end'; label: string };

/** The moments of an entry that can be corrected: one for feeds and nappies, two for a finished sleep. */
function momentsOf({ tab, row }: Entry): Moment[] {
  if (tab !== 'Sleep') return [{ field: 'time', label: t('entry.time') }];
  const moments: Moment[] = [{ field: 'start', label: t('entry.start') }];
  if (row.end) moments.push({ field: 'end', label: t('entry.end') });
  return moments;
}

/** Asks for a day, then a time, with the Android pickers. Calls back with the chosen moment. */
function pickMoment(current: Date, onPicked: (moment: Date) => void) {
  DateTimePickerAndroid.open({
    value: current,
    mode: 'date',
    maximumDate: new Date(),
    onChange: (event, day) => {
      if (event.type !== 'set' || !day) return;
      DateTimePickerAndroid.open({
        value: current,
        mode: 'time',
        is24Hour: true,
        onChange: (timeEvent, time) => {
          if (timeEvent.type === 'set' && time) onPicked(combineDayAndTime(day, time));
        },
      });
    },
  });
}

/** One entry of the day. Tapping it opens a window to correct its time with the date and time pickers. */
export function EntryLine({ entry, family }: { entry: Entry; family: Family }) {
  const [open, setOpen] = useState(false);
  const moments = momentsOf(entry);
  const whenOf = (field: string) => String(entry.row[field] ?? '');
  const show = (iso: string) => `${new Date(iso).toLocaleDateString(language())} ${clock(iso)}`;

  const change = (moment: Moment, picked: Date) => {
    if (picked.getTime() > Date.now() + 60_000) return Alert.alert(t('entry.future'));
    const start = moment.field === 'start' ? picked.getTime() : Date.parse(whenOf('start'));
    const end = moment.field === 'end' ? picked.getTime() : Date.parse(whenOf('end'));
    if (entry.tab === 'Sleep' && entry.row.end && end <= start) return Alert.alert(t('today.sleepEndBeforeStart'));
    family.save(entry.tab, { [moment.field]: picked.toISOString() }, entry.row.id);
  };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityHint={t('entry.hint')} onPress={() => setOpen(true)} style={{ flex: 1 }}>
        <Body>{`${clock(entry.time)} · ${describe(entry)}`}</Body>
        <Body soft>{t('common.by', { name: String(entry.row.author) })}</Body>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'center', padding: 16, backgroundColor: 'rgba(0,0,0,0.4)' }}>
          <Card>
            <Title>{t('entry.edit')}</Title>
            <Body>{describe(entry)}</Body>
            {moments.map((moment) => (
              <View key={moment.field} style={{ gap: 4 }}>
                <Body soft>{moment.label}</Body>
                <Button
                  quiet
                  label={show(whenOf(moment.field))}
                  onPress={() => pickMoment(new Date(whenOf(moment.field)), (picked) => change(moment, picked))}
                />
              </View>
            ))}
            <Button label={t('common.close')} onPress={() => setOpen(false)} />
          </Card>
        </View>
      </Modal>
    </>
  );
}

