import { CONTRIBUTOR_TYPES } from './constants'

export const ROLE_OPTIONS = [
  { value: 'student', label: 'Student' },
  { value: 'parent', label: 'Parent' },
  { value: 'contributor', label: 'Contributor' },
  { value: 'tutor', label: 'Tutor' },
  { value: 'admin', label: 'Admin' },
]

/** Tutors are contributors with contributor_type 'tutor'; the UI treats them as their own role. */
export function roleValue(user) {
  return user.role === 'contributor' && user.contributor_type === 'tutor' ? 'tutor' : user.role
}

export function roleLabel(user) {
  if (user.role === 'contributor') {
    return user.contributor_type === 'tutor'
      ? 'Tutor'
      : `Contributor · ${CONTRIBUTOR_TYPES.find((t) => t.value === user.contributor_type)?.label ?? 'Organisation'}`
  }
  return ROLE_OPTIONS.find((r) => r.value === user.role)?.label ?? user.role
}

/** The profile columns to write when moving someone to `next`, plus the confirmation prompt. */
export function roleChange(user, next) {
  const label = ROLE_OPTIONS.find((r) => r.value === next)?.label
  const confirm =
    next === 'admin'
      ? `Make ${user.display_name} an ADMIN? Admins can publish opportunities, manage every user and see all analytics.`
      : `Change ${user.display_name} to ${label}?`
  const changes =
    next === 'tutor'
      ? { role: 'contributor', contributor_type: 'tutor' }
      : next === 'contributor'
        ? { role: 'contributor', contributor_type: user.contributor_type === 'tutor' ? 'professional' : (user.contributor_type ?? 'professional') }
        : { role: next, contributor_type: null, verified: false, can_host_live: false }
  const message = `${user.display_name} is now ${label === 'Admin' ? 'an' : 'a'} ${label}`
  return { confirm, changes, message }
}
