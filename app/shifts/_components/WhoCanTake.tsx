'use client'

// SHF-36, SHF-13, SHF-38, SHF-15: who can take the shift. The lists and their order come
// from fixed rules on the server; Nova only marks one and says why.

import { useState } from 'react'

import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { formatDate, formatHours, formatMoney } from '@tenancy/format'
import { Button, ToneBadge, inputClass } from '@tenancy/ui'

import { Main, NovaSuggests, Panel, Sub, Table, Td, useTenantShort } from './parts'
import type { Candidate, ShiftDetail, StaffList, SupplierRow } from './types'

const FIRST_ROWS = 3
const RANKS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth']

type Act = (key: string, action: string, body?: Record<string, unknown>) => void

export function WhoCanTakePanel({ shift, busy, act }: { shift: ShiftDetail; busy: string | null; act: Act }) {
  const term = useTerm()
  const who = shift.who_can_take
  if (!who) return null
  const supplierNumber = (who.lists[who.lists.length - 1]?.number || who.lists.length) + 1
  return (
    <Panel title="Who can take it" description="From the worker records: free at this time, holds what the shift needs, hours so far.">
      <div className="space-y-8">
        {who.lists.map((list) => (
          <StaffListBlock
            key={list.number}
            list={list}
            shift={shift}
            button={who.button}
            offerAllCount={list.number === 2 ? who.offer_all_count : 0}
            busy={busy}
            act={act}
          />
        ))}
        <SupplierBlock
          number={supplierNumber}
          title={term('supplier', true)}
          suppliers={who.suppliers}
          shift={shift}
          busy={busy}
          act={act}
        />
      </div>
    </Panel>
  )
}

function ListHeading({ number, label, note, action }: { number: number; label: string; note: string; action?: React.ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13px]">
        <span className="mr-2 font-semibold uppercase tracking-wide text-slate-900">
          {number}. {label}
        </span>
        <span className="text-slate-500">{note}</span>
      </p>
      {action}
    </div>
  )
}

function StaffListBlock({
  list,
  shift,
  button,
  offerAllCount,
  busy,
  act,
}: {
  list: StaffList
  shift: ShiftDetail
  button: 'assign' | 'ask'
  offerAllCount: number
  busy: string | null
  act: Act
}) {
  const { config } = useTenant()
  const timezone = config?.tenant.timezone
  const [showAll, setShowAll] = useState(false)
  const [showWhy, setShowWhy] = useState(false)
  const showHours = list.able.some((c) => c.hours_now !== undefined)
  const rows = showAll ? list.able : list.able.slice(0, FIRST_ROWS)
  const hidden = list.able.length - rows.length
  const verb = button === 'assign' ? 'Assign' : 'Ask'
  const how =
    button === 'assign'
      ? 'The shift is far enough away: the worker is booked at once and told.'
      : 'The worker is asked and must accept.'
  const note = list.able.length
    ? `${list.able.length} can take it. Pick one. ${how}${offerAllCount ? ` Or offer it to all ${offerAllCount} at once.` : ''}`
    : 'Nobody on this list can take it.'

  return (
    <div>
      <ListHeading
        number={list.number}
        label={list.label}
        note={note}
        action={
          offerAllCount ? (
            <Button size="sm" onClick={() => act('offer-all', 'offer-all')} disabled={!!busy}>
              {busy === 'offer-all' ? 'Offering…' : `Offer to all ${offerAllCount}`}
            </Button>
          ) : null
        }
      />
      {list.able.length ? (
        <div className="overflow-hidden rounded-lg border border-[var(--line)]">
          <Table head={['Worker', 'Why', ...(showHours ? ['Hours this pay period'] : []), 'Knows the site', '']}>
            {rows.map((candidate) => (
              <tr key={candidate.worker_id}>
                <Td>
                  <Main>
                    {candidate.name}
                    {candidate.nova ? <NovaSuggests /> : null}
                  </Main>
                  <Sub>{candidate.type}</Sub>
                  {candidate.named ? <Sub>Asked for by name</Sub> : null}
                  {candidate.declined_at ? <Sub>Said no on {formatDate(candidate.declined_at, timezone)}</Sub> : null}
                </Td>
                <Td>
                  <p>Free {shift.time_label}</p>
                  {shift.needs.length ? <Sub>Holds {shift.needs.map((n) => n.toLowerCase()).join(' and ')}</Sub> : null}
                </Td>
                {showHours ? (
                  <Td>
                    <HoursCell candidate={candidate} />
                  </Td>
                ) : null}
                <Td>
                  <KnowsSite candidate={candidate} timezone={timezone} />
                </Td>
                <Td className="text-right">
                  <Button
                    size="sm"
                    variant={candidate.nova ? 'primary' : 'secondary'}
                    disabled={!!busy}
                    onClick={() => act(`${button}-${candidate.worker_id}`, button, { worker_id: candidate.worker_id })}
                  >
                    {busy === `${button}-${candidate.worker_id}` ? `${verb}ing…` : verb}
                  </Button>
                </Td>
              </tr>
            ))}
            {hidden > 0 ? (
              <tr>
                <Td>
                  <Main>{hidden} others</Main>
                  <Sub>{Array.from(new Set(list.able.slice(FIRST_ROWS).map((c) => c.type))).join(' and ')}</Sub>
                </Td>
                <Td>Free, and hold what the shift needs</Td>
                {showHours ? <Td className="text-slate-500">Shown when opened</Td> : null}
                <Td />
                <Td className="text-right">
                  <Button size="sm" onClick={() => setShowAll(true)}>
                    See the {hidden}
                  </Button>
                </Td>
              </tr>
            ) : null}
          </Table>
        </div>
      ) : null}
      {list.unable.length ? (
        <div className="mt-2 text-[13px] text-slate-600">
          <p>
            {list.unable.length} other {list.label.toLowerCase()} {list.unable.length === 1 ? 'worker cannot' : 'workers cannot'} take it.{' '}
            <button type="button" onClick={() => setShowWhy((value) => !value)} className="font-medium text-[var(--accent)] hover:underline">
              {showWhy ? 'Hide why' : 'See why'}
            </button>
          </p>
          {showWhy ? (
            <ul className="mt-2 divide-y divide-[var(--line)] rounded-lg border border-[var(--line)]">
              {list.unable.map((candidate) => (
                <li key={candidate.worker_id} className="flex flex-wrap gap-x-3 px-3.5 py-2">
                  <span className="font-medium text-slate-900">{candidate.name}</span>
                  <span className="text-slate-500">{candidate.type}</span>
                  <span className="text-slate-700">{candidate.reasons.join('; ')}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function HoursCell({ candidate }: { candidate: Pick<Candidate, 'hours_now' | 'hours_after' | 'contracted' | 'over_overtime'> }) {
  if (candidate.hours_now === null || candidate.hours_now === undefined) return <span className="text-slate-500">Not shown</span>
  return (
    <div>
      <p>
        {formatHours(candidate.hours_now)}
        {candidate.contracted ? ` of ${formatHours(candidate.contracted)}` : ' now'}
      </p>
      {candidate.hours_after !== null && candidate.hours_after !== undefined ? (
        <Sub>{formatHours(candidate.hours_after)} after this shift</Sub>
      ) : null}
      {candidate.over_overtime ? (
        <div className="mt-1">
          <ToneBadge tone="amber">Overtime</ToneBadge>
        </div>
      ) : null}
    </div>
  )
}

function KnowsSite({ candidate, timezone }: { candidate: Candidate; timezone?: string }) {
  if (!candidate.site_shifts) return <span className="text-slate-500">Not yet</span>
  return (
    <div>
      <p>
        {candidate.site_shifts} {candidate.site_shifts === 1 ? 'shift' : 'shifts'}
      </p>
      {candidate.site_last ? <Sub>Last on {formatDate(candidate.site_last, timezone)}</Sub> : null}
    </div>
  )
}

function SupplierBlock({
  number,
  title,
  suppliers,
  shift,
  busy,
  act,
}: {
  number: number
  title: string
  suppliers: SupplierRow[]
  shift: ShiftDetail
  busy: string | null
  act: Act
}) {
  const term = useTerm()
  const { config } = useTenant()
  const short = useTenantShort()
  const currency = config?.tenant.currency || 'CAD'
  const locale = config?.tenant.locale || 'en-CA'
  const [askedFor, setAskedFor] = useState(shift.named_worker ? String(shift.named_worker.id) : '')
  const supplierWord = term('supplier').toLowerCase()
  const notSent = suppliers.filter((row) => !row.open_request)
  const nova = suppliers.find((row) => row.nova)
  const showRate = suppliers.some((row) => row.rate !== null && row.rate !== undefined)
  const needs = shift.needs.map((n) => n.toLowerCase()).join(' and ')
  const send = (key: string, ids: number[]) =>
    act(key, 'send', { supplier_ids: ids, ...(askedFor ? { asked_for_id: Number(askedFor) } : {}) })

  return (
    <div>
      <ListHeading
        number={number}
        label={title}
        note={`If nobody inside ${short || 'the company'} can take it. The ${supplierWord} names the person.`}
        action={
          notSent.length > 1 ? (
            <Button size="sm" disabled={!!busy} onClick={() => send('send-all', notSent.map((row) => row.id))}>
              {busy === 'send-all' ? 'Sending…' : `Send to all ${notSent.length}`}
            </Button>
          ) : null
        }
      />
      {suppliers.length ? (
        <div className="overflow-hidden rounded-lg border border-[var(--line)]">
          <Table head={[term('supplier'), 'Why', 'Cleared workers who fit', '']}>
            {suppliers.map((row) => (
              <tr key={row.id}>
                <Td>
                  <Main>
                    {row.name}
                    {row.nova ? <NovaSuggests /> : null}
                  </Main>
                  {row.usual ? <Sub>Usual {supplierWord} for {shift.site.name}</Sub> : null}
                </Td>
                <Td>
                  <p>{row.rank ? `${RANKS[row.rank - 1] || `Number ${row.rank}`} for this site` : 'Not ranked for this site'}</p>
                  {showRate && row.rate !== null && row.rate !== undefined ? (
                    <Sub>Agreed rate: {formatMoney(row.rate, currency, locale)} an hour</Sub>
                  ) : null}
                </Td>
                <Td>
                  <p>
                    {row.able} {needs ? `hold ${needs}` : 'can take it'}
                  </p>
                  <Sub>
                    {row.know_site
                      ? `${row.know_site} ${row.know_site === 1 ? 'has' : 'have'} worked at ${shift.site.name}.${
                          row.top ? ` Most shifts: ${row.top.name}, ${row.top.shifts}.` : ''
                        }`
                      : `None has worked at ${shift.site.name}`}
                  </Sub>
                </Td>
                <Td className="text-right">
                  {row.open_request ? (
                    <ToneBadge tone="blue">Sent</ToneBadge>
                  ) : (
                    <Button size="sm" disabled={!!busy} onClick={() => send(`send-${row.id}`, [row.id])}>
                      {busy === `send-${row.id}` ? 'Sending…' : 'Send'}
                    </Button>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        </div>
      ) : (
        <p className="text-[13px] text-slate-500">No {term('supplier', true).toLowerCase()} have an agreement for this role at this site.</p>
      )}
      {nova ? (
        <p className="mt-2 text-[13px] text-slate-600">
          <span className="mr-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">Nova</span>
          {nova.nova}
        </p>
      ) : null}
      {shift.named_worker && suppliers.length ? (
        <label className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-slate-600">
          Ask the {supplierWord} for a named worker (optional):
          <select className={inputClass.replace('w-full', 'w-auto')} value={askedFor} onChange={(e) => setAskedFor(e.target.value)}>
            <option value="">Nobody by name</option>
            <option value={shift.named_worker.id}>{shift.named_worker.name}</option>
          </select>
        </label>
      ) : null}
    </div>
  )
}
