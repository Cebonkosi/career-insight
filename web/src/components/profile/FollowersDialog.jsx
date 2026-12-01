import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Users } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/common/EmptyState'
import { GradientAvatar } from '@/components/admin/GradientAvatar'
import { QueryError } from '@/components/admin/AdminUi'
import { fetchFollowList } from '@/lib/adminData'
import { roleLabel } from '@/lib/roles'
import { createPageUrl } from '@/lib/utils'

/** Followers of, or people followed by, one user. `mode` is 'followers' or 'following'. */
export function FollowersDialog({ open, onOpenChange, userId, mode = 'followers' }) {
  const query = useQuery({
    queryKey: ['admin', 'follow-list', userId, mode],
    queryFn: () => fetchFollowList(userId, mode),
    enabled: open && Boolean(userId),
  })
  const people = query.data ?? []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === 'followers' ? 'Followers' : 'Following'}</DialogTitle>
        </DialogHeader>

        {query.isError ? (
          <QueryError error={query.error} onRetry={() => query.refetch()} what="this list" />
        ) : query.isPending ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
        ) : !people.length ? (
          <EmptyState icon={Users} title={mode === 'followers' ? 'No followers yet' : 'Not following anyone yet'} />
        ) : (
          <div className="thin-scrollbar max-h-96 space-y-3 overflow-y-auto">
            {people.map((p) => (
              <Link
                key={p.user_id}
                to={createPageUrl('UserProfile', { id: p.user_id })}
                className="flex items-center gap-3 rounded-lg p-1 hover:bg-secondary"
                onClick={() => onOpenChange(false)}
              >
                <GradientAvatar name={p.organization_name || p.display_name} src={p.avatar_url} />
                <div>
                  <p className="text-sm font-medium">{p.display_name}</p>
                  <p className="text-xs text-muted-foreground">{roleLabel(p)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
