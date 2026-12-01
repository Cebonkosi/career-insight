import { supabase } from './supabaseClient'

const DAY_MS = 24 * 60 * 60 * 1000

function daysAgo(days) {
  return new Date(Date.now() - days * DAY_MS).toISOString()
}

async function count(query) {
  const { count: total, error } = await query
  if (error) throw error
  return total ?? 0
}

function profileCount(role, extra = (q) => q) {
  return count(extra(supabase.from('user_profiles').select('id', { count: 'exact', head: true }).eq('role', role)))
}

/** Percentage change, or null when there is no baseline to compare against. */
function growth(current, previous) {
  if (!previous) return null
  return ((current - previous) / previous) * 100
}

function downloadEvents(from, to) {
  let query = supabase
    .from('opportunity_events')
    .select('id', { count: 'exact', head: true })
    .eq('event_type', 'download')
    .gte('created_at', from)
  if (to) query = query.lt('created_at', to)
  return count(query)
}

// Strip characters that would break PostgREST's or() filter syntax.
function searchTerm(search) {
  return (search ?? '').trim().replace(/[,()%*"]/g, ' ')
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

/** Headline numbers for the four stat cards on the Admin overview. */
export async function fetchOverviewStats() {
  const monthAgo = daysAgo(30)
  const twoMonthsAgo = daysAgo(60)

  const [
    learners,
    learnersMonthAgo,
    parents,
    parentsMonthAgo,
    verifiedContributors,
    awaitingVerification,
    downloads30,
    downloadsPrev30,
  ] = await Promise.all([
    profileCount('student'),
    profileCount('student', (q) => q.lt('created_at', monthAgo)),
    profileCount('parent'),
    profileCount('parent', (q) => q.lt('created_at', monthAgo)),
    profileCount('contributor', (q) => q.eq('verified', true)),
    profileCount('contributor', (q) => q.eq('verified', false)),
    downloadEvents(monthAgo),
    downloadEvents(twoMonthsAgo, monthAgo),
  ])

  return {
    learners: { value: learners, growth: growth(learners, learnersMonthAgo) },
    parents: { value: parents, growth: growth(parents, parentsMonthAgo) },
    contributors: { value: verifiedContributors, awaiting: awaitingVerification },
    downloads: { value: downloads30, growth: growth(downloads30, downloadsPrev30) },
  }
}

export async function fetchDraftOpportunities(limit = 3) {
  const { data, error, count: total } = await supabase
    .from('opportunities')
    .select('*', { count: 'exact' })
    .eq('status', 'draft')
    .order('updated_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return { rows: data, total: total ?? 0 }
}

export async function fetchUnverifiedContributors(limit = 3) {
  const { data, error, count: total } = await supabase
    .from('user_profiles')
    .select('*', { count: 'exact' })
    .eq('role', 'contributor')
    .eq('verified', false)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  // "New" for sign-ups in the last week, otherwise the request needs a follow-up.
  const weekAgo = Date.now() - 7 * DAY_MS
  const rows = data.map((row) => ({ ...row, isNew: new Date(row.created_at).getTime() > weekAgo }))
  return { rows, total: total ?? 0 }
}

/** [{ weekStart: '2026-10-12', downloads: 1154 }, …], oldest first. */
export async function fetchWeeklyDownloads(weeks = 8) {
  const { data, error } = await supabase.rpc('admin_weekly_downloads', { p_weeks: weeks })
  if (error) throw error
  return data.map((row) => ({ weekStart: row.week_start, downloads: Number(row.downloads) }))
}

export async function fetchTopForms(limit = 3) {
  const { data, error } = await supabase
    .from('opportunities')
    .select('id, title, contributor_name, downloads_count')
    .not('form_url', 'is', null)
    .order('downloads_count', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}

// ---------------------------------------------------------------------------
// Opportunities (admin-only lifecycle: draft → active → closed)
// ---------------------------------------------------------------------------

export const OPPORTUNITY_TABS = [
  { value: 'active', label: 'Published' },
  { value: 'draft', label: 'Drafts' },
  { value: 'closed', label: 'Archived' },
  { value: '', label: 'All' },
]

export async function fetchOpportunityStatusCounts() {
  const base = () => supabase.from('opportunities').select('id', { count: 'exact', head: true })
  const [all, active, draft, closed] = await Promise.all([
    count(base()),
    count(base().eq('status', 'active')),
    count(base().eq('status', 'draft')),
    count(base().eq('status', 'closed')),
  ])
  return { '': all, active, draft, closed }
}

export const OPPORTUNITY_PAGE_SIZE = 8

function opportunityQuery({ status, search, type }, options) {
  let query = supabase.from('opportunities').select('*', options)
  if (status) query = query.eq('status', status)
  if (type) query = query.eq('type', type)
  const term = searchTerm(search)
  if (term) query = query.or(`title.ilike.%${term}%,contributor_name.ilike.%${term}%`)
  return query.order('updated_at', { ascending: false })
}

export async function fetchOpportunities({ page, ...filters }) {
  const from = page * OPPORTUNITY_PAGE_SIZE
  const { data, error, count: total } = await opportunityQuery(filters, { count: 'exact' }).range(
    from,
    from + OPPORTUNITY_PAGE_SIZE - 1
  )
  if (error) throw error
  return { rows: data, total: total ?? 0 }
}

/** Every row matching the filters (up to 1000), for the CSV export. */
export async function fetchOpportunitiesForExport(filters) {
  const { data, error } = await opportunityQuery(filters).limit(1000)
  if (error) throw error
  return data
}

export async function fetchOpportunity(id) {
  const { data, error } = await supabase.from('opportunities').select('*').eq('id', id).single()
  if (error) throw error
  return data
}

/** Insert or update. `status` decides draft vs published. */
export async function saveOpportunity(id, fields) {
  const payload = { ...fields, updated_at: new Date().toISOString() }
  const query = id
    ? supabase.from('opportunities').update(payload).eq('id', id)
    : supabase.from('opportunities').insert(payload)
  const { data, error } = await query.select().single()
  if (error) throw error
  return data
}

export async function setOpportunityStatus(id, status) {
  return saveOpportunity(id, { status })
}

/** Verified contributor organisations an opportunity can be linked to (drives their analytics). */
export async function fetchProviderOptions() {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('user_id, display_name, organization_name, organization_logo, contributor_type, verified')
    .eq('role', 'contributor')
    .order('organization_name', { ascending: true })
  if (error) throw error
  return data
}

// ---------------------------------------------------------------------------
// Files (limits match the storage buckets in migration 0004)
// ---------------------------------------------------------------------------

export const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const COVER_MAX_BYTES = 5 * 1024 * 1024
export const FORM_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]
export const FORM_MAX_BYTES = 10 * 1024 * 1024

/** Returns a user-facing problem with the file, or null when it's acceptable (OPP-008). */
export function fileProblem(file, kind) {
  const types = kind === 'cover' ? COVER_TYPES : FORM_TYPES
  const max = kind === 'cover' ? COVER_MAX_BYTES : FORM_MAX_BYTES
  if (!types.includes(file.type)) {
    return kind === 'cover' ? 'Cover images must be JPG, PNG or WebP.' : 'Forms must be PDF or Word (.doc/.docx).'
  }
  if (file.size > max) return `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is ${max / 1024 / 1024} MB.`
  return null
}

function safeName(name) {
  return name.replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(-80)
}

async function upload(bucket, folder, file) {
  // A fresh path per upload, so learners never get a cached stale file (OPP-006).
  const path = `${folder}/${Date.now()}-${safeName(file.name)}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

export function uploadCover(file) {
  return upload('public-media', 'opportunity-covers', file)
}

export function uploadForm(file) {
  return upload('forms', 'application-forms', file)
}

export function uploadCareerImage(file) {
  return upload('public-media', 'career-images', file)
}

// ---------------------------------------------------------------------------
// Careers (admin-managed library learners browse)
// ---------------------------------------------------------------------------

export const CAREER_TABS = [
  { value: '', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Drafts' },
  { value: 'featured', label: 'Featured' },
]

export const CAREER_PAGE_SIZE = 10

export async function fetchCareerStatusCounts() {
  const base = () => supabase.from('careers').select('id', { count: 'exact', head: true })
  const [all, published, draft, featured] = await Promise.all([
    count(base()),
    count(base().eq('status', 'published')),
    count(base().eq('status', 'draft')),
    count(base().eq('featured', true)),
  ])
  return { '': all, published, draft, featured }
}

function careerQuery({ status, search, category, demand }, options) {
  let query = supabase.from('careers').select('*', options)
  if (status === 'featured') query = query.eq('featured', true)
  else if (status) query = query.eq('status', status)
  if (category) query = query.eq('category', category)
  if (demand) query = query.eq('demand_level', demand)
  const term = searchTerm(search)
  if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`)
  return query.order('updated_at', { ascending: false })
}

export async function fetchCareers({ page, ...filters }) {
  const from = page * CAREER_PAGE_SIZE
  const { data, error, count: total } = await careerQuery(filters, { count: 'exact' }).range(from, from + CAREER_PAGE_SIZE - 1)
  if (error) throw error
  return { rows: data, total: total ?? 0 }
}

export async function fetchCareersForExport(filters) {
  const { data, error } = await careerQuery(filters).limit(1000)
  if (error) throw error
  return data
}

export async function fetchCareer(id) {
  const { data, error } = await supabase.from('careers').select('*').eq('id', id).single()
  if (error) throw error
  return data
}

/** Every career's id and title, for the "related careers" picker and for labelling links. */
export async function fetchCareerOptions() {
  const { data, error } = await supabase.from('careers').select('id, title, status').order('title', { ascending: true })
  if (error) throw error
  return data
}

export function slugify(text) {
  return (text ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

/** Insert or update a career. A duplicate slug comes back as a readable error. */
export async function saveCareer(id, fields) {
  const query = id ? supabase.from('careers').update(fields).eq('id', id) : supabase.from('careers').insert(fields)
  const { data, error } = await query.select().single()
  if (error) {
    if (error.code === '23505') throw new Error('Another career already uses that URL slug. Choose a different one.')
    throw error
  }
  return data
}

export async function deleteCareer(id) {
  const { error } = await supabase.from('careers').delete().eq('id', id)
  if (error) throw error
}

/** A copy saved as a draft, so admins can start a similar career quickly. */
export async function duplicateCareer(career) {
  const { id: _id, created_at: _c, updated_at: _u, ...rest } = career
  return saveCareer(null, {
    ...rest,
    title: `${career.title} (copy)`,
    slug: career.slug ? `${career.slug}-copy-${Date.now().toString(36)}` : null,
    status: 'draft',
    featured: false,
  })
}

// ---------------------------------------------------------------------------
// Polls (posts of type 'poll' with post_poll_options; writes go through admin RPCs)
// ---------------------------------------------------------------------------

export const POLL_TABS = [
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'hidden', label: 'Hidden' },
  { value: '', label: 'All' },
]

export const POLL_PAGE_SIZE = 10
export const MIN_POLL_OPTIONS = 2
export const MAX_POLL_OPTIONS = 4
export const MAX_POLL_OPTION_LENGTH = 80

const POLL_SELECT = '*, poll_options:post_poll_options(id, position, label, votes_count)'

function pollQuery({ status, search }, select = POLL_SELECT, options) {
  let query = supabase.from('posts').select(select, options).eq('post_type', 'poll')
  if (status === 'open') query = query.eq('status', 'published').is('poll_closed_at', null)
  else if (status === 'closed') query = query.eq('status', 'published').not('poll_closed_at', 'is', null)
  else if (status === 'hidden') query = query.in('status', ['removed', 'flagged', 'draft'])
  const term = searchTerm(search)
  if (term) query = query.or(`content.ilike.%${term}%,author_name.ilike.%${term}%`)
  return query.order('created_at', { ascending: false })
}

function withSortedOptions(poll) {
  const poll_options = [...(poll.poll_options ?? [])].sort((a, b) => a.position - b.position)
  return { ...poll, poll_options, total_votes: poll_options.reduce((sum, o) => sum + o.votes_count, 0) }
}

export async function fetchPollCounts() {
  const base = () => supabase.from('posts').select('id', { count: 'exact', head: true }).eq('post_type', 'poll')
  const [all, open, closed, hidden] = await Promise.all([
    count(base()),
    count(base().eq('status', 'published').is('poll_closed_at', null)),
    count(base().eq('status', 'published').not('poll_closed_at', 'is', null)),
    count(base().in('status', ['removed', 'flagged', 'draft'])),
  ])
  return { '': all, open, closed, hidden }
}

export async function fetchPolls({ page, ...filters }) {
  const from = page * POLL_PAGE_SIZE
  const { data, error, count: total } = await pollQuery(filters, POLL_SELECT, { count: 'exact' }).range(from, from + POLL_PAGE_SIZE - 1)
  if (error) throw error
  return { rows: data.map(withSortedOptions), total: total ?? 0 }
}

export async function fetchPollsForExport(filters) {
  const { data, error } = await pollQuery(filters).limit(1000)
  if (error) throw error
  return data.map(withSortedOptions)
}

/** Create (id null) or edit a poll. `options` is [{ id?, label }] in display order. */
export async function savePoll(id, question, options) {
  const { data, error } = await supabase.rpc('admin_save_poll', {
    p_post_id: id ?? null,
    p_question: question,
    p_options: options.map((o) => ({ id: o.id ?? null, label: o.label })),
  })
  if (error) throw error
  return data
}

export async function setPollClosed(id, closed) {
  const { error } = await supabase.rpc('admin_set_poll_closed', { p_post_id: id, p_closed: closed })
  if (error) throw error
}

export async function resetPollVotes(id) {
  const { error } = await supabase.rpc('admin_reset_poll_votes', { p_post_id: id })
  if (error) throw error
}

export async function deletePoll(id) {
  const { error } = await supabase.from('posts').delete().eq('id', id)
  if (error) throw error
}

/** Votes per option split by voter role: { [optionId]: { student: 4, parent: 1, ... } }. */
export async function fetchPollBreakdown(id) {
  const { data, error } = await supabase.rpc('admin_poll_breakdown', { p_post_id: id })
  if (error) throw error
  const byOption = {}
  for (const row of data) {
    byOption[row.option_id] = { ...byOption[row.option_id], [row.role]: Number(row.votes) }
  }
  return byOption
}

// ---------------------------------------------------------------------------
// Analytics (views, download events and unique downloaders — never "applications")
// ---------------------------------------------------------------------------

export async function fetchDownloadAnalytics(from, to) {
  const { data, error } = await supabase.rpc('admin_download_analytics', { p_from: from, p_to: to })
  if (error) throw error
  return data.map((row) => ({
    ...row,
    views: Number(row.views),
    downloads: Number(row.downloads),
    unique_downloaders: Number(row.unique_downloaders),
  }))
}

export async function fetchAnalyticsSummary(from, to) {
  const { data, error } = await supabase.rpc('admin_analytics_summary', { p_from: from, p_to: to })
  if (error) throw error
  return data
}

/** Recent download events for one opportunity (no learner contact details). */
export async function fetchRecentDownloads(opportunityId, limit = 8) {
  const { data, error } = await supabase
    .from('opportunity_events')
    .select('id, created_at, user_id')
    .eq('opportunity_id', opportunityId)
    .eq('event_type', 'download')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}

// ---------------------------------------------------------------------------
// Users & roles (ADM-003)
// ---------------------------------------------------------------------------

export const USERS_PAGE_SIZE = 12

// Rows come from admin_user_directory: the profile plus sign-in email, last
// sign-in and sign-in count (0006). It returns nothing to non-admins.
function usersQuery({ role, search, province, grade }, options) {
  let query = supabase
    .from('admin_user_directory')
    .select('*', options)
    .order('created_at', { ascending: false })
  if (role === 'tutor') query = query.eq('role', 'contributor').eq('contributor_type', 'tutor')
  else if (role === 'contributor') query = query.eq('role', 'contributor').or('contributor_type.is.null,contributor_type.neq.tutor')
  else if (role === 'pending') query = query.eq('role', 'contributor').eq('verified', false)
  else if (role) query = query.eq('role', role)
  if (province) query = query.eq('province', province)
  if (grade) query = query.or(`grade.eq.${Number(grade)},child_grades.cs.{${Number(grade)}}`)
  const term = searchTerm(search)
  if (term) {
    query = query.or(
      ['display_name', 'organization_name', 'sign_in_email', 'school', 'city'].map((c) => `${c}.ilike.%${term}%`).join(',')
    )
  }
  return query
}

export async function fetchUsers({ page, ...filters }) {
  const from = page * USERS_PAGE_SIZE
  const { data, error, count: total } = await usersQuery(filters, { count: 'exact' }).range(from, from + USERS_PAGE_SIZE - 1)
  if (error) throw error
  return { rows: data, total: total ?? 0 }
}

/** Every user matching the filters (up to 5000), for the CSV export. */
export async function fetchUsersForExport(filters) {
  const { data, error } = await usersQuery(filters).range(0, 4999)
  if (error) throw error
  return data
}

/** Role, verification and live-hosting changes; each is written to the audit log by the database. */
export async function updateUserAccess(profileId, changes) {
  const { data, error } = await supabase.from('user_profiles').update(changes).eq('id', profileId).select().single()
  if (error) throw error
  return data
}

// ---------------------------------------------------------------------------
// Profile page (one person: details, posts, sign-ins, audit trail, follows)
// ---------------------------------------------------------------------------

/** One person's profile plus sign-in email, last sign-in and visit count. */
export async function fetchPersonByUserId(userId) {
  const { data, error } = await supabase.from('admin_user_directory').select('*').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return data
}

/** Any profile field; admins may edit anyone's. Changes to other people's profiles are audited (0012). */
export function saveProfile(profileId, fields) {
  return updateUserAccess(profileId, fields)
}

export function uploadAvatar(file) {
  return upload('public-media', 'avatars', file)
}

export const PERSON_POSTS_PAGE_SIZE = 10

export async function fetchPostsByAuthor(userId, page = 0) {
  const from = page * PERSON_POSTS_PAGE_SIZE
  const { data, error, count: total } = await supabase
    .from('posts')
    .select('*', { count: 'exact' })
    .eq('author_id', userId)
    .order('created_at', { ascending: false })
    .range(from, from + PERSON_POSTS_PAGE_SIZE - 1)
  if (error) throw error
  return { rows: data, total: total ?? 0 }
}

export async function deletePost(postId) {
  const { error } = await supabase.from('posts').delete().eq('id', postId)
  if (error) throw error
}

export async function fetchSignInsForUser(userId, limit = 50) {
  const { data, error } = await supabase
    .from('login_events')
    .select('id, created_at, platform')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}

/** Audit entries about this profile (targetId = profile id) or made by this person (actorId = user id). */
export async function fetchAuditEntries({ targetId, actorId, limit = 50 }) {
  let query = supabase.from('admin_audit_log').select('*').order('created_at', { ascending: false }).limit(limit)
  if (targetId) query = query.eq('target_id', targetId)
  if (actorId) query = query.eq('actor_id', actorId)
  const { data, error } = await query
  if (error) throw error
  return data
}

/** People who follow `userId` (mode 'followers') or whom `userId` follows (mode 'following'). */
export async function fetchFollowList(userId, mode) {
  const [mine, theirs] = mode === 'followers' ? ['following_id', 'follower_id'] : ['follower_id', 'following_id']
  const { data: follows, error } = await supabase.from('follows').select(theirs).eq(mine, userId).limit(500)
  if (error) throw error
  const ids = follows.map((f) => f[theirs])
  if (!ids.length) return []
  const { data, error: profileError } = await supabase
    .from('user_profiles')
    .select('user_id, display_name, avatar_url, role, contributor_type, organization_name')
    .in('user_id', ids)
  if (profileError) throw profileError
  return data
}

// ---------------------------------------------------------------------------
// Content moderation (POST-004, POST-011, ADM-004)
// ---------------------------------------------------------------------------

export async function fetchFlaggedPosts(limit = 50) {
  const { data, error, count: total } = await supabase
    .from('posts')
    .select('*', { count: 'exact' })
    .eq('status', 'flagged')
    .order('updated_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return { rows: data, total: total ?? 0 }
}

export async function fetchReportsForPosts(postIds) {
  if (!postIds.length) return {}
  const { data, error } = await supabase
    .from('post_reports')
    .select('post_id, reason, status, created_at')
    .in('post_id', postIds)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.reduce((acc, report) => {
    ;(acc[report.post_id] ??= []).push(report)
    return acc
  }, {})
}

export async function moderatePost(postId, action) {
  const { error } = await supabase.rpc('moderate_post', { p_post_id: postId, p_action: action })
  if (error) throw error
}

export const POSTS_PAGE_SIZE = 15

export async function fetchAllPosts({ search, page }) {
  let query = supabase
    .from('posts')
    .select('*', { count: 'exact' })
    .in('status', ['published', 'flagged'])
    .order('created_at', { ascending: false })
  const term = searchTerm(search)
  if (term) query = query.or(`content.ilike.%${term}%,author_name.ilike.%${term}%`)
  const from = page * POSTS_PAGE_SIZE
  const { data, error, count: total } = await query.range(from, from + POSTS_PAGE_SIZE - 1)
  if (error) throw error
  return { rows: data, total: total ?? 0 }
}

export async function setPostCategory(postId, postType) {
  const { error } = await supabase.from('posts').update({ post_type: postType || null }).eq('id', postId)
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Live sessions (LIVE-001, LIVE-006)
// ---------------------------------------------------------------------------

export async function fetchStreams() {
  const { data, error } = await supabase
    .from('live_streams')
    .select('*')
    .order('scheduled_date', { ascending: false, nullsFirst: false })
    .limit(100)
  if (error) throw error
  return data
}

export async function createStream(hostId, fields) {
  const { data, error } = await supabase
    .from('live_streams')
    .insert({ host_id: hostId, ...fields })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateStream(id, changes) {
  const { data, error } = await supabase.from('live_streams').update(changes).eq('id', id).select().single()
  if (error) throw error
  return data
}

export const RECORDING_TYPES = ['video/mp4', 'video/quicktime']
export const RECORDING_MAX_BYTES = 50 * 1024 * 1024

export function uploadRecording(userId, file) {
  return upload('recordings', userId, file)
}

// ---------------------------------------------------------------------------
// Audit log (ADM-006)
// ---------------------------------------------------------------------------

export const AUDIT_PAGE_SIZE = 25

export async function fetchAuditLog({ table, page }) {
  let query = supabase
    .from('admin_audit_log')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
  if (table) query = query.eq('target_table', table)
  const from = page * AUDIT_PAGE_SIZE
  const { data, error, count: total } = await query.range(from, from + AUDIT_PAGE_SIZE - 1)
  if (error) throw error
  return { rows: data, total: total ?? 0 }
}

// ---------------------------------------------------------------------------
// Sign-ins: who opened the app, and where they are from (0006)
// ---------------------------------------------------------------------------

export const SIGN_INS_PAGE_SIZE = 25

function signInsQuery({ role, province, since, search }, options) {
  let query = supabase
    .from('admin_login_log')
    .select('*', options)
    .order('created_at', { ascending: false })
  if (role) query = query.eq('role', role)
  if (province) query = query.eq('province', province)
  if (since) query = query.gte('created_at', since)
  const term = searchTerm(search)
  if (term) {
    query = query.or(
      ['display_name', 'organization_name', 'email', 'school', 'city'].map((c) => `${c}.ilike.%${term}%`).join(',')
    )
  }
  return query
}

export async function fetchSignIns({ page, ...filters }) {
  const from = page * SIGN_INS_PAGE_SIZE
  const { data, error, count: total } = await signInsQuery(filters, { count: 'exact' }).range(from, from + SIGN_INS_PAGE_SIZE - 1)
  if (error) throw error
  return { rows: data, total: total ?? 0 }
}

/** Every sign-in matching the filters (up to 5000), for the CSV export. */
export async function fetchSignInsForExport(filters) {
  const { data, error } = await signInsQuery(filters).range(0, 4999)
  if (error) throw error
  return data
}
