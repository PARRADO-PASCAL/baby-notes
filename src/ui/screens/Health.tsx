import { useState } from 'react';
import { Alert } from 'react-native';

import type { Family } from '../../app/family';
import who from '../../content/who-growth.json';
import { dayFromInput, daysBetween, dayToInput, localDay, timeFromInput, weekStart } from '../../domain/age';
import { live } from '../../domain/daily';
import { AVERAGE_MONTH_DAYS, lmsAt, percentile, zScore, type Measure } from '../../domain/growth';
import { t } from '../../i18n';
import { GrowthChart } from '../GrowthChart';
import { Body, Button, Card, Choice, Field, Row, Source, Title } from '../kit';

const COLUMN = { weight: 'weight_kg', length: 'length_cm', head: 'head_cm' } as const;

export function Health({ family }: { family: Family }) {
  return (
    <>
      <Growth family={family} />
      <Appointments family={family} />
      <Tasks family={family} kind="todo" />
      <Tasks family={family} kind="discuss" />
    </>
  );
}

function Growth({ family }: { family: Family }) {
  const { view, baby, save, remove } = family;
  const [date, setDate] = useState(dayToInput(localDay(new Date())));
  const [values, setValues] = useState({ weight: '', length: '', head: '' });
  const [measure, setMeasure] = useState<Measure>('weight');

  const born = baby?.born ? String(baby.date) : '';
  const sex = baby?.sex === 'girl' ? 'girls' : baby?.sex === 'boy' ? 'boys' : null;
  const table = sex ? who[sex][measure] : null;
  const rows = live(view.Growth).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const points = rows
    .filter((row) => born && row[COLUMN[measure]] !== undefined)
    .map((row) => ({ months: daysBetween(born, String(row.date)) / AVERAGE_MONTH_DAYS, value: Number(row[COLUMN[measure]]) }))
    .filter((point) => point.months >= 0 && point.months <= 24);
  const latest = points[points.length - 1];
  const lms = latest && table ? lmsAt(table, latest.months) : null;

  function add() {
    const day = dayFromInput(date);
    if (!day) return Alert.alert(t('common.invalidDate'));
    const number = (text: string) => Number(text.replace(',', '.')) || undefined;
    const fields = { weight_kg: number(values.weight), length_cm: number(values.length), head_cm: number(values.head) };
    if (Object.values(fields).every((value) => value === undefined)) return;
    save('Growth', { date: day, ...fields });
    setValues({ weight: '', length: '', head: '' });
  }

  return (
    <Card>
      <Title>{t('health.growth')}</Title>
      <Field label={t('common.date')} value={date} onChangeText={setDate} />
      {(['weight', 'length', 'head'] as const).map((key) => (
        <Field key={key} label={t(`health.${key}`)} value={values[key]} keyboardType="decimal-pad" onChangeText={(text) => setValues({ ...values, [key]: text })} />
      ))}
      <Button label={t('common.save')} onPress={add} />
      <Choice options={(['weight', 'length', 'head'] as const).map((k) => [k, t(`health.${k}`)])} value={measure} onChange={setMeasure} />
      {born && table ? (
        <>
          <GrowthChart table={table} points={points} />
          {latest && lms && <Body>{t('health.percentile', { value: Math.round(percentile(zScore(lms, latest.value))) })}</Body>}
          <Body soft>{t('health.chartHelp')}</Body>
          <Source id="who-growth" />
        </>
      ) : (
        <Body soft>{t('health.needProfile')}</Body>
      )}
      {[...rows].reverse().map((row) => (
        <Row key={row.id}>
          <Body>{`${dayToInput(String(row.date))} · ${row.weight_kg ?? '-'} kg · ${row.length_cm ?? '-'} cm · ${row.head_cm ?? '-'} cm`}</Body>
          <Button quiet label={t('common.delete')} onPress={() => remove('Growth', row)} />
        </Row>
      ))}
    </Card>
  );
}

function Appointments({ family }: { family: Family }) {
  const { view, save, remove } = family;
  const [form, setForm] = useState({ title: '', date: '', time: '', notes: '' });
  const set = (key: keyof typeof form) => (text: string) => setForm({ ...form, [key]: text });

  function add() {
    const date = dayFromInput(form.date);
    const time = timeFromInput(form.time);
    if (!form.title.trim() || !date || !time) return Alert.alert(t('common.invalidDate'));
    save('Appointments', { title: form.title.trim(), date, time, notes: form.notes });
    setForm({ title: '', date: '', time: '', notes: '' });
  }

  return (
    <Card>
      <Title>{t('health.appointments')}</Title>
      <Field label={t('health.title')} value={form.title} onChangeText={set('title')} />
      <Field label={t('common.date')} value={form.date} onChangeText={set('date')} />
      <Field label={t('common.time')} value={form.time} onChangeText={set('time')} />
      <Field label={t('health.notes')} value={form.notes} onChangeText={set('notes')} multiline />
      <Button label={t('common.add')} onPress={add} />
      <Source id="sp-exams" />
      {live(view.Appointments)
        .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
        .map((row) => (
          <Row key={row.id}>
            <Body>{`${dayToInput(String(row.date))} ${row.time} · ${row.title}`}</Body>
            {row.notes ? <Body soft>{String(row.notes)}</Body> : null}
            <Button quiet label={t('common.delete')} onPress={() => remove('Appointments', row)} />
          </Row>
        ))}
    </Card>
  );
}

function Tasks({ family, kind }: { family: Family; kind: 'todo' | 'discuss' }) {
  const { view, save, remove } = family;
  const [title, setTitle] = useState('');
  const week = weekStart(localDay(new Date()));
  // Unfinished items stay visible after their week.
  const rows = live(view.Tasks).filter((row) => row.kind === kind && (!row.done || row.week === week));

  return (
    <Card>
      <Title>{t(kind === 'todo' ? 'health.tasks' : 'health.discuss')}</Title>
      {rows.map((row) => (
        <Row key={row.id}>
          <Button quiet={!row.done} label={`${row.done ? '✓ ' : ''}${row.title}`} onPress={() => save('Tasks', { done: !row.done }, row.id)} />
          <Button quiet label={t('common.delete')} onPress={() => remove('Tasks', row)} />
        </Row>
      ))}
      <Field label={t(kind === 'todo' ? 'health.newTask' : 'health.newPoint')} value={title} onChangeText={setTitle} />
      <Button
        label={t('common.add')}
        onPress={() => {
          if (!title.trim()) return;
          save('Tasks', { title: title.trim(), week, done: false, kind });
          setTitle('');
        }}
      />
    </Card>
  );
}
