import type { ContributorType, Gender, OpportunityType, PostType, Race } from '@/types/models';

export const OPPORTUNITY_TYPES: { value: OpportunityType; label: string; plural: string }[] = [
  { value: 'scholarship', label: 'Scholarship', plural: 'Scholarships' },
  { value: 'bursary', label: 'Bursary', plural: 'Bursaries' },
  { value: 'internship', label: 'Internship', plural: 'Internships' },
  // The schema spells this value with a double "n"; keep it in sync with the DB.
  { value: 'learnnership', label: 'Learnership', plural: 'Learnerships' },
  { value: 'open_day', label: 'Open Day', plural: 'Open days' },
  { value: 'workshop', label: 'Workshop', plural: 'Workshops' },
  { value: 'competition', label: 'Competition', plural: 'Competitions' },
  { value: 'mentorship', label: 'Mentorship', plural: 'Mentorships' },
  { value: 'volunteer', label: 'Volunteer', plural: 'Volunteering' },
];

export function opportunityTypeLabel(type: OpportunityType | null) {
  return OPPORTUNITY_TYPES.find((t) => t.value === type)?.label ?? 'Opportunity';
}

// Admins are created by another admin, not through sign-up. A tutor is stored
// as a contributor with contributor_type 'tutor' (UAT AUTH-004).
export type SignUpChoice = 'student' | 'parent' | 'contributor' | 'tutor';

export const SIGN_UP_ROLES: { value: SignUpChoice; label: string; hint: string }[] = [
  { value: 'student', label: 'Student', hint: 'Grade 8–12 learner' },
  { value: 'parent', label: 'Parent', hint: 'Supporting a learner' },
  { value: 'contributor', label: 'Contributor', hint: 'Institution, company or professional · needs approval' },
  { value: 'tutor', label: 'Tutor', hint: 'Educational content creator · needs approval' },
];

export const POST_TYPES: { value: PostType; label: string }[] = [
  { value: 'article', label: 'Article' },
  { value: 'tip', label: 'Tip' },
  { value: 'story', label: 'Story' },
  { value: 'announcement', label: 'Announcement' },
  { value: 'question', label: 'Question' },
  { value: 'poll', label: 'Poll' },
];

export function postTypeLabel(type: PostType | null) {
  return POST_TYPES.find((t) => t.value === type)?.label ?? 'Community';
}

export function contributorTypeLabel(type: ContributorType | null) {
  return CONTRIBUTOR_TYPES.find((t) => t.value === type)?.label ?? 'Contributor';
}

/** Organisation types a contributor can pick (tutors are chosen as their own role). */
export const CONTRIBUTOR_TYPES: { value: ContributorType; label: string }[] = [
  { value: 'university', label: 'University' },
  { value: 'college', label: 'College' },
  { value: 'company', label: 'Company' },
  { value: 'ngo', label: 'NGO' },
  { value: 'government', label: 'Government' },
  { value: 'professional', label: 'Professional' },
  { value: 'tutor', label: 'Tutor' },
];

export const PROVINCES = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
  'Western Cape',
];

export const GRADES = [8, 9, 10, 11, 12];

export const GENDERS: { value: Gender; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

export const RACES: { value: Race; label: string }[] = [
  { value: 'black_african', label: 'Black African' },
  { value: 'coloured', label: 'Coloured' },
  { value: 'indian_asian', label: 'Indian / Asian' },
  { value: 'white', label: 'White' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

const LANGUAGES = [
  'English',
  'Afrikaans',
  'isiZulu',
  'isiXhosa',
  'isiNdebele',
  'Sepedi',
  'Sesotho',
  'Setswana',
  'siSwati',
  'Tshivenda',
  'Xitsonga',
];

/** CAPS subjects for the Senior Phase (Grades 8–9). */
const SENIOR_PHASE_SUBJECTS = [
  ...LANGUAGES,
  'Mathematics',
  'Natural Sciences',
  'Social Sciences',
  'Economic and Management Sciences',
  'Technology',
  'Creative Arts',
  'Life Orientation',
];

/** CAPS subjects for the FET Phase (Grades 10–12). */
const FET_SUBJECTS = [
  ...LANGUAGES,
  'Mathematics',
  'Mathematical Literacy',
  'Technical Mathematics',
  'Physical Sciences',
  'Life Sciences',
  'Technical Sciences',
  'Agricultural Sciences',
  'Accounting',
  'Business Studies',
  'Economics',
  'Geography',
  'History',
  'Life Orientation',
  'Computer Applications Technology',
  'Information Technology',
  'Engineering Graphics and Design',
  'Consumer Studies',
  'Hospitality Studies',
  'Tourism',
  'Dramatic Arts',
  'Visual Arts',
  'Music',
  'Design',
  'Religion Studies',
];

export function subjectsForGrade(grade: number | null) {
  return grade !== null && grade <= 9 ? SENIOR_PHASE_SUBJECTS : FET_SUBJECTS;
}
