import { useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, Bell, Search, X } from 'lucide-react-native';
import { useCallback, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GradientAvatar } from '@/components/brand/gradient-avatar';
import { LogoMark } from '@/components/brand/logo-mark';
import { OfflineBanner } from '@/components/offline-banner';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { queryKeys } from '@/lib/query-keys';
import { countUnread } from '@/services/notifications';
import type { UserProfile } from '@/types/models';

function spaceLabel(profile: UserProfile) {
  if (profile.role === 'contributor') return profile.contributor_type === 'tutor' ? 'Tutor space' : 'Contributor space';
  return { student: 'Student space', parent: 'Parent space', admin: 'Admin space' }[profile.role];
}

export type HeaderSearch = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
};

type AppHeaderProps = {
  /** Shows a back arrow in place of the logo, for pushed screens. */
  back?: boolean;
  /** Replaces the bell + avatar on the right, e.g. a bookmark button. */
  right?: ReactNode;
  /** Adds a search icon beside the bell that opens a search field across the header. */
  search?: HeaderSearch;
};

/** The open search field. Closing it, or Android's back button, clears the search. */
function SearchField({ search, onClose }: { search: HeaderSearch; onClose: () => void }) {
  const theme = useTheme();

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => subscription.remove();
    }, [onClose]),
  );

  return (
    <View style={[styles.search, { borderColor: theme.border }]}>
      <Search color={theme.textSecondary} size={20} />
      <TextInput
        autoFocus
        value={search.value}
        onChangeText={search.onChange}
        placeholder={search.placeholder}
        placeholderTextColor={theme.textMuted}
        returnKeyType="search"
        accessibilityLabel={search.placeholder}
        style={[styles.searchInput, { color: theme.text }]}
      />
      <Pressable accessibilityRole="button" accessibilityLabel="Close search" hitSlop={12} onPress={onClose}>
        <X color={theme.text} size={20} />
      </Pressable>
    </View>
  );
}

function NotificationBell() {
  const theme = useTheme();
  const { session } = useAuth();
  const userId = session?.user.id;
  const { data: unread = 0 } = useQuery({
    queryKey: queryKeys.unreadCount(userId ?? ''),
    queryFn: () => countUnread(userId!),
    enabled: Boolean(userId),
    refetchInterval: 60_000,
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      hitSlop={10}
      onPress={() => router.push('/notifications')}>
      <Bell color={theme.text} size={22} />
      {unread > 0 && (
        <View style={[styles.badge, { backgroundColor: theme.danger, borderColor: theme.backgroundElement }]}>
          <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** The white bar from the mockups: logo, "Career Insight", the user's space, bell and avatar. */
export function AppHeader({ back, right, search }: AppHeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const onSearchChange = search?.onChange;
  const closeSearch = useCallback(() => {
    onSearchChange?.('');
    setSearchOpen(false);
  }, [onSearchChange]);

  if (search && searchOpen) {
    return (
      <View>
        <View
          style={[
            styles.bar,
            { paddingTop: insets.top + Spacing.two, backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
          <SearchField search={search} onClose={closeSearch} />
        </View>
        <OfflineBanner />
      </View>
    );
  }

  return (
    <View>
      <View
        style={[
          styles.bar,
          { paddingTop: insets.top + Spacing.two, backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        {back ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={12}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
            <ArrowLeft color={theme.text} size={24} />
          </Pressable>
        ) : (
          <LogoMark />
        )}

        <View style={styles.titles}>
          <ThemedText type="defaultMedium" style={styles.brand}>
            Career Insight
          </ThemedText>
          {profile && (
            <ThemedText type="eyebrow" themeColor="textSecondary">
              {spaceLabel(profile)}
            </ThemedText>
          )}
        </View>

        {right ?? (
          <View style={styles.actions}>
            {search && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={search.placeholder}
                hitSlop={10}
                onPress={() => setSearchOpen(true)}>
                <Search color={theme.text} size={22} />
              </Pressable>
            )}
            <NotificationBell />
            {profile && (
              <Pressable accessibilityRole="button" accessibilityLabel="Your profile" onPress={() => router.navigate('/profile')}>
                <GradientAvatar name={profile.display_name} imageUrl={profile.avatar_url} size={38} />
              </Pressable>
            )}
          </View>
        )}
      </View>
      <OfflineBanner />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titles: {
    flex: 1,
  },
  brand: {
    fontSize: 17,
    lineHeight: 22,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
  },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.three,
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 15,
    paddingVertical: Spacing.two,
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontFamily: Fonts.bold,
    fontSize: 10,
  },
});
