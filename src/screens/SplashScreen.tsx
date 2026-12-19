import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { Text } from '../components';
import { initDatabase } from '../services/database/db';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export const SplashScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { colors, space } = theme;
  const fade = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(14)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const [status, setStatus] = React.useState('Starting up');
  const [failure, setFailure] = React.useState<string | null>(null);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(lift, { toValue: 0, duration: 620, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 2200, easing: Easing.linear, useNativeDriver: true }),
    ).start();
  }, [fade, lift, spin]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setStatus('Opening local database');
        await initDatabase();
        if (cancelled) return;

        setStatus('Loading preferences');
        await useSettingsStore.getState().hydrate();
        if (cancelled) return;

        setStatus('Loading profile');
        await useProfileStore.getState().hydrate();
        if (cancelled) return;

        const { settings } = useSettingsStore.getState();
        const { activeProfile } = useProfileStore.getState();

        if (activeProfile) {
          setStatus('Loading measurements');
          await useMeasurementStore.getState().load(activeProfile.id);
        }
        if (cancelled) return;

        // Minimum dwell so the launch does not flash.
        await new Promise<void>(resolve => setTimeout(() => resolve(), 450));
        if (cancelled) return;

        navigation.replace(
          settings.onboardingComplete && activeProfile ? 'Main' : 'Onboarding',
        );
      } catch (e) {
        if (!cancelled) {
          setFailure(e instanceof Error ? e.message : 'Startup failed');
        }
      }
    })();

    return () => { cancelled = true; };
  }, [navigation]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: space.xxl }}>
      <Animated.View style={{ opacity: fade, transform: [{ translateY: lift }], alignItems: 'center', gap: space.lg }}>
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Svg width={96} height={96} viewBox="0 0 96 96">
            <Defs>
              <LinearGradient id="splash" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={colors.gradAccent[0]} />
                <Stop offset="1" stopColor={colors.gradAccent[1]} />
              </LinearGradient>
            </Defs>
            <Circle cx="48" cy="48" r="40" stroke={colors.surfaceAlt} strokeWidth="6" fill="none" />
            <Circle
              cx="48" cy="48" r="40" stroke="url(#splash)" strokeWidth="6" fill="none"
              strokeLinecap="round" strokeDasharray="74 180"
            />
          </Svg>
        </Animated.View>

        <View style={{ alignItems: 'center', gap: 4 }}>
          <Text variant="h1" weight="800" style={{ letterSpacing: -1 }}>SmartScale</Text>
          <Text variant="caption" tone="faint" weight="600">
            BODY COMPOSITION · LOCAL ONLY
          </Text>
        </View>
      </Animated.View>

      <View style={{ position: 'absolute', bottom: 64, alignItems: 'center', gap: 6 }}>
        {failure ? (
          <>
            <Text variant="label" tone="danger" weight="700">Could not start</Text>
            <Text variant="caption" tone="muted" align="center" style={{ maxWidth: 280 }}>{failure}</Text>
          </>
        ) : (
          <Text variant="caption" tone="faint">{status}…</Text>
        )}
      </View>
    </View>
  );
};
