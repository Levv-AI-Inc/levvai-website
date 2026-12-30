'use client'

// One worker record (screens 08, 45, 40). WKR-12, WKR-13, WKR-18, WKR-26..33,
// SHF-04, ONB-20, INT-25. An agency worker's record shows clear to work, the
// result of each proof (never the document), concerns and the final yes. Own
// staff show hours and time off instead, and only to those allowed to see hours.

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, ChevronLeft, CircleSlash, ShieldCheck, XCircle } from 'lucide-react'

import { LevvDetailTile, LevvEmptyState, LevvPage, LevvPanel, LevvPanelHeader, levvUi } from '@/components/ui/levv-app'
import { apiGet, apiSend } from '@tenancy/api'
import { formatDate, formatDateTime, formatHours, formatTime } from '@tenancy/format'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { Button, ErrorNote, Field, Loading, NeedTag, Notice, StagedTag, ToneBadge, inputClass } from '@tenancy/ui'

type Qualification = { id: number; name: string; state: string; state_label: string; valid_until: string | null }
type Proof = {
  requirement_id: number
  name: string
  needed_to_clear: boolean
  state: string
  state_label: string
  valid_until: string | null
  expires_soon: boolean
  uploaded_by: string | null
  uploaded_at: string | null
  confirmed_by: string | null
  confirmed_at: string | null
}
type Check = { key: string; label: string; passed: boolean; date?: string | null; by?: string | null }
type SiteRow = { site_id: number; site: string; shifts: number; last: string | null; oriented_on: string | null; oriented_by: string | null }
type ShiftRow = {
  id: number
  number: string
  site: string
  starts_at: string
  ends_at: string
  status: string
  status_label: string
  came_through: string | null
  hours?: number | null
}
type Booked = { starts_at: string; ends_at: string; hours: number | null; site: string | null; source: string }
type Activity = { id: number; at: string; action: string; summary: string; by: string }
type Concern = { occurred_on: string; site: string | null; what_happened: string; serious: boolean; supplier: string | null; recorded_by: string }

type WorkerDetail = {
  id: number
  number: string
  name: string
  first_name: string
  role: string
  type: { key: string; name: string }
  works_for: string
  own_staff: boolean
  status: string
  status_label: string
  clear_status: string | null
  clear_label: string | null
  cleared_until: string | null
  home_site: string | null
  last_shift: { date: string; site: string } | null
  onboarding?: { done: number; total: number; stage: string; stage_label: string }
  possible_duplicate_of?: { id: number; name: string }
  qualifications: Qualification[]
  sites: SiteRow[]
  shifts: ShiftRow[]
  activity: Activity[]
  hr: { sent_at: string; reference: string } | null
  hours?: {
    period_start: string
    period_end: string
    contracted: number | null
    so_far: number | null
    overtime_line: number
    next_shifts: Booked[]
    time_off: { starts_on: string; ends_on: string; note: string }[]
  }
  proofs?: Proof[]
  clear?: {
    status: string
    label: string
    at: string | null
    by: string
    until: string | null
    reason: string | null
    checks: Check[]
    stage: string
    stage_label: string
    note: string
    progress: { done: number; total: number }
    supplier_confirmed_at: string | null
    supplier_confirmed_by: string
  }
  concerns?: Concern[]
  concern_limit?: { count: number; serious: number }
  works_through?: string[]
  can: { final_yes: boolean; record_concern: boolean; orient: boolean }
}

type TabKey = 'overview' | 'shifts' | 'qualifications' | 'sites' | 'clear' | 'history'

const STATUS_TONE: Record<string, string> = { active: 'emerald', onboarding: 'blue', offboarding: 'amber', closed: 'slate' }
const CLEAR_TONE: Record<string, string> = { cleared: 'emerald', onboarding: 'blue', not_cleared: 'rose' }
const STATE_TONE: Record<string, string> = { held: 'emerald', waiting: 'amber', sent_back: 'amber', expired: 'rose', not_held: 'slate' }
const SHIFT_TONE: Record<string, string> = { open: 'blue', filled: 'emerald', worked: 'emerald', invoiced: 'slate', paid: 'slate', cancelled: 'slate', not_filled: 'rose' }

function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full">
        <thead className="bg-[var(--surface-sunken)]">
          <tr>
            {head.map((cell, index) => (
              <th key={index} className={levvUi.th}>
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--line)]">{children}</tbody>
      </table>
    </div>
  )
}

function Muted({ children = 'None' }: { children?: ReactNode }) {
  return <span className="text-slate-400">{children}</span>
}

export default function WorkerRecordPage() {
  const params = useParams<{ workerId: string }>()
  const workerId = params?.workerId
  const term = useTerm()
  const { config } = useTenant()
  const timezone = config?.tenant.timezone
  const [data, setData] = useState<WorkerDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<TabKey>('overview')
  const [showConcern, setShowConcern] = useState(false)

  const word = useCallback(
    (key: string, fallback: string) => {
      const value = term(key)
      return value === key ? fallback : value
    },
    [term],
  )

  useEffect(() => {
    if (!workerId) return
    let live = true
    apiGet<WorkerDetail>(`/api/workforce/workers/${workerId}`)
      .then((payload) => live && setData(payload))
      .catch((err: Error) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [workerId])

  const back = (
    <Link href="/workers/workers" className="inline-flex items-center gap-1">
      <ChevronLeft className="h-4 w-4" />
      {term('worker', true)}
    </Link>
  )

  if (error && !data) {
    return (
      <LevvPage>
        <div className="space-y-4">
          <div className="text-[13px] font-medium text-slate-500">{back}</div>
          <ErrorNote message={error} />
        </div>
      </LevvPage>
    )
  }
  if (!data) {
    return (
      <LevvPage>
        <Loading />
      </LevvPage>
    )
  }

  const clearWord = word('clear_to_work', term('onboarding'))
  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'shifts', label: 'Shifts' },
    { key: 'qualifications', label: 'Qualifications' },
    { key: 'sites', label: 'Sites' },
    ...(data.own_staff ? [] : [{ key: 'clear' as TabKey, label: clearWord }]),
    { key: 'history', label: 'History' },
  ]

  const meta = [
    data.role,
    `Works for ${data.works_for}`,
    data.home_site ? `Home site ${data.home_site}` : null,
    data.number,
  ].filter(Boolean)

  return (
    <LevvPage>
      <div className="space-y-6">
        <header className="space-y-2">
          <div className="text-[13px] font-medium text-slate-500 [&_a:hover]:text-slate-900">{back}</div>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[1.625rem] font-semibold leading-tight tracking-[-0.022em] text-slate-950">{data.name}</h1>
                <NeedTag>{data.type.name}</NeedTag>
                <ToneBadge tone={STATUS_TONE[data.status]}>{data.status_label}</ToneBadge>
                {!data.own_staff && data.clear_status && data.clear_status !== data.status ? (
                  <ToneBadge tone={CLEAR_TONE[data.clear_status]}>{data.clear_label}</ToneBadge>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-slate-500">{meta.join(' · ')}</p>
            </div>
            {data.can.record_concern ? (
              <div className="flex flex-wrap gap-2 lg:pt-1">
                <Button
                  onClick={() => {
                    setTab('overview')
                    setShowConcern(true)
                  }}
                >
                  Record a concern
                </Button>
              </div>
            ) : null}
          </div>
        </header>

        {data.possible_duplicate_of ? (
          <Notice tone="amber">
            This may be the same person as{' '}
            <Link href={`/workers/${data.possible_duplicate_of.id}`} className="font-semibold underline">
              {data.possible_duplicate_of.name}
            </Link>
            . Check before offering a shift.
          </Notice>
        ) : null}

        <ErrorNote message={error} />

        {data.can.final_yes && data.clear ? (
          <FinalYesPanel
            data={data}
            clearWord={clearWord}
            supplierWord={term('supplier').toLowerCase()}
            timezone={timezone}
            onDone={(next) => {
              setData(next)
              setError(null)
            }}
          />
        ) : null}

        <nav role="tablist" aria-label="Worker record" className="flex gap-1 overflow-x-auto border-b border-[var(--line)]">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              onClick={() => setTab(item.key)}
              className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors ${
                tab === item.key ? 'border-[var(--accent)] text-slate-950' : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {tab === 'overview' ? (
          data.own_staff ? (
            <div className="space-y-6">
              {data.hours ? <HoursPanel hours={data.hours} timezone={timezone} /> : null}
              <QualificationsPanel rows={data.qualifications} timezone={timezone} />
              <SitesPanel data={data} timezone={timezone} onChange={setData} />
            </div>
          ) : (
            <div className="space-y-6">
              <ClearPanel data={data} clearWord={clearWord} timezone={timezone} />
              <ProofsPanel data={data} timezone={timezone} />
              <ConcernsPanel
                data={data}
                supplierWord={term('supplier').toLowerCase()}
                timezone={timezone}
                open={showConcern}
                setOpen={setShowConcern}
                onChange={setData}
              />
              <SitesPanel data={data} timezone={timezone} onChange={setData} />
            </div>
          )
        ) : null}
        {tab === 'shifts' ? <ShiftsPanel rows={data.shifts} timezone={timezone} /> : null}
        {tab === 'qualifications' ? <QualificationsPanel rows={data.qualifications} timezone={timezone} /> : null}
        {tab === 'sites' ? <SitesPanel data={data} timezone={timezone} onChange={setData} withForm /> : null}
        {tab === 'clear' && !data.own_staff ? (
          <div className="space-y-6">
            <ClearPanel data={data} clearWord={clearWord} timezone={timezone} />
            <ChecksPanel data={data} timezone={timezone} />
            <ProofsPanel data={data} timezone={timezone} />
          </div>
        ) : null}
        {tab === 'history' ? <HistoryPanel rows={data.activity} timezone={timezone} /> : null}
      </div>
    </LevvPage>
  )
}

/* ---------- The final yes (screen 40; ONB-20, SHF-04) ---------- */

function CheckList({ checks, timezone }: { checks: Check[]; timezone?: string }) {
  return (
    <ul className="divide-y divide-[var(--line)]">
      {checks.map((check) => (
        <li key={check.key} className="flex items-start gap-2.5 py-2.5">
          {check.passed ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Passed" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-label="Not passed" />
          )}
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-slate-900">{check.label}</p>
            {check.date || check.by ? (
              <p className="text-xs tabular-nums text-slate-500">
                {[check.by, check.date ? (check.key.startsWith('proof:') ? `Valid until ${formatDate(check.date, timezone)}` : formatDateTime(check.date, timezone)) : null]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  )
}

function FinalYesPanel({
  data,
  clearWord,
  supplierWord,
  timezone,
  onDone,
}: {
  data: WorkerDetail
  clearWord: string
  supplierWord: string
  timezone?: string
  onDone: (next: WorkerDetail) => void
}) {
  const [sendingBack, setSendingBack] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const checks = data.clear?.checks ?? []
  const allPassed = checks.every((check) => check.passed)

  async function act(action: 'final-yes' | 'send-back') {
    setBusy(true)
    setError(null)
    try {
      const next = await apiSend<WorkerDetail>(`/api/workforce/workers/${data.id}/${action}`, action === 'send-back' ? { reason: reason.trim() } : {})
      onDone(next)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <LevvPanel className="border-[var(--accent)] ring-1 ring-[var(--accent)]">
      <LevvPanelHeader className="px-5 py-4"
        icon={ShieldCheck}
        title="Give the final yes"
        description={`${data.works_for} confirmed ${data.first_name}'s proofs. ${allPassed ? "Levv's checks all passed." : "Not every check has passed."}`}
        actions={
          <div className="flex shrink-0 gap-2">
            <Button variant="primary" disabled={busy} onClick={() => act('final-yes')}>
              {clearWord}
            </Button>
            <Button disabled={busy} onClick={() => setSendingBack((open) => !open)}>
              Send back to the {supplierWord}
            </Button>
          </div>
        }
      />
      <div className="space-y-3 px-5 pb-5">
        <CheckList checks={checks} timezone={timezone} />
        {sendingBack ? (
          <div className="space-y-2 rounded-lg bg-[var(--surface-sunken)] p-3">
            <Field label={`Why it goes back to the ${supplierWord}`}>
              <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} className={`${inputClass} h-auto py-2`} />
            </Field>
            <div className="flex gap-2">
              <Button variant="danger" disabled={busy || !reason.trim()} onClick={() => act('send-back')}>
                Send back
              </Button>
              <Button variant="ghost" onClick={() => setSendingBack(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
        <ErrorNote message={error} />
        <p className="text-xs text-slate-500">
          Your yes clears {data.first_name} to be offered the shifts that fit. {data.first_name} and {data.works_for} are told.
        </p>
      </div>
    </LevvPanel>
  )
}

/* ---------- Clear to work and proofs (WKR-18, WKR-28, WKR-32) ---------- */

function ClearPanel({ data, clearWord, timezone }: { data: WorkerDetail; clearWord: string; timezone?: string }) {
  const clear = data.clear
  if (!clear) return null
  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4" title={clearWord} />
      <div className="grid gap-4 px-5 pb-5 lg:grid-cols-2">
        <div className="space-y-2 text-[13px] text-slate-700">
          <ToneBadge tone={CLEAR_TONE[clear.status]}>{clear.label}</ToneBadge>
          {clear.status === 'cleared' ? (
            <p>
              Cleared{clear.at ? ` on ${formatDate(clear.at, timezone)}` : ''}
              {clear.by ? ` by ${clear.by}` : ''}.
              {clear.until ? (
                <>
                  {' '}Cleared until <strong className="font-semibold text-slate-950">{formatDate(clear.until, timezone)}</strong>, when the first proof needed to be cleared runs out.
                </>
              ) : null}
            </p>
          ) : null}
          {clear.status === 'onboarding' ? (
            <p>
              {clear.stage_label || 'Being checked'}.{' '}
              <span className="tabular-nums">
                {clear.progress.done} of {clear.progress.total} tasks done.
              </span>
            </p>
          ) : null}
          {clear.status === 'not_cleared' ? <p>Not cleared{clear.at ? ` since ${formatDate(clear.at, timezone)}` : ''}. Cannot be offered a shift.</p> : null}
          {clear.reason ? <p className="text-slate-500">Reason: {clear.reason}</p> : null}
          {clear.note ? <p className="text-slate-500">Note: {clear.note}</p> : null}
          {data.works_through && data.works_through.length ? (
            <p className="text-xs text-slate-500">Works through: {data.works_through.join(', ')}</p>
          ) : null}
        </div>
        {data.hr ? (
          <div className="rounded-lg bg-[var(--surface-sunken)] px-3.5 py-3 text-[13px]">
            {/* STAGED: INT-25. The reference is a sample; nothing is sent to an HR system yet. */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Sent to the HR system</span>
              <StagedTag />
            </div>
            <p className="mt-1 font-medium text-slate-900">On {formatDate(data.hr.sent_at, timezone)}</p>
            <p className="text-xs text-slate-500">Reference {data.hr.reference}</p>
          </div>
        ) : null}
      </div>
    </LevvPanel>
  )
}

function ChecksPanel({ data, timezone }: { data: WorkerDetail; timezone?: string }) {
  const checks = data.clear?.checks ?? []
  const passed = checks.filter((check) => check.passed).length
  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4" title="Levv's checks" description={passed === checks.length ? 'All passed.' : `${passed} of ${checks.length} passed.`} />
      <div className="px-5 pb-4">
        <CheckList checks={checks} timezone={timezone} />
        {data.clear?.supplier_confirmed_at ? (
          <p className="mt-2 text-xs text-slate-500">
            Confirmed by {data.clear.supplier_confirmed_by || data.works_for} on {formatDateTime(data.clear.supplier_confirmed_at, timezone)}.
          </p>
        ) : null}
      </div>
    </LevvPanel>
  )
}

function ProofsPanel({ data, timezone }: { data: WorkerDetail; timezone?: string }) {
  const proofs = data.proofs ?? []
  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4" title="Qualifications and proofs" description={`Kept current by ${data.works_for}. You see the result, not the document.`} />
      {proofs.length === 0 ? (
        <LevvEmptyState title="Nothing needed yet" />
      ) : (
        <Table head={['What', 'Result', 'Valid until', 'Last updated']}>
          {proofs.map((proof) => (
            <tr key={proof.requirement_id}>
              <td className={`${levvUi.td} font-medium text-slate-900`}>{proof.name}</td>
              <td className={levvUi.td}>
                <div className="flex flex-col items-start gap-1">
                  <ToneBadge tone={STATE_TONE[proof.state]}>{proof.state_label}</ToneBadge>
                  {proof.expires_soon && proof.valid_until ? <ToneBadge tone="amber">Expires soon</ToneBadge> : null}
                </div>
              </td>
              <td className={`${levvUi.td} tabular-nums`}>{proof.valid_until ? formatDate(proof.valid_until, timezone) : <Muted />}</td>
              <td className={levvUi.td}>
                {proof.uploaded_at || proof.confirmed_by ? (
                  <span>
                    {proof.uploaded_at ? `${formatDate(proof.uploaded_at, timezone)}${proof.uploaded_by ? `, by ${proof.uploaded_by}` : ''}.` : ''}
                    {proof.confirmed_by ? ` Confirmed by ${proof.confirmed_by}.` : ''}
                  </span>
                ) : (
                  <Muted />
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </LevvPanel>
  )
}

/* ---------- Concerns (WKR-29) ---------- */

function ConcernsPanel({
  data,
  supplierWord,
  timezone,
  open,
  setOpen,
  onChange,
}: {
  data: WorkerDetail
  supplierWord: string
  timezone?: string
  open: boolean
  setOpen: (open: boolean) => void
  onChange: (next: WorkerDetail) => void
}) {
  const concerns = data.concerns
  if (!concerns) return null
  const limit = data.concern_limit
  const serious = concerns.filter((concern) => concern.serious).length
  const description = limit
    ? `${concerns.length} of ${limit.count}${serious ? `, ${serious} serious` : ''}. At ${limit.count}, or ${limit.serious} serious, ${data.first_name} is not cleared through any ${supplierWord}.`
    : `${concerns.length} recorded.`
  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4"
        icon={AlertTriangle}
        title="Performance concerns"
        description={description}
        actions={data.can.record_concern && !open ? <Button size="sm" onClick={() => setOpen(true)}>Record a concern</Button> : null}
      />
      {open ? <ConcernForm data={data} onCancel={() => setOpen(false)} onSaved={(next) => { onChange(next); setOpen(false) }} /> : null}
      {concerns.length === 0 ? (
        <p className="px-5 pb-5 text-[13px] text-slate-500">No concerns recorded.</p>
      ) : (
        <Table head={['Date', 'Site', 'What happened', 'Serious', 'Recorded by']}>
          {concerns.map((concern, index) => (
            <tr key={index}>
              <td className={`${levvUi.td} font-medium tabular-nums text-slate-900`}>{formatDate(concern.occurred_on, timezone)}</td>
              <td className={levvUi.td}>{concern.site || <Muted />}</td>
              <td className={levvUi.td}>{concern.what_happened}</td>
              <td className={levvUi.td}>{concern.serious ? <ToneBadge tone="rose">Yes</ToneBadge> : 'No'}</td>
              <td className={levvUi.td}>
                {concern.recorded_by}
                {concern.supplier ? <div className="text-xs text-slate-500">Through {concern.supplier}</div> : null}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </LevvPanel>
  )
}

function useSiteOptions(data: WorkerDetail) {
  const [sites, setSites] = useState<{ id: number; name: string }[]>(data.sites.map((row) => ({ id: row.site_id, name: row.site })))
  useEffect(() => {
    let live = true
    apiGet<{ id: number; name: string }[]>('/api/people/sites')
      .then((rows) => live && Array.isArray(rows) && rows.length && setSites(rows.map((row) => ({ id: row.id, name: row.name }))))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [])
  return sites
}

function ConcernForm({ data, onCancel, onSaved }: { data: WorkerDetail; onCancel: () => void; onSaved: (next: WorkerDetail) => void }) {
  const sites = useSiteOptions(data)
  const [occurredOn, setOccurredOn] = useState(() => new Date().toISOString().slice(0, 10))
  const [siteId, setSiteId] = useState('')
  const [what, setWhat] = useState('')
  const [serious, setSerious] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    setBusy(true)
    setError(null)
    try {
      const next = await apiSend<WorkerDetail>(`/api/workforce/workers/${data.id}/concern`, {
        occurred_on: occurredOn,
        what_happened: what.trim(),
        serious,
        site_id: siteId ? Number(siteId) : null,
      })
      onSaved(next)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-5 mb-4 space-y-3 rounded-lg bg-[var(--surface-sunken)] p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Date">
          <input type="date" value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)} className={inputClass} />
        </Field>
        <Field label="Site">
          <select value={siteId} onChange={(event) => setSiteId(event.target.value)} className={inputClass}>
            <option value="">No site</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </Field>
        <label className="flex items-end gap-2 pb-2 text-[13px] text-slate-700">
          <input type="checkbox" checked={serious} onChange={(event) => setSerious(event.target.checked)} className="h-4 w-4 rounded border-slate-300" />
          Serious
        </label>
      </div>
      <Field label="What happened">
        <textarea value={what} onChange={(event) => setWhat(event.target.value)} rows={3} className={`${inputClass} h-auto py-2`} />
      </Field>
      <ErrorNote message={error} />
      <div className="flex gap-2">
        <Button variant="primary" disabled={busy || !what.trim()} onClick={save}>
          Record the concern
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

/* ---------- Own staff: hours and time off (WKR-31, WKR-33; Staged) ---------- */

function HoursPanel({ hours, timezone }: { hours: NonNullable<WorkerDetail['hours']>; timezone?: string }) {
  const soFar = hours.so_far ?? 0
  const room = hours.overtime_line - soFar
  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4" title="Availability and hours" description="What “who can take it” reads on a shift." />
      <div className="space-y-5 px-5 pb-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <LevvDetailTile
            label="Hours this pay period"
            value={
              <span className="tabular-nums">
                {formatHours(soFar)}
                {hours.contracted !== null ? ` of ${formatHours(hours.contracted)}` : ''}
                <span className="block text-xs font-normal text-slate-500">
                  {formatDate(hours.period_start, timezone)} to {formatDate(hours.period_end, timezone)}
                </span>
              </span>
            }
          />
          <LevvDetailTile
            label="Overtime line"
            value={
              <span className="tabular-nums">
                {formatHours(hours.overtime_line)} hours in the period
                <span className={`block text-xs font-normal ${room < 0 ? 'text-rose-700' : 'text-slate-500'}`}>
                  {room >= 0 ? `${formatHours(room)} hours of room` : `${formatHours(-room)} hours over`}
                </span>
              </span>
            }
          />
          <LevvDetailTile
            label="Contract"
            value={hours.contracted !== null ? <span className="tabular-nums">{formatHours(hours.contracted)} hours in a pay period</span> : 'No contracted hours'}
          />
        </div>

        <div>
          <h3 className="mb-2 text-[13px] font-semibold text-slate-900">Next shifts</h3>
          {hours.next_shifts.length === 0 ? (
            <p className="text-[13px] text-slate-500">Nothing booked.</p>
          ) : (
            <div className="overflow-hidden rounded-lg border border-[var(--line)]">
              <Table head={['When', 'Booked', 'Site', 'Hours', 'Where it came from']}>
                {hours.next_shifts.map((booked, index) => (
                  <tr key={index}>
                    <td className={`${levvUi.td} font-medium text-slate-900`}>{formatDate(booked.starts_at, timezone)}</td>
                    <td className={`${levvUi.td} tabular-nums`}>
                      {formatTime(booked.starts_at, timezone)} to {formatTime(booked.ends_at, timezone)}
                    </td>
                    <td className={levvUi.td}>{booked.site || <Muted />}</td>
                    <td className={`${levvUi.td} tabular-nums`}>{formatHours(booked.hours)}</td>
                    <td className={levvUi.td}>{booked.source === 'levv' ? 'Booked in Levv' : 'Schedule'}</td>
                  </tr>
                ))}
              </Table>
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-[13px] font-semibold text-slate-900">Time off</h3>
          {hours.time_off.length === 0 ? (
            <p className="text-[13px] text-slate-500">None booked.</p>
          ) : (
            <ul className="space-y-1 text-[13px] text-slate-700">
              {hours.time_off.map((off, index) => (
                <li key={index} className="tabular-nums">
                  {formatDate(off.starts_on, timezone)} to {formatDate(off.ends_on, timezone)}
                  {off.note ? <span className="text-slate-500"> · {off.note}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </LevvPanel>
  )
}

/* ---------- Tabs ---------- */

function QualificationsPanel({ rows, timezone }: { rows: Qualification[]; timezone?: string }) {
  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4" title="Qualifications" />
      {rows.length === 0 ? (
        <LevvEmptyState title="No qualifications are set up" />
      ) : (
        <Table head={['What', 'Result', 'Valid until']}>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={`${levvUi.td} font-medium text-slate-900`}>{row.name}</td>
              <td className={levvUi.td}>
                <ToneBadge tone={STATE_TONE[row.state]}>{row.state_label}</ToneBadge>
              </td>
              <td className={`${levvUi.td} tabular-nums`}>{row.valid_until ? formatDate(row.valid_until, timezone) : <Muted />}</td>
            </tr>
          ))}
        </Table>
      )}
    </LevvPanel>
  )
}

function SitesPanel({
  data,
  timezone,
  onChange,
  withForm = false,
}: {
  data: WorkerDetail
  timezone?: string
  onChange: (next: WorkerDetail) => void
  withForm?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4"
        title="Sites known"
        description={data.home_site ? `Home site: ${data.home_site}. Shifts are counted by Levv.` : 'Shifts are counted by Levv.'}
        actions={withForm && data.can.orient && !open ? <Button size="sm" onClick={() => setOpen(true)}>Mark oriented</Button> : null}
      />
      {open ? <OrientForm data={data} onCancel={() => setOpen(false)} onSaved={(next) => { onChange(next); setOpen(false) }} /> : null}
      {data.sites.length === 0 ? (
        <p className="px-5 pb-5 text-[13px] text-slate-500">No shifts worked at any site yet.</p>
      ) : (
        <Table head={['Site', 'Oriented', 'Shifts worked', 'Last shift']}>
          {data.sites.map((row) => (
            <tr key={row.site_id}>
              <td className={`${levvUi.td} font-medium text-slate-900`}>{row.site}</td>
              <td className={levvUi.td}>
                {row.oriented_on ? (
                  <span className="tabular-nums">
                    Yes, {formatDate(row.oriented_on, timezone)}
                    {row.oriented_by ? `, by ${row.oriented_by}` : ''}
                  </span>
                ) : (
                  <Muted>Not yet</Muted>
                )}
              </td>
              <td className={`${levvUi.td} tabular-nums`}>{row.shifts}</td>
              <td className={`${levvUi.td} tabular-nums`}>{row.last ? formatDate(row.last, timezone) : <Muted />}</td>
            </tr>
          ))}
        </Table>
      )}
    </LevvPanel>
  )
}

function OrientForm({ data, onCancel, onSaved }: { data: WorkerDetail; onCancel: () => void; onSaved: (next: WorkerDetail) => void }) {
  const sites = useSiteOptions(data)
  const [siteId, setSiteId] = useState('')
  const [orientedOn, setOrientedOn] = useState(() => new Date().toISOString().slice(0, 10))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    setBusy(true)
    setError(null)
    try {
      onSaved(await apiSend<WorkerDetail>(`/api/workforce/workers/${data.id}/orient`, { site_id: Number(siteId), oriented_on: orientedOn }))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-5 mb-4 space-y-3 rounded-lg bg-[var(--surface-sunken)] p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Site">
          <select value={siteId} onChange={(event) => setSiteId(event.target.value)} className={inputClass}>
            <option value="">Pick a site</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Oriented on">
          <input type="date" value={orientedOn} onChange={(event) => setOrientedOn(event.target.value)} className={inputClass} />
        </Field>
      </div>
      <ErrorNote message={error} />
      <div className="flex gap-2">
        <Button variant="primary" disabled={busy || !siteId} onClick={save}>
          Mark oriented
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

function ShiftsPanel({ rows, timezone }: { rows: ShiftRow[]; timezone?: string }) {
  const showHours = rows.some((row) => row.hours !== undefined)
  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4" title="Shifts" description={`${rows.length} shown. Newest first.`} />
      {rows.length === 0 ? (
        <LevvEmptyState icon={CircleSlash} title="No shifts yet" />
      ) : (
        <Table head={['Shift', 'When', 'Site', 'Status', 'Came through', ...(showHours ? ['Hours'] : [])]}>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={`${levvUi.td} font-medium tabular-nums text-slate-900`}>{row.number}</td>
              <td className={`${levvUi.td} tabular-nums`}>
                {formatDate(row.starts_at, timezone)} · {formatTime(row.starts_at, timezone)} to {formatTime(row.ends_at, timezone)}
              </td>
              <td className={levvUi.td}>{row.site}</td>
              <td className={levvUi.td}>
                <ToneBadge tone={SHIFT_TONE[row.status]}>{row.status_label}</ToneBadge>
              </td>
              <td className={levvUi.td}>{row.came_through || <Muted>Own staff</Muted>}</td>
              {showHours ? <td className={`${levvUi.td} tabular-nums`}>{row.hours !== null && row.hours !== undefined ? formatHours(row.hours) : <Muted />}</td> : null}
            </tr>
          ))}
        </Table>
      )}
    </LevvPanel>
  )
}

function HistoryPanel({ rows, timezone }: { rows: Activity[]; timezone?: string }) {
  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4" title="History" description="Every change, with who and when." />
      {rows.length === 0 ? (
        <LevvEmptyState title="Nothing recorded yet" />
      ) : (
        <ul className="divide-y divide-[var(--line)] px-5 pb-3">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-4">
              <span className="w-44 shrink-0 text-xs tabular-nums text-slate-500">{formatDateTime(row.at, timezone)}</span>
              <span className="min-w-0 flex-1 text-[13px] text-slate-800">{row.summary}</span>
              <span className="shrink-0 text-xs text-slate-500">{row.by}</span>
            </li>
          ))}
        </ul>
      )}
    </LevvPanel>
  )
}
