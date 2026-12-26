import { useState } from 'react';
import { Alert } from 'react-native';

import { dayFromInput, dayToInput, localDay } from '../../domain/age';
import type { Fields } from '../../domain/records';
import { t } from '../../i18n';
import { Body, Button, Choice, Field } from '../kit';

/** The initial questions, also used to edit the profile. */
export function BabyForm({ initial, onSave }: { initial?: Fields; onSave: (fields: Fields) => void }) {
  const [name, setName] = useState(String(initial?.first_name ?? ''));
  const [born, setBorn] = useState<'yes' | 'no'>(initial && !initial.born ? 'no' : 'yes');
  const [date, setDate] = useState(dayToInput(String(initial?.date ?? '')));
  const [sex, setSex] = useState(String(initial?.sex ?? 'unknown'));
  const [feeding, setFeeding] = useState(String(initial?.feeding_mode ?? 'mixed'));
  const [priorities, setPriorities] = useState(String(initial?.priorities ?? ''));

  function save() {
    const day = dayFromInput(date);
    // A birth date cannot be in the future.
    if (!day || (born === 'yes' && day > localDay(new Date()))) return Alert.alert(t('common.invalidDate'));
    onSave({ first_name: name.trim(), born: born === 'yes', date: day, sex, feeding_mode: feeding, priorities });
  }

  return (
    <>
      <Field label={t('baby.firstName')} value={name} onChangeText={setName} />
      <Choice options={[['yes', t('baby.born')], ['no', t('baby.expected')]]} value={born} onChange={setBorn} />
      <Field label={t(born === 'yes' ? 'baby.birthDate' : 'baby.dueDate')} value={date} onChangeText={setDate} />
      <Body soft>{t('baby.sex')}</Body>
      <Choice options={[['girl', t('baby.girl')], ['boy', t('baby.boy')], ['unknown', t('baby.unknown')]]} value={sex} onChange={setSex} />
      <Body soft>{t('baby.feeding')}</Body>
      <Choice options={[['breast', t('baby.breast')], ['bottle', t('baby.bottle')], ['mixed', t('baby.mixed')]]} value={feeding} onChange={setFeeding} />
      <Field label={t('baby.priorities')} value={priorities} onChangeText={setPriorities} multiline />
      <Button label={t('common.save')} onPress={save} />
    </>
  );
}
