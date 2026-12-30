'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import { skinFor } from '@tenants/index'
import type { Skin } from './skin'
import type { TenantConfig, TermWord } from './types'

type TenantContextValue = {
  config: TenantConfig | null
  loading: boolean
  skin: Skin
  refresh: () => Promise<void>
}

const TenantContext = createContext<TenantContextValue>({
  config: null,
  loading: true,
  skin: skinFor('default'),
  refresh: async () => {},
})

export function TenantProvider({ children, reloadKey }: { children: React.ReactNode; reloadKey?: string }) {
  const [config, setConfig] = useState<TenantConfig | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/tenant/config', { credentials: 'include', cache: 'no-store' })
      if (!response.ok) {
        setConfig(null)
        return
      }
      setConfig((await response.json()) as TenantConfig)
    } catch {
      setConfig(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh, reloadKey])

  const value = useMemo(
    () => ({ config, loading, skin: skinFor(config?.tenant.skin), refresh }),
    [config, loading, refresh],
  )
  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>
}

export function useTenant() {
  return useContext(TenantContext)
}

const FALLBACK_TERMS: Record<string, TermWord> = {
  supplier: { singular: 'Supplier', plural: 'Suppliers' },
  hiring_manager: { singular: 'Hiring manager', plural: 'Hiring managers' },
  program_office: { singular: 'Program office', plural: 'Program office' },
  worker: { singular: 'Worker', plural: 'Workers' },
  shifts_page: { singular: 'Shifts', plural: 'Shifts' },
  onboarding: { singular: 'Onboarding', plural: 'Onboarding' },
  worker_portal: { singular: 'Worker portal', plural: 'Worker portal' },
  supplier_portal: { singular: 'Supplier portal', plural: 'Supplier portal' },
}

/** CUS-13: the tenant's word for a built-in name. Code says the product's key. */
export function useTerm() {
  const { config } = useTenant()
  return useCallback(
    (key: string, plural = false) => {
      const word = config?.terms?.[key] || FALLBACK_TERMS[key]
      if (!word) return key
      return plural ? word.plural : word.singular
    },
    [config],
  )
}

export function useViewer() {
  return useTenant().config?.viewer ?? null
}
