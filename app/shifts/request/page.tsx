'use client'

// SHF-10, SHF-17, SHF-34: Request a shift (screens 01-02). The requester only asks; finding
// cover is the scheduling team's work. Nobody is asked at Send.

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ChevronLeft, Send, X } from 'lucide-react'

import { LevvPage, LevvPageHeader, LevvPanel } from '@/components/ui/levv-app'
import { ApiError, apiGet, apiSend } from '@tenancy/api'
import { useTenant } from '@tenancy/TenantProvider'
import { Button, ErrorNote, Field, Loading, NeedTag, inputClass } from '@tenancy/ui'

import { useShiftsLabel } from '../_components/parts'
import type { RequestOptions } from '../_components/types'

function todayIn(timezone?: string) {
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: timezone }).format(new Date())
}

export default function RequestShiftPage() {
  const router = useRouter()
  const { config } = useTenant()
  const pageLabel = useShiftsLabel()
  const timezone = config?.tenant.timezone

  const [options, setOptions] = useState<RequestOptions | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [siteId, setSiteId] = useState('')
  const [roleId, setRoleId] = useState('')
  const [date, setDate] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [count, setCount] = useState(1)
  const [extraNeeds, setExtraNeeds] = useState<number[]>([])
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)

  useEffect(() => {
    apiGet<RequestOptions>('/api/shifts/request-options')
      .then((result) => {
        setOptions(result)
        setSiteId(result.primary_site_id ? String(result.primary_site_id) : result.sites[0] ? String(result.sites[0].id) : '')
        setRoleId(result.roles[0] ? String(result.roles[0].id) : '')
        setReason(result.reasons[0]?.key || '')
      })
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.'))
  }, [])

  useEffect(() => {
    if (!date) setDate(todayIn(timezone))
  }, [timezone, date])

  const site = useMemo(() => options?.sites.find((entry) => String(entry.id) === siteId) || null, [options, siteId])
  const siteNeedIds = useMemo(() => new Set((site?.needs || []).map((need) => need.id)), [site])
  const addable = (options?.qualifications || []).filter((q) => !siteNeedIds.has(q.id) && !extraNeeds.includes(q.id))
  const extras = (options?.qualifications || []).filter((q) => extraNeeds.includes(q.id) && !siteNeedIds.has(q.id))

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!siteId || !roleId || !date || !start || !end) {
      setSendError('Give the site, the role, the date, the start and the end.')
      return
    }
    setSending(true)
    setSendError(null)
    try {
      const result = await apiSend<{ first_id: number }>('/api/shifts', {
        site_id: Number(siteId),
        role_id: Number(roleId),
        date,
        start,
        end,
        count,
        reason,
        note,
        need_ids: extras.map((q) => q.id),
      })
      router.push(`/shifts/${result.first_id}?sent=1`)
    } catch (err) {
      setSendError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
      setSending(false)
    }
  }

  return (
    <LevvPage width="standard">
      <div className="space-y-6">
        <LevvPageHeader
          eyebrow={
            <Link href="/shifts" className="inline-flex items-center gap-1 text-[var(--accent)]">
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
              {pageLabel}
            </Link>
          }
          title="Request a shift"
          description={`${site ? `${site.name}. ` : ''}Need someone to cover a shift? Ask here. It takes under a minute, day or night.`}
        />

        <ErrorNote message={loadError} />
        {!options && !loadError ? <Loading /> : null}

        {options ? (
          <LevvPanel className="max-w-3xl">
            <form onSubmit={submit} className="space-y-5 px-5 py-5">
              <div className="grid gap-4 sm:grid-cols-2">
                {options.sites.length > 1 ? (
                  <Field label="Site">
                    <select className={inputClass} value={siteId} onChange={(e) => setSiteId(e.target.value)} required>
                      {options.sites.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                ) : (
                  <Field label="Site" hint={site?.address}>
                    <div className={`${inputClass} flex items-center bg-[var(--surface-sunken)]`}>{site?.name || 'No site on your record'}</div>
                  </Field>
                )}
                <Field label="Role">
                  <select className={inputClass} value={roleId} onChange={(e) => setRoleId(e.target.value)} required>
                    {options.roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <Field label="Date">
                  <input type="date" className={inputClass} value={date} min={todayIn(timezone)} onChange={(e) => setDate(e.target.value)} required />
                </Field>
                <Field label="Start">
                  <input type="time" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} required />
                </Field>
                <Field label="End" hint={end && start && end <= start ? 'Ends the next day.' : undefined}>
                  <input type="time" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} required />
                </Field>
                <Field label="How many people" hint={count > 1 ? `Makes ${count} shifts.` : undefined}>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    className={inputClass}
                    value={count}
                    onChange={(e) => setCount(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                    required
                  />
                </Field>
              </div>

              <div>
                <span className="mb-1 block text-xs font-medium text-slate-600">Needs, from the site</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {site?.needs.map((need) => (
                    <NeedTag key={need.id}>{need.name}</NeedTag>
                  ))}
                  {extras.map((need) => (
                    <span key={need.id} className="inline-flex items-center gap-1">
                      <NeedTag>{need.name}</NeedTag>
                      <button
                        type="button"
                        onClick={() => setExtraNeeds((ids) => ids.filter((id) => id !== need.id))}
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        aria-label={`Remove ${need.name}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  {!site?.needs.length && !extras.length ? <span className="text-[13px] text-slate-500">None</span> : null}
                  {addable.length ? (
                    <select
                      aria-label="Add a qualification"
                      className={`${inputClass.replace('w-full', 'w-auto')} ml-1 h-8 text-xs`}
                      value=""
                      onChange={(e) => {
                        const id = Number(e.target.value)
                        if (id) setExtraNeeds((ids) => [...ids, id])
                      }}
                    >
                      <option value="">Add a qualification…</option>
                      {addable.map((q) => (
                        <option key={q.id} value={q.id}>
                          {q.name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Reason">
                  <select className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)}>
                    {options.reasons.map((entry) => (
                      <option key={entry.key} value={entry.key}>
                        {entry.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <Field label="Note" hint="Optional. Anything the person covering should know.">
                <textarea
                  className={`${inputClass} h-auto min-h-[84px] py-2`}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                />
              </Field>

              <ErrorNote message={sendError} />

              <div className="flex flex-col items-start gap-2 border-t border-[var(--line)] pt-4">
                <Button type="submit" variant="primary" disabled={sending || !site}>
                  <Send className="h-4 w-4" aria-hidden />
                  {sending ? 'Sending…' : 'Send'}
                </Button>
                {site?.goes?.text ? <p className="text-[13px] text-slate-600">{site.goes.text}</p> : null}
              </div>
            </form>
          </LevvPanel>
        ) : null}
      </div>
    </LevvPage>
  )
}
