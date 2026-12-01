import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

import { useAuth } from '@/hooks/use-auth';
import { errorMessage } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { listSavedPostIds, setPostSaved } from '@/services/posts';
import type { Post } from '@/types/models';

/** The user's bookmarked post ids plus an optimistic toggle; one query shared by every post card. */
export function useSavedPosts() {
  const { session } = useAuth();
  const userId = session!.user.id;
  const queryClient = useQueryClient();
  const key = queryKeys.savedPostIds(userId);

  const { data: savedIds = [] } = useQuery({ queryKey: key, queryFn: () => listSavedPostIds(userId) });

  const toggle = useMutation({
    mutationFn: ({ post, save }: { post: Pick<Post, 'id' | 'content'>; save: boolean }) => setPostSaved(userId, post, save),
    onMutate: async ({ post, save }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<string[]>(key) ?? [];
      queryClient.setQueryData<string[]>(key, (ids = []) =>
        save ? [...ids, post.id] : ids.filter((id) => id !== post.id),
      );
      return { previous };
    },
    onError: (err, _vars, context) => {
      queryClient.setQueryData(key, context?.previous);
      Alert.alert('Could not update saved posts', errorMessage(err, 'Please try again.'));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  return {
    isSaved: (postId: string) => savedIds.includes(postId),
    toggleSaved: (post: Pick<Post, 'id' | 'content'>) => toggle.mutate({ post, save: !savedIds.includes(post.id) }),
  };
}
