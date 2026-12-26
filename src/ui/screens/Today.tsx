import { useState } from 'react';

import type { Family } from '../../app/family';
import { duration, lastFeeding, minutesSince, nextFeedingAt, runningSleep, timeline } from '../../domain/daily';
import { t } from '../../i18n';
import { clock, describe } from '../entry';
import { Body, Button, Card, Choice, Field, Row, Title } from '../kit';

export function Today({ family }: { family: Family }) {
  const { view, baby, save, remove, settings } = family;
  const [volume, setVolume] = useState('');
  const [minutes, setMinutes] = useState(10);
  const now = new Date();
  const last = lastFeeding(view.Feedings);
  const sleeping = runningSleep(view.Sleep);
  const feeding = String(baby?.feeding_mode ?? 'mixed');

  const bottle = (ml: number) => {
    if (ml > 0) save('Feedings', { time: new Date().toISOString(), kind: 'bottle', volume_ml: ml });
  };
  const breast = (side: string) =>
    save('Feedings', { time: new Date().toISOString(), kind: 'breast', side, duration_min: minutes });

  return (
    <>
      <Card>
        <Title>
          {last ? t('today.sinceFeeding', { duration: duration(minutesSince(String(last.time), now)) }) : t('today.noFeeding')}
        </Title>
        {last && <Body soft>{t('today.nextFeeding', { time: clock(nextFeedingAt(String(last.time), settings.feedingIntervalMinutes)) })}</Body>}
      </Card>
      {feeding !== 'breast' && (
        <Card>
          <Title>{t('today.bottle')}</Title>
          <Row>
            {[60, 90, 120, 150, 180].map((ml) => (
              <Button key={ml} label={t('today.bottleButton', { ml })} onPress={() => bottle(ml)} />
            ))}
          </Row>
          <Field label={t('today.otherVolume')} value={volume} onChangeText={setVolume} keyboardType="number-pad" />
          <Button
            quiet
            label={t('common.add')}
            onPress={() => {
              bottle(Number(volume));
              setVolume('');
            }}
          />
        </Card>
      )}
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
        <Row>
          {(['wet', 'dirty', 'both'] as const).map((kind) => (
            <Button key={kind} label={t(`diaper.${kind}`)} onPress={() => save('Diapers', { time: new Date().toISOString(), kind })} />
          ))}
        </Row>
      </Card>
      {timeline(view.Feedings, view.Sleep, view.Diapers)
        .slice(0, 5)
        .map((entry) => (
          <Card key={entry.row.id}>
            <Body>{`${clock(entry.time)} · ${describe(entry)}`}</Body>
            <Body soft>{t('common.by', { name: entry.row.author })}</Body>
            <Row>
              <Button quiet label={t('common.delete')} onPress={() => remove(entry.tab, entry.row)} />
            </Row>
          </Card>
        ))}
    </>
  );
}
