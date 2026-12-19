import React, { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Button, Card, Field, Header, InfoBanner, Screen, Text } from '../components';
import { useMeasurementStore } from '../store/useMeasurementStore';
import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTheme } from '../theme/ThemeProvider';
import { ageFromBirthDate } from '../utils/date';
import { fromDisplayWeight } from '../utils/units';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ManualEntry'>;

/**
 * Type in a weigh-in from another scale, or one you took before installing
 * this app. Rows created here are flagged `manual` in the database, badged in
 * the UI and marked "Manual entry" in the CSV export, so they are never
 * mistaken for something the Cult scale transmitted.
 */
export const ManualEntryScreen: React.FC<Props> = ({ navigation }) => {
  const { space } = useTheme();
  const profile = useProfileStore(s => s.activeProfile);
  const unit = useSettingsStore(s => s.settings.weightUnit);
  const add = useMeasurementStore(s => s.add);

  const [weight, setWeight] = useState('');
  const [impedance, setImpedance] = useState('');
  const [saving, setSaving] = useState(false);

  const weightKg = useMemo(
    () => (weight ? fromDisplayWeight(Number(weight), unit) : 0),
    [weight, unit],
  );

  const weightError =
    weight === '' ? null : weightKg >= 2 && weightKg <= 300 ? null : 'Enter a weight between 2 and 300 kg';
  const impedanceError =
    impedance === '' ? null
      : Number(impedance) >= 100 && Number(impedance) <= 1200 ? null
      : 'Impedance is usually between 100 and 1200 ohms';

  const valid = weight !== '' && !weightError && !impedanceError && !!profile;

  const onSave = async () => {
    if (!valid || !profile) return;
    setSaving(true);
    try {
      const result = await add({
        profileId: profile.id,
        timestamp: Date.now(),
        weightKg: Math.round(weightKg * 100) / 100,
        impedanceOhm: impedance ? Math.round(Number(impedance)) : null,
        heartRateBpm: null,
        deviceId: null,
        deviceName: null,
        adapterId: 'manual',
        rawFrames: null,
        manual: true,
        ageYears: ageFromBirthDate(profile.birthDate),
        sex: profile.sex,
        heightCm: profile.heightCm,
      });

      if (result.status === 'duplicate') {
        Alert.alert(
          'Already recorded',
          'A reading with almost the same weight was saved in the last minute or two, so this one was skipped.',
        );
        navigation.goBack();
        return;
      }
      navigation.replace('MeasurementResult', { measurementId: result.measurement.id, isNew: true });
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Unknown error');
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Header
        title="Add a reading"
        subtitle="Typed in by hand, not from the scale"
        onBack={() => navigation.goBack()}
      />

      <Card>
        <View style={{ gap: space.lg }}>
          <Field
            label="Weight"
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
            suffix={unit}
            placeholder="75.4"
            error={weightError}
            autoFocus
          />
          <Field
            label="Bioimpedance (optional)"
            value={impedance}
            onChangeText={setImpedance}
            keyboardType="number-pad"
            suffix="Ω"
            placeholder="450"
            error={impedanceError}
          />
          <Text variant="caption" tone="faint">
            Without an impedance value, muscle mass cannot be estimated — everything
            else is still calculated from your profile.
          </Text>
        </View>
      </Card>

      <View style={{ marginTop: space.lg }}>
        <InfoBanner
          icon="info"
          title="Marked as manual"
          message="This reading is stored with a manual flag, badged in the app and labelled 'Manual entry' in CSV exports, so it is never confused with data the scale sent."
        />
      </View>

      <View style={{ marginTop: space.xl }}>
        <Button label="Save reading" full loading={saving} disabled={!valid} onPress={onSave} />
      </View>
    </Screen>
  );
};
