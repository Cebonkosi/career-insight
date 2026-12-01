import { useId, useState } from 'react'
import { X } from 'lucide-react'

/** Free-text tags: type and press Enter (or comma) to add; click × to remove. */
export function TagInput({ value, onChange, placeholder, suggestions }) {
  const [draft, setDraft] = useState('')
  const listId = useId()

  function add(raw) {
    const items = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase()))
    if (items.length) onChange([...value, ...items])
    setDraft('')
  }

  return (
    <div className="rounded-md border border-input bg-background p-2">
      {value.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
              {tag}
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() => onChange(value.filter((t) => t !== tag))}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        value={draft}
        list={suggestions ? listId : undefined}
        onChange={(e) => {
          const next = e.target.value
          // Picking from the datalist fires a change with the full suggestion.
          if (suggestions?.includes(next)) add(next)
          else setDraft(next)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault()
            add(draft)
          } else if (e.key === 'Backspace' && !draft && value.length) {
            onChange(value.slice(0, -1))
          }
        }}
        onBlur={() => draft.trim() && add(draft)}
        placeholder={placeholder}
        className="w-full bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
      />
      {suggestions && (
        <datalist id={listId}>
          {suggestions
            .filter((s) => !value.includes(s))
            .map((s) => (
              <option key={s} value={s} />
            ))}
        </datalist>
      )}
    </div>
  )
}
