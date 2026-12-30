import type { Skin } from '@tenancy/skin'

import clt from './clt/skin'
import defaultSkin from './default/skin'

// Every tenant skin the front end knows, by the key the backend sends in
// /api/tenant/config (tenant.skin). Adding a tenant's look means adding a
// folder here and a line below; no page changes.
const SKINS: Record<string, Skin> = {
  default: defaultSkin,
  clt,
}

export function skinFor(key?: string | null): Skin {
  return (key && SKINS[key]) || defaultSkin
}
