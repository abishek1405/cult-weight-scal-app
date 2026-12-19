import React from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Card, Header, Icon, InfoBanner, ProvenanceBadge, Screen, SectionHeader, Text } from '../components';
import { APP_ID, APP_VERSION, BUILD_NUMBER, DISCLAIMER } from '../constants/app';
import { CULT } from '../constants/protocol';
import { useTheme } from '../theme/ThemeProvider';
import { shortUuid } from '../utils/format';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'About'>;

const EQUATIONS = [
  {
    metric: 'Body fat %',
    equation: 'BF% = 1.20·BMI + 0.23·age − 10.8·sex − 5.4',
    citation: 'Deurenberg P, Weststrate JA, Seidell JC. Br J Nutr. 1991;65(2):105-114.',
    error: 'Standard error ≈ 4.1 percentage points. Reads high for muscular people.',
  },
  {
    metric: 'Skeletal muscle mass',
    equation: 'SMM = 0.401·(height²/R) + 3.825·sex − 0.071·age + 5.102',
    citation: 'Janssen I, Heymsfield SB, Baumgartner RN, Ross R. J Appl Physiol. 2000;89(2):465-471.',
    error: 'Standard error ≈ 2.7 kg. The only metric that uses the scale\u2019s impedance.',
  },
  {
    metric: 'Total body water',
    equation: 'Male: 2.447 − 0.09516·age + 0.1074·height + 0.3362·weight\nFemale: −2.097 + 0.1069·height + 0.2466·weight',
    citation: 'Watson PE, Watson ID, Batt RD. Am J Clin Nutr. 1980;33(1):27-39.',
    error: 'Anthropometric, so it does not respond to short-term hydration changes.',
  },
  {
    metric: 'Basal metabolic rate',
    equation: 'Male: 10·kg + 6.25·cm − 5·age + 5\nFemale: 10·kg + 6.25·cm − 5·age − 161',
    citation: 'Mifflin MD, St Jeor ST, et al. Am J Clin Nutr. 1990;51(2):241-247.',
    error: 'Population average; individual metabolism varies by roughly ±10%.',
  },
];

const UNAVAILABLE = [
  ['Visceral fat', 'Commercial scales print an index from an undisclosed vendor algorithm. No published equation maps foot-to-foot impedance to visceral fat.'],
  ['Bone mass', 'Bone mineral content requires DXA. Single-frequency impedance cannot separate bone from lean tissue.'],
  ['Protein %', 'Deriving protein needs bone mineral content, which this hardware cannot provide.'],
  ['Subcutaneous fat', 'Splitting fat into subcutaneous and visceral compartments needs imaging, not one impedance value.'],
];

export const AboutScreen: React.FC<Props> = ({ navigation }) => {
  const { colors, space, radius } = useTheme();

  return (
    <Screen>
      <Header title="About SmartScale" subtitle={`Version ${APP_VERSION} (build ${BUILD_NUMBER})`} onBack={() => navigation.goBack()} />

      <Card>
        <View style={{ gap: space.md }}>
          <Text variant="h3" weight="700">An independent client for your scale</Text>
          <Text variant="body" tone="muted" style={{ lineHeight: 21 }}>
            SmartScale speaks your Cult scale's Bluetooth protocol directly. It needs no
            vendor account, no internet connection and no companion app. Every reading is
            stored in a SQLite database inside this app's private storage.
          </Text>
          <Text variant="caption" tone="faint">{APP_ID}</Text>
        </View>
      </Card>

      <SectionHeader title="What the scale actually sends" />
      <Card>
        <View style={{ gap: space.md }}>
          <Text variant="body" tone="muted" style={{ lineHeight: 21 }}>
            Over Bluetooth the scale transmits exactly three numbers: your weight, a
            whole-body bioimpedance value in ohms, and a heart rate taken through the foot
            electrodes. Nothing else crosses the radio.
          </Text>
          <View style={{ gap: space.sm }}>
            {[
              ['Weight', 'uint16 little-endian ÷ 100, in kilograms'],
              ['Bioimpedance', 'uint16 little-endian, in ohms'],
              ['Heart rate', 'single byte, bpm, body-analysis phase only'],
            ].map(([k, v]) => (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <ProvenanceBadge provenance="measured" compact />
                <Text variant="label" weight="700" style={{ minWidth: 104 }}>{k}</Text>
                <Text variant="caption" tone="faint" style={{ flex: 1 }}>{v}</Text>
              </View>
            ))}
          </View>
          <View style={{
            backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, padding: space.md, gap: 3,
          }}>
            <Text variant="mono" tone="faint">service      {shortUuid(CULT.SERVICE)}</Text>
            <Text variant="mono" tone="faint">notify       {shortUuid(CULT.NOTIFY_CHAR)}</Text>
            <Text variant="mono" tone="faint">frame        11 bytes, marker 0xCF, XOR checksum</Text>
          </View>
          <Text variant="caption" tone="faint">
            The protocol was not published by the manufacturer. It was established by
            independent reverse-engineering projects and cross-checked across four of them
            before being implemented here.
          </Text>
        </View>
      </Card>

      <SectionHeader title="How the other numbers are produced" />
      <View style={{ gap: space.sm }}>
        {EQUATIONS.map(e => (
          <Card key={e.metric}>
            <View style={{ gap: space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text variant="label" weight="700">{e.metric}</Text>
                <ProvenanceBadge provenance="estimated" compact />
              </View>
              <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, padding: space.md }}>
                <Text variant="mono" style={{ color: colors.accent, lineHeight: 18 }}>{e.equation}</Text>
              </View>
              <Text variant="caption" tone="muted">{e.citation}</Text>
              <Text variant="caption" tone="faint">{e.error}</Text>
            </View>
          </Card>
        ))}
      </View>

      <SectionHeader
        title="What SmartScale refuses to guess"
        subtitle="Four advertised parameters this hardware cannot support"
      />
      <Card>
        <View style={{ gap: space.lg }}>
          {UNAVAILABLE.map(([k, v]) => (
            <View key={k} style={{ flexDirection: 'row', gap: space.md }}>
              <Icon name="lock" size={16} color={colors.textFaint} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text variant="label" weight="700" tone="muted">{k}</Text>
                <Text variant="caption" tone="faint" style={{ lineHeight: 16 }}>{v}</Text>
              </View>
            </View>
          ))}
          <InfoBanner
            icon="info"
            message="Other apps print these anyway. SmartScale shows them as unavailable rather than inventing a number you might act on."
          />
        </View>
      </Card>

      <SectionHeader title="Privacy" />
      <Card>
        <Text variant="body" tone="muted" style={{ lineHeight: 21 }}>
          SmartScale requests no internet permission at all. There is no account, no
          telemetry and no cloud sync. Your measurements, profile and photo never leave the
          device unless you export a CSV yourself.
        </Text>
      </Card>

      <SectionHeader title="Important" />
      <InfoBanner tone="warn" icon="alert" title="Not a medical device" message={DISCLAIMER} />

      <View style={{ marginTop: space.xl, alignItems: 'center', gap: 4 }}>
        <Text variant="caption" tone="faint">SmartScale {APP_VERSION} · build {BUILD_NUMBER}</Text>
        <Text variant="micro" tone="faint">Local-first · no network permission</Text>
      </View>
    </Screen>
  );
};
