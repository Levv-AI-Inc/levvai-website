'use client'

import { AlertCircle, Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'

import { LevvStatusBadge, type LevvTone } from '@/components/ui/levv-app'

// Small pieces the tenant-configured pages share, on top of the product's own
// components in app/components/ui/levv-app.tsx.

const TONES: Record<string, LevvTone> = {
  blue: 'blue',
  violet: 'blue',
  emerald: 'emerald',
  green: 'emerald',
  amber: 'amber',
  rose: 'rose',
  red: 'rose',
  slate: 'slate',
}

export function ToneBadge({ tone, children }: { tone?: string; children: ReactNode }) {
  return <LevvStatusBadge tone={TONES[tone || 'slate'] || 'slate'}>{children}</LevvStatusBadge>
}

export function NeedTag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-500/15">
      {children}
    </span>
  )
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-[240px] items-center justify-center gap-2 text-[13px] text-slate-500">
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
    </div>
  )
}

export function ErrorNote({ message }: { message?: string | null }) {
  if (!message) return null
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-800">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  )
}

export function Notice({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'emerald' | 'amber' }) {
  const styles = {
    blue: 'border-blue-200 bg-blue-50 text-blue-900',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    amber: 'border-amber-200 bg-amber-50 text-amber-900',
  }[tone]
  return <div className={`rounded-lg border px-3.5 py-2.5 text-[13px] ${styles}`}>{children}</div>
}

/** Marks a part that is shown but not real yet (rule 5: Staged). */
export function StagedTag({ children = 'Staged' }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded border border-dashed border-amber-400 px-1.5 py-px text-[11px] font-medium text-amber-700">
      {children}
    </span>
  )
}

export function Button({
  children,
  onClick,
  variant = 'secondary',
  disabled,
  type = 'button',
  size = 'md',
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  disabled?: boolean
  type?: 'button' | 'submit'
  size?: 'sm' | 'md'
}) {
  const styles = {
    primary: 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] border-transparent',
    secondary: 'bg-white text-slate-800 border-[var(--line-strong)] hover:bg-slate-50',
    danger: 'bg-white text-rose-700 border-rose-300 hover:bg-rose-50',
    ghost: 'bg-transparent text-slate-600 border-transparent hover:bg-slate-100',
  }[variant]
  const sizes = size === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-3.5 text-[13px]'
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`levv-press inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${sizes} ${styles}`}
    >
      {children}
    </button>
  )
}

export function Field({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  )
}

export const inputClass =
  'h-9 w-full rounded-lg border border-[var(--line-strong)] bg-white px-3 text-[13px] text-slate-900 outline-none focus:border-[var(--accent)] focus:shadow-[0_0_0_3px_var(--focus)]'
