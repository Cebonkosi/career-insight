import { useState } from 'react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { TagInput } from '@/components/admin/TagInput'
import { GENDER_LABELS, GRADES, NSC_SUBJECTS, PROVINCES, RACE_LABELS } from '@/lib/constants'
import { saveProfile } from '@/lib/adminData'
import { cn } from '@/lib/utils'

const TEXT_FIELDS = ['display_name', 'bio', 'phone', 'email', 'city', 'province', 'school', 'organization_name', 'website', 'address', 'gender', 'race', 'date_of_birth']

function toForm(p) {
  const form = {}
  for (const key of TEXT_FIELDS) form[key] = p[key] ?? ''
  form.grade = p.grade ?? ''
  form.subjects = p.subjects ?? []
  form.interests = p.interests ?? []
  form.child_grades = p.child_grades ?? []
  form.knows_career = p.knows_career
  form.has_child_in_school = p.has_child_in_school
  return form
}

function Field({ label, error, hint, children, className }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label className="text-sm font-semibold">{label}</Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm'

function YesNo({ value, onChange }) {
  return (
    <select value={value == null ? '' : String(value)} onChange={(e) => onChange(e.target.value === '' ? null : e.target.value === 'true')} className={selectClass}>
      <option value="">Not answered</option>
      <option value="true">Yes</option>
      <option value="false">No</option>
    </select>
  )
}

function validate(form) {
  const errors = {}
  if (form.display_name.trim().length < 2) errors.display_name = 'Enter a name of at least 2 characters.'
  if (form.email && !/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'Enter a valid email address.'
  if (form.website && !/^https?:\/\/\S+\.\S+/.test(form.website.trim())) errors.website = 'Use a full link starting with https://'
  if (form.phone && !/^[+\d][\d\s()-]{6,}$/.test(form.phone.trim())) errors.phone = 'Enter a valid phone number.'
  if (form.date_of_birth && new Date(form.date_of_birth) > new Date()) errors.date_of_birth = 'The date of birth is in the future.'
  return errors
}

/**
 * Edit every profile field for a person. The sections shown follow their role,
 * matching what each role fills in during onboarding in the mobile app.
 */
export function ProfileEditor({ open, onOpenChange, person, isOwn, onSaved }) {
  const [form, setForm] = useState(() => toForm(person))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const role = person.role

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }))
    setErrors((e) => ({ ...e, [field]: undefined }))
  }

  async function save() {
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return toast.error('Fix the highlighted fields first.')

    const fields = {}
    for (const key of TEXT_FIELDS) fields[key] = form[key].trim() || null
    fields.display_name = form.display_name.trim()
    if (role === 'student') {
      fields.grade = form.grade === '' ? null : Number(form.grade)
      fields.subjects = form.subjects
      fields.interests = form.interests
      fields.knows_career = form.knows_career
    }
    if (role === 'parent') {
      fields.child_grades = form.child_grades
      fields.has_child_in_school = form.has_child_in_school
    }
    // Only send what changed, so the audit log shows exactly what was edited.
    const changed = Object.fromEntries(
      Object.entries(fields).filter(([k, v]) => JSON.stringify(v ?? null) !== JSON.stringify(person[k] ?? null))
    )
    if (!Object.keys(changed).length) {
      onOpenChange(false)
      return
    }

    setSaving(true)
    try {
      const saved = await saveProfile(person.id, changed)
      toast.success(isOwn ? 'Your profile is updated' : `${saved.display_name}'s profile is updated`)
      onSaved(saved)
      onOpenChange(false)
    } catch (error) {
      toast.error(error.message ?? 'Could not save the profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{isOwn ? 'Edit your profile' : `Edit ${person.display_name}`}</DialogTitle>
          {!isOwn && <p className="text-sm text-muted-foreground">Every change you make here is recorded in the audit log.</p>}
        </DialogHeader>

        <div className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Display name" error={errors.display_name}>
              <Input value={form.display_name} maxLength={80} onChange={(e) => update('display_name', e.target.value)} />
            </Field>
            <Field label="Contact email" error={errors.email} hint={role === 'contributor' ? 'Shown to learners on their profile.' : 'Can differ from the sign-in email.'}>
              <Input type="email" value={form.email} maxLength={120} onChange={(e) => update('email', e.target.value)} />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <Input value={form.phone} maxLength={30} onChange={(e) => update('phone', e.target.value)} />
            </Field>
            <Field label="Town / city">
              <Input value={form.city} maxLength={80} onChange={(e) => update('city', e.target.value)} />
            </Field>
            <Field label="Province">
              <select value={form.province} onChange={(e) => update('province', e.target.value)} className={selectClass}>
                <option value="">Not set</option>
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Bio">
            <Textarea rows={3} maxLength={600} value={form.bio} onChange={(e) => update('bio', e.target.value)} />
          </Field>

          {role === 'student' && (
            <>
              <h3 className="border-t border-border pt-4 font-display text-lg font-semibold">Learner details</h3>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="School">
                  <Input value={form.school} maxLength={120} onChange={(e) => update('school', e.target.value)} />
                </Field>
                <Field label="Grade">
                  <select value={form.grade} onChange={(e) => update('grade', e.target.value)} className={selectClass}>
                    <option value="">Not set</option>
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        Grade {g}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Date of birth" error={errors.date_of_birth}>
                  <Input type="date" value={form.date_of_birth} onChange={(e) => update('date_of_birth', e.target.value)} />
                </Field>
                <Field label="Knows their career?">
                  <YesNo value={form.knows_career} onChange={(v) => update('knows_career', v)} />
                </Field>
                <Field label="Gender">
                  <select value={form.gender} onChange={(e) => update('gender', e.target.value)} className={selectClass}>
                    <option value="">Not set</option>
                    {Object.entries(GENDER_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Race">
                  <select value={form.race} onChange={(e) => update('race', e.target.value)} className={selectClass}>
                    <option value="">Not set</option>
                    {Object.entries(RACE_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Subjects">
                <TagInput value={form.subjects} onChange={(v) => update('subjects', v)} suggestions={NSC_SUBJECTS} placeholder="e.g. Mathematics" />
              </Field>
              <Field label="Interests">
                <TagInput value={form.interests} onChange={(v) => update('interests', v)} placeholder="e.g. Engineering" />
              </Field>
            </>
          )}

          {role === 'parent' && (
            <>
              <h3 className="border-t border-border pt-4 font-display text-lg font-semibold">Parent details</h3>
              <Field label="Has a child in school?">
                <YesNo value={form.has_child_in_school} onChange={(v) => update('has_child_in_school', v)} />
              </Field>
              <Field label="Children's grades">
                <div className="flex flex-wrap gap-2">
                  {GRADES.map((g) => {
                    const on = form.child_grades.includes(g)
                    return (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={on}
                        onClick={() => update('child_grades', on ? form.child_grades.filter((x) => x !== g) : [...form.child_grades, g].sort((a, b) => a - b))}
                        className={cn(
                          'rounded-full border px-3 py-1.5 text-xs font-semibold',
                          on ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-secondary'
                        )}
                      >
                        Grade {g}
                      </button>
                    )
                  })}
                </div>
              </Field>
            </>
          )}

          {role === 'contributor' && (
            <>
              <h3 className="border-t border-border pt-4 font-display text-lg font-semibold">Organisation</h3>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Organisation name">
                  <Input value={form.organization_name} maxLength={120} onChange={(e) => update('organization_name', e.target.value)} />
                </Field>
                <Field label="Website" error={errors.website}>
                  <Input value={form.website} placeholder="https://" onChange={(e) => update('website', e.target.value)} />
                </Field>
              </div>
              <Field label="Address">
                <Textarea rows={2} maxLength={300} value={form.address} onChange={(e) => update('address', e.target.value)} />
              </Field>
            </>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-border pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
