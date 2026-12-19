import React from 'react';
import {
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

interface Props {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Extra bottom padding so content clears a floating tab bar. */
  bottomInset?: number;
}

export const Screen: React.FC<Props> = ({
  children,
  scroll = true,
  padded = true,
  style,
  contentStyle,
  onRefresh,
  refreshing = false,
  bottomInset = 0,
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { colors, space } = theme;

  const body = (
    <View
      style={[
        // Without flex:1 a non-scrolling screen leaves this wrapper at auto
        // height, which collapses any flex:1 child to zero and lets its
        // contents paint over the header and footer.
        !scroll && { flex: 1 },
        padded && { paddingHorizontal: space.xl },
        { paddingBottom: bottomInset + insets.bottom + space.xl },
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  return (
    <View style={[{ flex: 1, backgroundColor: colors.bg }, style]}>
      <StatusBar
        barStyle={theme.isDark ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent
      />
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="screenwash" x1="0" y1="0" x2="0.2" y2="1">
            <Stop offset="0" stopColor={colors.gradScreen[0]} />
            <Stop offset="1" stopColor={colors.gradScreen[1]} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#screenwash)" />
      </Svg>

      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: insets.top + space.sm }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh
              ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />
              : undefined
          }
        >
          {body}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingTop: insets.top + space.sm }}>{body}</View>
      )}

      {/* Keeps scrolled content from colliding with the translucent status bar.
          Uses the wash's top stop so there is no seam against the background. */}
      {scroll && insets.top > 0 && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: insets.top,
            backgroundColor: colors.gradScreen[0],
          }}
        />
      )}
    </View>
  );
};
