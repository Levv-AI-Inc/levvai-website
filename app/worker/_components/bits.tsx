'use client'

import { useCallback, type ReactNode } from 'react'

import { LevvPage, LevvPageHeader, type LevvTone } from '@/components/ui/levv-app'
import { formatDate, formatDateTime, formatTime } from '@tenancy/format'
import { useTenant, useTerm } from '@tenancy/TenantProvider'

import type { Offer, Proof } from './types'

// Small pieces the worker portal's pages share.

export function PortalPage({
  title,
  description,
  actions,
  children,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <LevvPage width="standard">
      <div className="space-y-6">
        <LevvPageHeader title={title} description={description} actions={actions} />
        {children}
      </div>
    </LevvPage>
  )
}

/** A label over a value, with an optional quieter line under it. */
export function Fact({ label, children, sub }: { label: ReactNode; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-[13px] text-slate-900">{children || <span className="text-slate-400">None</span>}</dd>
      {sub ? <dd className="mt-0.5 text-xs text-slate-500">{sub}</dd> : null}
    </div>
  )
}

export function Facts({ children, columns = 3 }: { children: ReactNode; columns?: 2 | 3 | 4 }) {
  const cols = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4' }[columns]
  return <dl className={`grid gap-x-6 gap-y-4 ${cols}`}>{children}</dl>
}

/** Dates and times in the company's own time zone and locale. */
export function useWhen() {
  const { config } = useTenant()
  const timezone = config?.tenant.timezone
  const locale = config?.tenant.locale || 'en-CA'
  return {
    date: useCallback((value?: string | null) => formatDate(value, timezone, locale), [timezone, locale]),
    time: useCallback((value?: string | null) => formatTime(value, timezone, locale), [timezone, locale]),
    dateTime: useCallback((value?: string | null) => formatDateTime(value, timezone, locale), [timezone, locale]),
  }
}

/** "Clear to work" → "clear to work", for use inside a sentence. */
export function lowerFirst(word: string) {
  return word ? word.charAt(0).toLowerCase() + word.slice(1) : word
}

export function initials(name?: string | null) {
  if (!name) return ''
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function daysUntil(value?: string | null) {
  if (!value) return null
  const end = new Date(`${value.slice(0, 10)}T12:00:00`)
  const today = new Date()
  today.setHours(12, 0, 0, 0)
  return Math.round((end.getTime() - today.getTime()) / 86400000)
}

export function todayIso() {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** A proof's state in the worker's words. The supplier is named, not "the supplier". */
export function useProofState() {
  const term = useTerm()
  return useCallback(
    (proof: Proof, keptBy: string): { label: string; tone: LevvTone } => {
      if (proof.state === 'expired') return { label: 'Expired', tone: 'rose' }
      if (proof.state === 'sent_back') return { label: 'Sent back', tone: 'rose' }
      if (proof.state === 'waiting') return { label: `Waiting for ${keptBy || term('supplier')}`, tone: 'blue' }
      if (proof.state === 'not_held') return { label: 'Not held', tone: 'slate' }
      if (proof.expires_soon) {
        const days = daysUntil(proof.valid_until)
        return { label: days !== null && days >= 0 ? `Runs out in ${days} ${days === 1 ? 'day' : 'days'}` : 'Runs out soon', tone: 'amber' }
      }
      return { label: 'Held', tone: 'emerald' }
    },
    [term],
  )
}

/** The worker's answer to an offer, in their words (SHF-44). */
export function answerBadge(offer: Offer): { label: string; tone: LevvTone } {
  switch (offer.answer) {
    case 'pending':
      return offer.live ? { label: 'Waiting for you', tone: 'amber' } : { label: offer.covered ? 'Covered' : 'Closed', tone: 'slate' }
    case 'accepted':
      if (offer.booked) return { label: 'You accepted', tone: 'emerald' }
      if (offer.covered) return { label: 'You said yes · someone else was picked', tone: 'slate' }
      return { label: 'You said yes', tone: 'blue' }
    case 'declined':
      return { label: 'You said no', tone: 'slate' }
    case 'expired':
      return { label: 'No answer in time', tone: 'slate' }
    case 'gone':
      return { label: 'The shift was covered', tone: 'slate' }
    case 'withdrawn':
      return { label: 'Taken back', tone: 'slate' }
    default:
      return { label: offer.answer_label, tone: 'slate' }
  }
}
