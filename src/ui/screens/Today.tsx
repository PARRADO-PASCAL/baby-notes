import { useState } from 'react';
import { View } from 'react-native';

import type { Family } from '../../app/family';
import { duration, lastFeeding, live, minutesSince, nextFeedingAt, runningSleep, sleepMinutesToday, timeline } from '../../domain/daily';
import { t } from '../../i18n';
import { clock } from '../entry';
import { EntryLine } from '../EntryLine';
import { Body, Button, Card, Choice, DeleteButton, Field, Row, Stat, Title } from '../kit';

export function Today({ family }: { family: Family }) {
  const { view, baby, save, remove, settings } = family;
  const [volume, setVolume] = useState('');
  const [minutes, setMinutes] = useState(10);
  const [stool, setStool] = useState<'normal' | 'soft' | 'diarrhea' | 'constipated'>('normal');
  const now = new Date();
  const last = lastFeeding(view.Feedings);
  const sleeping = runningSleep(view.Sleep);
  const feeding = String(baby?.feeding_mode ?? 'mixed');
  const lastDiaper = live(view.Diapers).sort((a, b) => String(b.time).localeCompare(String(a.time)))[0];

  // Entries are logged at the current time; a wrong time is corrected afterwards by tapping the entry.
  const bottle = (ml: number) => {
    if (ml > 0) save('Feedings', { time: new Date().toISOString(), kind: 'bottle', volume_ml: ml });
  };
  const breast = (side: string) =>
    save('Feedings', { time: new Date().toISOString(), kind: 'breast', side, duration_min: minutes });
  const diaper = (kind: 'wet' | 'dirty' | 'both') => {
    save('Diapers', { time: new Date().toISOString(), kind, stool: kind === 'wet' ? '' : stool });
    setStool('normal');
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
            onPress={() => save('Sleep', { end: new Date().toISOString() }, sleeping.id)}
          />
        ) : (
          <Button label={t('today.sleepStart')} onPress={() => save('Sleep', { start: new Date().toISOString() })} />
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
              <EntryLine entry={entry} family={family} />
              <DeleteButton onConfirm={() => remove(entry.tab, entry.row)} />
            </Row>
          </Card>
        ))}
    </>
  );
}
