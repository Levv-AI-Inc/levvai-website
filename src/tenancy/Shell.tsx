'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'

import { NotificationBell } from './NotificationBell'
import { applySkin } from './skin'
import { TenantBrand, TenantNav } from './TenantNav'
import { useTenant } from './TenantProvider'

// Glue between the product shell (app/layout.tsx) and a tenant's
// configuration. A tenant with a configured menu gets its own brand, menu,
// bell and colours; any other tenant keeps the shell exactly as it was.

/** The worker portal's own pages (not /workers, the company's Workers page). */
export function isWorkerPortalPath(pathname: string) {
  return pathname === '/worker' || pathname.startsWith('/worker/')
}

export function useConfiguredMenu() {
  const { config } = useTenant()
  return config?.tenant.configured && config.menu ? config.menu : null
}

export function SkinApplier() {
  const { config, skin } = useTenant()
  useEffect(() => {
    if (config?.tenant.configured) applySkin(skin, config.viewer?.side ?? 'company')
  }, [config, skin])
  return null
}

/** A worker belongs in the worker portal, not the company's pages. */
export function SideGuard() {
  const { config } = useTenant()
  const router = useRouter()
  const pathname = usePathname() || ''
  useEffect(() => {
    if (config?.viewer?.side === 'worker' && !isWorkerPortalPath(pathname)) router.replace('/worker')
  }, [config, pathname, router])
  return null
}

export function BrandOrDefault({ collapsed, fallback }: { collapsed: boolean; fallback: ReactNode }) {
  const { config } = useTenant()
  return config?.tenant.configured ? <TenantBrand collapsed={collapsed} /> : <>{fallback}</>
}

export function NavOrDefault({ collapsed, fallback }: { collapsed: boolean; fallback: ReactNode }) {
  const menu = useConfiguredMenu()
  return menu ? <TenantNav menu={menu} collapsed={collapsed} /> : <>{fallback}</>
}

export function BellOrDefault({ fallback }: { fallback: ReactNode }) {
  const { config } = useTenant()
  return config?.tenant.configured ? <NotificationBell /> : <>{fallback}</>
}
