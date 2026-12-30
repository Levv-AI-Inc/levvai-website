'use client'

import Link from 'next/link'
import { CalendarClock } from 'lucide-react'

import { LevvEmptyState, LevvPage, LevvPageHeader, LevvPanel, LevvPanelHeader, levvUi } from '@/components/ui/levv-app'
import { apiGet } from '@tenancy/api'
import { ErrorNote, Loading, NeedTag } from '@tenancy/ui'

import { LinkButton, rateText, useCompanyName, useFormat, useLoad } from '../_components/kit'
import { ShiftStatusBadge, shiftStatus } from '../_components/shifts'
import type { SupplierShift } from '../_components/types'

// SHF-25, SPL-02. Open shifts the agency may fill, soonest first, and its own
// filled shifts below. The server sends only shifts sent to this agency.

type ShiftsResponse = { open: SupplierShift[]; mine: SupplierShift[] }

const FILLED_SHOWN = 6

export default function SupplierOpenShiftsPage() {
  const company = useCompanyName()
  const fmt = useFormat()
  const { data, error, loading } = useLoad(() => apiGet<ShiftsResponse>('/api/supplier/shifts'), 30_000)

  const open = data?.open ?? []
  const mine = data?.mine ?? []
  // Coming shifts first (soonest first), then the most recent past ones.
  const coming = mine.filter((s) => shiftStatus(s).coming).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const past = mine.filter((s) => !shiftStatus(s).coming)
  const filled = [...coming, ...past].slice(0, FILLED_SHOWN)

  return (
    <LevvPage>
      <div className="space-y-6">
        <LevvPageHeader title="Open shifts" description={company ? `Shifts ${company} is asking you to fill. Soonest first.` : 'Soonest first.'} />

        <ErrorNote message={error} />

        {loading && !data ? (
          <Loading />
        ) : (
          <>
            <LevvPanel>
              <LevvPanelHeader
                className="px-5 py-4"
                title="You can fill these"
                description={`${open.length} open.`}
              />
              {open.length === 0 ? (
                <LevvEmptyState icon={CalendarClock} title="No open shifts right now">
                  When a shift is sent to you, it shows here and you are told at once.
                </LevvEmptyState>
              ) : (
                <div className="relative overflow-x-auto border-t border-[var(--line)]">
                  <table className="w-full min-w-[1040px]">
                    <thead className="bg-[var(--surface-sunken)]">
                      <tr>
                        <th className={levvUi.th}>Shift</th>
                        <th className={levvUi.th}>When</th>
                        <th className={levvUi.th}>Site</th>
                        <th className={levvUi.th}>Needs</th>
                        <th className={levvUi.th}>Asked for</th>
                        <th className={levvUi.th}>Rate</th>
                        <th className={levvUi.th}>
                          <span className="sr-only">Action</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {open.map((shift, index) => (
                        <tr key={shift.id}>
                          <td className={`${levvUi.td} align-top`}>
                            <p className="font-medium text-slate-900">{shift.number}</p>
                            <p className="text-xs text-slate-500">{shift.role}</p>
                            {shift.sent_at ? <p className="text-xs text-slate-500">Asked {fmt.dateTime(shift.sent_at)}</p> : null}
                          </td>
                          <td className={`${levvUi.td} align-top`}>
                            <p className="text-slate-900">
                              {shift.day_label} · {shift.time_label}
                            </p>
                            {shift.starts_in ? <p className="text-xs text-slate-500">Starts in {shift.starts_in}</p> : null}
                          </td>
                          <td className={`${levvUi.td} align-top`}>
                            <p className="text-slate-900">{shift.site.name}</p>
                            <p className="text-xs text-slate-500">{shift.site.address}</p>
                          </td>
                          <td className={`${levvUi.td} align-top`}>
                            {shift.needs.length ? (
                              <div className="flex flex-wrap gap-1">
                                {shift.needs.map((need) => (
                                  <NeedTag key={need}>{need}</NeedTag>
                                ))}
                              </div>
                            ) : (
                              <span className="text-slate-500">None</span>
                            )}
                          </td>
                          <td className={`${levvUi.td} align-top`}>{shift.asked_for || <span className="text-slate-500">Nobody</span>}</td>
                          <td className={`${levvUi.td} align-top tabular-nums`}>{rateText(shift, fmt.money)}</td>
                          <td className={`${levvUi.td} align-top text-right`}>
                            <LinkButton href={`/supplier/shifts/${shift.id}`} variant={index === 0 ? 'primary' : 'secondary'} size="sm">
                              Offer a person
                            </LinkButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </LevvPanel>

            <LevvPanel>
              <LevvPanelHeader
                className="px-5 py-4"
                title="Your filled shifts"
                description={`${coming.length} coming.`}
                actions={
                  <Link href="/supplier/shifts/mine" className="text-[13px] font-medium text-[var(--accent)]">
                    All my shifts
                  </Link>
                }
              />
              {filled.length === 0 ? (
                <LevvEmptyState title="No filled shifts yet">Shifts you fill show here.</LevvEmptyState>
              ) : (
                <div className="relative overflow-x-auto border-t border-[var(--line)]">
                  <table className="w-full min-w-[880px]">
                    <thead className="bg-[var(--surface-sunken)]">
                      <tr>
                        <th className={levvUi.th}>Shift</th>
                        <th className={levvUi.th}>When</th>
                        <th className={levvUi.th}>Site</th>
                        <th className={levvUi.th}>Who is going</th>
                        <th className={levvUi.th}>Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {filled.map((shift) => (
                        <tr key={shift.id}>
                          <td className={levvUi.td}>
                            <Link href={`/supplier/shifts/${shift.id}`} className="font-medium text-slate-900 hover:text-[var(--accent)]">
                              {shift.number}
                            </Link>
                          </td>
                          <td className={levvUi.td}>
                            {shift.day_label} · {shift.time_label}
                          </td>
                          <td className={levvUi.td}>{shift.site.name}</td>
                          <td className={levvUi.td}>{shift.worker?.name || shift.last_offered || '—'}</td>
                          <td className={levvUi.td}>
                            <ShiftStatusBadge shift={shift} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="border-t border-[var(--line)] px-5 py-3 text-xs text-slate-500">
                    Showing {filled.length} of {mine.length}.
                  </p>
                </div>
              )}
            </LevvPanel>
          </>
        )}
      </div>
    </LevvPage>
  )
}
