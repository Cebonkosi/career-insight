import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, BadgeCheck, EyeOff, KeyRound, LogOut, Pencil, Radio, ShieldOff, Trash2, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LoadingState } from '@/components/common/LoadingState'
import { Pagination, Panel, Pill, QueryError, describeAuditEntry, formatDate, formatDateTime, numberFormat } from '@/components/admin/AdminUi'
import { AvatarUploader } from '@/components/profile/AvatarUploader'
import { FollowersDialog } from '@/components/profile/FollowersDialog'
import { ProfileEditor } from '@/components/profile/ProfileEditor'
import { useAuth } from '@/hooks/useAuth'
import { auth } from '@/lib/auth'
import {
  PERSON_POSTS_PAGE_SIZE,
  deletePost,
  fetchAuditEntries,
  fetchPersonByUserId,
  fetchPostsByAuthor,
  fetchSignInsForUser,
  moderatePost,
  saveProfile,
} from '@/lib/adminData'
import { CONTRIBUTOR_TYPES, GENDER_LABELS, PLATFORM_LABELS, RACE_LABELS } from '@/lib/constants'
import { integrations } from '@/lib/integrations'
import { ROLE_OPTIONS, roleChange, roleLabel, roleValue } from '@/lib/roles'
import { createPageUrl } from '@/lib/utils'

const POST_STATUS = {
  published: { label: 'Published', tone: 'success' },
  flagged: { label: 'Reported', tone: 'danger' },
  removed: { label: 'Hidden', tone: 'muted' },
  draft: { label: 'Draft', tone: 'primary' },
}

function yesNo(value) {
  return value == null ? null : value ? 'Yes' : 'No'
}

function DetailList({ items }) {
  const shown = items.filter(([, value]) => value != null && value !== '' && !(Array.isArray(value) && !value.length))
  if (!shown.length) return <p className="text-sm text-muted-foreground">Nothing filled in yet.</p>
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {shown.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
          <dd className="mt-1 break-words text-sm">
            {Array.isArray(value) ? (
              <span className="flex flex-wrap gap-1.5">
                {value.map((v) => (
                  <span key={v} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">
                    {v}
                  </span>
                ))}
              </span>
            ) : (
              value
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function detailsFor(p) {
  const common = [
    ['Sign-in email', p.sign_in_email],
    ['Contact email', p.email],
    ['Phone', p.phone],
    ['Town / city', p.city],
    ['Province', p.province],
  ]
  if (p.role === 'student') {
    return [
      ...common,
      ['School', p.school],
      ['Grade', p.grade && `Grade ${p.grade}`],
      ['Date of birth', p.date_of_birth && formatDate(p.date_of_birth)],
      ['Gender', GENDER_LABELS[p.gender]],
      ['Race', RACE_LABELS[p.race]],
      ['Knows their career?', yesNo(p.knows_career)],
      ['Subjects', p.subjects],
      ['Interests', p.interests],
      ['Achievements', p.achievements],
    ]
  }
  if (p.role === 'parent') {
    return [
      ...common,
      ['Has a child in school?', yesNo(p.has_child_in_school)],
      ["Children's grades", p.child_grades?.map((g) => `Grade ${g}`)],
    ]
  }
  if (p.role === 'contributor') {
    return [
      ...common,
      ['Organisation', p.organization_name],
      ['Type', CONTRIBUTOR_TYPES.find((t) => t.value === p.contributor_type)?.label],
      [
        'Website',
        p.website && (
          <a key="website" href={p.website} target="_blank" rel="noreferrer" className="text-primary hover:underline">
            {p.website}
          </a>
        ),
      ],
      ['Address', p.address],
    ]
  }
  return common
}

/** Role, approval, live hosting and organisation type — the same controls as Users & roles. */
function AccessPanel({ person, onChange }) {
  const [saving, setSaving] = useState(false)
  const contributor = person.role === 'contributor'
  const tutor = contributor && person.contributor_type === 'tutor'

  async function apply(changes, message) {
    setSaving(true)
    try {
      await onChange(changes)
      toast.success(message)
    } catch (error) {
      toast.error(error.message ?? 'Could not update the account')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel className="space-y-4">
      <h2 className="font-display text-xl font-semibold">Access</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-sm font-semibold">Role</Label>
          <select
            value={roleValue(person)}
            disabled={saving}
            onChange={(e) => {
              if (e.target.value === roleValue(person)) return
              const { confirm, changes, message } = roleChange(person, e.target.value)
              if (window.confirm(confirm)) apply(changes, message)
            }}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {ROLE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        {contributor && !tutor && (
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Organisation type</Label>
            <select
              value={person.contributor_type ?? ''}
              disabled={saving}
              onChange={(e) => apply({ contributor_type: e.target.value }, 'Organisation type updated')}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {CONTRIBUTOR_TYPES.filter((t) => t.value !== 'tutor').map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {contributor && (
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          {person.verified ? <Pill tone="success">Approved</Pill> : <Pill tone="danger">Awaiting approval</Pill>}
          {person.verified ? (
            <Button
              size="sm"
              variant="outline"
              disabled={saving}
              onClick={() =>
                window.confirm(`Withdraw approval for ${person.display_name}? They lose categories, hosting and analytics.`) &&
                apply({ verified: false, can_host_live: false }, 'Approval withdrawn')
              }
            >
              <ShieldOff /> Withdraw approval
            </Button>
          ) : (
            <Button size="sm" disabled={saving} onClick={() => apply({ verified: true }, `${person.display_name} approved`)}>
              <BadgeCheck /> Approve
            </Button>
          )}
          {tutor && person.verified && (
            <Button
              size="sm"
              variant="outline"
              disabled={saving}
              onClick={() => apply({ can_host_live: !person.can_host_live }, person.can_host_live ? 'Live hosting removed' : 'Live hosting granted')}
            >
              <Radio /> {person.can_host_live ? 'Remove live hosting' : 'Allow live hosting'}
            </Button>
          )}
        </div>
      )}
    </Panel>
  )
}

function PostsTab({ userId }) {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(0)
  const [busyId, setBusyId] = useState(null)
  const posts = useQuery({
    queryKey: ['admin', 'person-posts', userId, page],
    queryFn: () => fetchPostsByAuthor(userId, page),
    placeholderData: keepPreviousData,
  })

  async function act(post, task, message) {
    setBusyId(post.id)
    try {
      await task()
      toast.success(message)
      queryClient.invalidateQueries({ queryKey: ['admin'] })
    } catch (error) {
      toast.error(error.message ?? 'Something went wrong')
    } finally {
      setBusyId(null)
    }
  }

  if (posts.isError) return <QueryError error={posts.error} onRetry={() => posts.refetch()} what="posts" />
  const rows = posts.data?.rows ?? []
  if (!rows.length) return <p className="py-10 text-center text-sm text-muted-foreground">{posts.isPending ? 'Loading…' : 'No posts yet.'}</p>

  return (
    <Panel className="p-0 md:p-0">
      <ul>
        {rows.map((post) => {
          const status = POST_STATUS[post.status] ?? { label: post.status, tone: 'muted' }
          const hidden = post.status === 'removed'
          return (
            <li key={post.id} className="space-y-2 border-b border-border px-5 py-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Pill tone={status.tone}>{status.label}</Pill>
                <span className="capitalize">{post.post_type ?? 'General'}</span>
                <span>· {formatDateTime(post.created_at)}</span>
                <span>
                  · {numberFormat.format(post.likes_count ?? 0)} likes · {numberFormat.format(post.comments_count ?? 0)} comments
                </span>
              </div>
              <p className="line-clamp-4 whitespace-pre-line text-sm">{post.content}</p>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busyId === post.id}
                  onClick={() =>
                    hidden
                      ? act(post, () => moderatePost(post.id, 'restore'), 'Restored to the feed')
                      : window.confirm('Hide this post from the feed?') && act(post, () => moderatePost(post.id, 'remove'), 'Hidden from the feed')
                  }
                >
                  {hidden ? <Undo2 /> : <EyeOff />} {hidden ? 'Restore' : 'Hide'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  disabled={busyId === post.id}
                  onClick={() =>
                    window.confirm("Delete this post permanently, with its likes and comments? This can't be undone.") &&
                    act(post, () => deletePost(post.id), 'Post deleted')
                  }
                >
                  <Trash2 /> Delete
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
      <Pagination page={page} pageSize={PERSON_POSTS_PAGE_SIZE} total={posts.data?.total ?? 0} onPage={setPage} noun="posts" />
    </Panel>
  )
}

function SignInsTab({ userId }) {
  const signIns = useQuery({ queryKey: ['admin', 'person-sign-ins', userId], queryFn: () => fetchSignInsForUser(userId) })
  if (signIns.isError) return <QueryError error={signIns.error} onRetry={() => signIns.refetch()} what="sign-ins" />
  const rows = signIns.data ?? []
  if (!rows.length) return <p className="py-10 text-center text-sm text-muted-foreground">{signIns.isPending ? 'Loading…' : 'No sign-ins logged yet.'}</p>
  return (
    <Panel className="p-0 md:p-0">
      <table className="w-full text-left text-sm">
        <thead className="bg-secondary/60">
          <tr className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <th className="py-3 pl-5 pr-4">When</th>
            <th className="py-3 pr-5">Where</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-border">
              <td className="py-2.5 pl-5 pr-4">{formatDateTime(r.created_at)}</td>
              <td className="py-2.5 pr-5 text-muted-foreground">{PLATFORM_LABELS[r.platform] ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-5 py-3 text-xs text-muted-foreground">Latest 50 visits. Opens within 30 minutes of each other count as one.</p>
    </Panel>
  )
}

function AuditTab({ filter, empty }) {
  const entries = useQuery({ queryKey: ['admin', 'person-audit', filter], queryFn: () => fetchAuditEntries(filter) })
  if (entries.isError) return <QueryError error={entries.error} onRetry={() => entries.refetch()} what="the audit trail" />
  const rows = entries.data ?? []
  if (!rows.length) return <p className="py-10 text-center text-sm text-muted-foreground">{entries.isPending ? 'Loading…' : empty}</p>
  return (
    <Panel className="p-0 md:p-0">
      <ul>
        {rows.map((e) => (
          <li key={e.id} className="border-b border-border px-5 py-3 text-sm">
            <p>
              <span className="font-medium">{e.actor_name}</span>{' '}
              <span className="text-muted-foreground">
                · {e.target_table.replaceAll('_', ' ')} · {e.target_label ?? '—'} · {formatDateTime(e.created_at)}
              </span>
            </p>
            <p className="mt-0.5 break-words text-xs text-muted-foreground">{describeAuditEntry(e)}</p>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function PasswordPanel() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)

  async function save(e) {
    e.preventDefault()
    if (password.length < 8) return toast.error('Use at least 8 characters.')
    if (password !== confirm) return toast.error("The passwords don't match.")
    setSaving(true)
    try {
      await auth.setNewPassword(password)
      setPassword('')
      setConfirm('')
      toast.success('Password changed')
    } catch (error) {
      toast.error(error.message ?? 'Could not change the password')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel>
      <form onSubmit={save} className="space-y-4">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
          <KeyRound className="h-5 w-5" /> Change password
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>New password</Label>
            <Input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Confirm new password</Label>
            <Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
        </div>
        <Button type="submit" disabled={saving || !password}>
          {saving ? 'Saving…' : 'Change password'}
        </Button>
      </form>
    </Panel>
  )
}

/**
 * /profile is your own admin account; /profile/:id is anyone's full profile,
 * with editing, access controls, their posts, sign-ins and audit trail.
 */
export default function Profile() {
  const { id: routeUserId } = useParams()
  const { user, refreshProfile } = useAuth()
  const queryClient = useQueryClient()
  const userId = routeUserId || user?.id
  const isOwn = userId === user?.id
  const [editing, setEditing] = useState(false)
  const [followList, setFollowList] = useState(null) // null | 'followers' | 'following'

  const query = useQuery({
    queryKey: ['admin', 'person', userId],
    queryFn: () => fetchPersonByUserId(userId),
    enabled: Boolean(userId),
  })
  const person = query.data

  async function afterChange() {
    await queryClient.invalidateQueries({ queryKey: ['admin'] })
    if (isOwn) await refreshProfile()
  }

  async function update(changes) {
    await saveProfile(person.id, changes)
    await afterChange()
    if (changes.verified && person.email) {
      integrations
        .SendEmail({
          to: person.email,
          subject: 'Your Career Insight account is approved',
          html: `<p>Hi ${person.organization_name || person.display_name},</p><p>Your account has been approved. You can now categorise posts and see your analytics in the Career Insight app.</p>`,
        })
        .catch(() => {})
    }
  }

  if (query.isPending) return <LoadingState />
  if (query.isError) return <QueryError error={query.error} onRetry={() => query.refetch()} what="this profile" />
  if (!person) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="font-medium">This person hasn&apos;t finished setting up their profile.</p>
        <Link to={createPageUrl('AdminUsers')} className="mt-3 inline-block text-sm text-primary hover:underline">
          Back to Users &amp; roles
        </Link>
      </div>
    )
  }

  const stats = [
    ['followers', 'Followers', person.followers_count],
    ['following', 'Following', person.following_count],
  ]

  return (
    <div className="mx-auto max-w-[960px] space-y-6 px-4 py-8 md:px-8">
      {!isOwn && (
        <Link to={createPageUrl('AdminUsers')} className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          <ArrowLeft className="h-4 w-4" /> Users &amp; roles
        </Link>
      )}

      <Panel className="flex flex-wrap items-start gap-5">
        <AvatarUploader
          url={person.avatar_url}
          name={person.organization_name || person.display_name}
          canUpload={isOwn}
          onChange={async (url) => {
            await update({ avatar_url: url })
            toast.success(url ? 'Photo updated' : 'Photo removed')
          }}
        />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[28px] font-semibold leading-tight">
            {person.display_name}
            {isOwn && <span className="ml-2 align-middle text-sm font-normal text-muted-foreground">(you)</span>}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Pill tone="primary">{roleLabel(person)}</Pill>
            {person.role === 'contributor' &&
              (person.verified ? <Pill tone="success">Approved</Pill> : <Pill tone="danger">Awaiting approval</Pill>)}
            {person.can_host_live && <Pill tone="outline">Can host live</Pill>}
          </div>
          {person.bio && <p className="mt-3 whitespace-pre-line text-[15px] text-foreground/80">{person.bio}</p>}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {stats.map(([mode, label, value]) => (
              <button key={mode} type="button" className="hover:text-primary" onClick={() => setFollowList(mode)}>
                <strong>{numberFormat.format(value ?? 0)}</strong> <span className="text-muted-foreground">{label}</span>
              </button>
            ))}
            <span className="text-muted-foreground">Joined {formatDate(person.created_at)}</span>
            <span className="text-muted-foreground">
              Last sign-in {person.last_login_at ? formatDateTime(person.last_login_at) : 'never'}
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil /> Edit profile
          </Button>
          {isOwn && (
            <Button variant="ghost" className="text-destructive" onClick={auth.logout}>
              <LogOut /> Sign out
            </Button>
          )}
        </div>
      </Panel>

      <Tabs defaultValue="details" className="space-y-4">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="posts">Posts</TabsTrigger>
          <TabsTrigger value="sign-ins">Sign-ins ({person.login_count ?? 0})</TabsTrigger>
          <TabsTrigger value="audit">{isOwn ? 'My admin activity' : 'Account history'}</TabsTrigger>
          {isOwn && <TabsTrigger value="security">Security</TabsTrigger>}
        </TabsList>

        <TabsContent value="details" className="space-y-5">
          <Panel>
            <h2 className="mb-4 font-display text-xl font-semibold">Profile details</h2>
            <DetailList items={detailsFor(person)} />
            {!isOwn && (
              <p className="mt-5 text-xs text-muted-foreground">
                Private details are visible only to this person and admins. Edits you make are recorded in the audit log.
              </p>
            )}
          </Panel>
          {!isOwn && <AccessPanel person={person} onChange={update} />}
        </TabsContent>

        <TabsContent value="posts">
          <PostsTab userId={userId} />
        </TabsContent>

        <TabsContent value="sign-ins">
          <SignInsTab userId={userId} />
        </TabsContent>

        <TabsContent value="audit">
          <AuditTab
            filter={isOwn ? { actorId: userId } : { targetId: person.id }}
            empty={isOwn ? "You haven't made any admin changes yet." : 'No admin changes to this account yet.'}
          />
        </TabsContent>

        {isOwn && (
          <TabsContent value="security" className="space-y-5">
            <PasswordPanel />
            <Panel>
              <h2 className="font-display text-xl font-semibold">Sign-in email</h2>
              <p className="mt-2 text-sm">{person.sign_in_email}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                To use a different sign-in email, ask another admin or change it in the Supabase dashboard.
              </p>
            </Panel>
          </TabsContent>
        )}
      </Tabs>

      {editing && (
        <ProfileEditor
          key={person.updated_at}
          open
          onOpenChange={setEditing}
          person={person}
          isOwn={isOwn}
          onSaved={afterChange}
        />
      )}
      <FollowersDialog open={Boolean(followList)} onOpenChange={(open) => !open && setFollowList(null)} userId={userId} mode={followList ?? 'followers'} />
    </div>
  )
}
