import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useTheme } from '../theme/ThemeProvider';
import type { RootStackParamList } from './types';

import { AboutScreen } from '../screens/AboutScreen';
import { BleDebugScreen } from '../screens/BleDebugScreen';
import { BodyCompositionScreen } from '../screens/BodyCompositionScreen';
import { CompareScreen } from '../screens/CompareScreen';
import { MainScreen } from '../screens/MainScreen';
import { ManualEntryScreen } from '../screens/ManualEntryScreen';
import { MeasureScreen } from '../screens/MeasureScreen';
import { MeasurementDetailScreen } from '../screens/MeasurementDetailScreen';
import { MeasurementResultScreen } from '../screens/MeasurementResultScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ScannerScreen } from '../screens/ScannerScreen';
import { SplashScreen } from '../screens/SplashScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const theme = useTheme();

  const navTheme = {
    ...(theme.isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme.isDark ? DarkTheme : DefaultTheme).colors,
      background: theme.colors.bg,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
      primary: theme.colors.accent,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: theme.colors.bg },
        }}
      >
        <Stack.Screen name="Splash" component={SplashScreen} options={{ animation: 'fade' }} />
        <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ animation: 'fade' }} />
        <Stack.Screen name="Main" component={MainScreen} options={{ animation: 'fade' }} />
        <Stack.Screen name="Scanner" component={ScannerScreen} />
        <Stack.Screen name="BleDebug" component={BleDebugScreen} />
        <Stack.Screen name="Measure" component={MeasureScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="ManualEntry" component={ManualEntryScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="MeasurementResult" component={MeasurementResultScreen} options={{ animation: 'fade' }} />
        <Stack.Screen name="MeasurementDetail" component={MeasurementDetailScreen} />
        <Stack.Screen name="BodyComposition" component={BodyCompositionScreen} />
        <Stack.Screen name="Compare" component={CompareScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="About" component={AboutScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
