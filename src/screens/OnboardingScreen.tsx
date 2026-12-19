import React, { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { launchImageLibrary } from 'react-native-image-picker';

import {
  Avatar, Button, Card, Field, Icon, InfoBanner, Screen, SegmentedControl, Text,
} from '../components';
import type { ActivityLevel, FitnessGoal, Sex } from '../types';
import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { ageFromBirthDate } from '../utils/date';
import { feetInchesToCm, fromDisplayWeight } from '../utils/units';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

const ACTIVITY: Array<{ value: ActivityLevel; title: string; detail: string }> = [
  { value: 'sedentary', title: 'Sedentary', detail: 'Desk work, little exercise' },
  { value: 'light', title: 'Lightly active', detail: 'Light exercise 1-3 days a week' },
  { value: 'moderate', title: 'Moderately active', detail: 'Exercise 3-5 days a week' },
  { value: 'active', title: 'Very active', detail: 'Hard exercise 6-7 days a week' },
  { value: 'athlete', title: 'Athlete', detail: 'Training twice a day' },
];

const GOALS: Array<{ value: FitnessGoal; title: string; icon: 'trendDown' | 'target' | 'trendUp' | 'zap' }> = [
  { value: 'lose', title: 'Lose weight', icon: 'trendDown' },
  { value: 'maintain', title: 'Maintain', icon: 'target' },
  { value: 'gain', title: 'Gain weight', icon: 'trendUp' },
  { value: 'recomp', title: 'Build muscle', icon: 'zap' },
];

const STEPS = ['Welcome', 'You', 'Body', 'Units', 'Activity', 'Goal'] as const;

export const OnboardingScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const { colors, space, radius } = theme;
  const createProfile = useProfileStore(s => s.create);
  const setSetting = useSettingsStore(s => s.set);
  const settings = useSettingsStore(s => s.settings);

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [sex, setSex] = useState<Sex>('male');
  const [birthYear, setBirthYear] = useState('');
  const [heightCmText, setHeightCmText] = useState('');
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lb'>('kg');
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('cm');
  const [activity, setActivity] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<FitnessGoal | null>(null);
  const [goalWeight, setGoalWeight] = useState('');

  const thisYear = new Date().getFullYear();

  const heightCm = useMemo(() => {
    if (heightUnit === 'cm') return Number(heightCmText);
    const f = Number(heightFt);
    const i = Number(heightIn || '0');
    return f > 0 ? feetInchesToCm(f, i) : 0;
  }, [heightUnit, heightCmText, heightFt, heightIn]);

  const errors = useMemo(() => {
    const e: Record<string, string | null> = {};
    if (step === 1) {
      if (name.trim().length < 1) e.name = 'Please enter a name';
    }
    if (step === 2) {
      const y = Number(birthYear);
      if (!y || y < thisYear - 120 || y > thisYear - 5) {
        e.birthYear = `Enter a year between ${thisYear - 120} and ${thisYear - 5}`;
      }
      if (!(heightCm >= 90 && heightCm <= 250)) {
        e.height = 'Enter a height between 90 and 250 cm';
      }
    }
    return e;
  }, [step, name, birthYear, heightCm, thisYear]);

  const canAdvance = Object.values(errors).every(v => !v);

  const pickPhoto = async () => {
    try {
      const result = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1, quality: 0.8 });
      const uri = result.assets?.[0]?.uri;
      if (uri) setPhotoUri(uri);
    } catch {
      Alert.alert('Could not open photos', 'SmartScale could not open your photo library. You can add a photo later from your profile.');
    }
  };

  const finish = async () => {
    setSaving(true);
    try {
      const birthDate = new Date(Number(birthYear), 0, 1).getTime();
      await createProfile({
        name: name.trim(),
        sex,
        birthDate,
        heightCm: Math.round(heightCm * 10) / 10,
        activityLevel: activity,
        goal,
        goalWeightKg: goalWeight ? fromDisplayWeight(Number(goalWeight), weightUnit) : null,
        photoUri,
      });
      await setSetting('weightUnit', weightUnit);
      await setSetting('heightUnit', heightUnit);
      await setSetting('onboardingComplete', true);
      navigation.replace('Main');
    } catch (e) {
      Alert.alert('Could not save profile', e instanceof Error ? e.message : 'Unknown error');
      setSaving(false);
    }
  };

  const next = () => (step === STEPS.length - 1 ? finish() : setStep(s => s + 1));
  const back = () => setStep(s => Math.max(0, s - 1));

  return (
    <Screen>
      <View style={{ flexDirection: 'row', gap: 5, marginBottom: space.xxl, marginTop: space.sm }}>
        {STEPS.map((_, i) => (
          <View
            key={i}
            style={{
              flex: 1, height: 3, borderRadius: 2,
              backgroundColor: i <= step ? colors.accent : colors.surfaceAlt,
            }}
          />
        ))}
      </View>

      {step === 0 && (
        <View style={{ gap: space.xl }}>
          <View style={{ gap: space.sm }}>
            <Text variant="h1" weight="800">Your scale,{'\n'}your data.</Text>
            <Text variant="body" tone="muted">
              SmartScale talks to your Cult scale over Bluetooth and keeps every reading
              on this phone. No account, no cloud, no sync.
            </Text>
          </View>

          <Card>
            <View style={{ gap: space.lg }}>
              {[
                { icon: 'bluetooth' as const, title: 'Reads the real thing', body: 'Weight, bioimpedance and heart rate come straight off the scale.' },
                { icon: 'info' as const, title: 'Honest about the rest', body: 'Body fat and muscle mass are published-equation estimates, and every card says so.' },
                { icon: 'lock' as const, title: 'Stays on your phone', body: 'Everything lives in a local SQLite database you can export or wipe.' },
              ].map(item => (
                <View key={item.title} style={{ flexDirection: 'row', gap: space.md }}>
                  <View style={{
                    width: 34, height: 34, borderRadius: 11,
                    backgroundColor: colors.accentSoft,
                    alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Icon name={item.icon} size={16} color={colors.accent} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="label" weight="700">{item.title}</Text>
                    <Text variant="caption" tone="muted" style={{ lineHeight: 16 }}>{item.body}</Text>
                  </View>
                </View>
              ))}
            </View>
          </Card>

          <InfoBanner
            tone="warn"
            title="Not a medical device"
            message="SmartScale gives fitness estimates, not diagnoses. Talk to a clinician about anything that concerns you."
          />
        </View>
      )}

      {step === 1 && (
        <View style={{ gap: space.xl }}>
          <View style={{ gap: space.xs }}>
            <Text variant="h1" weight="800">What should we{'\n'}call you?</Text>
            <Text variant="body" tone="muted">Used on your dashboard and in exports.</Text>
          </View>

          <View style={{ alignItems: 'center', gap: space.sm }}>
            <Pressable onPress={pickPhoto}>
              <Avatar name={name || '?'} uri={photoUri} size={92} ring />
            </Pressable>
            <Pressable onPress={pickPhoto} hitSlop={8}>
              <Text variant="caption" tone="accent" weight="700">
                {photoUri ? 'Change photo' : 'Add a photo (optional)'}
              </Text>
            </Pressable>
          </View>

          <Field label="Name" value={name} onChangeText={setName} placeholder="Your name" error={errors.name} maxLength={40} />
        </View>
      )}

      {step === 2 && (
        <View style={{ gap: space.xl }}>
          <View style={{ gap: space.xs }}>
            <Text variant="h1" weight="800">A few body{'\n'}basics</Text>
            <Text variant="body" tone="muted">
              Age, sex and height are inputs to every body-composition equation. Without
              them the scale's impedance reading cannot be interpreted.
            </Text>
          </View>

          <View style={{ gap: 6 }}>
            <Text variant="caption" tone="muted" weight="600">SEX AT BIRTH</Text>
            <SegmentedControl
              value={sex}
              onChange={setSex}
              options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]}
            />
            <Text variant="caption" tone="faint">
              The published equations are sex-specific. This is a required input, not a preference.
            </Text>
          </View>

          <Field
            label="Year of birth" value={birthYear} onChangeText={setBirthYear}
            placeholder={`${thisYear - 30}`} keyboardType="number-pad" maxLength={4}
            error={errors.birthYear}
          />

          {heightUnit === 'cm' ? (
            <Field
              label="Height" value={heightCmText} onChangeText={setHeightCmText}
              placeholder="175" keyboardType="decimal-pad" suffix="cm" error={errors.height}
            />
          ) : (
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <View style={{ flex: 1 }}>
                <Field label="Height" value={heightFt} onChangeText={setHeightFt} placeholder="5" keyboardType="number-pad" suffix="ft" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label=" " value={heightIn} onChangeText={setHeightIn} placeholder="9" keyboardType="number-pad" suffix="in" />
              </View>
            </View>
          )}
          {errors.height && heightUnit === 'ft' && (
            <Text variant="caption" tone="danger">{errors.height}</Text>
          )}

          <Pressable onPress={() => setHeightUnit(u => (u === 'cm' ? 'ft' : 'cm'))} hitSlop={8}>
            <Text variant="caption" tone="accent" weight="700">
              Switch to {heightUnit === 'cm' ? 'feet and inches' : 'centimetres'}
            </Text>
          </Pressable>
        </View>
      )}

      {step === 3 && (
        <View style={{ gap: space.xl }}>
          <View style={{ gap: space.xs }}>
            <Text variant="h1" weight="800">Preferred{'\n'}units</Text>
            <Text variant="body" tone="muted">You can change these any time in Settings.</Text>
          </View>

          <View style={{ gap: 8 }}>
            <Text variant="caption" tone="muted" weight="600">WEIGHT</Text>
            <SegmentedControl
              value={weightUnit}
              onChange={setWeightUnit}
              options={[{ value: 'kg', label: 'Kilograms' }, { value: 'lb', label: 'Pounds' }]}
            />
          </View>

          <View style={{ gap: 8 }}>
            <Text variant="caption" tone="muted" weight="600">HEIGHT</Text>
            <SegmentedControl
              value={heightUnit}
              onChange={setHeightUnit}
              options={[{ value: 'cm', label: 'Centimetres' }, { value: 'ft', label: 'Feet & inches' }]}
            />
          </View>

          <View style={{ gap: 8 }}>
            <Text variant="caption" tone="muted" weight="600">APPEARANCE</Text>
            <SegmentedControl
              value={settings.themeMode}
              onChange={v => setSetting('themeMode', v)}
              options={[
                { value: 'dark', label: 'Dark' },
                { value: 'light', label: 'Light' },
                { value: 'system', label: 'System' },
              ]}
            />
          </View>
        </View>
      )}

      {step === 4 && (
        <View style={{ gap: space.xl }}>
          <View style={{ gap: space.xs }}>
            <Text variant="h1" weight="800">How active{'\n'}are you?</Text>
            <Text variant="body" tone="muted">
              Used to turn your basal metabolic rate into a daily energy figure.
            </Text>
          </View>

          <View style={{ gap: space.sm }}>
            {ACTIVITY.map(a => {
              const active = a.value === activity;
              return (
                <Pressable key={a.value} onPress={() => setActivity(a.value)}>
                  <View style={{
                    flexDirection: 'row', alignItems: 'center', gap: space.md,
                    padding: space.lg, borderRadius: radius.md,
                    backgroundColor: active ? colors.accentSoft : colors.surface,
                    borderWidth: 1.5,
                    borderColor: active ? colors.accent : colors.border,
                  }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="body" weight="700">{a.title}</Text>
                      <Text variant="caption" tone="muted">{a.detail}</Text>
                    </View>
                    {active && <Icon name="check" size={18} color={colors.accent} />}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {step === 5 && (
        <View style={{ gap: space.xl }}>
          <View style={{ gap: space.xs }}>
            <Text variant="h1" weight="800">Any goal{'\n'}in mind?</Text>
            <Text variant="body" tone="muted">Optional. Skip it and the app simply tracks trends.</Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {GOALS.map(g => {
              const active = g.value === goal;
              return (
                <Pressable
                  key={g.value}
                  onPress={() => setGoal(active ? null : g.value)}
                  style={{ width: '47.8%' }}
                >
                  <View style={{
                    padding: space.lg, borderRadius: radius.md, gap: space.sm,
                    backgroundColor: active ? colors.accentSoft : colors.surface,
                    borderWidth: 1.5,
                    borderColor: active ? colors.accent : colors.border,
                  }}>
                    <Icon name={g.icon} size={20} color={active ? colors.accent : colors.textMuted} />
                    <Text variant="label" weight="700">{g.title}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {goal && goal !== 'maintain' && (
            <Field
              label="Target weight (optional)"
              value={goalWeight}
              onChangeText={setGoalWeight}
              placeholder="70"
              keyboardType="decimal-pad"
              suffix={weightUnit}
            />
          )}

          <InfoBanner
            tone="accent"
            icon="info"
            message={
              birthYear
                ? `Profile ready: ${name.trim() || 'you'}, ${ageFromBirthDate(new Date(Number(birthYear), 0, 1).getTime())} years old, ${Math.round(heightCm)} cm.`
                : 'Finish the earlier steps to complete your profile.'
            }
          />
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xxxl }}>
        {step > 0 && <Button label="Back" variant="secondary" onPress={back} />}
        <Button
          label={step === STEPS.length - 1 ? 'Start measuring' : 'Continue'}
          onPress={next}
          disabled={!canAdvance}
          loading={saving}
          full
          style={{ flex: 1 }}
          iconRight={step === STEPS.length - 1 ? undefined : 'chevronRight'}
        />
      </View>
    </Screen>
  );
};
