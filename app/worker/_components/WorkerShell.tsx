'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  CalendarDays,
  ClipboardCheck,
  FileText,
  Home,
  ListChecks,
  LogOut,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { ApiError, apiGet, apiSend } from '@tenancy/api'
import { skinStyle } from '@tenancy/skin'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { ErrorNote, Loading } from '@tenancy/ui'

import { initials } from './bits'
import { PortalContext } from './PortalContext'
import type { MenuKey, PortalMe } from './types'

// ONB-03: the worker's own Levv. The menu comes from the server and follows who
// they are: onboarding, own staff, or a supplier's worker. SPL-14: the worker
// side's colours come from the tenant's skin.

const ROUTES: Record<MenuKey, string> = {
  home: '/worker',
  offers: '/worker/offers',
  shifts: '/worker/shifts',
  proofs: '/worker/proofs',
  details: '/worker/details',
  onboarding: '/worker/onboarding',
}

const ICONS: Record<MenuKey, LucideIcon> = {
  home: Home,
  offers: ListChecks,
  shifts: CalendarDays,
  proofs: FileText,
  details: UserRound,
  onboarding: ClipboardCheck,
}

function sectionFor(pathname: string): MenuKey | null {
  if (pathname === '/worker' || pathname === '/worker/') return 'home'
  const key = pathname.replace(/^\/worker\//, '').split('/')[0] as MenuKey
  return key in ROUTES ? key : null
}

export function WorkerShell({ children }: { children: ReactNode }) {
  const { config, skin, loading: tenantLoading } = useTenant()
  const term = useTerm()
  const pathname = usePathname() || '/worker'
  const router = useRouter()
  const [me, setMe] = useState<PortalMe | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  const reload = useCallback(async () => {
    try {
      setMe(await apiGet<PortalMe>('/api/portal/me'))
      setError(null)
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        window.location.assign('/auth/login?next=/worker')
        return
      }
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  // A page that is not on their menu sends their to the first one that is.
  const section = sectionFor(pathname)
  useEffect(() => {
    if (!me || !me.menu.length) return
    if (!section || !me.menu.includes(section)) router.replace(ROUTES[me.menu[0]])
  }, [me, section, router])

  const labels: Record<MenuKey, string> = useMemo(
    () => ({
      home: 'Home',
      offers: 'Offers',
      shifts: 'My shifts',
      proofs: 'My proofs',
      details: 'My details',
      onboarding: term('onboarding'),
    }),
    [term],
  )

  const counts: Partial<Record<MenuKey, number>> = {
    offers: me?.offers.length || 0,
    proofs: me?.expiring.length || 0,
  }

  const signOut = async () => {
    setSigningOut(true)
    try {
      await apiSend('/auth/logout/')
    } catch {
      /* signed out or not, they go to the sign-in page */
    }
    window.location.assign('/auth/login')
  }

  const tenant = config?.tenant
  const sideColours = skin.sides.worker
  const companyName = tenant?.name || me?.company || ''

  if (tenantLoading) return <Loading />

  return (
    <PortalContext.Provider value={{ me, reload }}>
      <div className="flex min-h-screen bg-[var(--ground)]" style={skinStyle(skin, 'worker') as React.CSSProperties}>
        <aside
          className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col bg-[var(--rail)] text-white"
          style={{ borderTop: `4px solid ${tenant?.primary_color || 'var(--accent)'}` }}
        >
          <div className="flex items-center gap-3 border-b border-[var(--rail-line)] px-4 py-5">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[12px] font-bold tracking-wide text-white"
              style={{ background: tenant?.primary_color || 'var(--accent)' }}
              aria-hidden
            >
              {tenant?.short_mark || companyName.slice(0, 2).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold leading-tight text-white">{companyName}</span>
              {tenant?.tagline ? <span className="mt-0.5 block text-[11px] leading-tight text-white/60">{tenant.tagline}</span> : null}
            </span>
          </div>

          {sideColours.label ? (
            <div className="px-4 pb-2 pt-4">
              <span className="inline-flex rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--rail)]">
                {sideColours.label}
              </span>
            </div>
          ) : null}

          <nav aria-label={term('worker_portal')} className="flex-1 space-y-px overflow-y-auto px-3 py-2">
            {(me?.menu || []).map((key) => {
              const Icon = ICONS[key]
              const active = section === key
              const count = counts[key] || 0
              return (
                <Link
                  key={key}
                  href={ROUTES[key]}
                  aria-current={active ? 'page' : undefined}
                  className={`levv-press flex h-9 items-center gap-3 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors ${
                    active ? 'bg-[var(--accent-soft)] font-semibold text-[var(--rail)]' : 'text-white/80 hover:bg-[var(--rail-raised)] hover:text-white'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="flex-1 truncate">{labels[key]}</span>
                  {count ? (
                    <span
                      className={`min-w-[20px] rounded-md px-1.5 text-center text-[11px] font-semibold tabular-nums ${
                        active ? 'bg-[var(--accent)] text-white' : 'bg-white text-[var(--rail)]'
                      }`}
                    >
                      {count}
                    </span>
                  ) : null}
                </Link>
              )
            })}
          </nav>

          {skin.poweredBy ? (
            <div className="border-t border-[var(--rail-line)] px-5 py-4 text-[11px] text-white/60">
              Powered by <span className="font-semibold tracking-[0.18em] text-white/90">LEVV</span>
            </div>
          ) : null}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 shrink-0 items-center justify-end gap-3 border-b border-[var(--line)] bg-white px-8">
            {me ? (
              <span className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--rail)] text-[11px] font-semibold text-white" aria-hidden>
                  {initials(me.worker.name)}
                </span>
                <span className="text-[13px] font-medium text-slate-900">{me.worker.name}</span>
              </span>
            ) : null}
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className="levv-press inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </header>
          <main className="flex-1 px-5 py-6 sm:px-6 lg:px-8 lg:py-8">
            {error ? <ErrorNote message={error} /> : me ? children : <Loading />}
          </main>
        </div>
      </div>
    </PortalContext.Provider>
  )
}
