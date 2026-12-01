import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { BarChart3, Download, EyeOff, Lock, LockOpen, Pencil, Plus, RotateCcw, Trash2, Undo2 } from 'lucide-react'
import {
  AdminPageHeader,
  FilterTabs,
  Pagination,
  Panel,
  Pill,
  QueryError,
  SearchBox,
  downloadCsv,
  formatDate,
  formatDateTime,
  numberFormat,
} from '@/components/admin/AdminUi'
import { GradientAvatar } from '@/components/admin/GradientAvatar'
import { PollEditor } from '@/components/admin/PollEditor'
import { Button } from '@/components/ui/button'
import {
  POLL_PAGE_SIZE,
  POLL_TABS,
  deletePoll,
  fetchPollBreakdown,
  fetchPollCounts,
  fetchPolls,
  fetchPollsForExport,
  moderatePost,
  resetPollVotes,
  setPollClosed,
} from '@/lib/adminData'

const ROLE_LABELS = { student: 'Students', parent: 'Parents', contributor: 'Contributors', admin: 'Admins', unknown: 'Unknown' }

function PollStatus({ poll }) {
  if (poll.status === 'removed') return <Pill tone="danger">Hidden</Pill>
  if (poll.status === 'flagged') return <Pill tone="danger">Reported</Pill>
  if (poll.status === 'draft') return <Pill tone="muted">Draft</Pill>
  if (poll.poll_closed_at) return <Pill tone="muted">Closed</Pill>
  return <Pill tone="success">Open</Pill>
}

function Breakdown({ poll }) {
  const query = useQuery({ queryKey: ['admin', 'poll-breakdown', poll.id], queryFn: () => fetchPollBreakdown(poll.id) })
  if (query.isPending) return <p className="text-xs text-muted-foreground">Loading breakdown…</p>
  if (query.isError) return <QueryError error={query.error} onRetry={() => query.refetch()} what="the breakdown" />
  const roles = [...new Set(Object.values(query.data).flatMap((r) => Object.keys(r)))]
  if (!roles.length) return <p className="text-xs text-muted-foreground">No votes yet.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="text-muted-foreground">
            <th className="py-1 pr-3 font-semibold">Option</th>
            {roles.map((r) => (
              <th key={r} className="py-1 pr-3 font-semibold">
                {ROLE_LABELS[r] ?? r}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {poll.poll_options.map((o) => (
            <tr key={o.id} className="border-t border-border">
              <td className="py-1 pr-3">{o.label}</td>
              {roles.map((r) => (
                <td key={r} className="py-1 pr-3">
                  {query.data[o.id]?.[r] ?? 0}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-muted-foreground">Counts only. Individual voters are never shown.</p>
    </div>
  )
}

function PollRow({ poll, busy, onEdit, onAction }) {
  const [showBreakdown, setShowBreakdown] = useState(false)
  const leader = Math.max(0, ...poll.poll_options.map((o) => o.votes_count))
  const hidden = poll.status !== 'published'

  return (
    <Panel className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <GradientAvatar name={poll.author_name} src={poll.author_avatar} />
          <div className="min-w-0">
            <p className="whitespace-pre-line text-[15px] font-medium">{poll.content}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {poll.author_name ?? 'Unknown'} · {formatDate(poll.created_at)}
              {poll.poll_closed_at && ` · Closed ${formatDateTime(poll.poll_closed_at)}`}
            </p>
          </div>
        </div>
        <PollStatus poll={poll} />
      </div>

      <div className="space-y-2">
        {poll.poll_options.map((o) => {
          const pct = poll.total_votes ? Math.round((o.votes_count / poll.total_votes) * 100) : 0
          const top = poll.total_votes > 0 && o.votes_count === leader
          return (
            <div key={o.id} className="relative overflow-hidden rounded-lg border border-border px-3 py-2 text-sm">
              <div className={top ? 'absolute inset-y-0 left-0 bg-primary/20' : 'absolute inset-y-0 left-0 bg-primary/10'} style={{ width: `${pct}%` }} />
              <div className="relative flex justify-between gap-3">
                <span className={top ? 'font-semibold' : ''}>{o.label}</span>
                <span className="text-muted-foreground">
                  {numberFormat.format(o.votes_count)} · {pct}%
                </span>
              </div>
            </div>
          )
        })}
        <p className="text-xs text-muted-foreground">{numberFormat.format(poll.total_votes)} votes</p>
      </div>

      {showBreakdown && <Breakdown poll={poll} />}

      <div className="flex flex-wrap gap-1 border-t border-border pt-3">
        <Button size="sm" variant="ghost" className="text-primary" onClick={onEdit}>
          <Pencil /> Edit
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => onAction(poll.poll_closed_at ? 'reopen' : 'close')}>
          {poll.poll_closed_at ? <LockOpen /> : <Lock />} {poll.poll_closed_at ? 'Reopen voting' : 'Close voting'}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setShowBreakdown((v) => !v)}>
          <BarChart3 /> {showBreakdown ? 'Hide breakdown' : 'Breakdown by role'}
        </Button>
        <Button size="sm" variant="ghost" disabled={busy || !poll.total_votes} onClick={() => onAction('reset')}>
          <RotateCcw /> Reset votes
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => onAction(hidden ? 'restore' : 'hide')}>
          {hidden ? <Undo2 /> : <EyeOff />} {hidden ? 'Restore to feed' : 'Hide from feed'}
        </Button>
        <Button size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={() => onAction('delete')}>
          <Trash2 /> Delete
        </Button>
      </div>
    </Panel>
  )
}

/** Admin poll management: create, edit, close/reopen, reset, hide, delete and export polls. */
export default function Polls() {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? 'open'
  const statusFilter = status === 'all' ? '' : status
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState(null) // null | 'new' | poll
  const [busyId, setBusyId] = useState(null)

  const counts = useQuery({ queryKey: ['admin', 'poll-counts'], queryFn: fetchPollCounts })
  const list = useQuery({
    queryKey: ['admin', 'polls', { statusFilter, search, page }],
    queryFn: () => fetchPolls({ status: statusFilter, search, page }),
    placeholderData: keepPreviousData,
  })
  const rows = list.data?.rows ?? []

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ['admin'] })
  }

  const ACTIONS = {
    close: { run: (p) => setPollClosed(p.id, true), done: 'Voting closed' },
    reopen: { run: (p) => setPollClosed(p.id, false), done: 'Voting reopened' },
    reset: {
      confirm: (p) => `Clear all ${p.total_votes} votes on this poll? Everyone will be able to vote again. This can't be undone.`,
      run: (p) => resetPollVotes(p.id),
      done: 'Votes cleared',
    },
    hide: {
      confirm: () => 'Hide this poll from the feed? You can restore it later.',
      run: (p) => moderatePost(p.id, 'remove'),
      done: 'Hidden from the feed',
    },
    restore: { run: (p) => moderatePost(p.id, 'restore'), done: 'Restored to the feed' },
    delete: {
      confirm: () => 'Delete this poll permanently, with all its votes, likes and comments? This can\'t be undone.',
      run: (p) => deletePoll(p.id),
      done: 'Poll deleted',
    },
  }

  async function act(poll, name) {
    const action = ACTIONS[name]
    if (action.confirm && !window.confirm(action.confirm(poll))) return
    setBusyId(poll.id)
    try {
      await action.run(poll)
      toast.success(action.done)
      refresh()
    } catch (error) {
      toast.error(error.message ?? 'Something went wrong')
    } finally {
      setBusyId(null)
    }
  }

  async function exportResults() {
    try {
      const all = await fetchPollsForExport({ status: statusFilter, search })
      downloadCsv(
        `poll-results-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Question', 'Author', 'Created', 'Status', 'Closed', 'Option', 'Votes', 'Share %', 'Total votes'],
        all.flatMap((p) =>
          p.poll_options.map((o) => [
            p.content,
            p.author_name,
            p.created_at,
            p.status,
            p.poll_closed_at ?? '',
            o.label,
            o.votes_count,
            p.total_votes ? Math.round((o.votes_count / p.total_votes) * 100) : 0,
            p.total_votes,
          ])
        )
      )
    } catch (error) {
      toast.error(error.message ?? 'Could not export results')
    }
  }

  return (
    <div className="mx-auto max-w-[960px] space-y-6 px-4 py-8 md:px-8">
      <AdminPageHeader
        title="Polls"
        description="Polls posted to the learner feed. Create, edit, close voting, and review results."
        actions={
          <Button className="h-11 rounded-xl" onClick={() => setEditing('new')}>
            <Plus /> New poll
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          tabs={POLL_TABS}
          value={statusFilter}
          counts={counts.data}
          onChange={(value) => {
            setPage(0)
            const next = new URLSearchParams(params)
            next.set('status', value || 'all')
            setParams(next, { replace: true })
          }}
        />
        <SearchBox
          value={search}
          onChange={(value) => {
            setSearch(value)
            setPage(0)
          }}
          placeholder="Search question or author"
        />
        <Button variant="outline" className="h-12 rounded-xl text-primary" onClick={exportResults}>
          <Download /> Export results
        </Button>
      </div>

      {list.isError ? (
        <QueryError error={list.error} onRetry={() => list.refetch()} what="polls" />
      ) : !rows.length ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{list.isPending ? 'Loading…' : 'No polls match these filters.'}</p>
      ) : (
        <div className="space-y-4">
          {rows.map((poll) => (
            <PollRow key={poll.id} poll={poll} busy={busyId === poll.id} onEdit={() => setEditing(poll)} onAction={(name) => act(poll, name)} />
          ))}
        </div>
      )}

      <Panel className="p-0 md:p-0">
        <Pagination page={page} pageSize={POLL_PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} noun="polls" />
      </Panel>

      {editing && (
        <PollEditor
          key={editing === 'new' ? 'new' : editing.id}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          poll={editing === 'new' ? null : editing}
          onSaved={refresh}
        />
      )}
    </div>
  )
}
