import { useState } from 'react'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { MAX_POLL_OPTIONS, MAX_POLL_OPTION_LENGTH, MIN_POLL_OPTIONS, savePoll } from '@/lib/adminData'

function blankOption() {
  return { key: crypto.randomUUID(), label: '' }
}

function initialOptions(poll) {
  if (poll?.poll_options?.length) return poll.poll_options.map((o) => ({ key: o.id, id: o.id, label: o.label, votes: o.votes_count }))
  return [blankOption(), blankOption()]
}

/** Create a poll, or change its question and options (2–4). Removing an option deletes its votes. */
export function PollEditor({ open, onOpenChange, poll, onSaved }) {
  const [question, setQuestion] = useState(poll?.content ?? '')
  const [options, setOptions] = useState(() => initialOptions(poll))
  const [saving, setSaving] = useState(false)

  function patch(i, label) {
    setOptions((list) => list.map((o, idx) => (idx === i ? { ...o, label } : o)))
  }
  function move(i, delta) {
    setOptions((list) => {
      const next = [...list]
      const [item] = next.splice(i, 1)
      next.splice(i + delta, 0, item)
      return next
    })
  }

  async function save() {
    const cleaned = options.map((o) => ({ ...o, label: o.label.trim() }))
    if (question.trim().length < 5) return toast.error('Write a question of at least 5 characters.')
    if (cleaned.some((o) => !o.label)) return toast.error('Fill in every option, or remove the empty ones.')
    const labels = cleaned.map((o) => o.label.toLowerCase())
    if (new Set(labels).size !== labels.length) return toast.error('Each option must be different.')

    const removedVotes = (poll?.poll_options ?? [])
      .filter((o) => !cleaned.some((c) => c.id === o.id))
      .reduce((sum, o) => sum + o.votes_count, 0)
    if (removedVotes && !window.confirm(`Removing options will delete ${removedVotes} vote(s). Those voters can vote again. Continue?`)) return

    setSaving(true)
    try {
      const id = await savePoll(poll?.id, question.trim(), cleaned)
      toast.success(poll ? 'Poll updated' : 'Poll published')
      onSaved(id)
      onOpenChange(false)
    } catch (error) {
      toast.error(error.message ?? 'Could not save the poll')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{poll ? 'Edit poll' : 'New poll'}</DialogTitle>
          <p className="text-sm text-muted-foreground">
            {poll
              ? 'Renaming an option keeps its votes. Removing one deletes its votes.'
              : 'Published straight to the feed under your name. Everyone signed in can vote once and change their vote.'}
          </p>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label className="text-sm font-semibold">Question</Label>
          <Textarea rows={3} maxLength={500} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Which career field are you most curious about?" />
        </div>

        <div className="space-y-2">
          <Label className="text-sm font-semibold">
            Options ({MIN_POLL_OPTIONS}–{MAX_POLL_OPTIONS})
          </Label>
          {options.map((option, i) => (
            <div key={option.key} className="flex items-center gap-1">
              <Input
                value={option.label}
                maxLength={MAX_POLL_OPTION_LENGTH}
                placeholder={`Option ${i + 1}`}
                onChange={(e) => patch(i, e.target.value)}
              />
              {option.votes != null && (
                <span className="w-16 shrink-0 text-right text-xs text-muted-foreground">{option.votes} votes</span>
              )}
              <Button type="button" size="icon" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                <ArrowUp />
              </Button>
              <Button type="button" size="icon" variant="ghost" disabled={i === options.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                <ArrowDown />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={options.length <= MIN_POLL_OPTIONS}
                onClick={() => setOptions((list) => list.filter((_, idx) => idx !== i))}
                aria-label="Remove option"
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          {options.length < MAX_POLL_OPTIONS && (
            <Button type="button" variant="outline" size="sm" onClick={() => setOptions((list) => [...list, blankOption()])}>
              <Plus /> Add option
            </Button>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-border pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? 'Saving…' : poll ? 'Save changes' : 'Publish poll'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
