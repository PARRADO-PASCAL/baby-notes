import { useState } from 'react';
import { Linking } from 'react-native';

import emergency from '../../content/emergency.json';
import lessons from '../../content/lessons.json';
import { pick, t } from '../../i18n';
import { attempt, Body, Button, Card, Source, Title } from '../kit';
import { LessonView, type Lesson } from './Guide';

export function Emergency({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState<Lesson | null>(null);
  if (open) return <LessonView lesson={open} onBack={() => setOpen(null)} />;

  return (
    <>
      <Button quiet label={t('common.back')} onPress={onClose} />
      <Title>{t('emergency.title')}</Title>
      {emergency.numbers.map((entry) => (
        <Card key={entry.number}>
          <Body>{pick(entry.label)}</Body>
          <Button
            danger
            label={t(entry.sms ? 'emergency.sms' : 'emergency.call', { number: entry.number })}
            onPress={() => attempt(() => Linking.openURL(`${entry.sms ? 'sms' : 'tel'}:${entry.number}`))}
          />
          <Source id={entry.sourceId} />
        </Card>
      ))}
      {emergency.situations.map((id) => {
        const lesson = lessons.find((l) => l.id === id)!;
        return <Button key={id} quiet label={pick(lesson.title)} onPress={() => setOpen(lesson)} />;
      })}
      <Body soft>{t('notice.doctor')}</Body>
    </>
  );
}
