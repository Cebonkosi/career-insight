import { useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Download } from 'lucide-react'
import {
  AdminPageHeader,
  FilterSelect,
  FilterTabs,
  Pagination,
  Panel,
  QueryError,
  SearchBox,
  downloadCsv,
  formatDateTime,
} from '@/components/admin/AdminUi'
import { Button } from '@/components/ui/button'
import { SIGN_INS_PAGE_SIZE, fetchSignIns, fetchSignInsForExport } from '@/lib/adminData'
import { GENDER_LABELS, PLATFORM_LABELS, PROVINCES } from '@/lib/constants'

const ROLE_TABS = [
  { value: '', label: 'Everyone' },
  { value: 'student', label: 'Students' },
  { value: 'parent', label: 'Parents' },
  { value: 'contributor', label: 'Contributors' },
  { value: 'tutor', label: 'Tutors' },
  { value: 'admin', label: 'Admins' },
]

const ROLE_LABELS = Object.fromEntries(ROLE_TABS.slice(1).map((t) => [t.value, t.label.slice(0, -1)]))

const PERIODS = [
  { value: '1', label: 'Last 24 hours' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
]

function sinceFor(days) {
  return days ? new Date(Date.now() - Number(days) * 86_400_000).toISOString() : null
}

/** School for students, organisation for everyone else. */
function placeOf(row) {
  return row.role === 'student' ? row.school : row.organization_name
}

function gradeOf(row) {
  if (row.role === 'student') return row.grade ? `Grade ${row.grade}` : ''
  if (row.role === 'parent' && row.child_grades?.length) return `Child: ${row.child_grades.join(', ')}`
  return ''
}

/** Who signed in or opened the app, and where they are from — for reporting and audits. */
export default function AdminSignIns() {
  const [role, setRole] = useState('')
  const [province, setProvince] = useState('')
  const [period, setPeriod] = useState('7')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [exporting, setExporting] = useState(false)
  // Fix the window when the period changes so paging doesn't drift.
  const since = useMemo(() => sinceFor(period), [period])
  const filters = { role, province, since, search }

  const log = useQuery({
    queryKey: ['admin', 'sign-ins', { ...filters, page }],
    queryFn: () => fetchSignIns({ ...filters, page }),
    placeholderData: keepPreviousData,
  })
  const rows = log.data?.rows ?? []

  function reset(setter) {
    return (value) => {
      setter(value)
      setPage(0)
    }
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const all = await fetchSignInsForExport(filters)
      downloadCsv(
        `career-insight-sign-ins-${new Date().toISOString().slice(0, 10)}.csv`,
        ['When', 'Name', 'Email', 'Role', 'School / organisation', 'Town', 'Province', 'Grade', 'Gender', 'Device'],
        all.map((r) => [
          formatDateTime(r.created_at),
          r.display_name ?? '(no profile yet)',
          r.email,
          ROLE_LABELS[r.role] ?? '',
          placeOf(r),
          r.city,
          r.province,
          gradeOf(r),
          GENDER_LABELS[r.gender],
          PLATFORM_LABELS[r.platform] ?? r.platform,
        ])
      )
    } catch (error) {
      toast.error(error.message ?? 'Could not export sign-ins')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="mx-auto max-w-[1180px] space-y-6 px-4 py-8 md:px-8">
      <AdminPageHeader
        title="Sign-ins"
        description="Who has signed in or opened the app, and where they are from. Repeat visits within 30 minutes count once."
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={exporting}>
            <Download /> {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
        }
      />

      <FilterTabs tabs={ROLE_TABS} value={role} onChange={reset(setRole)} />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={reset(setSearch)} placeholder="Search name, school, town or email" />
        <FilterSelect
          label="All provinces"
          value={province}
          onChange={reset(setProvince)}
          options={PROVINCES.map((p) => ({ value: p, label: p }))}
        />
        <FilterSelect label="All time" value={period} onChange={reset(setPeriod)} options={PERIODS} />
      </div>

      <Panel className="overflow-hidden p-0 md:p-0">
        {log.isError ? (
          <QueryError error={log.error} onRetry={() => log.refetch()} what="sign-ins" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left">
              <thead className="bg-secondary/60">
                <tr className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="py-3 pl-5 pr-4">When</th>
                  <th className="py-3 pr-4">Person</th>
                  <th className="py-3 pr-4">Role</th>
                  <th className="py-3 pr-4">School / organisation</th>
                  <th className="py-3 pr-4">Town, province</th>
                  <th className="py-3 pr-4">Grade</th>
                  <th className="py-3 pr-4">Gender</th>
                  <th className="py-3 pr-5">Device</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-border align-top text-sm">
                    <td className="whitespace-nowrap py-3 pl-5 pr-4 text-muted-foreground">{formatDateTime(r.created_at)}</td>
                    <td className="max-w-[200px] py-3 pr-4">
                      <p className="truncate font-medium">{r.display_name ?? 'No profile yet'}</p>
                      <p className="truncate text-xs text-muted-foreground">{r.email}</p>
                    </td>
                    <td className="py-3 pr-4">{ROLE_LABELS[r.role] ?? '—'}</td>
                    <td className="max-w-[200px] truncate py-3 pr-4">{placeOf(r) || '—'}</td>
                    <td className="py-3 pr-4">{[r.city, r.province].filter(Boolean).join(', ') || '—'}</td>
                    <td className="whitespace-nowrap py-3 pr-4">{gradeOf(r) || '—'}</td>
                    <td className="py-3 pr-4">{GENDER_LABELS[r.gender] ?? '—'}</td>
                    <td className="py-3 pr-5 text-muted-foreground">{PLATFORM_LABELS[r.platform] ?? '—'}</td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                      {log.isPending ? 'Loading…' : 'No sign-ins match these filters.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-border">
          <Pagination page={page} pageSize={SIGN_INS_PAGE_SIZE} total={log.data?.total ?? 0} onPage={setPage} noun="sign-ins" />
        </div>
      </Panel>

      <p className="text-xs text-muted-foreground">
        Sign-ins are recorded from the app and this admin panel from now on; earlier visits aren&apos;t in this list.
        Personal details are visible to admins only.
      </p>
    </div>
  )
}
