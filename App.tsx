import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { useFamily, type Family } from './src/app/family';
import { ageOf, localDay } from './src/domain/age';
import { t, type Key } from './src/i18n';
import { Icon } from './src/ui/icons';
import { attempt, Body, Button, colors } from './src/ui/kit';
import { Emergency } from './src/ui/screens/Emergency';
import { FamilyTab } from './src/ui/screens/FamilyTab';
import { Food } from './src/ui/screens/Food';
import { Guide } from './src/ui/screens/Guide';
import { Health } from './src/ui/screens/Health';
import { Journal } from './src/ui/screens/Journal';
import { Onboarding } from './src/ui/screens/Onboarding';
import { Today } from './src/ui/screens/Today';

const TABS = { today: Today, journal: Journal, health: Health, food: Food, guide: Guide, family: FamilyTab };

function ageLabel(family: Family): string {
  const { baby } = family;
  if (!baby) return '';
  const age = ageOf(String(baby.date), !!baby.born, localDay(new Date()));
  if (age.phase === 'pregnancy') return t('baby.pregnancy', { weeks: age.weeks, days: Math.max(0, age.daysLeft) });
  return age.months < 3 ? t('baby.ageWeeks', { weeks: age.weeks }) : t('baby.ageMonths', { months: age.months });
}

function SyncBanner({ family }: { family: Family }) {
  const { status, pending } = family;
  if (status === 'auth') return <Button danger label={t('sync.auth')} onPress={() => attempt(family.reconnect)} />;
  if (status === 'offline') return <Body soft>{t('sync.offline')}</Body>;
  if (status === 'noAccess') return <Button danger label={t('sync.noAccess')} onPress={() => attempt(family.reconnect)} />;
  return <Body soft>{pending ? t('sync.pending', { count: pending }) : t('sync.ok')}</Body>;
}

function Main() {
  const family = useFamily();
  const [tab, setTab] = useState<keyof typeof TABS>('today');
  const [emergency, setEmergency] = useState(false);
  const Screen = TABS[tab];
  const babyName = String(family.baby?.first_name || 'baby-notes');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
      <StatusBar style="dark" />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.warm, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 20, fontWeight: '700', color: colors.warmInk }}>{babyName.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 18, fontWeight: '700', color: colors.ink }}>{babyName}</Text>
            <Text style={{ color: colors.soft }}>{ageLabel(family)}</Text>
          </View>
        </View>
        <Button danger label={t('emergency.button')} onPress={() => setEmergency(true)} />
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 12, gap: 10 }}>
          {emergency ? (
            <Emergency onClose={() => setEmergency(false)} />
          ) : !family.session ? (
            <Onboarding family={family} />
          ) : (
            <>
              <SyncBanner family={family} />
              <Screen family={family} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      {family.session && (
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.card }}>
          {(Object.keys(TABS) as (keyof typeof TABS)[]).map((name) => (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === name }}
              onPress={() => {
                setEmergency(false);
                setTab(name);
              }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 8, gap: 2 }}
            >
              <View style={{ width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: tab === name ? colors.mainSoft : 'transparent' }}>
                <Icon name={name} size={22} color={tab === name ? colors.main : colors.soft} />
              </View>
              <Text numberOfLines={1} style={{ fontSize: 11.5, fontWeight: '500', color: tab === name ? colors.main : colors.soft }}>
                {t(`tab.${name}` as Key)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}
