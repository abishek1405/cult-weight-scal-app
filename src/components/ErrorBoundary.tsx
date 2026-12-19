import React from 'react';
import { ScrollView, Text as RNText, View } from 'react-native';
import { darkTheme } from '../theme';

interface State {
  error: Error | null;
}

/**
 * Last line of defence. A render crash in a health app should still let the
 * user read the error and restart, not show a white screen.
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    console.error('SmartScale crashed:', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const c = darkTheme.colors;
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, padding: 24, justifyContent: 'center' }}>
        <ScrollView>
          <View style={{ gap: 12 }}>
            <View style={{ height: 4, width: 44, backgroundColor: c.danger, borderRadius: 2 }} />
            <TextBlock color={c.text} size={24} weight="700">Something went wrong</TextBlock>
            <TextBlock color={c.textMuted} size={14}>
              SmartScale hit an unexpected error. Your saved measurements are untouched.
              Close and reopen the app; if it keeps happening, the details below help diagnose it.
            </TextBlock>
            <View style={{
              backgroundColor: c.surface, borderRadius: 14, padding: 14,
              borderWidth: 1, borderColor: c.border, marginTop: 8,
            }}>
              <TextBlock color={c.danger} size={12} mono>{error.name}: {error.message}</TextBlock>
              {error.stack && (
                <TextBlock color={c.textFaint} size={10} mono>{error.stack.slice(0, 1200)}</TextBlock>
              )}
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }
}

const TextBlock: React.FC<{
  children: React.ReactNode; color: string; size: number;
  weight?: '400' | '700'; mono?: boolean;
}> = ({ children, color, size, weight, mono }) => {
  return (
    <RNText style={{
      color, fontSize: size, fontWeight: weight ?? '400',
      fontFamily: mono ? 'monospace' : undefined, lineHeight: size * 1.4,
    }}>
      {children}
    </RNText>
  );
};
