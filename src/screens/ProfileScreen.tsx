import React, { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { launchImageLibrary } from 'react-native-image-picker';

import {
  Avatar, Button, Card, Field, Header, InfoBanner, Screen, SectionHeader,
  SegmentedControl, Text,
} from '../components';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { ageFromBirthDate } from '../utils/date';
import { cmToFeetInches, feetInchesToCm, fromDisplayWeight, toDisplayWeight } from '../utils/units';
import type { ActivityLevel, FitnessGoal, Sex } from '../types';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

const ACTIVITY: Array<{ value: ActivityLevel; label: string }> = [
  { value: 'sedentary', label: 'Sedentary' },
  { value: 'light', label: 'Light' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'active', label: 'Active' },
  { value: 'athlete', label: 'Athlete' },
];

const GOALS: Array<{ value: FitnessGoal; label: string }> = [
  { value: 'lose', label: 'Lose' },
  { value: 'maintain', label: 'Maintain' },
  { value: 'gain', label: 'Gain' },
  { value: 'recomp', label: 'Build muscle' },
];

export const ProfileScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  const { colors, space, radius } = theme;

  const mode = route.params?.mode ?? 'edit';
  const profiles = useProfileStore(s => s.profiles);
  const activeProfile = useProfileStore(s => s.activeProfile);
  const createProfile = useProfileStore(s => s.create);
  const updateProfile = useProfileStore(s => s.update);
  const removeProfile = useProfileStore(s => s.remove);
  const settings = useSettingsStore(s => s.settings);
  const measurements = useMeasurementStore(s => s.measurements);

  const existing = useMemo(() => {
    if (mode === 'create') return null;
    const id = route.params?.profileId ?? activeProfile?.id;
    return profiles.find(p => p.id === id) ?? activeProfile;
  }, [mode, route.params?.profileId, profiles, activeProfile]);

  const initialFt = existing ? cmToFeetInches(existing.heightCm) : { feet: 0, inches: 0 };

  const [name, setName] = useState(existing?.name ?? '');
  const [photoUri, setPhotoUri] = useState<string | null>(existing?.photoUri ?? null);
  const [sex, setSex] = useState<Sex>(existing?.sex ?? 'male');
  const [birthYear, setBirthYear] = useState(
    existing ? String(new Date(existing.birthDate).getFullYear()) : '',
  );
  const [heightCmText, setHeightCmText] = useState(existing ? String(Math.round(existing.heightCm)) : '');
  const [ft, setFt] = useState(existing ? String(initialFt.feet) : '');
  const [inch, setInch] = useState(existing ? String(initialFt.inches) : '');
  const [activity, setActivity] = useState<ActivityLevel>(existing?.activityLevel ?? 'moderate');
  const [goal, setGoal] = useState<FitnessGoal | null>(existing?.goal ?? null);
  const [goalWeight, setGoalWeight] = useState(
    existing?.goalWeightKg ? toDisplayWeight(existing.goalWeightKg, settings.weightUnit).toFixed(1) : '',
  );
  const [saving, setSaving] = useState(false);

  const thisYear = new Date().getFullYear();
  const heightCm = settings.heightUnit === 'cm'
    ? Number(heightCmText)
    : Number(ft) > 0 ? feetInchesToCm(Number(ft), Number(inch || '0')) : 0;

  const nameError = name.trim() ? null : 'Please enter a name';
  const yearError =
    Number(birthYear) >= thisYear - 120 && Number(birthYear) <= thisYear - 5
      ? null
      : `Enter a year between ${thisYear - 120} and ${thisYear - 5}`;
  const heightError = heightCm >= 90 && heightCm <= 250 ? null : 'Enter a height between 90 and 250 cm';
  const valid = !nameError && !yearError && !heightError;

  const pickPhoto = async () => {
    try {
      const result = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1, quality: 0.8 });
      const uri = result.assets?.[0]?.uri;
      if (uri) setPhotoUri(uri);
    } catch {
      Alert.alert('Could not open photos', 'Photo library unavailable.');
    }
  };

  const onSave = async () => {
    if (!valid) return;
    setSaving(true);
    const draft = {
      name: name.trim(),
      sex,
      birthDate: new Date(Number(birthYear), 0, 1).getTime(),
      heightCm: Math.round(heightCm * 10) / 10,
      activityLevel: activity,
      goal,
      goalWeightKg: goalWeight ? fromDisplayWeight(Number(goalWeight), settings.weightUnit) : null,
      photoUri,
    };
    try {
      if (existing) await updateProfile(existing.id, draft);
      else await createProfile(draft);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Unknown error');
      setSaving(false);
    }
  };

  const onDelete = () => {
    if (!existing) return;
    Alert.alert(
      `Delete ${existing.name}?`,
      'This also deletes every measurement recorded for this profile. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete profile',
          style: 'destructive',
          onPress: async () => {
            await removeProfile(existing.id);
            navigation.navigate('Main', { tab: 'settings' });
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <Header
        title={existing ? 'Edit profile' : 'New profile'}
        subtitle={existing ? `${measurements.length} readings recorded` : 'Each profile has its own history'}
        onBack={() => navigation.goBack()}
      />

      <View style={{ alignItems: 'center', gap: space.sm, marginBottom: space.xl }}>
        <Pressable onPress={pickPhoto}>
          <Avatar name={name || '?'} uri={photoUri} size={96} ring />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: space.lg }}>
          <Pressable onPress={pickPhoto} hitSlop={8}>
            <Text variant="caption" tone="accent" weight="700">
              {photoUri ? 'Change photo' : 'Add photo'}
            </Text>
          </Pressable>
          {photoUri && (
            <Pressable onPress={() => setPhotoUri(null)} hitSlop={8}>
              <Text variant="caption" tone="danger" weight="700">Remove</Text>
            </Pressable>
          )}
        </View>
      </View>

      <Card>
        <View style={{ gap: space.lg }}>
          <Field label="Name" value={name} onChangeText={setName} placeholder="Your name" error={nameError} maxLength={40} />

          <View style={{ gap: 6 }}>
            <Text variant="caption" tone="muted" weight="600">SEX AT BIRTH</Text>
            <SegmentedControl
              value={sex}
              onChange={setSex}
              options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]}
            />
          </View>

          <Field
            label="Year of birth" value={birthYear} onChangeText={setBirthYear}
            keyboardType="number-pad" maxLength={4} error={yearError}
            placeholder={`${thisYear - 30}`}
          />

          {settings.heightUnit === 'cm' ? (
            <Field
              label="Height" value={heightCmText} onChangeText={setHeightCmText}
              keyboardType="decimal-pad" suffix="cm" error={heightError} placeholder="175"
            />
          ) : (
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', gap: space.md }}>
                <View style={{ flex: 1 }}>
                  <Field label="Height" value={ft} onChangeText={setFt} keyboardType="number-pad" suffix="ft" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label=" " value={inch} onChangeText={setInch} keyboardType="number-pad" suffix="in" />
                </View>
              </View>
              {heightError && <Text variant="caption" tone="danger">{heightError}</Text>}
            </View>
          )}
        </View>
      </Card>

      <SectionHeader title="Activity level" />
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {ACTIVITY.map(a => {
            const active = a.value === activity;
            return (
              <Pressable key={a.value} onPress={() => setActivity(a.value)}>
                <View style={{
                  paddingHorizontal: space.lg, paddingVertical: space.sm,
                  borderRadius: radius.pill,
                  backgroundColor: active ? colors.accent : colors.surfaceAlt,
                  borderWidth: 1, borderColor: active ? colors.accent : colors.border,
                }}>
                  <Text variant="label" weight="700" style={{ color: active ? colors.onAccent : colors.textMuted }}>
                    {a.label}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <SectionHeader title="Goal" subtitle="Optional target used on the trends screen" />
      <Card>
        <View style={{ gap: space.lg }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {GOALS.map(g => {
              const active = g.value === goal;
              return (
                <Pressable key={g.value} onPress={() => setGoal(active ? null : g.value)}>
                  <View style={{
                    paddingHorizontal: space.lg, paddingVertical: space.sm,
                    borderRadius: radius.pill,
                    backgroundColor: active ? colors.accent : colors.surfaceAlt,
                    borderWidth: 1, borderColor: active ? colors.accent : colors.border,
                  }}>
                    <Text variant="label" weight="700" style={{ color: active ? colors.onAccent : colors.textMuted }}>
                      {g.label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {goal && goal !== 'maintain' && (
            <Field
              label="Target weight"
              value={goalWeight}
              onChangeText={setGoalWeight}
              keyboardType="decimal-pad"
              suffix={settings.weightUnit}
              placeholder="70"
            />
          )}
        </View>
      </Card>

      {existing && (
        <View style={{ marginTop: space.xl }}>
          <InfoBanner
            icon="info"
            message={
              `Editing height, sex or year of birth changes every estimate in your history, because ` +
              `those are inputs to the equations. Readings already stored keep the values that applied ` +
              `when they were taken (${ageFromBirthDate(existing.birthDate)} years, ${Math.round(existing.heightCm)} cm), ` +
              `so past numbers stay reproducible.`
            }
          />
        </View>
      )}

      <View style={{ gap: space.md, marginTop: space.xl }}>
        <Button label="Save profile" full loading={saving} disabled={!valid} onPress={onSave} />
        {existing && profiles.length > 1 && (
          <Button label="Delete this profile" variant="danger" full onPress={onDelete} />
        )}
      </View>
    </Screen>
  );
};
