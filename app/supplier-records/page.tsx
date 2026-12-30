'use client'

// SUPP-02, SUPP-03, SUPP-04 (screen 09). The company's suppliers, each with
// its agreement in force. Rates and what each viewer sees come from the server.

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Building2, ChevronRight } from 'lucide-react'

import { LevvEmptyState, LevvPage, LevvPageHeader, levvUi } from '@/components/ui/levv-app'
import { apiGet } from '@tenancy/api'
import { formatDate } from '@tenancy/format'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { ErrorNote, Loading, ToneBadge } from '@tenancy/ui'

type SupplierRow = {
  id: number
  number: string
  name: string
  type: string
  supplies: string
  active_workers: number
  agreement_ends: string | null
  owner: string
  status: string
  status_label: string
}

const STATUS_TONE: Record<string, string> = { active: 'emerald', invited: 'blue', inactive: 'slate' }

function endsWithinYear(value: string | null) {
  if (!value) return false
  const days = (new Date(`${value}T12:00:00`).getTime() - Date.now()) / 86_400_000
  return days >= 0 && days <= 365
}

export default function SupplierRecordsPage() {
  const term = useTerm()
  const { config } = useTenant()
  const timezone = config?.tenant.timezone
  const [rows, setRows] = useState<SupplierRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    apiGet<{ results: SupplierRow[] }>('/api/workforce/suppliers')
      .then((payload) => setRows(payload.results))
      .catch((err: Error) => setError(err.message))
  }, [])

  const plural = term('supplier', true)
  const cleared = (rows ?? []).reduce((sum, row) => sum + row.active_workers, 0)

  return (
    <LevvPage>
      <div className="space-y-6">
        <LevvPageHeader title={plural} description={`The ${plural.toLowerCase()} that cover shifts, each under its agreement.`} />
        <ErrorNote message={error} />
        {!rows && !error ? <Loading /> : null}
        {rows ? (
          <div className={levvUi.tableShell}>
            {rows.length === 0 ? (
              <LevvEmptyState icon={Building2} title={`No ${plural.toLowerCase()} yet`} />
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[900px]">
                  <thead className="bg-[var(--surface-sunken)]">
                    <tr>
                      <th className={levvUi.th}>{term('supplier')}</th>
                      <th className={levvUi.th}>Type</th>
                      <th className={levvUi.th}>What they supply</th>
                      <th className={levvUi.th}>Cleared workers</th>
                      <th className={levvUi.th}>Agreement ends</th>
                      <th className={levvUi.th}>Owner</th>
                      <th className={levvUi.th}>Status</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {rows.map((row) => (
                      <tr key={row.id} className="group relative hover:bg-[var(--surface-sunken)]">
                        <td className={levvUi.td}>
                          <Link href={`/supplier-records/${row.id}`} className="font-medium text-slate-950 after:absolute after:inset-0">
                            {row.name}
                          </Link>
                          <div className="text-xs tabular-nums text-slate-500">{row.number}</div>
                        </td>
                        <td className={levvUi.td}>{row.type}</td>
                        <td className={levvUi.td}>{row.supplies}</td>
                        <td className={`${levvUi.td} tabular-nums`}>{row.active_workers}</td>
                        <td className={levvUi.td}>
                          {row.agreement_ends ? (
                            <div className="flex flex-col items-start gap-1">
                              <span className="tabular-nums">{formatDate(row.agreement_ends, timezone)}</span>
                              {endsWithinYear(row.agreement_ends) ? <ToneBadge tone="amber">Ends within a year</ToneBadge> : null}
                            </div>
                          ) : (
                            <span className="text-slate-400">No agreement</span>
                          )}
                        </td>
                        <td className={levvUi.td}>{row.owner || <span className="text-slate-400">None</span>}</td>
                        <td className={levvUi.td}>
                          <ToneBadge tone={STATUS_TONE[row.status]}>{row.status_label}</ToneBadge>
                        </td>
                        <td className="pr-3 text-slate-300">
                          <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {rows.length ? (
              <div className="border-t border-[var(--line)] px-4 py-2.5 text-xs tabular-nums text-slate-500">
                {rows.length} {term('supplier', rows.length !== 1).toLowerCase()}. {cleared} cleared workers.
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </LevvPage>
  )
}
