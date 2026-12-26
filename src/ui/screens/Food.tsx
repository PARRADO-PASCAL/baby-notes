import { useState } from 'react';

import type { Family } from '../../app/family';
import guides from '../../content/food-guides.json';
import { ageOf, dayToInput, foodAllowed, localDay } from '../../domain/age';
import { live } from '../../domain/daily';
import { pick, t } from '../../i18n';
import { Body, Button, Card, Choice, Field, Row, Source, Title } from '../kit';

const CATEGORIES = ['age', 'allergens', 'avoid', 'choking', 'recipes'] as const;

export function Food({ family }: { family: Family }) {
  const { view, baby, save, remove } = family;
  const [food, setFood] = useState('');
  const [liked, setLiked] = useState<'yes' | 'no'>('yes');
  const [reaction, setReaction] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('age');
  const age = baby ? ageOf(String(baby.date), !!baby.born, localDay(new Date())) : null;

  if (!age || !foodAllowed(age, !!baby?.solids_started)) {
    return (
      <Card>
        <Body>{t('food.milkOnly')}</Body>
        <Body soft>{t('food.startHelp')}</Body>
        {age?.phase === 'born' && age.months >= 4 && (
          <Button label={t('food.startSolids')} onPress={() => save('Baby', { solids_started: true }, 'baby')} />
        )}
      </Card>
    );
  }
  const months = age.phase === 'born' ? age.months : 0;

  return (
    <>
      <Card>
        <Title>{t('food.log')}</Title>
        <Field label={t('food.name')} value={food} onChangeText={setFood} />
        <Choice options={[['yes', t('food.liked')], ['no', t('food.disliked')]]} value={liked} onChange={setLiked} />
        <Field label={t('food.reaction')} value={reaction} onChangeText={setReaction} />
        <Button
          label={t('common.add')}
          onPress={() => {
            if (!food.trim()) return;
            save('Foods', { food: food.trim(), date: localDay(new Date()), liked, reaction: reaction.trim() });
            setFood('');
            setReaction('');
          }}
        />
        {live(view.Foods)
          .sort((a, b) => String(b.date).localeCompare(String(a.date)))
          .map((row) => (
            <Row key={row.id}>
              <Body>{`${dayToInput(String(row.date))} · ${row.food} · ${t(row.liked === 'no' ? 'food.disliked' : 'food.liked')}`}</Body>
              {row.reaction ? <Body soft>{String(row.reaction)}</Body> : null}
              <Button quiet label={t('common.delete')} onPress={() => remove('Foods', row)} />
            </Row>
          ))}
      </Card>
      <Title>{t('food.guides')}</Title>
      <Choice options={CATEGORIES.map((c) => [c, t(`food.category.${c}`)])} value={category} onChange={setCategory} />
      <Body soft>{t('notice.review')}</Body>
      {guides
        .filter((guide) => guide.category === category && guide.minMonths <= months)
        .map((guide) => (
          <Card key={guide.id}>
            <Title>{pick(guide.title)}</Title>
            <Body>{pick(guide.body)}</Body>
            <Source id={guide.sourceId} />
          </Card>
        ))}
    </>
  );
}
