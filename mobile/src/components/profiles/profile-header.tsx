import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarDays,
  Clock,
  Globe,
  GraduationCap,
  MapPin,
  Trophy,
  type LucideIcon,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GradientAvatar } from '@/components/brand/gradient-avatar';
import { ThemedText } from '@/components/themed-text';
import { contributorTypeLabel } from '@/constants/options';
import { BrandGradient, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { ProfileCard, UserProfile } from '@/types/models';

type ProfileLike = Pick<
  ProfileCard,
  | 'role'
  | 'display_name'
  | 'avatar_url'
  | 'bio'
  | 'province'
  | 'contributor_type'
  | 'organization_name'
  | 'website'
  | 'verified'
  | 'followers_count'
  | 'following_count'
> &
  Partial<Pick<UserProfile, 'grade'>> &
  Partial<Pick<ProfileCard, 'created_at' | 'achievements'>>;

/** How far the screen's content padding is bled out so the cover runs edge to edge. */
const BLEED = Spacing.four;
const COVER_HEIGHT = 150;
const AVATAR_SIZE = 128;
const RING = 5;

export function roleTitle(p: Pick<ProfileLike, 'role' | 'contributor_type'>) {
  if (p.role === 'contributor') return p.contributor_type === 'tutor' ? 'Tutor' : contributorTypeLabel(p.contributor_type);
  return { student: 'Student', parent: 'Parent', admin: 'Career Insight team' }[p.role];
}

function GlanceRow({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress?: () => void }) {
  const theme = useTheme();
  const body = (
    <View style={styles.glanceRow}>
      <Icon color={theme.text} size={22} strokeWidth={1.75} />
      <ThemedText type="default" themeColor={onPress ? 'primary' : 'text'} style={styles.shrink} numberOfLines={2}>
        {label}
      </ThemedText>
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="link" onPress={onPress}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

/** Cover, large avatar, centred name and counts, actions, a student's achievements and an "At a glance" list; shared by your own profile and other people's. */
export function ProfileHeader({ profile, actions }: { profile: ProfileLike; actions?: ReactNode }) {
  const theme = useTheme();
  const isOrg = Boolean(profile.organization_name) && profile.role === 'contributor';
  const name = isOrg ? profile.organization_name! : profile.display_name;
  const showsVerification = profile.role === 'contributor';
  const website = profile.website && /^https?:\/\//.test(profile.website) ? profile.website : null;
  const joined = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : null;

  return (
    <View>
      <LinearGradient colors={BrandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cover}>
        <View style={[styles.coverCircle, styles.coverCircleLarge]} />
        <View style={[styles.coverCircle, styles.coverCircleSmall]} />
      </LinearGradient>

      <View style={[styles.sheet, { backgroundColor: theme.background }]}>
        <View style={[styles.avatarRing, { backgroundColor: theme.background }]}>
          <GradientAvatar name={name} imageUrl={profile.avatar_url} size={AVATAR_SIZE} />
          {profile.verified && (
            <View style={[styles.verifiedDot, { backgroundColor: theme.background }]}>
              <BadgeCheck color={theme.background} fill={theme.primary} size={30} />
            </View>
          )}
        </View>

        <Text style={[styles.name, { color: theme.text }]}>{name}</Text>
        <ThemedText type="default" themeColor="textSecondary" style={styles.center}>
          {roleTitle(profile)}
          {showsVerification && !profile.verified ? ' · Awaiting approval' : ''}
        </ThemedText>

        <ThemedText type="smallBold" style={[styles.center, styles.counts]}>
          {profile.followers_count} {profile.followers_count === 1 ? 'follower' : 'followers'} · {profile.following_count}{' '}
          following
        </ThemedText>

        {profile.bio ? (
          <ThemedText type="default" style={styles.center}>
            {profile.bio}
          </ThemedText>
        ) : null}

        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </View>

      {profile.role === 'student' && profile.achievements?.length ? (
        <View style={styles.glance}>
          <ThemedText type="heading">Achievements</ThemedText>
          {profile.achievements.map((achievement) => (
            <View key={achievement} style={styles.glanceRow}>
              <Trophy color={theme.primary} size={22} strokeWidth={1.75} />
              <ThemedText type="default" style={styles.shrink}>
                {achievement}
              </ThemedText>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.glance}>
        <ThemedText type="heading">At a glance</ThemedText>
        {isOrg && <GlanceRow icon={Building2} label={`Run by ${profile.display_name}`} />}
        <GlanceRow icon={Briefcase} label={roleTitle(profile) ?? 'Member'} />
        {showsVerification && (
          <GlanceRow
            icon={profile.verified ? BadgeCheck : Clock}
            label={profile.verified ? 'Verified by Career Insight' : 'Not yet verified'}
          />
        )}
        {profile.grade ? <GlanceRow icon={GraduationCap} label={`Grade ${profile.grade}`} /> : null}
        {profile.province ? <GlanceRow icon={MapPin} label={profile.province} /> : null}
        {website ? (
          <GlanceRow
            icon={Globe}
            label={website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
            onPress={() => WebBrowser.openBrowserAsync(website)}
          />
        ) : null}
        {joined ? <GlanceRow icon={CalendarDays} label={`Joined ${joined}`} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    height: COVER_HEIGHT,
    marginHorizontal: -BLEED,
    marginTop: -BLEED,
    overflow: 'hidden',
  },
  coverCircle: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  coverCircleLarge: {
    width: 220,
    height: 220,
    top: -90,
    right: -50,
  },
  coverCircleSmall: {
    width: 120,
    height: 120,
    bottom: -50,
    left: 30,
  },
  sheet: {
    marginHorizontal: -BLEED,
    marginTop: -Spacing.five,
    paddingHorizontal: BLEED,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    alignItems: 'center',
    gap: Spacing.two,
  },
  avatarRing: {
    marginTop: -(AVATAR_SIZE / 2 + RING + Spacing.three),
    padding: RING,
    borderRadius: AVATAR_SIZE,
  },
  verifiedDot: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    borderRadius: 20,
    padding: 2,
  },
  name: {
    fontFamily: Fonts.display,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: Spacing.one,
  },
  center: {
    textAlign: 'center',
  },
  counts: {
    fontSize: 16,
    lineHeight: 22,
    marginVertical: Spacing.one,
  },
  actions: {
    alignSelf: 'stretch',
    marginTop: Spacing.two,
  },
  glance: {
    gap: Spacing.three,
    marginTop: Spacing.four,
  },
  glanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  shrink: {
    flexShrink: 1,
  },
});
