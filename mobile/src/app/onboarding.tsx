import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthScreen } from '@/components/auth/auth-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { SIGN_UP_ROLES, type SignUpChoice } from '@/constants/options';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';

/** Step 1 of onboarding: who is signing up. Step 2 (details) asks that role's questions. */
export default function RoleScreen() {
  const theme = useTheme();
  const { signOut } = useAuth();
  const [role, setRole] = useState<SignUpChoice | null>(null);

  return (
    <AuthScreen title="Tell us about you" subtitle="Choose the option that describes you best.">
      <View style={styles.group} accessibilityRole="radiogroup">
        <ThemedText type="smallBold">I am a…</ThemedText>
        {SIGN_UP_ROLES.map((option) => {
          const selected = option.value === role;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setRole(option.value)}
              style={[
                styles.roleCard,
                {
                  backgroundColor: selected ? theme.primarySoft : theme.backgroundElement,
                  borderColor: selected ? theme.primary : theme.border,
                },
              ]}>
              <ThemedText type="smallBold">{option.label}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {option.hint}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      <Button
        title="Continue"
        disabled={!role}
        onPress={() => role && router.push({ pathname: '/onboarding-details', params: { role } })}
      />
      <Button title="Sign out" variant="ghost" onPress={signOut} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.two,
  },
  roleCard: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: Spacing.three,
  },
});
