import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { TabBar, type TabItem } from '../components';
import { useProfileStore } from '../store/useProfileStore';
import { useMeasurementStore } from '../store/useMeasurementStore';
import type { RootStackParamList } from '../navigation/types';

import { AnalyticsScreen } from './AnalyticsScreen';
import { DashboardScreen } from './DashboardScreen';
import { HistoryScreen } from './HistoryScreen';
import { SettingsScreen } from './SettingsScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'Main'>;
export type MainNav = NativeStackNavigationProp<RootStackParamList>;

const TABS: TabItem[] = [
  { key: 'dashboard', label: 'Home', icon: 'home' },
  { key: 'analytics', label: 'Trends', icon: 'chart' },
  { key: 'history', label: 'History', icon: 'history' },
  { key: 'settings', label: 'More', icon: 'settings' },
];

export const MainScreen: React.FC<Props> = ({ navigation, route }) => {
  const [tab, setTab] = useState<string>(route.params?.tab ?? 'dashboard');
  const activeProfile = useProfileStore(s => s.activeProfile);
  const load = useMeasurementStore(s => s.load);

  useEffect(() => {
    if (route.params?.tab) setTab(route.params.tab);
  }, [route.params?.tab]);

  useEffect(() => {
    if (activeProfile) load(activeProfile.id);
  }, [activeProfile, load]);

  const TAB_BAR_CLEARANCE = 96;

  return (
    <View style={{ flex: 1 }}>
      {tab === 'dashboard' && <DashboardScreen navigation={navigation} bottomInset={TAB_BAR_CLEARANCE} />}
      {tab === 'analytics' && <AnalyticsScreen navigation={navigation} bottomInset={TAB_BAR_CLEARANCE} />}
      {tab === 'history' && <HistoryScreen navigation={navigation} bottomInset={TAB_BAR_CLEARANCE} />}
      {tab === 'settings' && <SettingsScreen navigation={navigation} bottomInset={TAB_BAR_CLEARANCE} />}

      <TabBar
        items={TABS}
        active={tab}
        onChange={setTab}
        centre={{ icon: 'plus', label: 'Measure now', onPress: () => navigation.navigate('Measure') }}
      />
    </View>
  );
};
