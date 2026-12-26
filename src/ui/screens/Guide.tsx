import { useState } from 'react';

import type { Family } from '../../app/family';
import lessons from '../../content/lessons.json';
import plan from '../../content/weekly-plan.json';
import { store } from '../../data/store';
import { ageOf, localDay } from '../../domain/age';
import { pick, t, type Key } from '../../i18n';
import { Body, Button, Card, Source, Title } from '../kit';

export type Lesson = (typeof lessons)[number];

export function LessonView({ lesson, onBack }: { lesson: Lesson; onBack: () => void }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});

  function answer(question: number, option: number) {
    const next = { ...answers, [question]: option };
    setAnswers(next);
    if (lesson.questions.every((q, i) => next[i] === q.answer)) {
      store.setLessonsDone([...new Set([...store.lessonsDone(), lesson.id])]);
    }
  }

  return (
    <>
      <Button quiet label={t('common.back')} onPress={onBack} />
      <Card>
        <Title>{pick(lesson.title)}</Title>
        <Body>{pick(lesson.body)}</Body>
        <Source id={lesson.sourceId} />
        {lesson.extraSourceIds?.map((id) => <Source key={id} id={id} />)}
        <Body soft>{t('notice.review')}</Body>
      </Card>
      {lesson.questions.map((q, i) => (
        <Card key={pick(q.question)}>
          <Body>{pick(q.question)}</Body>
          {q.options.map((option, j) => (
            <Button key={pick(option)} label={pick(option)} selected={answers[i] === j} onPress={() => answer(i, j)} />
          ))}
          {answers[i] !== undefined && <Body>{t(answers[i] === q.answer ? 'guide.right' : 'guide.wrong')}</Body>}
        </Card>
      ))}
    </>
  );
}

export function Guide({ family }: { family: Family }) {
  const { baby } = family;
  const [open, setOpen] = useState<Lesson | null>(null);
  const age = baby ? ageOf(String(baby.date), !!baby.born, localDay(new Date())) : null;
  const months = age?.phase === 'born' ? age.months : 0;
  const phase = plan.find((p) =>
    age?.phase === 'pregnancy' ? p.unit === 'pregnancyWeeks' : p.unit === 'months' && months >= p.from && months < p.to,
  );
  // No food suggestion while the baby only drinks milk.
  const milkOnly = months >= 4 && !baby?.solids_started;
  const items = phase?.items.filter((item) => !(milkOnly && (item.theme === 'meals' || item.theme === 'allergens')));
  const available = lessons.filter((l) => !l.minMonths || (age?.phase === 'born' && months >= l.minMonths));
  const done = store.lessonsDone();
  const daily = available.find((l) => !done.includes(l.id));

  if (open) return <LessonView lesson={open} onBack={() => setOpen(null)} />;

  return (
    <>
      <Title>{t('guide.thisWeek')}</Title>
      {items?.map((item) => (
        <Card key={pick(item.text)}>
          <Body soft>{t(`guide.theme.${item.theme}` as Key)}</Body>
          <Body>{pick(item.text)}</Body>
          <Source id={item.sourceId} />
        </Card>
      ))}
      {daily && (
        <>
          <Title>{t('guide.today')}</Title>
          <Button label={pick(daily.title)} onPress={() => setOpen(daily)} />
        </>
      )}
      <Title>{t('guide.lessons')}</Title>
      {available.map((lesson) => (
        <Button
          key={lesson.id}
          quiet
          label={done.includes(lesson.id) ? `✓ ${pick(lesson.title)} (${t('guide.done')})` : pick(lesson.title)}
          onPress={() => setOpen(lesson)}
        />
      ))}
      <Card>
        <Title>{t('start.guideTitle')}</Title>
        <Body>{t('start.guide1')}</Body>
        <Body>{t('start.guide2')}</Body>
        <Body>{t('start.guide3')}</Body>
      </Card>
      <Body soft>{t('notice.doctor')}</Body>
    </>
  );
}
