'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Sparkles } from 'lucide-react'

import { LevvPanel, LevvPanelHeader, levvUi } from '@/components/ui/levv-app'
import { ApiError, apiGet } from '@tenancy/api'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { ToneBadge } from '@tenancy/ui'

import type { Flag, Stand } from './types'

/** Loads a record and reloads it every `everyMs` while the page is open. */
export function usePolled<T>(path: string | null, params: Record<string, string | undefined> | undefined, everyMs: number) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const key = JSON.stringify(params || {})
  const latest = useRef(0)

  const load = useCallback(async () => {
    if (!path) return
    const ticket = ++latest.current
    try {
      const result = await apiGet<T>(path, params)
      if (ticket !== latest.current) return
      setData(result)
      setError(null)
    } catch (err) {
      if (ticket !== latest.current) return
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
    } finally {
      if (ticket === latest.current) setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, everyMs)
    return () => window.clearInterval(timer)
  }, [load, everyMs])

  return { data, setData, error, loading, reload: load }
}

/** The tenant's short name ("Acme staff"), read from its settings. */
export function useTenantShort() {
  const { config } = useTenant()
  return config?.tenant.short_mark || config?.tenant.name || ''
}

export function Flags({ flags }: { flags?: Flag[] }) {
  if (!flags?.length) return null
  return (
    <>
      {flags.map((flag) => (
        <ToneBadge key={flag.key} tone={flag.key === 'at_risk' || flag.key === 'time_difference' ? 'amber' : 'slate'}>
          {flag.label}
        </ToneBadge>
      ))}
    </>
  )
}

export function StandCell({ stand, showTime = false }: { stand: Stand; showTime?: boolean }) {
  return (
    <div className="space-y-1">
      <ToneBadge tone={stand.tone}>{stand.label}</ToneBadge>
      {stand.text ? <p className="text-xs leading-snug text-slate-500">{stand.text}</p> : null}
      {showTime && stand.time_left !== null && stand.time_left !== undefined ? (
        <p className="text-xs text-slate-500">{timeLeftLabel(stand.time_left)} left</p>
      ) : null}
    </div>
  )
}

export function timeLeftLabel(minutes: number | null | undefined) {
  if (minutes === null || minutes === undefined) return 'No timer'
  if (minutes <= 0) return 'Time is up'
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`
}

export function Panel({
  title,
  description,
  actions,
  children,
  id,
  flush = false,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  id?: string
  flush?: boolean
}) {
  return (
    <div id={id} className="scroll-mt-6">
      <LevvPanel>
        <LevvPanelHeader
          title={title}
          description={description}
          actions={actions}
          className="border-b border-[var(--line)] px-5 py-3.5"
        />
        <div className={flush ? '' : 'px-5 py-4'}>{children}</div>
      </LevvPanel>
    </div>
  )
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse">
        <thead>
          <tr className="border-b border-[var(--line)] bg-[var(--surface-sunken)]">
            {head.map((label, index) => (
              <th key={index} className={levvUi.th}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--line)]">{children}</tbody>
      </table>
    </div>
  )
}

export function Td({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <td className={`px-4 py-3 align-top text-[13px] text-slate-700 ${className}`}>{children}</td>
}

export function Main({ children }: { children: ReactNode }) {
  return <p className="font-medium text-slate-900">{children}</p>
}

export function Sub({ children }: { children?: ReactNode }) {
  if (children === null || children === undefined || children === '') return null
  return <p className="mt-0.5 text-xs text-slate-500">{children}</p>
}

/** One labelled fact in a record panel. */
export function Fact({ label, children, sub }: { label: ReactNode; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className={levvUi.label}>{label}</dt>
      <dd className="mt-1 text-[13px] text-slate-900">{children}</dd>
      {sub ? <dd className="mt-0.5 text-xs text-slate-500">{sub}</dd> : null}
    </div>
  )
}

export function FactGrid({ children }: { children: ReactNode }) {
  return <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">{children}</dl>
}

/** Nova explains; it never acts. Shown as plain text with its label. */
export function NovaLine({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--accent-soft,#eef4ff)] px-5 py-3.5 text-[13px] text-slate-800">
      <span className="mt-px inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        Nova
      </span>
      <div className="min-w-0 flex-1 leading-relaxed">{children}</div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

export function NovaSuggests() {
  return (
    <span className="ml-2 inline-flex items-center rounded-md bg-[var(--accent-soft,#eef4ff)] px-1.5 py-px text-[11px] font-semibold uppercase tracking-wide text-[var(--accent)] ring-1 ring-inset ring-[var(--line-strong)]">
      Nova suggests
    </span>
  )
}

const LINK_STYLES = {
  primary: 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] border-transparent',
  secondary: 'bg-white text-slate-800 border-[var(--line-strong)] hover:bg-slate-50',
}

/** A link drawn like the kit's Button, for moves that open another page. */
export function LinkButton({
  href,
  children,
  variant = 'secondary',
  size = 'md',
  download = false,
}: {
  href: string
  children: ReactNode
  variant?: 'primary' | 'secondary'
  size?: 'sm' | 'md'
  download?: boolean
}) {
  const sizes = size === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-3.5 text-[13px]'
  const className = `levv-press inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border font-semibold transition-colors ${sizes} ${LINK_STYLES[variant]}`
  if (download) {
    return (
      <a href={href} download className={className}>
        {children}
      </a>
    )
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  )
}

/** The page's own name: the tenant's word for Shifts, or the viewer's menu label. */
export function useShiftsLabel() {
  const { config } = useTenant()
  const term = useTerm()
  const viewer = config?.viewer
  const decides = !!viewer?.permissions?.shifts?.actions?.includes('decide')
  if (decides) return term('shifts_page')
  const item = (config?.menu || []).flatMap((section) => section.items).find((entry) => entry.key === 'shifts')
  return item?.label || term('shifts_page')
}

/** "a" or "an" before a word. */
export function article(word: string) {
  return /^[aeiou]/i.test(word) ? 'an' : 'a'
}
