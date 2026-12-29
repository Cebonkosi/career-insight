import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { LogoMark } from '@/components/brand/LogoMark'
import { APP_CTA } from './links'

const LINKS = [
  { href: '#opportunities', label: 'Opportunities' },
  { href: '#grades', label: 'Your grade' },
  { href: '#who', label: "Who it's for" },
  { href: '#questions', label: 'Questions' },
]

/** Sticky public navigation: full-height call to action on the right, disclosure menu on small screens. */
export function GuestHeader() {
  const [open, setOpen] = useState(false)

  return (
    <header
      className="sticky top-0 z-40 border-b border-border bg-white"
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      <div className="flex h-16 items-stretch justify-between pl-5 md:h-[72px] md:pl-10">
        <a href="#top" className="flex items-center gap-2.5 text-[#1B2B5E]">
          <LogoMark className="h-8 w-8" />
          <span className="whitespace-nowrap font-display text-lg font-semibold sm:text-xl">Career Insight</span>
        </a>

        <div className="flex items-stretch">
          <nav className="mr-8 hidden items-center gap-8 lg:flex" aria-label="Main">
            {LINKS.map((link) => (
              <a key={link.href} href={link.href} className="text-sm font-medium text-foreground/80 hover:text-primary">
                {link.label}
              </a>
            ))}
          </nav>
          <button
            type="button"
            className="flex w-14 items-center justify-center lg:hidden"
            aria-expanded={open}
            aria-controls="guest-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <a
            href="#get-app"
            className="hidden items-center bg-primary px-8 text-sm font-semibold text-primary-foreground hover:bg-[#1B2B5E] sm:flex"
          >
            {APP_CTA}
          </a>
        </div>
      </div>

      {open && (
        <nav id="guest-menu" className="absolute inset-x-0 top-full border-b border-border bg-white px-5 pb-4 lg:hidden" aria-label="Main">
          {[...LINKS, { href: '#get-app', label: APP_CTA }].map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block border-b border-border py-3.5 font-medium last:border-0"
            >
              {link.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  )
}
