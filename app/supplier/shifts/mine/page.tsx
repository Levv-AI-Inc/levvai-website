'use client'

import Link from 'next/link'
import { CalendarCheck } from 'lucide-react'
import { useState } from 'react'

import { LevvEmptyState, LevvPage, LevvPageHeader, LevvPanel, LevvPanelHeader, levvUi } from '@/components/ui/levv-app'
import { apiGet } from '@tenancy/api'
import { ErrorNote, Loading, Notice } from '@tenancy/ui'

import { useCompanyName, useLoad } from '../../_components/kit'
import { ShiftStatusBadge, TakeOffButton, canTakeOff, shiftStatus } from '../../_components/shifts'
import type { SupplierShift } from '../../_components/types'

// SHF-24, SHF-25. The agency's own shifts, coming and past. "Take off" sends
// the shift straight back out (POST drop with a reason).

type ShiftsResponse = { open: SupplierShift[]; mine: SupplierShift[] }

export default function SupplierMyShiftsPage() {
  const company = useCompanyName()
  const { data, error, loading, reload } = useLoad(() => apiGet<ShiftsResponse>('/api/supplier/shifts'), 30_000)
  const [notice, setNotice] = useState<string | null>(null)

  const mine = data?.mine ?? []
  const coming = mine.filter((s) => shiftStatus(s).coming).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const past = mine.filter((s) => !shiftStatus(s).coming)

  return (
    <LevvPage>
      <div className="space-y-6">
        <LevvPageHeader
          title="My shifts"
          description={`Shifts your people are booked on${company ? ` at ${company}` : ''}. If someone cannot go, take them off and the shift goes back out at once.`}
        />

        <ErrorNote message={error} />
        {notice ? <Notice tone="amber">{notice}</Notice> : null}

        {loading && !data ? (
          <Loading />
        ) : (
          <>
            <ShiftTable
              title="Coming"
              description={`${coming.length} booked.`}
              shifts={coming}
              empty="Nothing booked ahead."
              onChanged={(message) => {
                if (message) setNotice(message)
                void reload()
              }}
              withAction
            />
            <ShiftTable title="Past" description={`${past.length} shifts.`} shifts={past} empty="No past shifts yet." />
          </>
        )}
      </div>
    </LevvPage>
  )
}

function ShiftTable({
  title,
  description,
  shifts,
  empty,
  withAction = false,
  onChanged,
}: {
  title: string
  description: string
  shifts: SupplierShift[]
  empty: string
  withAction?: boolean
  onChanged?: (message?: string) => void
}) {
  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4" title={title} description={description} />
      {shifts.length === 0 ? (
        <LevvEmptyState icon={CalendarCheck} title={empty} />
      ) : (
        <div className="relative overflow-x-auto border-t border-[var(--line)]">
          <table className="w-full min-w-[960px]">
            <thead className="bg-[var(--surface-sunken)]">
              <tr>
                <th className={levvUi.th}>Shift</th>
                <th className={levvUi.th}>When</th>
                <th className={levvUi.th}>Site</th>
                <th className={levvUi.th}>Who is going</th>
                <th className={levvUi.th}>Status</th>
                {withAction ? (
                  <th className={levvUi.th}>
                    <span className="sr-only">Action</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {shifts.map((shift) => (
                <tr key={shift.id}>
                  <td className={levvUi.td}>
                    <Link href={`/supplier/shifts/${shift.id}`} className="font-medium text-slate-900 hover:text-[var(--accent)]">
                      {shift.number}
                    </Link>
                    <p className="text-xs text-slate-500">{shift.role}</p>
                  </td>
                  <td className={levvUi.td}>
                    {shift.day_label} · {shift.time_label}
                  </td>
                  <td className={levvUi.td}>{shift.site.name}</td>
                  <td className={levvUi.td}>{shift.worker?.name || shift.last_offered || '—'}</td>
                  <td className={levvUi.td}>
                    <ShiftStatusBadge shift={shift} />
                  </td>
                  {withAction ? (
                    <td className={`${levvUi.td} text-right`}>
                      {canTakeOff(shift) ? (
                        <TakeOffButton
                          shift={shift}
                          onDone={() =>
                            onChanged?.(`${shift.worker?.name || 'Your person'} is off ${shift.number}. The shift is open again and has gone back out.`)
                          }
                        />
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </LevvPanel>
  )
}

