import { useQuery } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Share2, UserCheck, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/app-header';
import { EmptyState } from '@/components/empty-state';
import { AuthorPosts, type AuthorPostsFilter } from '@/components/posts/author-posts';
import { ProfileHeader } from '@/components/profiles/profile-header';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useFollowing } from '@/hooks/use-following';
import { queryKeys } from '@/lib/query-keys';
import { getProfileCard } from '@/services/profile';

const TABS: { value: AuthorPostsFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'photos', label: 'Photos' },
  { value: 'videos', label: 'Videos' },
];

/** Someone else's public profile: no contact details, just their card and posts (NFR-001, NAV-005). */
export default function PublicProfileScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { isFollowing, toggleFollow } = useFollowing();
  const [tab, setTab] = useState<AuthorPostsFilter>('all');
  const card = useQuery({ queryKey: queryKeys.profileCard(userId), queryFn: () => getProfileCard(userId) });

  if (userId === session?.user.id) return <Redirect href="/profile" />;

  const data = card.data;
  const following = isFollowing(userId);

  function shareProfile() {
    if (!data) return;
    const name = data.role === 'contributor' && data.organization_name ? data.organization_name : data.display_name;
    Share.share({ message: `Have a look at ${name} on Career Insight: careerinsight://profile/${userId}` });
  }

  return (
    <ThemedView style={styles.flex}>
      <AppHeader back />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.five }]}>
        {!data ? (
          card.isPending || card.isError ? (
            <QueryState isPending={card.isPending} error={card.error} onRetry={() => card.refetch()} label="this profile" />
          ) : (
            <EmptyState title="Profile unavailable" />
          )
        ) : (
          <>
            <ProfileHeader
              profile={data}
              actions={
                <View style={styles.actions}>
                  <Button
                    title={following ? 'Following' : 'Follow'}
                    variant={following ? 'secondary' : 'primary'}
                    icon={following ? UserCheck : UserPlus}
                    style={styles.flex}
                    onPress={() => toggleFollow(userId)}
                  />
                  <Button title="Share" variant="secondary" icon={Share2} style={styles.flex} onPress={shareProfile} />
                </View>
              }
            />
            <Segmented options={TABS} value={tab} onChange={setTab} />
            <ThemedText type="heading">{{ all: 'All posts', photos: 'Photos', videos: 'Videos' }[tab]}</ThemedText>
            <AuthorPosts authorId={userId} filter={tab} emptyText="Nothing shared yet." />
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    gap: Spacing.four,
    padding: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
