import { useInfiniteQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { PostCard } from '@/components/posts/post-card';
import { QueryState } from '@/components/query-state';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { usePostLikes } from '@/hooks/use-post-likes';
import { queryKeys } from '@/lib/query-keys';
import { POSTS_PAGE_SIZE, listPosts } from '@/services/posts';
import { isPostVideoUrl } from '@/services/storage';
import type { Post } from '@/types/models';

export type AuthorPostsFilter = 'all' | 'photos' | 'videos';

function matches(post: Post, filter: AuthorPostsFilter) {
  if (filter === 'all') return true;
  const media = post.media_urls?.[0];
  if (!media) return false;
  return filter === 'videos' ? isPostVideoUrl(media) : !isPostVideoUrl(media);
}

/** A person's post history, newest first, loaded a page at a time (UAT POST-009). */
export function AuthorPosts({
  authorId,
  emptyText,
  filter = 'all',
}: {
  authorId: string;
  emptyText: string;
  filter?: AuthorPostsFilter;
}) {
  const { session } = useAuth();
  const posts = useInfiniteQuery({
    queryKey: queryKeys.authorPosts(authorId),
    queryFn: ({ pageParam }) => listPosts({ kind: 'author', authorId }, pageParam, session?.user.id),
    initialPageParam: 0,
    getNextPageParam: (last, _pages, lastParam) => (last.length === POSTS_PAGE_SIZE ? lastParam + 1 : undefined),
  });
  const all = posts.data?.pages.flat() ?? [];
  const items = all.filter((post) => matches(post, filter));
  const { isLiked, toggleLike } = usePostLikes(all);

  if (!all.length) {
    return posts.isPending || posts.isError ? (
      <QueryState isPending={posts.isPending} error={posts.error} onRetry={() => posts.refetch()} label="posts" />
    ) : (
      <EmptyState title="No posts yet" description={emptyText} />
    );
  }

  if (!items.length && !posts.hasNextPage) {
    return <EmptyState title={filter === 'videos' ? 'No videos yet' : 'No photos yet'} />;
  }

  return (
    <View style={styles.list}>
      {items.map((post) => (
        <PostCard key={post.id} post={post} liked={isLiked(post.id)} onToggleLike={() => toggleLike(post.id)} inset={false} />
      ))}
      {posts.hasNextPage && (
        <Button
          title="Load more posts"
          variant="outline"
          loading={posts.isFetchingNextPage}
          onPress={() => posts.fetchNextPage()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.two,
  },
});
