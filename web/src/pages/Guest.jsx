import { Link, Navigate } from 'react-router-dom'
import * as Tabs from '@radix-ui/react-tabs'
import {
  Award,
  SlidersHorizontal,
  Briefcase,
  CalendarDays,
  Check,
  ChevronDown,
  FileDown,
  GraduationCap,
  HandHeart,
  HardHat,
  Lightbulb,
  MessagesSquare,
  Play,
  Radio,
  Trophy,
  Users,
} from 'lucide-react'
import { LogoMark } from '@/components/brand/LogoMark'
import { GuestHeader } from '@/components/guest/GuestHeader'
import { PhonePreview } from '@/components/guest/PhonePreview'
import { APP_CTA, CONTACT_EMAIL, DELETE_ACCOUNT_URL, PLAY_STORE_URL, PRIVACY_URL } from '@/components/guest/links'
import { useAuth } from '@/hooks/useAuth'
import { cn, createPageUrl } from '@/lib/utils'

const WRAP = 'mx-auto max-w-[1180px] px-5 md:px-10'
const H2 = 'text-balance font-display text-3xl font-semibold tracking-tight md:text-[42px] md:leading-[1.1]'

const FEATURES = [
  { icon: FileDown, title: 'Download forms', text: 'Get the application form and open it again later, even offline.' },
  { icon: SlidersHorizontal, title: 'Filter to fit you', text: 'Narrow the list to your grade, your province and what you want.' },
  { icon: Radio, title: 'Join live sessions', text: 'Hear from tutors and institutions, or watch the recording.' },
  { icon: MessagesSquare, title: 'Ask the community', text: 'Post a question, share a tip and follow people who can help.' },
]

const OPPORTUNITIES = [
  { icon: GraduationCap, title: 'Bursaries', text: 'Funding for your studies, often from a company or government department. Some ask you to work for them afterwards.', className: 'bg-[#1B2B5E] text-white sm:col-span-2 lg:row-span-2', large: true },
  { icon: Award, title: 'Scholarships', text: 'Funding usually awarded for strong results or talent.', className: 'bg-primary text-white lg:col-span-2' },
  { icon: HardHat, title: 'Learnerships', text: 'Learn and work towards a qualification.', className: 'bg-primary-soft' },
  { icon: Briefcase, title: 'Internships', text: 'Real experience in a workplace.', className: 'bg-primary-soft' },
  { icon: CalendarDays, title: 'Open days', text: 'See a campus before you choose.', className: 'bg-secondary' },
  { icon: Lightbulb, title: 'Workshops', text: 'Pick up a skill in a day or two.', className: 'bg-secondary' },
  { icon: Trophy, title: 'Competitions', text: 'Test yourself and get noticed.', className: 'bg-secondary' },
  { icon: HandHeart, title: 'Mentorship and volunteering', text: 'Learn from people, and give back.', className: 'bg-secondary' },
]

const GRADES = [
  { value: '8', title: 'Get curious', text: 'Nothing to decide yet. Notice what you enjoy and what people around you do for work.', steps: ['Try a workshop or competition', 'Ask working adults what their day looks like', 'Follow people whose work interests you'] },
  { value: '9', title: 'Choose your subjects', text: 'This year you pick the subjects you take from Grade 10, and some courses require specific ones.', steps: ['Check what your possible courses require', 'Think hard before choosing between Maths and Maths Literacy', 'Talk it through with a teacher or parent'] },
  { value: '10', title: 'Explore widely', text: 'Your new subjects are under way. Use the time to see campuses and meet people in different fields.', steps: ['Go to an open day', 'Join a live session and ask a question', 'Start a list of courses you like'] },
  { value: '11', title: 'Make your marks count', text: 'Many universities use Grade 11 results when they consider early applications.', steps: ['Compare entry requirements with your marks', 'Look at which bursaries fit your field', 'Collect the documents you will need'] },
  { value: '12', title: 'Apply early', text: 'Closing dates often fall well before final exams, and each institution sets its own.', steps: ['Write down every closing date', 'Download forms and submit them yourself', 'Apply for funding as well as a place'] },
]

const PEOPLE = [
  { title: 'Students', text: 'Grade 8 to 12 learners who want to find, save and prepare for what comes next.' },
  { title: 'Parents', text: "See the same opportunities your child sees, for your children's grades." },
  { title: 'Tutors', text: 'Share what you know through posts. An admin can allow you to host live sessions.', approval: true },
  { title: 'Contributors', text: 'Universities, colleges, companies, NGOs and professionals who want to reach learners.', approval: true },
]

const QUESTIONS = [
  { q: 'Does downloading a form mean I have applied?', a: 'No. You still need to fill in the form and send it to the organisation yourself, before its closing date.' },
  { q: 'Who adds the opportunities?', a: 'The Career Insight team publishes every opportunity. Other users cannot add listings.' },
  { q: 'What can other people see about me?', a: 'Your display name, photo, role, bio and province, plus anything you post. Your email, phone number, date of birth, school and address are visible only to you and Career Insight administrators.' },
  { q: 'I am under 18. Can I use it?', a: 'Yes, with the knowledge and consent of a parent or guardian.' },
  { q: 'What happens when a post is reported?', a: 'It is hidden from the feed straight away, until an administrator reviews it.' },
]

function Opportunity({ icon: Icon, title, text, className, large }) {
  return (
    <li className={cn('relative flex min-h-[172px] flex-col justify-between gap-6 overflow-hidden rounded-2xl p-6', className)}>
      {large && <LogoMark className="absolute -right-16 -top-10 h-72 w-72 text-white/[0.07]" />}
      <Icon className={large ? 'h-10 w-10' : 'h-6 w-6'} strokeWidth={1.5} aria-hidden="true" />
      <div className="relative">
        <h3 className={cn('font-semibold', large ? 'text-3xl md:text-4xl' : 'text-lg')}>{title}</h3>
        <p className={cn('mt-1.5 opacity-85', large ? 'max-w-md leading-relaxed' : 'text-sm')}>{text}</p>
      </div>
    </li>
  )
}

function GradeGuide() {
  return (
    <Tabs.Root defaultValue="9" className="mt-10">
      <Tabs.List aria-label="Choose your grade" className="grid grid-cols-5 border-b border-white/20">
        {GRADES.map((g) => (
          <Tabs.Trigger
            key={g.value}
            value={g.value}
            className="-mb-px border-b-4 border-transparent pb-4 pt-2 text-left font-display text-white/60 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white data-[state=active]:border-[#5B9BF0] data-[state=active]:text-white"
          >
            <span className="block text-xs md:text-sm">Grade</span>
            <span className="block text-4xl font-semibold md:text-6xl">{g.value}</span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {GRADES.map((g) => (
        <Tabs.Content key={g.value} value={g.value} className="grid gap-8 pt-10 focus-visible:outline-none data-[state=inactive]:hidden md:min-h-[250px] md:grid-cols-2 md:gap-16">
          <div>
            <h3 className="text-2xl font-semibold md:text-3xl">{g.title}</h3>
            <p className="mt-3 max-w-md leading-relaxed text-white/80">{g.text}</p>
          </div>
          <ul className="space-y-4">
            {g.steps.map((step) => (
              <li key={step} className="flex gap-3">
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#5B9BF0]" aria-hidden="true" /> {step}
              </li>
            ))}
          </ul>
        </Tabs.Content>
      ))}
    </Tabs.Root>
  )
}

/** Public landing page at "/". It shows no live data: the database only serves signed-in users. */
export default function Guest() {
  const { isAuthenticated } = useAuth()
  // Google sign-in also returns to "/", so signed-in visitors continue to the console.
  if (isAuthenticated) return <Navigate to={createPageUrl('Admin')} replace />

  return (
    <div id="top" className="guest-page bg-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <GuestHeader />

      <main id="main">
        <section className="relative overflow-hidden bg-[#1B2B5E] text-white">
          <LogoMark className="absolute -right-40 -top-24 h-[820px] w-[820px] text-white/[0.06]" />
          <div className={cn(WRAP, 'relative grid items-center gap-14 py-16 lg:grid-cols-[1.25fr_1fr] lg:py-20')}>
            <div>
              <h1 className="text-balance font-display text-[44px] font-semibold leading-[1.04] tracking-tight sm:text-6xl lg:text-[72px]">
                Your next step after school starts here.
              </h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/80">
                Career Insight brings bursaries, learnerships, open days and advice into one app for South African
                learners in Grades 8 to 12, and their parents.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <a href="#get-app" className="rounded-xl bg-white px-7 py-4 font-semibold text-[#1B2B5E] hover:bg-primary-soft">
                  {APP_CTA}
                </a>
                <a href="#opportunities" className="rounded-xl border border-white/40 px-7 py-4 font-semibold hover:bg-white/10">
                  See what's inside
                </a>
              </div>
            </div>
            <PhonePreview />
          </div>
        </section>

        <section aria-label="What you can do" className="border-b border-border">
          <ul className={cn(WRAP, 'grid gap-x-10 gap-y-9 py-14 sm:grid-cols-2 lg:grid-cols-4')}>
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon className="h-7 w-7 text-primary" strokeWidth={1.5} aria-hidden="true" />
                <h2 className="mt-4 text-lg font-semibold">{title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="opportunities" className={cn(WRAP, 'scroll-mt-16 py-20 md:py-28')}>
          <h2 className={cn(H2, 'max-w-2xl')}>There is more than one way forward</h2>
          <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">
            University is one route. These are the kinds of opportunities you can look for in the app.
          </p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {OPPORTUNITIES.map((item) => (
              <Opportunity key={item.title} {...item} />
            ))}
          </ul>
        </section>

        <section id="grades" className="scroll-mt-16 bg-[#1B2B5E] py-20 text-white md:py-28">
          <div className={WRAP}>
            <h2 className={H2}>What matters in your grade</h2>
            <GradeGuide />
          </div>
        </section>

        <section id="who" className={cn(WRAP, 'grid scroll-mt-16 gap-10 py-20 md:py-28 lg:grid-cols-[1fr_1.5fr] lg:gap-20')}>
          <div>
            <Users className="h-9 w-9 text-primary" strokeWidth={1.5} aria-hidden="true" />
            <h2 className={cn(H2, 'mt-5')}>Learners first, with the right people around them</h2>
          </div>
          <dl className="border-t border-border">
            {PEOPLE.map((person) => (
              <div key={person.title} className="grid gap-2 border-b border-border py-6 sm:grid-cols-[160px_1fr]">
                <dt className="font-display text-xl font-semibold">{person.title}</dt>
                <dd className="leading-relaxed text-muted-foreground">
                  {person.text}
                  {person.approval && (
                    <span className="mt-1 block text-sm font-medium text-primary">Approved by our team before getting full access</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="questions" className="scroll-mt-16 bg-secondary py-20 md:py-28">
          <div className={cn(WRAP, 'grid gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-20')}>
            <div>
              <h2 className={H2}>Good questions</h2>
              <p className="mt-4 leading-relaxed text-muted-foreground">
                Something else on your mind? Email{' '}
                <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-primary underline underline-offset-4">
                  {CONTACT_EMAIL}
                </a>
              </p>
            </div>
            <div className="space-y-3">
              {QUESTIONS.map(({ q, a }) => (
                <details key={q} className="group rounded-2xl bg-white">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-5 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                    {q}
                    <ChevronDown className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="px-5 pb-5 leading-relaxed text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="get-app" className="relative scroll-mt-16 overflow-hidden bg-primary py-20 text-white md:py-24">
          <LogoMark className="absolute -bottom-52 -right-24 h-[560px] w-[560px] text-white/[0.08]" />
          <div className={cn(WRAP, 'relative')}>
            <h2 className={cn(H2, 'max-w-2xl')}>
              {PLAY_STORE_URL ? 'Start looking today' : 'Coming soon to Google Play'}
            </h2>
            <p className="mt-4 max-w-lg leading-relaxed text-white/85">
              {PLAY_STORE_URL
                ? 'Install Career Insight on your Android phone and create an account with your email address.'
                : 'We are getting the Android app ready. Send us an email and we will let you know when you can install it.'}
            </p>
            <a
              href={PLAY_STORE_URL ?? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Tell me when Career Insight launches')}`}
              className="mt-8 inline-flex items-center gap-2.5 rounded-xl bg-white px-7 py-4 font-semibold text-[#1B2B5E] hover:bg-primary-soft"
            >
              {PLAY_STORE_URL && <Play className="h-5 w-5" aria-hidden="true" />}
              {PLAY_STORE_URL ? 'Get it on Google Play' : 'Email me at launch'}
            </a>
          </div>
        </section>
      </main>

      <footer className="bg-[#0F1A3A] py-12 text-sm text-white/75">
        <div className={cn(WRAP, 'flex flex-col justify-between gap-8 md:flex-row md:items-center')}>
          <div className="flex items-center gap-2.5 text-white">
            <LogoMark className="h-7 w-7" />
            <span className="font-display text-lg font-semibold">Career Insight</span>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-3 [&_a:hover]:text-white [&_a:hover]:underline">
            <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
            <a href={PRIVACY_URL}>Privacy policy</a>
            <a href={DELETE_ACCOUNT_URL}>Delete your account</a>
            <Link to={createPageUrl('Login')}>Admin sign in</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
