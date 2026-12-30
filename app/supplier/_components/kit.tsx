'use client'

import Link from 'next/link'
import { CheckCircle2, ChevronLeft, XCircle } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'

import { useTenant } from '@tenancy/TenantProvider'
import { formatDate, formatDateTime, formatMoney, formatTime } from '@tenancy/format'
import { Button, ErrorNote, ToneBadge } from '@tenancy/ui'

import type { Check, PersonRow, SupplierShift } from './types'

/** Formatting bound to the tenant's locale, time zone and currency. */
export function useFormat() {
  const { config } = useTenant()
  const tz = config?.tenant.timezone
  const locale = config?.tenant.locale || 'en-CA'
  const currency = config?.tenant.currency || 'CAD'
  return {
    date: (value?: string | null) => formatDate(value, tz, locale),
    time: (value?: string | null) => formatTime(value, tz, locale),
    dateTime: (value?: string | null) => formatDateTime(value, tz, locale),
    money: (value?: number | null, cur?: string | null) => formatMoney(value, cur || currency, locale),
  }
}

export function useCompanyName() {
  const { config } = useTenant()
  return config?.tenant.name || ''
}

const LINK_BUTTON = {
  primary: 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] border-transparent',
  secondary: 'bg-white text-slate-800 border-[var(--line-strong)] hover:bg-slate-50',
}

/** A link that looks like the kit's Button. */
export function LinkButton({
  href,
  children,
  variant = 'secondary',
  size = 'md',
}: {
  href: string
  children: ReactNode
  variant?: 'primary' | 'secondary'
  size?: 'sm' | 'md'
}) {
  const sizes = size === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-3.5 text-[13px]'
  return (
    <Link
      href={href}
      className={`levv-press inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border font-semibold transition-colors ${sizes} ${LINK_BUTTON[variant]}`}
    >
      {children}
    </Link>
  )
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[var(--accent)]">
      <ChevronLeft className="h-4 w-4" />
      {children}
    </Link>
  )
}

/** A check list with a tick or a cross for each check. */
export function ChecksList({ checks, dateOf }: { checks: Check[]; dateOf?: (value?: string | null) => string }) {
  return (
    <ul className="divide-y divide-[var(--line)]">
      {checks.map((check) => (
        <li key={check.key} className="flex items-start gap-2.5 px-5 py-3">
          {check.passed ? (
            <CheckCircle2 aria-label="Passed" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <XCircle aria-label="Did not pass" className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          )}
          <div className="min-w-0 text-[13px]">
            <p className={`font-medium ${check.passed ? 'text-slate-900' : 'text-rose-800'}`}>{check.label}</p>
            {!check.passed && check.detail ? <p className="mt-0.5 text-slate-500">Missing: {check.detail}</p> : null}
            {check.date || check.by ? (
              <p className="mt-0.5 text-slate-500">
                {[check.date && dateOf ? dateOf(check.date) : null, check.by].filter(Boolean).join(' · ')}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  )
}

export function ClearBadge({ person }: { person: Pick<PersonRow, 'clear_status' | 'clear_label'> }) {
  if (!person.clear_label) return null
  const tone = person.clear_status === 'cleared' ? 'emerald' : person.clear_status === 'not_cleared' ? 'rose' : 'blue'
  return <ToneBadge tone={tone}>{person.clear_label}</ToneBadge>
}

/** Rate an hour and the total for the shift, from the agency's own line. */
export function rateText(shift: Pick<SupplierShift, 'rate' | 'currency' | 'hours'>, money: (v?: number | null, c?: string | null) => string) {
  if (shift.rate === null || shift.rate === undefined) return '—'
  const total = shift.hours ? shift.rate * shift.hours : null
  return total !== null ? `${money(shift.rate, shift.currency)} an hour · ${money(total, shift.currency)}` : `${money(shift.rate, shift.currency)} an hour`
}

/** Loads a GET endpoint, with an optional refresh interval. */
export function useLoad<T>(loader: () => Promise<T>, refreshMs?: number) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    try {
      const next = await loader()
      setData(next)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    void reload()
    if (!refreshMs) return
    const timer = window.setInterval(() => void reload(), refreshMs)
    return () => window.clearInterval(timer)
  }, [reload, refreshMs])

  return { data, setData, error, loading, reload }
}

/** Asks for a reason, then runs the action. Used for "Take off" and "Send back". */
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  onCancel,
  onSubmit,
}: {
  title: ReactNode
  description?: ReactNode
  confirmLabel: string
  onCancel: () => void
  onSubmit: (reason: string) => Promise<void>
}) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    if (!reason.trim()) {
      setError('Give a reason.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSubmit(reason.trim())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-xl border border-[var(--line)] bg-white p-5 shadow-[0_16px_40px_-12px_rgb(10_17_40/0.22),0_2px_6px_-1px_rgb(10_17_40/0.06)]">
        <h2 className="text-[15px] font-semibold text-slate-950">{title}</h2>
        {description ? <p className="mt-1 text-[13px] text-slate-500">{description}</p> : null}
        <label className="mt-4 block">
          <span className="mb-1 block text-xs font-medium text-slate-600">Reason</span>
          <textarea
            autoFocus
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="w-full rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2 text-[13px] text-slate-900 outline-none focus:border-[var(--accent)] focus:shadow-[0_0_0_3px_var(--focus)]"
          />
        </label>
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => void submit()} disabled={busy}>
            {busy ? 'Sending…' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
