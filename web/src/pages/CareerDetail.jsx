import { useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, Clock, EyeOff, Pencil, Send, Star, Trash2, TrendingUp, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { LoadingState } from '@/components/common/LoadingState'
import { CareerRoadmap } from '@/components/careers/CareerRoadmap'
import { CareerEditor } from '@/components/admin/CareerEditor'
import { CareerStatusPill, Panel, QueryError, formatDate } from '@/components/admin/AdminUi'
import { deleteCareer, fetchCareer, fetchCareerOptions, saveCareer } from '@/lib/adminData'
import { careerCategoryLabel } from '@/lib/constants'
import { createPageUrl } from '@/lib/utils'

function Chips({ title, items, variant = 'outline' }) {
  if (!items?.length) return null
  return (
    <section>
      <h2 className="mb-2 font-display font-semibold">{title}</h2>
      <div className="flex flex-wrap gap-2">
        {items.map((s) => (
          <Badge key={s} variant={variant}>
            {s}
          </Badge>
        ))}
      </div>
    </section>
  )
}

/** Admin preview of a career exactly as learners get it, with edit / publish / delete controls. */
export default function CareerDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)

  const query = useQuery({ queryKey: ['career', id], queryFn: () => fetchCareer(id) })
  const options = useQuery({ queryKey: ['admin', 'career-options'], queryFn: fetchCareerOptions })
  const career = query.data

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ['career', id] })
    queryClient.invalidateQueries({ queryKey: ['admin'] })
  }

  async function act(action, success) {
    setBusy(true)
    try {
      await action()
      toast.success(success)
      refresh()
    } catch (error) {
      toast.error(error.message ?? 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${career.title}" permanently? Learners who saved it will lose it, and this can't be undone.`)) return
    setBusy(true)
    try {
      await deleteCareer(career.id)
      toast.success('Career deleted')
      queryClient.invalidateQueries({ queryKey: ['admin'] })
      navigate(createPageUrl('Careers'))
    } catch (error) {
      toast.error(error.message ?? 'Could not delete the career')
      setBusy(false)
    }
  }

  if (query.isPending) return <LoadingState />
  if (query.isError) return <QueryError error={query.error} onRetry={() => query.refetch()} what="this career" />

  const titles = Object.fromEntries((options.data ?? []).map((o) => [o.id, o.title]))
  const hasSalary = career.salary_range_min != null || career.salary_range_max != null

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={createPageUrl('Careers')} className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          <ArrowLeft className="h-4 w-4" /> All careers
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil /> Edit
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => act(() => saveCareer(career.id, { featured: !career.featured }), career.featured ? 'Removed from featured' : 'Featured')}
          >
            <Star className={career.featured ? 'fill-amber-400 text-amber-400' : ''} /> {career.featured ? 'Unfeature' : 'Feature'}
          </Button>
          {career.status === 'published' ? (
            <Button variant="outline" disabled={busy} onClick={() => act(() => saveCareer(career.id, { status: 'draft' }), 'Moved to drafts')}>
              <EyeOff /> Unpublish
            </Button>
          ) : (
            <Button
              disabled={busy}
              onClick={() => {
                if (!career.category || !career.demand_level || (career.description ?? '').trim().length < 20) {
                  toast.error('Complete the category, demand and summary before publishing.')
                  setEditing(true)
                  return
                }
                act(() => saveCareer(career.id, { status: 'published' }), 'Published')
              }}
            >
              <Send /> Publish
            </Button>
          )}
          <Button variant="outline" className="text-destructive" disabled={busy} onClick={remove}>
            <Trash2 /> Delete
          </Button>
        </div>
      </div>

      <Panel className="flex flex-wrap items-center gap-2 py-3 md:py-3">
        <CareerStatusPill status={career.status} />
        <span className="text-sm text-muted-foreground">
          {careerCategoryLabel(career.category)}
          {career.slug && ` · /${career.slug}`} · Updated {formatDate(career.updated_at)}
        </span>
        {career.status !== 'published' && (
          <span className="w-full text-xs text-muted-foreground">Learners can&apos;t see this career until it is published.</span>
        )}
      </Panel>

      <div className="aspect-[16/7] w-full overflow-hidden rounded-xl bg-secondary">
        {career.image_url ? (
          <img src={career.image_url} alt={career.title} className="h-full w-full object-cover" />
        ) : (
          <div className="brand-gradient h-full w-full" aria-hidden="true" />
        )}
      </div>

      <div>
        <h1 className="font-display text-2xl font-bold">{career.title}</h1>
        {career.description && <p className="mt-2 font-medium text-foreground/80">{career.description}</p>}
        {career.overview && <p className="mt-3 whitespace-pre-line text-muted-foreground">{career.overview}</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        {career.demand_level && (
          <Badge variant="secondary" className="capitalize">
            <TrendingUp className="mr-1 h-3 w-3" /> {career.demand_level} demand
          </Badge>
        )}
        {career.duration_years != null && (
          <Badge variant="outline">
            <Clock className="mr-1 h-3 w-3" /> {career.duration_years} years study
          </Badge>
        )}
        {hasSalary && (
          <Badge variant="outline">
            <Wallet className="mr-1 h-3 w-3" />
            {[career.salary_range_min, career.salary_range_max]
              .filter((n) => n != null)
              .map((n) => `R${Number(n).toLocaleString('en-ZA')}`)
              .join(' – ')}{' '}
            / month
          </Badge>
        )}
      </div>

      <Chips title="Required subjects" items={career.required_subjects} />
      <Chips title="Recommended subjects" items={career.recommended_subjects} />
      <Chips title="Skills needed" items={career.skills_needed} variant="secondary" />
      <Chips title="Qualifications" items={career.qualifications} variant="secondary" />

      {career.roadmap_steps?.length > 0 && (
        <section>
          <h2 className="mb-4 font-display font-semibold">Roadmap</h2>
          <CareerRoadmap steps={career.roadmap_steps} />
        </section>
      )}

      {career.related_careers?.length > 0 && (
        <section>
          <h2 className="mb-2 font-display font-semibold">Related careers</h2>
          <div className="flex flex-wrap gap-2">
            {career.related_careers.map((relId) => (
              <Link
                key={relId}
                to={createPageUrl('CareerDetail', { id: relId })}
                className="rounded-full border border-border px-3 py-1.5 text-sm text-primary hover:bg-primary/5"
              >
                {titles[relId] ?? 'View career'}
              </Link>
            ))}
          </div>
        </section>
      )}

      {editing && (
        <CareerEditor key={career.id + career.updated_at} open onOpenChange={setEditing} career={career} onSaved={refresh} />
      )}
    </div>
  )
}
