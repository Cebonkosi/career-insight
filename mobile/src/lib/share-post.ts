import * as Linking from 'expo-linking';
import { Alert, Share } from 'react-native';

import { errorMessage } from '@/lib/format';
import type { Post } from '@/types/models';

/** Opens the system share sheet with a short excerpt and a link that opens the post in the app. */
export async function sharePost(post: Pick<Post, 'id' | 'content' | 'author_name'>) {
  const url = Linking.createURL(`/post/${post.id}`);
  const excerpt = post.content.length > 200 ? `${post.content.slice(0, 200).trimEnd()}…` : post.content;
  const author = post.author_name ?? 'Someone';
  try {
    await Share.share({
      title: `${author} on Career Insight`,
      message: `${author} on Career Insight:\n\n"${excerpt}"\n\n${url}`,
      url,
    });
  } catch (err) {
    Alert.alert('Could not share post', errorMessage(err, 'Please try again.'));
  }
}
