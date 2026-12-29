import { Bell, CalendarDays, Compass, House, Plus, Radio, Search, User } from 'lucide-react'
import { LogoMark } from '@/components/brand/LogoMark'

const SAMPLES = [
  { type: 'Bursary', title: 'Engineering bursary', by: 'Example company', grades: 'Grade 12', cover: 'from-[#1B2B5E] to-[#1F4FBF]' },
  { type: 'Open Day', title: 'Campus open day', by: 'Example university', grades: 'Grades 10–12', cover: 'from-[#1F4FBF] to-[#5B9BF0]' },
]

const TABS = [
  { icon: House, label: 'Home' },
  { icon: Compass, label: 'Explore', active: true },
  { icon: Plus, label: 'Post' },
  { icon: Radio, label: 'Live' },
  { icon: User, label: 'Profile' },
]

/** Drawing of the mobile app's Explore tab. The listings are placeholders, not real opportunities. */
export function PhonePreview() {
  return (
    <figure className="mx-auto w-[290px]">
      <div
        role="img"
        aria-label="The Explore screen in the Career Insight app, showing example opportunities"
        className="overflow-hidden rounded-[40px] border-[9px] border-[#0B1330] bg-white text-foreground shadow-2xl shadow-black/40"
      >
        <div className="flex items-center justify-between px-4 pb-2 pt-5">
          <LogoMark className="h-6 w-6 text-[#1B2B5E]" />
          <Bell className="h-4 w-4" strokeWidth={1.75} />
        </div>
        <div className="px-4">
          <p className="font-display text-2xl font-semibold">Open doors.</p>
          <div className="mt-3 flex h-9 items-center gap-2 rounded-xl bg-secondary px-3 text-xs text-muted-foreground">
            <Search className="h-3.5 w-3.5" /> Search opportunities
          </div>
          <div className="mt-3 flex gap-1.5 overflow-hidden text-[11px] font-medium">
            <span className="rounded-full bg-primary px-3 py-1.5 text-white">All</span>
            <span className="rounded-full bg-secondary px-3 py-1.5">Bursaries</span>
            <span className="whitespace-nowrap rounded-full bg-secondary px-3 py-1.5">Open days</span>
            <span className="rounded-full bg-secondary px-3 py-1.5">Internships</span>
          </div>
        </div>
        <div className="mt-4 space-y-3 px-4">
          {SAMPLES.map((item) => (
            <div key={item.title} className="overflow-hidden rounded-2xl border border-border">
              <div className={`h-14 bg-gradient-to-br ${item.cover}`} />
              <div className="p-3">
                <p className="text-[11px] font-semibold text-primary">{item.type}</p>
                <p className="mt-0.5 text-sm font-semibold">{item.title}</p>
                <p className="text-[11px] text-muted-foreground">{item.by}</p>
                <p className="mt-1.5 flex items-center gap-1 text-[11px] text-warning">
                  <CalendarDays className="h-3 w-3" /> {item.grades}
                </p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-between border-t border-border px-4 pb-4 pt-2.5">
          {TABS.map(({ icon: Icon, label, active }) => (
            <span key={label} className={`flex flex-col items-center gap-1 text-[10px] ${active ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              {label}
            </span>
          ))}
        </div>
      </div>
      <figcaption className="mt-4 text-center text-xs text-white/70">Listings shown are examples</figcaption>
    </figure>
  )
}
