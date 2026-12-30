'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Home,
  Inbox,
  Receipt,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react'

import { useTenant } from './TenantProvider'
import type { MenuSection } from './types'

const ICONS: Record<string, LucideIcon> = {
  home: Home,
  inbox: Inbox,
  calendar: CalendarDays,
  briefcase: FileText,
  file: FileText,
  users: Users,
  building: Building2,
  clock: Clock,
  receipt: Receipt,
  invoice: Receipt,
  settings: Settings,
  check: CheckCircle2,
}

function isActive(pathname: string, href: string, all: string[]) {
  if (pathname === href) return true
  if (!pathname.startsWith(`${href}/`)) return false
  // A longer menu item that also matches wins (Open shifts vs My shifts).
  return !all.some((other) => other !== href && other.startsWith(href) && (pathname === other || pathname.startsWith(`${other}/`)))
}

/** PNL-7: the menu the backend resolved for this person, by role and parts on. */
export function TenantNav({ menu, collapsed }: { menu: MenuSection[]; collapsed: boolean }) {
  const pathname = usePathname() || ''
  const hrefs = menu.flatMap((section) => section.items.map((item) => item.href))
  return (
    <>
      {menu.map((section) => (
        <div key={section.key || 'main'} className="space-y-px">
          {section.label && !collapsed ? (
            <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">{section.label}</div>
          ) : null}
          {section.items.map((item) => {
            const Icon = ICONS[item.icon] || FileText
            const active = isActive(pathname, item.href, hrefs) || (item.key === 'settings' && pathname.startsWith('/admin'))
            return (
              <Link
                key={item.key}
                href={item.href}
                title={collapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`levv-press flex h-9 items-center rounded-lg text-[13px] font-medium transition-colors ${
                  collapsed ? 'justify-center px-2' : 'gap-3 px-2.5'
                } ${active ? 'bg-[var(--accent)] text-white' : 'text-slate-300 hover:bg-[var(--rail-raised)] hover:text-white'}`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </Link>
            )
          })}
        </div>
      ))}
    </>
  )
}

/** CMP-15, SPL-14: the company's mark at the top of the menu. A supplier sees
 * its own name with "Agency partner of" the company. */
export function TenantBrand({ collapsed }: { collapsed: boolean }) {
  const { config, skin } = useTenant()
  if (!config) return null
  const tenant = config.tenant
  const side = config.viewer?.side ?? 'company'
  const mark = (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[12px] font-bold tracking-wide text-white"
      style={{ background: tenant.primary_color || 'var(--accent)' }}
    >
      {tenant.short_mark || tenant.name.slice(0, 2).toUpperCase()}
    </span>
  )
  if (collapsed) return mark
  const supplierLine = config.supplier
    ? `${config.terms.supplier?.singular || 'Supplier'} of ${tenant.name}`
    : tenant.tagline
  return (
    <span className="flex min-w-0 max-w-[12.75rem] items-center gap-3 overflow-hidden">
      {mark}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-[13px] font-semibold leading-tight text-white">
          {config.supplier ? config.supplier.name : tenant.name}
        </span>
        <span className="line-clamp-2 block text-[11px] leading-tight text-slate-400">{supplierLine}</span>
        {skin.sides[side].label ? (
          <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-soft)] opacity-80">
            {skin.sides[side].label}
          </span>
        ) : null}
      </span>
    </span>
  )
}

export function PoweredByLevv({ collapsed }: { collapsed: boolean }) {
  const { skin, config } = useTenant()
  if (!skin.poweredBy || !config?.tenant.configured || collapsed) return null
  return (
    <div className="px-5 pb-3 pt-2 text-[11px] text-slate-500">
      Powered by <span className="font-semibold tracking-[0.18em] text-slate-300">LEVV</span>
    </div>
  )
}
