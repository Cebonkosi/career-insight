import { Image } from 'expo-image';
import { router } from 'expo-router';
import { BadgeCheck, Bookmark, Heart, MessageCircle, Plus, Send } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { GradientAvatar } from '@/components/brand/gradient-avatar';
import { PostPoll } from '@/components/posts/post-poll';
import { PostVideo } from '@/components/posts/post-video';
import { ThemedText } from '@/components/themed-text';
import { Tag } from '@/components/ui/chip';
import { postTypeLabel } from '@/constants/options';
import { Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useFollowing } from '@/hooks/use-following';
import { useSavedPosts } from '@/hooks/use-saved-posts';
import { useTheme } from '@/hooks/use-theme';
import { timeAgo } from '@/lib/format';
import { sharePost } from '@/lib/share-post';
import { isPostVideoUrl, postVideoPoster } from '@/services/storage';
import type { Post } from '@/types/models';

type PostCardProps = {
  post: Post;
  liked: boolean;
  onToggleLike: () => void;
  /** Skip the "open detail" press and the feed divider, e.g. on the detail screen itself. */
  standalone?: boolean;
  /**
   * Add the screen's side padding inside the post, for edge-to-edge lists like
   * the Home feed. Turn off when the parent already pads its content.
   */
  inset?: boolean;
};

export function roleLabel(role: Post['author_role']) {
  return { student: 'Student', parent: 'Parent', contributor: 'Contributor', admin: 'Career Insight team' }[role ?? 'student'];
}

/**
 * A feed post laid out flat, edge to edge, with a divider between posts rather
 * than a boxed card: author, text, optional image, then like / comment / share
 * on the left and save on the right.
 */
export function PostCard({ post, liked, onToggleLike, standalone, inset = true }: PostCardProps) {
  const theme = useTheme();
  const { isSaved, toggleSaved } = useSavedPosts();
  const saved = isSaved(post.id);
  const { session } = useAuth();
  const { isFollowing, toggleFollow } = useFollowing();
  // The "+" follows the author in one tap; once followed it goes away (unfollow lives on their profile).
  const canFollow = post.author_id !== session?.user.id && !isFollowing(post.author_id);
  const verifiedAuthor = post.author_role === 'contributor' || post.author_role === 'admin';
  const image = post.media_urls?.[0];

  const body = (
    <>
      <View style={styles.authorRow}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open ${post.author_name ?? 'member'}'s profile`}
          onPress={() => router.push({ pathname: '/profile/[userId]', params: { userId: post.author_id } })}
          style={styles.author}>
          <View>
            <GradientAvatar name={post.author_name ?? 'Member'} imageUrl={post.author_avatar} size={48} />
            {canFollow && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Follow ${post.author_name ?? 'member'}`}
                hitSlop={8}
                onPress={() => toggleFollow(post.author_id)}
                style={[styles.follow, { backgroundColor: theme.primary, borderColor: theme.background }]}>
                <Plus color="#fff" size={12} strokeWidth={3} />
              </Pressable>
            )}
          </View>
          <View style={styles.flex}>
            <View style={styles.nameRow}>
              <ThemedText type="smallBold" numberOfLines={1} style={styles.shrink}>
                {post.author_name ?? 'Member'}
              </ThemedText>
              {verifiedAuthor && <BadgeCheck color={theme.background} fill={theme.accent} size={17} />}
            </View>
            <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
              {roleLabel(post.author_role)}
              {post.post_type ? ` · ${postTypeLabel(post.post_type)}` : ''}
            </ThemedText>
            <ThemedText type="caption" themeColor="textMuted">
              {timeAgo(post.created_at)}
            </ThemedText>
          </View>
        </Pressable>
        {post.status === 'flagged' && <Tag label="Under review" tone="warning" />}
      </View>

      <ThemedText type="default" numberOfLines={standalone ? undefined : 6}>
        {post.content}
      </ThemedText>

      {post.post_type === 'poll' && <PostPoll post={post} />}

      {image &&
        (isPostVideoUrl(image) ? (
          <PostVideo uri={image} poster={postVideoPoster(post.media_urls)} />
        ) : (
          <Image source={image} style={styles.image} contentFit="cover" transition={150} accessibilityLabel="Post image" />
        ))}

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={liked ? 'Unlike post' : 'Like post'}
          accessibilityState={{ selected: liked }}
          hitSlop={10}
          onPress={onToggleLike}
          style={styles.action}>
          <Heart color={liked ? theme.danger : theme.text} fill={liked ? theme.danger : 'transparent'} size={24} strokeWidth={1.75} />
          {post.likes_count > 0 && <ThemedText type="small">{post.likes_count}</ThemedText>}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${post.comments_count} comments`}
          hitSlop={10}
          disabled={standalone}
          onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
          style={styles.action}>
          <MessageCircle color={theme.text} size={24} strokeWidth={1.75} />
          {post.comments_count > 0 && <ThemedText type="small">{post.comments_count}</ThemedText>}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share post"
          hitSlop={10}
          onPress={() => sharePost(post)}
          style={styles.action}>
          <Send color={theme.text} size={23} strokeWidth={1.75} />
        </Pressable>

        <View style={styles.flex} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from saved posts' : 'Save post'}
          accessibilityState={{ selected: saved }}
          hitSlop={10}
          onPress={() => toggleSaved(post)}
          style={styles.action}>
          <Bookmark color={saved ? theme.primary : theme.text} fill={saved ? theme.primary : 'transparent'} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>
    </>
  );

  const surface = [
    styles.post,
    inset && styles.inset,
    !standalone && { borderBottomColor: theme.backgroundSelected, borderBottomWidth: 6 },
    { backgroundColor: theme.background },
  ];

  if (standalone) return <View style={surface}>{body}</View>;

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
      style={({ pressed }) => [...surface, pressed && { backgroundColor: theme.backgroundSelected }]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  post: {
    gap: Spacing.three - 2,
    paddingVertical: Spacing.three + 2,
  },
  inset: {
    paddingHorizontal: Spacing.four,
  },
  flex: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  author: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three - 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  follow: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radius.control,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    minHeight: 36,
  },
});
