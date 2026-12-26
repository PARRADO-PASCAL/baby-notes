import { useState } from 'react';
import { Alert, View } from 'react-native';

import type { Family } from '../../app/family';
import { duration, lastFeeding, live, minutesSince, momentFromInput, nextFeedingAt, runningSleep, sleepMinutesToday, timeline } from '../../domain/daily';
import { t } from '../../i18n';
import { clock, describe } from '../entry';
import { Body, Button, Card, Choice, DeleteButton, Field, Row, Stat, Title } from '../kit';

export function Today({ family }: { family: Family }) {
  const { view, baby, save, remove, settings } = family;
  const [volume, setVolume] = useState('');
  const [minutes, setMinutes] = useState(10);
  const [at, setAt] = useState('');
  const [stool, setStool] = useState<'normal' | 'soft' | 'diarrhea' | 'constipated'>('normal');
  const now = new Date();
  const last = lastFeeding(view.Feedings);
  const sleeping = runningSleep(view.Sleep);
  const feeding = String(baby?.feeding_mode ?? 'mixed');
  const lastDiaper = live(view.Diapers).sort((a, b) => String(b.time).localeCompare(String(a.time)))[0];

  /** The moment typed in the time field, or now. Shows an error and gives null when it cannot be read. */
  const moment = (): string | null => {
    const value = momentFromInput(at, new Date());
    if (!value) Alert.alert(t('common.invalidDate'));
    return value;
  };
  // The time applies to one entry only, so the field is emptied once it was used.
  const logged = () => setAt('');

  const bottle = (ml: number) => {
    const time = ml > 0 ? moment() : null;
    if (!time) return;
    save('Feedings', { time, kind: 'bottle', volume_ml: ml });
    logged();
  };
  const breast = (side: string) => {
    const time = moment();
    if (!time) return;
    save('Feedings', { time, kind: 'breast', side, duration_min: minutes });
    logged();
  };
  const diaper = (kind: 'wet' | 'dirty' | 'both') => {
    const time = moment();
    if (!time) return;
    save('Diapers', { time, kind, stool: kind === 'wet' ? '' : stool });
    setStool('normal');
    logged();
  };
  const fallAsleep = () => {
    const start = moment();
    if (!start) return;
    save('Sleep', { start });
    logged();
  };
  const wakeUp = () => {
    const end = moment();
    if (!end) return;
    if (Date.parse(end) <= Date.parse(String(sleeping!.start))) return Alert.alert(t('today.sleepEndBeforeStart'));
    save('Sleep', { end }, sleeping!.id);
    logged();
  };

  return (
    <>
      <Card warm>
        <Title>
          {last ? t('today.sinceFeeding', { duration: duration(minutesSince(String(last.time), now)) }) : t('today.noFeeding')}
        </Title>
        {last && <Body soft>{t('today.nextFeeding', { time: clock(nextFeedingAt(String(last.time), settings.feedingIntervalMinutes)) })}</Body>}
        <Row>
          <Stat label={t('today.summaryDiaper')} value={lastDiaper ? clock(String(lastDiaper.time)) : t('today.summaryNone')} />
          <Stat
            label={sleeping ? t('today.summaryAsleep') : t('today.summarySleep')}
            value={duration(sleeping ? minutesSince(String(sleeping.start), now) : sleepMinutesToday(view.Sleep, now))}
          />
        </Row>
      </Card>
      <Card>
        <Field label={t('today.at')} value={at} onChangeText={setAt} keyboardType="numbers-and-punctuation" />
      </Card>
      {feeding !== 'breast' && (
        <Card>
          <Title>{t('today.bottle')}</Title>
          <Row>
            {[60, 90, 120, 150, 180].map((ml) => (
              <Button key={ml} label={t('today.bottleButton', { ml })} onPress={() => bottle(ml)} />
            ))}
          </Row>
          <Row>
            <View style={{ flex: 1 }}>
              <Field label={t('today.otherVolume')} value={volume} onChangeText={setVolume} keyboardType="number-pad" />
            </View>
            <Button
              quiet
              label={t('common.add')}
              onPress={() => {
                bottle(Number(volume));
                setVolume('');
              }}
            />
          </Row>
        </Card>
      )}
      <Card>
        <Title>{t('today.sleep')}</Title>
        {sleeping ? (
          <Button
            label={t('today.sleepStop', { duration: duration(minutesSince(String(sleeping.start), now)) })}
            onPress={wakeUp}
          />
        ) : (
          <Button label={t('today.sleepStart')} onPress={fallAsleep} />
        )}
      </Card>
      <Card>
        <Title>{t('today.diaper')}</Title>
        <Body soft>{t('today.stool')}</Body>
        <Choice
          options={(['normal', 'soft', 'diarrhea', 'constipated'] as const).map((value) => [value, t(`stool.${value}`)])}
          value={stool}
          onChange={setStool}
        />
        <Row>
          {(['wet', 'dirty', 'both'] as const).map((kind) => (
            <Button key={kind} label={t(`diaper.${kind}`)} onPress={() => diaper(kind)} />
          ))}
        </Row>
      </Card>
      {feeding !== 'bottle' && (
        <Card>
          <Title>{t('today.breast')}</Title>
          <Body soft>{t('today.breastMinutes')}</Body>
          <Choice options={[5, 10, 15, 20, 30].map((n) => [n, String(n)])} value={minutes} onChange={setMinutes} />
          <Row>
            <Button label={t('today.left')} onPress={() => breast('left')} />
            <Button label={t('today.right')} onPress={() => breast('right')} />
          </Row>
        </Card>
      )}
      {timeline(view.Feedings, view.Sleep, view.Diapers)
        .slice(0, 5)
        .map((entry) => (
          <Card key={entry.row.id}>
            <Row>
              <View style={{ flex: 1 }}>
                <Body>{`${clock(entry.time)} · ${describe(entry)}`}</Body>
                <Body soft>{t('common.by', { name: entry.row.author })}</Body>
              </View>
              <DeleteButton onConfirm={() => remove(entry.tab, entry.row)} />
            </Row>
          </Card>
        ))}
    </>
  );
}
