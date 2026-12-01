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
]

export const NSC_SUBJECTS = [
  'Mathematics',
  'Mathematical Literacy',
  'Physical Sciences',
  'Life Sciences',
  'Accounting',
  'Business Studies',
  'Economics',
  'Geography',
  'History',
  'English Home Language',
  'Afrikaans',
  'isiZulu',
  'Information Technology',
  'Computer Applications Technology',
  'Life Orientation',
  'Agricultural Sciences',
  'Consumer Studies',
  'Tourism',
  'Visual Arts',
  'Dramatic Arts',
  'Music',
]

export const CAREER_CATEGORIES = [
  { value: 'science_technology', label: 'Science & Technology' },
  { value: 'healthcare', label: 'Healthcare' },
  { value: 'business_finance', label: 'Business & Finance' },
  { value: 'arts_creative', label: 'Arts & Creative' },
  { value: 'engineering', label: 'Engineering' },
  { value: 'education', label: 'Education' },
  { value: 'law_government', label: 'Law & Government' },
  { value: 'agriculture_environment', label: 'Agriculture & Environment' },
  { value: 'trades_services', label: 'Trades & Services' },
  { value: 'media_communication', label: 'Media & Communication' },
]

export const DEMAND_LEVELS = [
  { value: 'high', label: 'High demand' },
  { value: 'medium', label: 'Medium demand' },
  { value: 'low', label: 'Low demand' },
]

export function careerCategoryLabel(value) {
  return CAREER_CATEGORIES.find((c) => c.value === value)?.label ?? value ?? 'Uncategorised'
}

export const CONTRIBUTOR_TYPES = [
  { value: 'university', label: 'University' },
  { value: 'college', label: 'College' },
  { value: 'company', label: 'Company' },
  { value: 'ngo', label: 'NGO' },
  { value: 'government', label: 'Government' },
  { value: 'professional', label: 'Professional' },
  { value: 'tutor', label: 'Tutor' },
]

export const OPPORTUNITY_TYPES = [
  { value: 'scholarship', label: 'Scholarship', color: 'bg-primary/10 text-primary' },
  { value: 'bursary', label: 'Bursary', color: 'bg-accent/10 text-accent' },
  { value: 'internship', label: 'Internship', color: 'bg-blue-100 text-blue-700' },
  { value: 'learnnership', label: 'Learnership', color: 'bg-amber-100 text-amber-700' },
  { value: 'open_day', label: 'Open Day', color: 'bg-pink-100 text-pink-700' },
  { value: 'workshop', label: 'Workshop', color: 'bg-purple-100 text-purple-700' },
  { value: 'competition', label: 'Competition', color: 'bg-red-100 text-red-700' },
  { value: 'mentorship', label: 'Mentorship', color: 'bg-teal-100 text-teal-700' },
  { value: 'volunteer', label: 'Volunteer', color: 'bg-green-100 text-green-700' },
]

export const GRADES = [8, 9, 10, 11, 12]

export const GENDER_LABELS = {
  female: 'Female',
  male: 'Male',
  other: 'Other',
  prefer_not_to_say: 'Prefer not to say',
}

export const RACE_LABELS = {
  black_african: 'Black African',
  coloured: 'Coloured',
  indian_asian: 'Indian / Asian',
  white: 'White',
  other: 'Other',
  prefer_not_to_say: 'Prefer not to say',
}

export const PLATFORM_LABELS = {
  ios: 'iPhone',
  android: 'Android',
  web: 'Web app',
  'admin-web': 'Admin panel',
}

/** "Grade 11 · Female" for students, "Child in Grade 9, 12" for parents. */
export function learnerSummary(person) {
  if (person.role === 'student') {
    return [person.grade && `Grade ${person.grade}`, GENDER_LABELS[person.gender]].filter(Boolean).join(' · ')
  }
  if (person.role === 'parent' && person.child_grades?.length) {
    return `Child in Grade ${person.child_grades.join(', ')}`
  }
  return ''
}

/** School for students, organisation for contributors; then town and province. */
export function whereFrom(person) {
  return {
    place: person.role === 'student' ? person.school : person.organization_name,
    area: [person.city, person.province].filter(Boolean).join(', '),
  }
}
