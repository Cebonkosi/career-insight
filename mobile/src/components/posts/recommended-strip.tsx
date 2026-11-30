import { ScrollView, StyleSheet, View } from 'react-native';

import { ProfileTile } from '@/components/profiles/profile-tile';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { ProfileCard } from '@/types/models';

export type RecommendationKind = 'institutions' | 'tutors' | 'people';

export type RecommendationGroup = {
  kind: RecommendationKind;
  title: string;
  subtitle: string;
  cards: ProfileCard[];
};

const INSTITUTION_TYPES = new Set(['university', 'college', 'company', 'ngo', 'government']);

/**
 * Splits recommendation candidates into the rows shown between feed posts,
 * leaving out anyone the viewer already follows. Empty rows are dropped.
 */
export function groupRecommendations(cards: ProfileCard[], followingIds: string[]): RecommendationGroup[] {
  const following = new Set(followingIds);
  const fresh = cards.filter((card) => !following.has(card.user_id));
  const groups: RecommendationGroup[] = [
    {
      kind: 'institutions',
      title: 'Recommended institutions',
      subtitle: 'Universities, colleges and organisations sharing opportunities',
      cards: fresh.filter((c) => c.role === 'contributor' && INSTITUTION_TYPES.has(c.contributor_type ?? '')),
    },
    {
      kind: 'tutors',
      title: 'Tutors you might like',
      subtitle: 'Get help with your subjects',
      cards: fresh.filter((c) => c.role === 'contributor' && c.contributor_type === 'tutor'),
    },
    {
      kind: 'people',
      title: 'People you may know',
      subtitle: 'Learners, parents and professionals on Career Insight',
      cards: fresh.filter(
        (c) => c.role === 'student' || c.role === 'parent' || (c.role === 'contributor' && c.contributor_type === 'professional'),
      ),
    },
  ];
  return groups.filter((g) => g.cards.length > 0).map((g) => ({ ...g, cards: g.cards.slice(0, 10) }));
}

/** A horizontal row of recommended profiles, placed between posts in the feed. */
export function RecommendedStrip({ group }: { group: RecommendationGroup }) {
  const theme = useTheme();
  return (
    <View style={[styles.strip, { borderBottomColor: theme.backgroundSelected }]}>
      <View style={styles.header}>
        <ThemedText type="eyebrow" themeColor="primary">
          Recommended
        </ThemedText>
        <ThemedText type="cardTitle">{group.title}</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {group.subtitle}
        </ThemedText>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {group.cards.map((card) => (
          <ProfileTile key={card.user_id} card={card} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    gap: Spacing.three - 4,
    paddingVertical: Spacing.three + 2,
    borderBottomWidth: 6,
  },
  header: {
    gap: Spacing.half,
    paddingHorizontal: Spacing.four,
  },
  row: {
    gap: Spacing.three - 4,
    paddingHorizontal: Spacing.four,
  },
});
