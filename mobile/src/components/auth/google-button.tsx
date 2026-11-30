import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { GoogleLogo } from '@/components/icons/google-logo';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type GoogleButtonProps = {
  onPress: () => void;
  loading?: boolean;
};

/** "Continue with Google" — same shape as Button's outline variant, Google's own mark. */
export function GoogleButton({ onPress, loading }: GoogleButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      disabled={loading}
      onPress={onPress}
      style={(state) => [
        styles.base,
        { borderColor: theme.border, backgroundColor: theme.backgroundElement },
        loading && styles.disabled,
        state.pressed && styles.pressed,
      ]}>
      {loading ? (
        <ActivityIndicator color={theme.text} />
      ) : (
        <>
          <GoogleLogo size={18} />
          <Text style={[styles.label, { color: theme.text }]}>Continue with Google</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  label: {
    fontFamily: Fonts.semibold,
    fontSize: 15,
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
});
