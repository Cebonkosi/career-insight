import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/format';
import { votePoll } from '@/services/posts';
import type { Post } from '@/types/models';

/**
 * A poll post's options. Before voting each option is a tappable row; after
 * voting every row shows its share of the votes and the viewer's pick is
 * ticked. Tapping another option changes the vote. Once an admin closes the
 * poll, everyone sees the results and voting stops.
 */
export function PostPoll({ post }: { post: Post }) {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const serverVote = post.my_vote?.[0]?.option_id ?? null;
  // The viewer's pick while a vote is on its way, so the bars move immediately.
  const [pending, setPending] = useState<string | null>(null);
  const myVote = pending ?? serverVote;

  const vote = useMutation({
    mutationFn: votePoll,
    onMutate: (optionId) => setPending(optionId),
    onError: (err) => {
      setPending(null);
      Alert.alert('Could not record your vote', errorMessage(err, 'Please try again.'));
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['posts'] });
      setPending(null);
    },
  });

  const options = [...(post.poll_options ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((option) => {
      // Adjust the server counts by the optimistic change, if any.
      let votes = option.votes_count;
      if (pending && pending !== serverVote) {
        if (option.id === pending) votes += 1;
        if (option.id === serverVote) votes -= 1;
      }
      return { ...option, votes };
    });
  if (!options.length) return null;

  const total = options.reduce((sum, o) => sum + o.votes, 0);
  const closed = Boolean(post.poll_closed_at);
  // A closed poll shows its results to everyone and takes no more votes.
  const voted = Boolean(myVote) || closed;

  return (
    <View style={styles.poll}>
      {options.map((option) => {
        const mine = option.id === myVote;
        const share = total ? Math.round((option.votes / total) * 100) : 0;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityLabel={voted ? `${option.label}, ${share} percent` : `Vote ${option.label}`}
            accessibilityState={{ selected: mine }}
            disabled={closed || vote.isPending || mine}
            onPress={() => vote.mutate(option.id)}
            style={[styles.option, { borderColor: mine ? theme.primary : theme.border, backgroundColor: theme.background }]}>
            {voted && <View style={[styles.bar, { width: `${share}%`, backgroundColor: theme.primarySoft }]} />}
            <View style={styles.row}>
              {mine && <CheckCircle2 color={theme.primary} size={18} />}
              <ThemedText type={mine ? 'smallBold' : 'small'} style={styles.label}>
                {option.label}
              </ThemedText>
              {voted && <ThemedText type="smallBold">{share}%</ThemedText>}
            </View>
          </Pressable>
        );
      })}
      <ThemedText type="caption" themeColor="textMuted">
        {total} {total === 1 ? 'vote' : 'votes'}
        {closed ? ' · Voting has closed' : myVote ? ' · Tap another option to change your vote' : ''}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  poll: {
    gap: Spacing.two,
  },
  option: {
    minHeight: 46,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: Radius.control,
    overflow: 'hidden',
  },
  bar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  label: {
    flex: 1,
  },
});
