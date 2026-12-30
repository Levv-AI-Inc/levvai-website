'use client'

// HOME-12 (screen 01). Home for a configured tenant: a greeting, the buttons
// the person's role is given, whether the owning team is open, quick links
// from their own menu and what changed lately. Nothing here is tenant-specific
// code: the words, menu and buttons all come from the tenant's config.

import Link from 'next/link'
import { useEffect, useState, type ElementType } from 'react'
import {
  ArrowRight,
  Bell,
  Building2,
  CalendarDays,
  CheckSquare,
  Clock,
  FileText,
  Home as HomeIcon,
  Inbox,
  Plus,
  Receipt,
  Settings,
  Users,
} from 'lucide-react'

import { LevvEmptyState, LevvPage, LevvPanel, LevvPanelHeader } from '@/components/ui/levv-app'
import { useSession } from '@/session-context'
import { apiGet } from '@tenancy/api'
import { formatDateTime } from '@tenancy/format'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { ErrorNote, Loading, ToneBadge } from '@tenancy/ui'

type Notification = {
  id: number
  title: string
  body: string
  link: string
  created_at: string
  read: boolean
}

const ICONS: Record<string, ElementType> = {
  home: HomeIcon,
  calendar: CalendarDays,
  users: Users,
  building: Building2,
  settings: Settings,
  invoice: Receipt,
  receipt: Receipt,
  file: FileText,
  clock: Clock,
  inbox: Inbox,
  check: CheckSquare,
  briefcase: FileText,
}

function greetingFor(timezone?: string) {
  const hour = Number(new Intl.DateTimeFormat('en-CA', { hour: 'numeric', hour12: false, timeZone: timezone }).format(new Date())) % 24
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function TenantHome() {
  const { config } = useTenant()
  const session = useSession()
  const term = useTerm()
  const [notes, setNotes] = useState<Notification[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [firstName, setFirstName] = useState(session.user?.first_name || '')

  useEffect(() => {
    if (session.user?.first_name) {
      setFirstName(session.user.first_name)
      return
    }
    if (session.checking) return
    apiGet<{ user?: { first_name?: string } }>('/api/session')
      .then((payload) => setFirstName(payload.user?.first_name || ''))
      .catch(() => undefined)
  }, [session.user, session.checking])

  useEffect(() => {
    apiGet<{ results: Notification[] }>('/api/notifications')
      .then((payload) => setNotes(payload.results.slice(0, 8)))
      .catch((err: Error) => setError(err.message))
  }, [])

  if (!config) return null
  const timezone = config.tenant.timezone
  const viewer = config.viewer
  const isSupplier = viewer?.side === 'supplier'
  const actions = config.home_actions ?? []
  const items = (config.menu ?? []).flatMap((section) => section.items)
  const links = items.filter((item) => item.key !== 'home')
  const team = config.team
  const requestWord = (() => {
    const value = term('request_shift')
    return value === 'request_shift' ? 'Request a shift' : value
  })()
  const openShifts = items.find((item) => item.key === 'supplier_open_shifts') ?? { label: 'Open shifts', href: '/supplier/shifts' }
  const myPeople = items.find((item) => item.key === 'supplier_people') ?? { label: 'My people', href: '/supplier/people' }

  const where = isSupplier ? config.supplier?.name || term('supplier') : config.tenant.name

  return (
    <LevvPage>
      <div className="space-y-6">
        <LevvPanel>
          <div className="flex flex-col gap-4 px-6 py-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h1 className="text-[1.625rem] font-semibold leading-tight tracking-[-0.022em] text-slate-950">
                {greetingFor(timezone)}
                {firstName ? `, ${firstName}` : ''}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                {where}.
                {!isSupplier && actions.includes('request_shift') ? ' Need someone to cover a shift? Ask here, day or night.' : null}
                {isSupplier ? ` Shifts sent to you and the people you put forward.` : null}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isSupplier ? (
                <>
                  <Link
                    href={openShifts.href}
                    className="levv-press inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-[13px] font-semibold text-white hover:bg-[var(--accent-hover)]"
                  >
                    {openShifts.label}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href={myPeople.href}
                    className="levv-press inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--line-strong)] bg-white px-4 text-[13px] font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    {myPeople.label}
                  </Link>
                </>
              ) : actions.includes('request_shift') ? (
                <Link
                  href="/shifts/request"
                  className="levv-press inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-[13px] font-semibold text-white hover:bg-[var(--accent-hover)]"
                >
                  <Plus className="h-4 w-4" />
                  {requestWord}
                </Link>
              ) : null}
            </div>
          </div>
          {team ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] px-6 py-3 text-[13px] text-slate-600">
              <ToneBadge tone={team.open ? 'emerald' : 'slate'}>{team.open ? 'Open now' : 'Closed now'}</ToneBadge>
              {team.open ? (
                <span>{team.name} is open now.</span>
              ) : (
                <span>
                  {team.name} is closed. Hours: {team.hours}.
                </span>
              )}
            </div>
          ) : null}
        </LevvPanel>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <LevvPanel>
            <LevvPanelHeader className="px-5 py-4" title="Go to" />
            {links.length === 0 ? (
              <p className="px-5 pb-5 text-[13px] text-slate-500">Nothing else in your menu.</p>
            ) : (
              <ul className="divide-y divide-[var(--line)] px-2 pb-2">
                {links.map((item) => {
                  const Icon = ICONS[item.icon] || ArrowRight
                  return (
                    <li key={item.key}>
                      <Link href={item.href} className="group flex h-11 items-center gap-3 rounded-md px-3 text-[13px] font-medium text-slate-800 hover:bg-[var(--surface-sunken)]">
                        <Icon className="h-4 w-4 text-slate-400" />
                        <span className="flex-1">{item.label}</span>
                        <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </LevvPanel>

          <LevvPanel>
            <LevvPanelHeader className="px-5 py-4" icon={Bell} title="What changed" description="Your latest notifications." />
            {error ? (
              <div className="px-5 pb-5">
                <ErrorNote message={error} />
              </div>
            ) : !notes ? (
              <Loading />
            ) : notes.length === 0 ? (
              <LevvEmptyState title="Nothing new">You will be told here, and by email, when something needs you.</LevvEmptyState>
            ) : (
              <ul className="divide-y divide-[var(--line)] px-5 pb-3">
                {notes.map((note) => {
                  const body = (
                    <>
                      <p className={`text-[13px] ${note.read ? 'font-medium text-slate-800' : 'font-semibold text-slate-950'}`}>{note.title}</p>
                      {note.body ? <p className="text-[13px] text-slate-600">{note.body}</p> : null}
                      <p className="mt-0.5 text-xs tabular-nums text-slate-500">{formatDateTime(note.created_at, timezone)}</p>
                    </>
                  )
                  return (
                    <li key={note.id} className="py-2.5">
                      {note.link ? (
                        <Link href={note.link} className="block rounded-md hover:text-slate-950">
                          {body}
                        </Link>
                      ) : (
                        body
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </LevvPanel>
        </div>
      </div>
    </LevvPage>
  )
}
