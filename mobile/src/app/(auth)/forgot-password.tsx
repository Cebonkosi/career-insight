import { Link } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';

import { AuthScreen } from '@/components/auth/auth-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { errorMessage } from '@/lib/format';
import { supabase } from '@/lib/supabase';

export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleRequest() {
    setSubmitting(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setSubmitting(false);
    if (error) {
      Alert.alert('Could not send code', errorMessage(error, 'Please try again.'));
      return;
    }
    setStep('reset');
  }

  async function handleResend() {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    Alert.alert(error ? 'Could not resend' : 'Code sent', error ? error.message : `Check ${email.trim()}`);
  }

  async function handleReset() {
    if (password.length < 8) {
      Alert.alert('Password too short', 'Use at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Passwords do not match');
      return;
    }
    setSubmitting(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'recovery',
    });
    if (verifyError) {
      setSubmitting(false);
      Alert.alert('Invalid code', errorMessage(verifyError, 'Check the code and try again.'));
      return;
    }
    // verifyOtp signs us in with a recovery session; updating the password keeps it.
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (updateError) {
      Alert.alert('Could not update password', errorMessage(updateError, 'Please try again.'));
      return;
    }
    // On success the root layout's guards move us on; nothing to navigate here.
  }

  if (step === 'reset') {
    return (
      <AuthScreen title="Reset your password" subtitle={`Enter the 6-digit code we sent to ${email.trim()}.`}>
        <TextField
          label="Verification code"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          maxLength={6}
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
        />
        <TextField
          label="New password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          placeholder="At least 8 characters"
        />
        <TextField
          label="Confirm new password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <Button
          title="Reset password"
          onPress={handleReset}
          loading={submitting}
          disabled={code.length < 6 || !password || !confirmPassword}
        />
        <Button title="Resend code" variant="ghost" onPress={handleResend} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Forgot password?" subtitle="Enter your email and we'll send you a reset code.">
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Button title="Send reset code" onPress={handleRequest} loading={submitting} disabled={!email} />
      <ThemedText type="small" themeColor="textSecondary" style={styles.footer}>
        Remembered it?{' '}
        <Link href="/sign-in" replace>
          <ThemedText type="smallBold" themeColor="primary">
            Sign in
          </ThemedText>
        </Link>
      </ThemedText>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  footer: {
    textAlign: 'center',
  },
});
