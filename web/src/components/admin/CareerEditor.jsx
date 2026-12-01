import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { TagInput } from '@/components/admin/TagInput'
import { CAREER_CATEGORIES, DEMAND_LEVELS, NSC_SUBJECTS } from '@/lib/constants'
import { fetchCareerOptions, fileProblem, saveCareer, slugify, uploadCareerImage } from '@/lib/adminData'
import { cn } from '@/lib/utils'

const EMPTY = {
  title: '',
  slug: '',
  category: 'science_technology',
  description: '',
  overview: '',
  salary_range_min: '',
  salary_range_max: '',
  demand_level: 'medium',
  required_subjects: [],
  recommended_subjects: [],
  skills_needed: [],
  qualifications: [],
  duration_years: '',
  image_url: null,
  roadmap_steps: [],
  related_careers: [],
  featured: false,
}

function toForm(career) {
  if (!career) return EMPTY
  const form = { ...EMPTY }
  for (const key of Object.keys(EMPTY)) {
    if (career[key] != null) form[key] = career[key]
  }
  form.salary_range_min = career.salary_range_min ?? ''
  form.salary_range_max = career.salary_range_max ?? ''
  form.duration_years = career.duration_years ?? ''
  form.roadmap_steps = (career.roadmap_steps ?? []).map((s) => ({
    title: s.title ?? '',
    duration: s.duration ?? '',
    description: s.description ?? '',
  }))
  return form
}

function toNumber(value) {
  if (value === '' || value == null) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function validate(form, publishing) {
  const errors = {}
  if (form.title.trim().length < 3) errors.title = 'Give the career a title of at least 3 characters.'
  if (form.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug)) errors.slug = 'Use lowercase letters, numbers and dashes only.'
  const min = toNumber(form.salary_range_min)
  const max = toNumber(form.salary_range_max)
  if (form.salary_range_min !== '' && (min == null || min < 0)) errors.salary_range_min = 'Enter a positive amount.'
  if (form.salary_range_max !== '' && (max == null || max < 0)) errors.salary_range_max = 'Enter a positive amount.'
  if (min != null && max != null && min > max) errors.salary_range_max = 'The maximum must be at least the minimum.'
  if (form.duration_years !== '' && (toNumber(form.duration_years) == null || toNumber(form.duration_years) < 0)) {
    errors.duration_years = 'Enter the number of years, e.g. 4 or 3.5.'
  }
  form.roadmap_steps.forEach((step, i) => {
    if (!step.title.trim()) errors[`step-${i}`] = 'Each roadmap step needs a title.'
  })
  if (publishing) {
    if (!form.category) errors.category = 'Choose a category.'
    if (form.description.trim().length < 20) errors.description = 'Write a short summary (at least 20 characters).'
    if (!form.demand_level) errors.demand_level = 'Choose the demand level.'
  }
  return errors
}

function Field({ label, error, hint, children, required, className }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label className="text-sm font-semibold">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm'

function RoadmapEditor({ steps, onChange, errors }) {
  function patch(i, field, val) {
    onChange(steps.map((s, idx) => (idx === i ? { ...s, [field]: val } : s)))
  }
  function move(i, delta) {
    const next = [...steps]
    const [item] = next.splice(i, 1)
    next.splice(i + delta, 0, item)
    onChange(next)
  }

  return (
    <div className="space-y-3">
      {steps.map((step, i) => (
        <div key={i} className="rounded-lg border border-border p-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {i + 1}
            </span>
            <Input
              value={step.title}
              placeholder="Step title, e.g. Complete matric with Maths & Physical Sciences"
              maxLength={140}
              onChange={(e) => patch(i, 'title', e.target.value)}
            />
            <Input
              value={step.duration}
              placeholder="Duration"
              maxLength={40}
              className="w-32 shrink-0"
              onChange={(e) => patch(i, 'duration', e.target.value)}
            />
            <div className="flex shrink-0">
              <Button type="button" size="icon" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move step up">
                <ArrowUp />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={i === steps.length - 1}
                onClick={() => move(i, 1)}
                aria-label="Move step down"
              >
                <ArrowDown />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => onChange(steps.filter((_, idx) => idx !== i))}
                aria-label="Remove step"
              >
                <Trash2 />
              </Button>
            </div>
          </div>
          <Textarea
            rows={2}
            maxLength={1000}
            className="mt-2"
            placeholder="What the learner does in this step"
            value={step.description}
            onChange={(e) => patch(i, 'description', e.target.value)}
          />
          {errors[`step-${i}`] && <p className="mt-1 text-xs text-destructive">{errors[`step-${i}`]}</p>}
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...steps, { title: '', duration: '', description: '' }])}>
        <Plus /> Add step
      </Button>
    </div>
  )
}

function RelatedPicker({ value, onChange, options, selfId }) {
  const [query, setQuery] = useState('')
  const byId = Object.fromEntries((options ?? []).map((o) => [o.id, o]))
  const matches = (options ?? [])
    .filter((o) => o.id !== selfId && !value.includes(o.id))
    .filter((o) => !query || o.title.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 8)

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((id) => (
            <span key={id} className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary">
              {byId[id]?.title ?? 'Unknown career'}
              {byId[id]?.status === 'draft' && <span className="text-muted-foreground">(draft)</span>}
              <button type="button" aria-label="Remove" onClick={() => onChange(value.filter((v) => v !== id))}>
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search careers to link…" />
      {query && (
        <ul className="max-h-48 overflow-y-auto rounded-md border border-border">
          {matches.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-secondary"
                onClick={() => {
                  onChange([...value, o.id])
                  setQuery('')
                }}
              >
                {o.title}
                {o.status === 'draft' && <span className="text-xs text-muted-foreground">Draft</span>}
              </button>
            </li>
          ))}
          {!matches.length && <li className="px-3 py-2 text-sm text-muted-foreground">No matching careers.</li>}
        </ul>
      )}
    </div>
  )
}

/** Create or edit any field of a career. Only admins reach this; the database refuses anyone else. */
export function CareerEditor({ open, onOpenChange, career, onSaved }) {
  const [form, setForm] = useState(() => toForm(career))
  const [errors, setErrors] = useState({})
  const [image, setImage] = useState(null)
  const [saving, setSaving] = useState(null)
  const [slugTouched, setSlugTouched] = useState(Boolean(career?.slug))
  const imageInput = useRef(null)

  const options = useQuery({ queryKey: ['admin', 'career-options'], queryFn: fetchCareerOptions, enabled: open })

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }))
    setErrors((e) => ({ ...e, [field]: undefined }))
  }

  async function save(status) {
    const publishing = status === 'published'
    const found = validate(form, publishing)
    setErrors(found)
    if (Object.keys(found).length) {
      toast.error('Fix the highlighted fields first.')
      return
    }
    setSaving(status)
    try {
      const image_url = image ? await uploadCareerImage(image.file) : form.image_url
      const saved = await saveCareer(career?.id, {
        title: form.title.trim(),
        slug: (form.slug || slugify(form.title)) || null,
        category: form.category || null,
        description: form.description.trim() || null,
        overview: form.overview.trim() || null,
        salary_range_min: toNumber(form.salary_range_min),
        salary_range_max: toNumber(form.salary_range_max),
        demand_level: form.demand_level || null,
        required_subjects: form.required_subjects,
        recommended_subjects: form.recommended_subjects,
        skills_needed: form.skills_needed,
        qualifications: form.qualifications,
        duration_years: toNumber(form.duration_years),
        image_url,
        roadmap_steps: form.roadmap_steps.map((s, i) => ({
          step: i + 1,
          title: s.title.trim(),
          duration: s.duration.trim() || null,
          description: s.description.trim() || null,
        })),
        related_careers: form.related_careers,
        featured: form.featured,
        status,
      })
      toast.success(publishing ? 'Published — learners can see it now' : 'Saved as draft')
      onSaved(saved)
      onOpenChange(false)
    } catch (error) {
      toast.error(error.message ?? 'Could not save the career')
    } finally {
      setSaving(null)
    }
  }

  const preview = image?.preview ?? form.image_url
  const published = career?.status === 'published'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{career ? 'Edit career' : 'New career'}</DialogTitle>
          <p className="text-sm text-muted-foreground">Fields marked * are needed to publish. Drafts are only visible to admins.</p>
        </DialogHeader>

        <div className="grid gap-6">
          <Field label="Cover image" hint="JPG, PNG or WebP, up to 5 MB.">
            <div className="flex items-center gap-4">
              {preview ? (
                <img src={preview} alt="Cover preview" className="h-24 w-40 rounded-lg border border-border object-cover" />
              ) : (
                <div className="brand-gradient h-24 w-40 rounded-lg" aria-hidden="true" />
              )}
              <div className="flex flex-col gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => imageInput.current?.click()}>
                  <ImagePlus /> {preview ? 'Replace image' : 'Upload image'}
                </Button>
                {preview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setImage(null)
                      update('image_url', null)
                    }}
                  >
                    <X /> Remove
                  </Button>
                )}
              </div>
              <input
                ref={imageInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  const problem = fileProblem(file, 'cover')
                  if (problem) toast.error(problem)
                  else setImage({ file, preview: URL.createObjectURL(file) })
                }}
              />
            </div>
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Title" error={errors.title} required>
              <Input
                value={form.title}
                maxLength={120}
                onChange={(e) => {
                  update('title', e.target.value)
                  if (!slugTouched) update('slug', slugify(e.target.value))
                }}
              />
            </Field>
            <Field label="URL slug" error={errors.slug} hint="Auto-filled from the title. Must be unique.">
              <Input
                value={form.slug ?? ''}
                maxLength={80}
                onChange={(e) => {
                  setSlugTouched(true)
                  update('slug', e.target.value.toLowerCase())
                }}
              />
            </Field>
            <Field label="Category" error={errors.category} required>
              <select value={form.category ?? ''} onChange={(e) => update('category', e.target.value)} className={selectClass}>
                <option value="">Choose…</option>
                {CAREER_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Demand in South Africa" error={errors.demand_level} required>
              <select value={form.demand_level ?? ''} onChange={(e) => update('demand_level', e.target.value)} className={selectClass}>
                <option value="">Choose…</option>
                {DEMAND_LEVELS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Summary" error={errors.description} hint="One or two sentences shown on career cards." required>
            <Textarea rows={2} maxLength={400} value={form.description} onChange={(e) => update('description', e.target.value)} />
          </Field>

          <Field label="Overview" hint="The full write-up on the career page: what the work involves, where people work, typical day.">
            <Textarea rows={6} maxLength={6000} value={form.overview} onChange={(e) => update('overview', e.target.value)} />
          </Field>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Salary from (R / month)" error={errors.salary_range_min}>
              <Input type="number" min={0} step={500} value={form.salary_range_min} onChange={(e) => update('salary_range_min', e.target.value)} />
            </Field>
            <Field label="Salary to (R / month)" error={errors.salary_range_max}>
              <Input type="number" min={0} step={500} value={form.salary_range_max} onChange={(e) => update('salary_range_max', e.target.value)} />
            </Field>
            <Field label="Years of study" error={errors.duration_years}>
              <Input type="number" min={0} step={0.5} value={form.duration_years} onChange={(e) => update('duration_years', e.target.value)} />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Required school subjects" hint="Pick from the list or type your own and press Enter.">
              <TagInput
                value={form.required_subjects}
                onChange={(v) => update('required_subjects', v)}
                suggestions={NSC_SUBJECTS}
                placeholder="e.g. Mathematics"
              />
            </Field>
            <Field label="Recommended subjects">
              <TagInput
                value={form.recommended_subjects}
                onChange={(v) => update('recommended_subjects', v)}
                suggestions={NSC_SUBJECTS}
                placeholder="e.g. Physical Sciences"
              />
            </Field>
            <Field label="Skills needed">
              <TagInput value={form.skills_needed} onChange={(v) => update('skills_needed', v)} placeholder="e.g. Problem solving" />
            </Field>
            <Field label="Qualifications">
              <TagInput value={form.qualifications} onChange={(v) => update('qualifications', v)} placeholder="e.g. BSc Computer Science" />
            </Field>
          </div>

          <Field label="Roadmap" hint="The steps from school to working in this career, in order.">
            <RoadmapEditor steps={form.roadmap_steps} onChange={(v) => update('roadmap_steps', v)} errors={errors} />
          </Field>

          <Field label="Related careers" hint="Shown at the bottom of the career page.">
            <RelatedPicker
              value={form.related_careers}
              onChange={(v) => update('related_careers', v)}
              options={options.data}
              selfId={career?.id}
            />
          </Field>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.featured} onChange={(e) => update('featured', e.target.checked)} />
            Feature this career at the top of learners&apos; lists
          </label>
        </div>

        <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={Boolean(saving)}>
            Cancel
          </Button>
          <Button variant="outline" onClick={() => save('draft')} disabled={Boolean(saving)}>
            {saving === 'draft' ? 'Saving…' : published ? 'Unpublish & save draft' : 'Save draft'}
          </Button>
          <Button onClick={() => save('published')} disabled={Boolean(saving)}>
            {saving === 'published' ? 'Publishing…' : published ? 'Save changes' : 'Publish'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
