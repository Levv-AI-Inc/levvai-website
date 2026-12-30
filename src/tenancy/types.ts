// The shape of GET /api/tenant/config (backend: apps/tenancy/views.py).

export type Side = 'company' | 'supplier' | 'worker'

export type TermWord = { singular: string; plural: string }

export type MenuItem = { key: string; label: string; href: string; icon: string }
export type MenuSection = { key: string; label: string; items: MenuItem[] }

export type TenantModule = {
  key: string
  name: string
  label: string
  adds: string
  settings: string
  enabled: boolean
}

export type Viewer = {
  side: Side
  role: string | null
  role_name: string
  is_admin: boolean
  is_levv_staff: boolean
  supplier_id: number | null
  worker_id: number | null
  site_ids: number[]
  permissions: Record<string, { scope: string; actions: string[] }>
  sees: { rates: boolean; hours: boolean; answers: boolean; documents: boolean }
}

export type TenantConfig = {
  tenant: {
    name: string
    short_mark?: string
    tagline?: string
    primary_color?: string
    logo_url?: string
    skin: string
    locale?: string
    timezone?: string
    currency?: string
    configured: boolean
  }
  terms: Record<string, TermWord>
  modules?: TenantModule[]
  viewer?: Viewer
  menu?: MenuSection[] | null
  home_actions?: string[]
  team?: { key: string; name: string; open: boolean; hours: string } | null
  supplier?: { id: number; name: string }
}
