'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

import { WorkerShell } from './_components/WorkerShell'

// The worker portal stands on its own (app/layout.tsx renders no product shell
// for /worker). The invite link, /worker/join/<token>, is public and has no
// shell: they have no sign-in yet.
export default function WorkerLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname() || ''
  if (pathname.startsWith('/worker/join')) return <>{children}</>
  return <WorkerShell>{children}</WorkerShell>
}
