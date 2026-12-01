import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Copy, Download, Eye, EyeOff, Pencil, Plus, Send, Star, Trash2 } from 'lucide-react'
import {
  AdminPageHeader,
  CareerStatusPill,
  FilterSelect,
  FilterTabs,
  Pagination,
  Panel,
  Pill,
  QueryError,
  SearchBox,
  downloadCsv,
  formatShortDate,
} from '@/components/admin/AdminUi'
import { CareerEditor } from '@/components/admin/CareerEditor'
import { Button } from '@/components/ui/button'
import {
  CAREER_PAGE_SIZE,
  CAREER_TABS,
  deleteCareer,
  duplicateCareer,
  fetchCareerStatusCounts,
  fetchCareers,
  fetchCareersForExport,
  saveCareer,
} from '@/lib/adminData'
import { CAREER_CATEGORIES, DEMAND_LEVELS, careerCategoryLabel } from '@/lib/constants'
import { createPageUrl } from '@/lib/utils'

const DEMAND_TONE = { high: 'success', medium: 'primary', low: 'muted' }

function salary(career) {
  const { salary_range_min: min, salary_range_max: max } = career
  if (min == null && max == null) return '—'
  const fmt = (n) => `R${Number(n).toLocaleString('en-ZA')}`
  if (min != null && max != null) return `${fmt(min)} – ${fmt(max)}`
  return min != null ? `From ${fmt(min)}` : `Up to ${fmt(max)}`
}

/** Admin career library: create, edit, publish, feature, duplicate and delete careers. */
export default function Careers() {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [demand, setDemand] = useState('')
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState(null) // null | 'new' | career
  const [busyId, setBusyId] = useState(null)

  const filters = { status, search, category, demand }
  const counts = useQuery({ queryKey: ['admin', 'career-counts'], queryFn: fetchCareerStatusCounts })
  const list = useQuery({
    queryKey: ['admin', 'careers', { ...filters, page }],
    queryFn: () => fetchCareers({ ...filters, page }),
    placeholderData: keepPreviousData,
  })
  const rows = list.data?.rows ?? []

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ['admin'] })
    queryClient.invalidateQueries({ queryKey: ['career'] })
  }

  async function run(career, action, success) {
    setBusyId(career.id)
    try {
      await action()
      toast.success(success)
      refresh()
    } catch (error) {
      toast.error(error.message ?? 'Something went wrong')
    } finally {
      setBusyId(null)
    }
  }

  function togglePublish(career) {
    if (career.status === 'published') {
      if (!window.confirm(`Unpublish "${career.title}"? Learners will no longer see it.`)) return
      return run(career, () => saveCareer(career.id, { status: 'draft' }), 'Moved to drafts')
    }
    if (!career.category || !career.demand_level || (career.description ?? '').trim().length < 20) {
      toast.error('Complete the category, demand and summary before publishing.')
      setEditing(career)
      return
    }
    return run(career, () => saveCareer(career.id, { status: 'published' }), 'Published')
  }

  function toggleFeatured(career) {
    return run(
      career,
      () => saveCareer(career.id, { featured: !career.featured }),
      career.featured ? 'Removed from featured' : 'Featured'
    )
  }

  function duplicate(career) {
    return run(career, () => duplicateCareer(career), 'Copied as a new draft')
  }

  function remove(career) {
    if (!window.confirm(`Delete "${career.title}" permanently? Learners who saved it will lose it, and this can't be undone.`)) return
    return run(career, () => deleteCareer(career.id), 'Career deleted')
  }

  async function exportList() {
    try {
      const all = await fetchCareersForExport(filters)
      downloadCsv(
        `careers-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Title', 'Category', 'Demand', 'Status', 'Featured', 'Salary min', 'Salary max', 'Years of study', 'Required subjects', 'Updated'],
        all.map((c) => [
          c.title,
          careerCategoryLabel(c.category),
          c.demand_level,
          c.status,
          c.featured ? 'Yes' : 'No',
          c.salary_range_min,
          c.salary_range_max,
          c.duration_years,
          (c.required_subjects ?? []).join('; '),
          c.updated_at,
        ])
      )
    } catch (error) {
      toast.error(error.message ?? 'Could not export the list')
    }
  }

  return (
    <div className="mx-auto max-w-[1180px] space-y-6 px-4 py-8 md:px-8">
      <AdminPageHeader
        title="Careers"
        description="The career library learners browse. Create, edit, publish and feature careers."
        actions={
          <Button className="h-11 rounded-xl" onClick={() => setEditing('new')}>
            <Plus /> New career
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          tabs={CAREER_TABS}
          value={status}
          counts={counts.data}
          onChange={(value) => {
            setPage(0)
            const next = new URLSearchParams(params)
            if (value) next.set('status', value)
            else next.delete('status')
            setParams(next, { replace: true })
          }}
        />
        <SearchBox
          value={search}
          onChange={(value) => {
            setSearch(value)
            setPage(0)
          }}
          placeholder="Search title or summary"
        />
        <FilterSelect
          label="All categories"
          value={category}
          options={CAREER_CATEGORIES}
          onChange={(value) => {
            setCategory(value)
            setPage(0)
          }}
        />
        <FilterSelect
          label="Any demand"
          value={demand}
          options={DEMAND_LEVELS}
          onChange={(value) => {
            setDemand(value)
            setPage(0)
          }}
        />
        <Button variant="outline" className="h-12 rounded-xl text-primary" onClick={exportList}>
          <Download /> Export
        </Button>
      </div>

      <Panel className="overflow-hidden p-0 md:p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left">
            <thead className="bg-secondary/60">
              <tr className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="py-3 pl-4 pr-4">Career</th>
                <th className="py-3 pr-4">Category</th>
                <th className="py-3 pr-4">Demand</th>
                <th className="py-3 pr-4">Salary</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Updated</th>
                <th className="py-3 pr-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((career) => {
                const busy = busyId === career.id
                return (
                  <tr key={career.id} className="border-t border-border hover:bg-secondary/40">
                    <td className="py-3 pl-4 pr-4">
                      <Link to={createPageUrl('CareerDetail', { id: career.id })} className="flex items-center gap-3">
                        {career.image_url ? (
                          <img src={career.image_url} alt="" className="h-10 w-14 shrink-0 rounded-md object-cover" />
                        ) : (
                          <div className="brand-gradient h-10 w-14 shrink-0 rounded-md" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-[15px] font-medium hover:underline">
                            {career.title}
                            {career.featured && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-label="Featured" />}
                          </p>
                          <p className="line-clamp-1 max-w-[280px] text-xs text-muted-foreground">
                            {career.description || 'No summary yet'}
                          </p>
                        </div>
                      </Link>
                    </td>
                    <td className="py-3 pr-4 text-sm">{careerCategoryLabel(career.category)}</td>
                    <td className="py-3 pr-4">
                      {career.demand_level ? (
                        <Pill tone={DEMAND_TONE[career.demand_level]} className="capitalize">
                          {career.demand_level}
                        </Pill>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 pr-4 text-sm">{salary(career)}</td>
                    <td className="py-3 pr-4">
                      <CareerStatusPill status={career.status} />
                    </td>
                    <td className="py-3 pr-4 text-sm text-muted-foreground">{formatShortDate(career.updated_at)}</td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-0.5">
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-primary" onClick={() => setEditing(career)} title="Edit" aria-label="Edit">
                          <Pencil />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          disabled={busy}
                          onClick={() => togglePublish(career)}
                          title={career.status === 'published' ? 'Unpublish' : 'Publish'}
                          aria-label={career.status === 'published' ? 'Unpublish' : 'Publish'}
                        >
                          {career.status === 'published' ? <EyeOff /> : <Send />}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          disabled={busy}
                          onClick={() => toggleFeatured(career)}
                          title={career.featured ? 'Unfeature' : 'Feature'}
                          aria-label={career.featured ? 'Unfeature' : 'Feature'}
                        >
                          <Star className={career.featured ? 'fill-amber-400 text-amber-400' : ''} />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" disabled={busy} onClick={() => duplicate(career)} title="Duplicate" aria-label="Duplicate">
                          <Copy />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-destructive"
                          disabled={busy}
                          onClick={() => remove(career)}
                          title="Delete"
                          aria-label="Delete"
                        >
                          <Trash2 />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" asChild title="Preview" aria-label="Preview">
                          <Link to={createPageUrl('CareerDetail', { id: career.id })}>
                            <Eye />
                          </Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={7}>
                    {list.isError ? (
                      <QueryError error={list.error} onRetry={() => list.refetch()} what="careers" />
                    ) : (
                      <p className="py-12 text-center text-sm text-muted-foreground">
                        {list.isPending ? 'Loading…' : 'No careers match these filters.'}
                      </p>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-border">
          <Pagination page={page} pageSize={CAREER_PAGE_SIZE} total={list.data?.total ?? 0} onPage={setPage} noun="careers" />
        </div>
      </Panel>

      {editing && (
        <CareerEditor
          key={editing === 'new' ? 'new' : editing.id}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          career={editing === 'new' ? null : editing}
          onSaved={refresh}
        />
      )}
    </div>
  )
}
