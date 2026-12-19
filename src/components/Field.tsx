import React from 'react';
import { TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from './Text';

interface Props {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  suffix?: string;
  error?: string | null;
  maxLength?: number;
  autoFocus?: boolean;
}

export const Field: React.FC<Props> = ({
  label, value, onChangeText, placeholder, keyboardType, suffix, error, maxLength, autoFocus,
}) => {
  const { colors, radius, space } = useTheme();
  const [focused, setFocused] = React.useState(false);

  return (
    <View style={{ gap: 6 }}>
      <Text variant="caption" tone="muted" weight="600">{label.toUpperCase()}</Text>
      <View
        style={{
          flexDirection: 'row', alignItems: 'center',
          backgroundColor: colors.surfaceAlt,
          borderRadius: radius.md,
          borderWidth: 1.5,
          borderColor: error ? colors.danger : focused ? colors.accent : colors.border,
          paddingHorizontal: space.lg,
        }}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          keyboardType={keyboardType}
          maxLength={maxLength}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            flex: 1,
            color: colors.text,
            fontSize: 16,
            fontWeight: '600',
            paddingVertical: 14,
          }}
        />
        {suffix && <Text variant="label" tone="faint">{suffix}</Text>}
      </View>
      {error && <Text variant="caption" tone="danger">{error}</Text>}
    </View>
  );
};
