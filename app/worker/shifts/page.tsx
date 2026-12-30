'use client'

import { CalendarDays } from 'lucide-react'
import { Fragment, useCallback, useEffect, useState } from 'react'

import { LevvEmptyState, LevvNotice, LevvPanel, LevvPanelHeader } from '@/components/ui/levv-app'
import { apiGet, apiSend } from '@tenancy/api'
import { useTerm } from '@tenancy/TenantProvider'
import { Button, ErrorNote, Field, inputClass, Loading, ToneBadge } from '@tenancy/ui'

import { PortalPage } from '../_components/bits'
import { usePortal } from '../_components/PortalContext'
import type { Shift } from '../_components/types'

// SHF-23 (screen 50): coming and past shifts arranged through Levv, each with
// the site, address, time, who to ask for and the site's notes. "I can't make
// it" goes to their supplier, or to the scheduling team for own staff.

type ShiftList = { coming: Shift[]; past: Shift[] }

export default function WorkerShiftsPage() {
  const { me, reload } = usePortal()
  const term = useTerm()
  const [data, setData] = useState<ShiftList | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState<number | null>(null)
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [told, setTold] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setData(await apiGet<ShiftList>('/api/portal/shifts'))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const openCancel = (id: number) => {
    setCancelling(id)
    setReason('')
    setSendError(null)
  }

  const sendCannot = async (shift: Shift) => {
    if (!reason.trim()) {
      setSendError('Say why, in a few words.')
      return
    }
    setSending(true)
    setSendError(null)
    try {
      const result = await apiSend<{ message: string }>(`/api/portal/shifts/${shift.id}/cannot-make-it`, { reason: reason.trim() })
      setTold(`You will not work ${shift.day_label}, ${shift.time_label}, at ${shift.site.name}. ${result.message}`)
      setCancelling(null)
      await load()
      void reload()
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setSending(false)
    }
  }

  const worker = me?.worker
  const description = worker && !worker.own_staff ? `Booked for you by ${worker.works_for}.` : 'Shifts arranged for you through Levv.'

  return (
    <PortalPage title="My shifts" description={description}>
      <ErrorNote message={error} />
      {told ? <LevvNotice tone="emerald" title="Thank you for telling us.">{told}</LevvNotice> : null}

      {data === null && !error ? (
        <Loading />
      ) : data ? (
        <>
          <LevvPanel>
            <LevvPanelHeader className="px-5 pt-4" title="Coming up" />
            {!data.coming.length ? (
              <LevvEmptyState icon={CalendarDays} title="Nothing coming up">
                {worker && !worker.own_staff ? `${worker.works_for} will book you, and you will get a message.` : 'When a shift is booked for you, it shows here.'}
              </LevvEmptyState>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[880px] text-left text-[13px]">
                  <thead className="border-y border-[var(--line)] bg-[var(--surface-sunken)] text-xs text-slate-500">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">When</th>
                      <th className="px-4 py-2.5 font-medium">Site</th>
                      <th className="px-4 py-2.5 font-medium">Ask for</th>
                      <th className="px-4 py-2.5 font-medium">From the site</th>
                      <th className="px-5 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)] text-slate-700">
                    {data.coming.map((shift) => (
                      <Fragment key={shift.id}>
                        <tr className="align-top">
                          <td className="px-5 py-3">
                            <div className="font-medium text-slate-900">
                              {shift.day_label} · {shift.time_label}
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              {shift.role} · {shift.hours?.toFixed(1)} h
                            </div>
                            <div className="whitespace-nowrap text-xs text-slate-500 tabular-nums">{shift.number}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-slate-900">{shift.site.name}</div>
                            <div className="text-xs text-slate-500">{shift.site.address}</div>
                          </td>
                          <td className="px-4 py-3">{shift.ask_for || <span className="text-slate-400">None given</span>}</td>
                          <td className="max-w-[280px] px-4 py-3">{shift.standing_note || <span className="text-slate-400">None</span>}</td>
                          <td className="px-5 py-3 text-right">
                            {cancelling === shift.id ? null : (
                              <Button variant="danger" size="sm" onClick={() => openCancel(shift.id)}>
                                I can&apos;t make it
                              </Button>
                            )}
                          </td>
                        </tr>
                        {cancelling === shift.id ? (
                          <tr>
                            <td colSpan={5} className="bg-[var(--surface-sunken)] px-5 py-4">
                              <div className="max-w-xl space-y-3">
                                <Field
                                  label="Why can you not make it?"
                                  hint={
                                    worker && !worker.own_staff
                                      ? `${worker.works_for} is told at once, and offers someone else.`
                                      : `${term('program_office')} is told at once.`
                                  }
                                >
                                  <textarea
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    rows={2}
                                    className={`${inputClass} h-auto py-2`}
                                    autoFocus
                                  />
                                </Field>
                                <ErrorNote message={sendError} />
                                <div className="flex gap-2">
                                  <Button variant="primary" onClick={() => sendCannot(shift)} disabled={sending}>
                                    {sending ? 'Sending…' : 'Send'}
                                  </Button>
                                  <Button variant="ghost" onClick={() => setCancelling(null)} disabled={sending}>
                                    Keep the shift
                                  </Button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </LevvPanel>

          <LevvPanel>
            <LevvPanelHeader className="px-5 pt-4" title="Past" description="Shifts you worked through Levv." />
            {!data.past.length ? (
              <LevvEmptyState icon={CalendarDays} title="No past shifts yet" />
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-[13px]">
                  <thead className="border-y border-[var(--line)] bg-[var(--surface-sunken)] text-xs text-slate-500">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Site</th>
                      <th className="px-4 py-2.5 font-medium">Time</th>
                      <th className="px-4 py-2.5 font-medium">Hours</th>
                      <th className="px-5 py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)] text-slate-700">
                    {data.past.map((shift) => (
                      <tr key={shift.id}>
                        <td className="px-5 py-3 font-medium text-slate-900">{shift.day_label}</td>
                        <td className="px-4 py-3">{shift.site.name}</td>
                        <td className="px-4 py-3 tabular-nums">{shift.time_label}</td>
                        <td className="px-4 py-3 tabular-nums">{shift.hours?.toFixed(1)}</td>
                        <td className="px-5 py-3">
                          <ToneBadge tone="slate">{shift.status_label}</ToneBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </LevvPanel>
        </>
      ) : null}
    </PortalPage>
  )
}
