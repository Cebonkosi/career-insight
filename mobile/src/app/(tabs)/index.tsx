import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react-native';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ApprovalBanner } from '@/components/approval-banner';
import { EmptyState } from '@/components/empty-state';
import { OpportunityCoverCard } from '@/components/opportunities/opportunity-cover-card';
import { PostCard } from '@/components/posts/post-card';
import { RecommendedStrip, groupRecommendations, type RecommendationGroup } from '@/components/posts/recommended-strip';
import { QueryState } from '@/components/query-state';
import { TabScreen } from '@/components/tab-screen';
import { BottomTabInset, Fonts, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useFollowing } from '@/hooks/use-following';
import { usePostLikes } from '@/hooks/use-post-likes';
import { useTheme } from '@/hooks/use-theme';
import { queryKeys } from '@/lib/query-keys';
import { listLatestOpportunities } from '@/services/opportunities';
import { POSTS_PAGE_SIZE, listPosts } from '@/services/posts';
import { listRecommendedProfiles } from '@/services/profile';
import type { Post } from '@/types/models';

type FeedItem = { kind: 'post'; post: Post } | { kind: 'recommended'; group: RecommendationGroup; key: string };

/** First recommendation row after this many posts, then another every RECOMMEND_EVERY posts. */
const RECOMMEND_AFTER = 3;
const RECOMMEND_EVERY = 7;

/** Interleaves recommendation rows between posts, cycling through the non-empty groups. */
function withRecommendations(posts: Post[], groups: RecommendationGroup[]): FeedItem[] {
  const items: FeedItem[] = [];
  let shown = 0;
  posts.forEach((post, index) => {
    items.push({ kind: 'post', post });
    const count = index + 1;
    const slot = count === RECOMMEND_AFTER || (count > RECOMMEND_AFTER && (count - RECOMMEND_AFTER) % RECOMMEND_EVERY === 0);
    const lastOfShortFeed = count === posts.length && posts.length < RECOMMEND_AFTER;
    if (groups.length && (slot || lastOfShortFeed)) {
      const group = groups[shown % groups.length];
      items.push({ kind: 'recommended', group, key: `rec-${shown}-${group.kind}` });
      shown += 1;
    }
  });
  return items;
}

/** Home: a search bar and opportunity row (UAT NAV-007, OPP-010) above the community feed. */
export default function HomeScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const { followingIds } = useFollowing();
  const [search, setSearch] = useState('');
  // Defer the term so typing stays responsive while the feed refetches.
  const term = useDeferredValue(search.trim());

  const opportunities = useQuery({ queryKey: queryKeys.latestOpportunities, queryFn: () => listLatestOpportunities() });
  const viewerId = session!.user.id;
  const recommended = useQuery({
    queryKey: queryKeys.recommendedProfiles(viewerId),
    queryFn: () => listRecommendedProfiles(viewerId),
  });

  const feed = useInfiniteQuery({
    queryKey: queryKeys.feed('all', term),
    queryFn: ({ pageParam }) => listPosts({ kind: 'all' }, pageParam, session?.user.id, term),
    placeholderData: keepPreviousData,
    initialPageParam: 0,
    getNextPageParam: (last, _pages, lastParam) => (last.length === POSTS_PAGE_SIZE ? lastParam + 1 : undefined),
  });
  const posts = useMemo(() => feed.data?.pages.flat() ?? [], [feed.data]);
  const { isLiked, toggleLike } = usePostLikes(posts);

  const groups = useMemo(() => groupRecommendations(recommended.data ?? [], followingIds), [recommended.data, followingIds]);
  // Recommendation rows would interrupt search results, so only mix them into the plain feed.
  const items = useMemo(() => (term ? posts.map((post): FeedItem => ({ kind: 'post', post })) : withRecommendations(posts, groups)), [posts, groups, term]);

  const header = (
    <View style={styles.header}>
      <View style={[styles.search, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <Search color={theme.textSecondary} size={20} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search posts and people"
          placeholderTextColor={theme.textMuted}
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel="Search posts and people"
          style={[styles.searchInput, { color: theme.text }]}
        />
      </View>
      <ApprovalBanner />

      {!term &&
        (opportunities.data?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {opportunities.data.map((opp) => (
              <OpportunityCoverCard key={opp.id} opportunity={opp} />
            ))}
          </ScrollView>
        ) : opportunities.isPending || opportunities.isError ? (
          <QueryState
            isPending={opportunities.isPending}
            error={opportunities.error}
            onRetry={() => opportunities.refetch()}
            label="opportunities"
          />
        ) : null)}
    </View>
  );

  return (
    <TabScreen>
      <FlatList
        data={items}
        keyExtractor={(item) => (item.kind === 'post' ? item.post.id : item.key)}
        renderItem={({ item }) =>
          item.kind === 'post' ? (
            <PostCard post={item.post} liked={isLiked(item.post.id)} onToggleLike={() => toggleLike(item.post.id)} />
          ) : (
            <RecommendedStrip group={item.group} />
          )
        }
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshing={feed.isRefetching && !feed.isFetchingNextPage}
        onRefresh={() => {
          feed.refetch();
          opportunities.refetch();
          recommended.refetch();
        }}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage) feed.fetchNextPage();
        }}
        ListEmptyComponent={
          feed.isPending || feed.isError ? (
            <QueryState isPending={feed.isPending} error={feed.error} onRetry={() => feed.refetch()} label="posts" />
          ) : term ? (
            <EmptyState title={`Nothing matches "${term}"`} description="Try a different word or name." />
          ) : (
            <EmptyState title="No posts yet" description="Be the first to share something with the community." />
          )
        }
        ListFooterComponent={
          feed.isFetchingNextPage ? <QueryState isPending label="more posts" /> : !posts.length && !term && groups[0] ? <RecommendedStrip group={groups[0]} /> : undefined
        }
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingTop: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  header: {
    gap: Spacing.four,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    minHeight: 50,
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
  row: {
    gap: Spacing.three - 4,
    paddingRight: Spacing.four,
  },
});
