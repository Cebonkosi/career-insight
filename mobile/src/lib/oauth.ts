import { makeRedirectUri } from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

// Lets the in-app browser close itself once Google redirects back with a session.
WebBrowser.maybeCompleteAuthSession();

/** Supabase's OAuth redirect carries tokens in the query string, the `#` fragment, or both. */
function paramsFromRedirectUrl(url: string) {
  const [path, fragment = ''] = url.split('#');
  const query = path.split('?')[1] ?? '';
  const params = new URLSearchParams(query);
  new URLSearchParams(fragment).forEach((value, key) => params.set(key, value));
  return params;
}

/**
 * Google sign-in via Supabase's hosted OAuth flow. On web this is a normal
 * redirect; on native it opens a browser tab and exchanges the redirect URL
 * for a session, since there's no window to pick the tokens up from.
 */
export async function signInWithGoogle() {
  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw error;
    return;
  }

  const redirectTo = makeRedirectUri();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data?.url) throw new Error('Could not start Google sign-in.');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success' || !result.url) return;

  const params = paramsFromRedirectUrl(result.url);
  const errorCode = params.get('error') ?? params.get('error_code');
  if (errorCode) throw new Error(errorCode);

  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (!access_token || !refresh_token) throw new Error('Google sign-in did not return a session.');

  const { error: sessionError } = await supabase.auth.setSession({ access_token, refresh_token });
  if (sessionError) throw sessionError;
}
