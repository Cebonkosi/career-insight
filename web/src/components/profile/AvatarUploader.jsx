import { useRef, useState } from 'react'
import { Camera, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { GradientAvatar } from '@/components/admin/GradientAvatar'
import { fileProblem, uploadAvatar } from '@/lib/adminData'

/**
 * Profile photo with change / remove controls. `onChange(url | null)` saves it.
 * Pass `canUpload={false}` to only allow removing (e.g. an admin taking down someone's photo).
 */
export function AvatarUploader({ url, name, onChange, canUpload = true, canEdit = true }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)

  async function run(task) {
    setBusy(true)
    try {
      await task()
    } catch (error) {
      toast.error(error.message ?? 'Could not update the photo')
    } finally {
      setBusy(false)
    }
  }

  async function handleFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const problem = fileProblem(file, 'cover')
    if (problem) return toast.error(problem.replace('Cover images', 'Photos'))
    run(async () => onChange(await uploadAvatar(file)))
  }

  return (
    <div className="relative h-24 w-24 shrink-0">
      <GradientAvatar name={name} src={url} className="h-24 w-24 text-2xl" />
      {canEdit && canUpload && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow disabled:opacity-60"
          aria-label="Change photo"
          title="Change photo"
        >
          <Camera className="h-4 w-4" />
        </button>
      )}
      {canEdit && url && (
        <button
          type="button"
          onClick={() => window.confirm('Remove this profile photo?') && run(() => onChange(null))}
          disabled={busy}
          className="absolute bottom-0 left-0 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-destructive shadow disabled:opacity-60"
          aria-label="Remove photo"
          title="Remove photo"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFile} />
    </div>
  )
}
