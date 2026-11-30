import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AuthScreen } from '@/components/auth/auth-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { TextField } from '@/components/ui/text-field';
import {
  GENDERS,
  GRADES,
  PROVINCES,
  RACES,
  SIGN_UP_ROLES,
  subjectsForGrade,
  type SignUpChoice,
} from '@/constants/options';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { errorMessage } from '@/lib/format';
import { createProfile, type NewProfile } from '@/services/profile';
import type { Gender, Race } from '@/types/models';

const SUBTITLES: Record<SignUpChoice, string> = {
  student: 'A few details so we can show bursaries, careers and content that fit you.',
  parent: 'A few details so we can support you and your child.',
  contributor: 'How learners and parents can find and reach you.',
  tutor: 'How learners and parents can find and reach you.',
};

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

function YesNo({ label, value, onChange }: { label: string; value: boolean | null; onChange: (v: boolean) => void }) {
  return (
    <Group label={label}>
      <Chip label="Yes" outlined selected={value === true} onPress={() => onChange(true)} />
      <Chip label="No" outlined selected={value === false} onPress={() => onChange(false)} />
    </Group>
  );
}

/** Formats typed digits as DD/MM/YYYY. */
function formatDob(input: string) {
  const digits = input.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

/** DD/MM/YYYY → YYYY-MM-DD, or null if it isn't a real past date. */
function parseDob(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const [, dd, mm, yyyy] = match;
  const date = new Date(Date.UTC(+yyyy, +mm - 1, +dd));
  const valid =
    date.getUTCFullYear() === +yyyy && date.getUTCMonth() === +mm - 1 && date.getUTCDate() === +dd;
  if (!valid || +yyyy < 1900 || date.getTime() > Date.now()) return null;
  return `${yyyy}-${mm}-${dd}`;
}

const filled = (value: string) => value.trim().length > 0;
const optional = (value: string) => value.trim() || null;

/** Step 2 of onboarding: the questions for the role picked in step 1. */
export default function DetailsScreen() {
  const { role: roleParam } = useLocalSearchParams<{ role: string }>();
  const { session, refreshProfile } = useAuth();

  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState<string | null>(null);
  // Students
  const [gender, setGender] = useState<Gender | null>(null);
  const [race, setRace] = useState<Race | null>(null);
  const [grade, setGrade] = useState<number | null>(null);
  const [school, setSchool] = useState('');
  const [dob, setDob] = useState('');
  const [subjects, setSubjects] = useState<string[]>([]);
  const [knowsCareer, setKnowsCareer] = useState<boolean | null>(null);
  // Parents
  const [hasChild, setHasChild] = useState<boolean | null>(null);
  const [childGrades, setChildGrades] = useState<number[]>([]);
  // Contributors and tutors
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(session?.user.email ?? '');
  const [website, setWebsite] = useState('');
  const [bio, setBio] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const role = SIGN_UP_ROLES.find((r) => r.value === roleParam)?.value;
  if (!role) return <Redirect href="/onboarding" />;

  const isStudent = role === 'student';
  const isParent = role === 'parent';
  const isOrg = role === 'contributor' || role === 'tutor';
  const subjectOptions = subjectsForGrade(grade);
  const dateOfBirth = parseDob(dob);

  const canSubmit =
    filled(name) &&
    (isStudent
      ? gender && race && filled(school) && filled(city) && province && grade !== null && dateOfBirth && subjects.length > 0 && knowsCareer !== null
      : isParent
        ? filled(city) && province && hasChild !== null && (!hasChild || childGrades.length > 0)
        : filled(address) && filled(city) && province && filled(phone) && /\S+@\S+\.\S+/.test(email) && filled(bio));

  function toggle<T>(list: T[], item: T) {
    return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
  }

  function pickGrade(g: number) {
    setGrade(g);
    // Grade 8–9 and 10–12 have different subject lists; drop picks that no longer apply.
    const allowed = subjectsForGrade(g);
    setSubjects((current) => current.filter((s) => allowed.includes(s)));
  }

  async function handleFinish() {
    if (!session || !canSubmit) return;
    const base = { user_id: session.user.id, display_name: name.trim() };
    const profile: NewProfile = isStudent
      ? {
          ...base,
          role: 'student',
          contributor_type: null,
          gender,
          race,
          school: school.trim(),
          city: city.trim(),
          province,
          grade,
          date_of_birth: dateOfBirth,
          subjects,
          knows_career: knowsCareer,
        }
      : isParent
        ? {
            ...base,
            role: 'parent',
            contributor_type: null,
            city: city.trim(),
            province,
            has_child_in_school: hasChild,
            child_grades: hasChild ? childGrades.sort() : [],
          }
        : {
            ...base,
            // Tutors are contributors with the 'tutor' type; both await admin approval.
            role: 'contributor',
            contributor_type: role === 'tutor' ? 'tutor' : null,
            organization_name: role === 'contributor' ? name.trim() : null,
            address: address.trim(),
            city: city.trim(),
            province,
            phone: phone.trim(),
            email: email.trim(),
            website: optional(website),
            bio: bio.trim(),
          };

    setSubmitting(true);
    try {
      await createProfile(profile);
      // Once the profile exists the root layout's guard swaps to the home tabs.
      await refreshProfile();
    } catch (error) {
      Alert.alert('Could not save your details', errorMessage(error, 'Please try again.'));
      setSubmitting(false);
    }
  }

  const roleLabel = SIGN_UP_ROLES.find((r) => r.value === role)!.label;

  return (
    <AuthScreen title={`${roleLabel} details`} subtitle={SUBTITLES[role]}>
      <TextField
        label={role === 'contributor' ? 'Name (person or organisation)' : 'Name and surname'}
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
      />

      {isStudent && (
        <>
          <Group label="Gender">
            {GENDERS.map((g) => (
              <Chip key={g.value} label={g.label} outlined selected={gender === g.value} onPress={() => setGender(g.value)} />
            ))}
          </Group>
          <Group label="Race">
            {RACES.map((r) => (
              <Chip key={r.value} label={r.label} outlined selected={race === r.value} onPress={() => setRace(r.value)} />
            ))}
          </Group>
        </>
      )}

      {isStudent && (
        <TextField label="School" value={school} onChangeText={setSchool} autoCapitalize="words" />
      )}

      {(isStudent || isParent) && (
        <>
          <TextField label="City / town" value={city} onChangeText={setCity} autoCapitalize="words" />
          <Group label="Province">
            {PROVINCES.map((p) => (
              <Chip key={p} label={p} outlined selected={province === p} onPress={() => setProvince(p)} />
            ))}
          </Group>
        </>
      )}

      {isStudent && (
        <>
          <Group label="Grade">
            {GRADES.map((g) => (
              <Chip key={g} label={`Grade ${g}`} outlined selected={grade === g} onPress={() => pickGrade(g)} />
            ))}
          </Group>
          <TextField
            label="Date of birth"
            placeholder="DD/MM/YYYY"
            value={dob}
            onChangeText={(text) => setDob(formatDob(text))}
            keyboardType="number-pad"
            maxLength={10}
          />
          {dob.length === 10 && !dateOfBirth && (
            <ThemedText type="caption" themeColor="danger">
              Enter a real date as DD/MM/YYYY.
            </ThemedText>
          )}
          <Group label={`Subjects you're taking${subjects.length ? ` (${subjects.length})` : ''}`}>
            {subjectOptions.map((s) => (
              <Chip key={s} label={s} outlined selected={subjects.includes(s)} onPress={() => setSubjects(toggle(subjects, s))} />
            ))}
          </Group>
          <YesNo
            label="Do you know what career you want to follow after school?"
            value={knowsCareer}
            onChange={setKnowsCareer}
          />
        </>
      )}

      {isParent && (
        <>
          <YesNo label="Do you have a child in Grade 8–12?" value={hasChild} onChange={setHasChild} />
          {hasChild && (
            <Group label="Which grade? (pick all that apply)">
              {GRADES.map((g) => (
                <Chip
                  key={g}
                  label={`Grade ${g}`}
                  outlined
                  selected={childGrades.includes(g)}
                  onPress={() => setChildGrades(toggle(childGrades, g))}
                />
              ))}
            </Group>
          )}
        </>
      )}

      {isOrg && (
        <>
          <TextField
            label="Address"
            value={address}
            onChangeText={setAddress}
            autoComplete="street-address"
            textContentType="fullStreetAddress"
            multiline
          />
          <TextField label="City / town" value={city} onChangeText={setCity} autoCapitalize="words" />
          <Group label="Province">
            {PROVINCES.map((p) => (
              <Chip key={p} label={p} outlined selected={province === p} onPress={() => setProvince(p)} />
            ))}
          </Group>
          <TextField
            label="Contact number"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
          />
          <TextField
            label="Email address"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
          />
          <TextField
            label="Website link (optional)"
            value={website}
            onChangeText={setWebsite}
            keyboardType="url"
            autoCapitalize="none"
            placeholder="https://"
          />
          <TextField
            label="Brief description / bio"
            value={bio}
            onChangeText={setBio}
            multiline
            maxLength={500}
            style={styles.bio}
          />
          <ThemedText type="caption" themeColor="textSecondary">
            The Career Insight team reviews every {role} account. You can explore and post straight away; categories,
            live sessions and analytics unlock once you&apos;re approved.
          </ThemedText>
        </>
      )}

      <Button title="Finish" onPress={handleFinish} loading={submitting} disabled={!canSubmit} />
      <Button title="Back" variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  bio: {
    minHeight: 110,
    textAlignVertical: 'top',
  },
});
