import { Plus, Trophy, X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Limits match the check in migration 0014.
export const MAX_ACHIEVEMENTS = 10;
const MAX_ACHIEVEMENT_LENGTH = 80;

/** The list with the typed text added, ignoring blanks, repeats and anything past the limit. */
export function withAchievement(items: string[], draft: string) {
  const next = draft.trim();
  const repeat = items.some((item) => item.toLowerCase() === next.toLowerCase());
  return !next || repeat || items.length >= MAX_ACHIEVEMENTS ? items : [...items, next];
}

type AchievementsEditorProps = {
  items: string[];
  onChange: (items: string[]) => void;
  /** Text typed but not added yet; held by the form so saving can include it. */
  draft: string;
  onDraftChange: (draft: string) => void;
};

export function AchievementsEditor({ items, onChange, draft, onDraftChange }: AchievementsEditorProps) {
  const theme = useTheme();

  function add() {
    onChange(withAchievement(items, draft));
    onDraftChange('');
  }

  return (
    <View style={styles.group}>
      {items.map((item) => (
        <View key={item} style={[styles.item, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <Trophy color={theme.primary} size={18} />
          <ThemedText type="default" style={styles.flex}>
            {item}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${item}`}
            hitSlop={12}
            onPress={() => onChange(items.filter((other) => other !== item))}>
            <X color={theme.textSecondary} size={18} />
          </Pressable>
        </View>
      ))}
      {items.length < MAX_ACHIEVEMENTS && (
        <>
          <TextField
            label="Add an achievement"
            value={draft}
            onChangeText={onDraftChange}
            onSubmitEditing={add}
            submitBehavior="submit"
            returnKeyType="done"
            maxLength={MAX_ACHIEVEMENT_LENGTH}
            placeholder="e.g. Prefect, Toastmasters"
          />
          <Button title="Add achievement" variant="outline" icon={Plus} onPress={add} disabled={!draft.trim()} />
        </>
      )}
      <ThemedText type="caption" themeColor="textMuted">
        {items.length}/{MAX_ACHIEVEMENTS} · Anyone signed in to Career Insight can see these on your profile.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.two,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
