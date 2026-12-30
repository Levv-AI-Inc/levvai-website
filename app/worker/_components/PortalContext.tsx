'use client'

import { createContext, useContext } from 'react'

import type { PortalMe } from './types'

// The worker portal's shell loads GET /api/portal/me once; its pages read it
// here and ask for a reload after something changes (an answer, an upload).

type PortalContextValue = {
  me: PortalMe | null
  reload: () => Promise<void>
}

export const PortalContext = createContext<PortalContextValue>({ me: null, reload: async () => {} })

export function usePortal() {
  return useContext(PortalContext)
}
