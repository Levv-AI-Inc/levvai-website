'use client'

// The shift record's sections (SHF-46, SHF-42, SHF-40, SHF-15, SHF-38): who has it,
// the answers, what each supplier was sent, who is coming, and the activity.

import { Check, X } from 'lucide-react'

import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { formatDate, formatHours, formatMoney, formatTime } from '@tenancy/format'
import { Button, NeedTag, StagedTag, ToneBadge } from '@tenancy/ui'

import { Fact, FactGrid, Main, Panel, StandCell, Sub, Table, Td, timeLeftLabel, useTenantShort } from './parts'
import type { Offer, ShiftDetail } from './types'

type Act = (key: string, action: string, body?: Record<string, unknown>) => void

function useZone() {
  const { config } = useTenant()
  return { timezone: config?.tenant.timezone, currency: config?.tenant.currency || 'CAD', locale: config?.tenant.locale || 'en-CA' }
}

/** Who has the shift now, in the tenant's words. */
export function useWhoHasIt() {
  const term = useTerm()
  const short = useTenantShort()
  return (shift: ShiftDetail) => {
    const key = shift.stand.key
    if (['new', 'with_team', 'back'].includes(key)) return term('program_office')
    if (['asked', 'offered_all'].includes(key)) return short ? `${short} staff` : 'Own staff'
    if (key === 'with_supplier') return term('supplier')
    if (key === 'filled') return 'Nobody: it is filled'
    return shift.stand.label
  }
}

export function ShiftFacts({ shift }: { shift: ShiftDetail }) {
  const { timezone } = useZone()
  return (
    <Panel title="The shift" description="From the request.">
      <FactGrid>
        <Fact label="Role">{shift.role.name}</Fact>
        <Fact label="Needs">
          {shift.needs.length ? (
            <span className="flex flex-wrap gap-1">
              {shift.needs.map((need) => (
                <NeedTag key={need}>{need}</NeedTag>
              ))}
            </span>
          ) : (
            'None'
          )}
        </Fact>
        <Fact label="Asked for by name">{shift.named_worker?.name || 'Nobody'}</Fact>
        <Fact label="Asked by">
          {shift.requested_by || 'Levv'}, at {formatTime(shift.requested_at, timezone)}
        </Fact>
        <Fact label="Reason">{shift.reason}</Fact>
        <Fact label="Where it stands">
          <StandCell stand={shift.stand} showTime />
        </Fact>
        {shift.note ? <Fact label="Note">{shift.note}</Fact> : null}
        {shift.cost_center ? (
          <Fact label="Cost centre">
            {shift.cost_center.code} · {shift.cost_center.name}
          </Fact>
        ) : null}
      </FactGrid>
    </Panel>
  )
}

/** The requester's one view (SHF-17): status, who has it now, who is coming. */
export function WhereItStands({ shift }: { shift: ShiftDetail }) {
  const whoHasIt = useWhoHasIt()
  const term = useTerm()
  const short = useTenantShort()
  const open = shift.status === 'open'
  const step = ['asked', 'offered_all'].includes(shift.stand.key) ? 2 : shift.stand.key === 'with_supplier' ? 3 : 1
  const steps = [
    { title: term('program_office'), text: 'They have been told. They pick who to ask.' },
    { title: short ? `${short} staff` : 'Own staff', text: 'Staff who are free and hold what the shift needs.' },
    { title: term('supplier', true), text: `If nobody inside ${short || 'the company'} can take it.` },
  ]
  return (
    <div className="space-y-4">
      <Panel title="Where it stands">
        <FactGrid>
          <Fact label="Status" sub={open && !shift.who_is_coming ? 'Nobody is confirmed yet.' : undefined}>
            {shift.status_label}
          </Fact>
          <Fact label="Who has it now" sub={shift.stand.text || undefined}>
            {whoHasIt(shift)}
          </Fact>
          <Fact
            label="Who is coming"
            sub={shift.who_is_coming ? [shift.who_is_coming.type, shift.who_is_coming.works_for].filter(Boolean).join(' · ') : 'Their name shows here, and you get a message.'}
          >
            {shift.who_is_coming?.name || 'Nobody yet'}
          </Fact>
        </FactGrid>
      </Panel>
      {open ? (
        <ol className="grid gap-3 md:grid-cols-3">
          {steps.map((entry, index) => {
            const number = index + 1
            const now = number === step
            return (
              <li
                key={number}
                className={`rounded-xl border px-4 py-3.5 ${now ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--line)] bg-white'}`}
              >
                <p className={`text-xs font-semibold uppercase tracking-wide ${now ? 'text-[var(--accent)]' : 'text-slate-500'}`}>
                  Step {number} · {now ? 'Now' : number < step ? 'Done' : 'Next'}
                </p>
                <p className="mt-1 text-[14px] font-semibold text-slate-900">{entry.title}</p>
                <p className="mt-0.5 text-[13px] text-slate-500">{entry.text}</p>
              </li>
            )
          })}
        </ol>
      ) : null}
    </div>
  )
}

/** SHF-42, SHF-40: while it is out with a worker, all staff or a supplier. */
export function OutBanner({ shift, busy, act }: { shift: ShiftDetail; busy: string | null; act: Act }) {
  const { timezone } = useZone()
  const short = useTenantShort()
  const key = shift.stand.key
  if (!['asked', 'offered_all', 'with_supplier'].includes(key)) return null
  const offers = shift.offers || []
  let lead = shift.stand.label
  let body = shift.stand.text
  if (key === 'asked') {
    const offer = offers.find((o) => o.kind === 'one' && o.answer === 'pending')
    if (offer) {
      lead = `${offer.worker} was asked at ${formatTime(offer.sent_at, timezone)}.`
      body = `They have until ${formatTime(offer.answer_by, timezone)} to answer. You will get a notification when they do, or when the time runs out.`
    }
  } else if (key === 'offered_all') {
    const all = offers.filter((o) => o.kind === 'all')
    const yes = all.filter((o) => o.answer === 'accepted').length
    if (all.length) {
      const first = all[0]
      lead = `Offered to ${all.length} ${short ? `${short} staff` : 'staff'} at ${formatTime(first.sent_at, timezone)}.`
      body = `They have until ${formatTime(first.answer_by, timezone)}. ${yes} ${yes === 1 ? 'has' : 'have'} said yes.${yes ? ' You can assign one now.' : ''}`
    }
  } else {
    const open = (shift.supplier_requests || []).filter((r) => r.status === 'open')
    if (open.length) {
      lead = `Sent to ${open.map((r) => r.supplier).join(', ')} at ${formatTime(open[0].sent_at, timezone)}.`
      body = shift.stand.text
    }
  }
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--line)] bg-[var(--accent-soft)] px-5 py-4 text-[13px] sm:flex-row sm:items-center">
      <p className="shrink-0 text-[14px] font-semibold text-[var(--accent)]">{lead}</p>
      <div className="min-w-0 flex-1 text-slate-700">
        <p>{body}</p>
        {shift.stand.time_left !== null && shift.stand.time_left !== undefined ? (
          <p className="mt-0.5 text-xs text-slate-500">{timeLeftLabel(shift.stand.time_left)} left</p>
        ) : null}
      </div>
      {shift.can.decide ? (
        <div className="flex shrink-0 gap-2">
          {key === 'with_supplier' ? (
            <Button size="sm" disabled={!!busy} onClick={() => act('remind', 'remind')}>
              {busy === 'remind' ? 'Reminding…' : 'Remind'}
            </Button>
          ) : null}
          <Button size="sm" disabled={!!busy} onClick={() => act('take-back', 'take-back')}>
            {busy === 'take-back' ? 'Taking it back…' : 'Take it back'}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

const ANSWER_TONES: Record<Offer['answer'], string> = {
  accepted: 'emerald',
  declined: 'slate',
  pending: 'blue',
  expired: 'amber',
  gone: 'slate',
  withdrawn: 'slate',
}

function answerLabel(offer: Offer) {
  if (offer.answer === 'accepted') return 'Yes'
  if (offer.answer === 'pending') return 'No answer yet'
  return offer.answer_label
}

export function Answers({ shift, busy, act }: { shift: ShiftDetail; busy: string | null; act: Act }) {
  const { timezone } = useZone()
  const offers = shift.offers || []
  if (!offers.length) return null
  const showHours = offers.some((o) => o.hours_after !== null && o.hours_after !== undefined)
  return (
    <Panel id="answers" title="Answers" description="Everyone who was asked. A yes to an offer to all is not a booking until you assign." flush>
      <Table head={['Who', 'Type', 'Asked', 'Answer', ...(showHours ? ['Hours this pay period'] : []), '']}>
        {offers.map((offer) => (
          <tr key={offer.id}>
            <Td>
              <Main>{offer.worker}</Main>
            </Td>
            <Td>{offer.type}</Td>
            <Td>
              <p>{offer.kind === 'all' ? 'Offer to all' : 'Asked'}</p>
              <Sub>
                at {formatTime(offer.sent_at, timezone)}, answer by {formatTime(offer.answer_by, timezone)}
              </Sub>
            </Td>
            <Td>
              <ToneBadge tone={ANSWER_TONES[offer.answer] || 'slate'}>{answerLabel(offer)}</ToneBadge>
              {offer.answered_at ? (
                <Sub>
                  at {formatTime(offer.answered_at, timezone)}
                  {offer.by_phone ? ', by phone' : ''}
                </Sub>
              ) : null}
            </Td>
            {showHours ? (
              <Td>
                {offer.hours_after !== null && offer.hours_after !== undefined ? (
                  <div>
                    <p>{formatHours(offer.hours_after)} after this shift</p>
                    {offer.over_overtime ? (
                      <div className="mt-1">
                        <ToneBadge tone="amber">Overtime</ToneBadge>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <span className="text-slate-500">Not shown</span>
                )}
              </Td>
            ) : null}
            <Td className="text-right">
              {shift.can.decide && offer.kind === 'all' && offer.answer === 'accepted' ? (
                <Button size="sm" variant="primary" disabled={!!busy} onClick={() => act(`yes-${offer.id}`, 'assign-yes', { offer_id: offer.id })}>
                  {busy === `yes-${offer.id}` ? 'Assigning…' : 'Assign'}
                </Button>
              ) : null}
              {shift.can.decide && offer.answer === 'pending' ? (
                <div className="flex flex-col items-end gap-1">
                  <span className="text-xs text-slate-500">Record a phone answer</span>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      disabled={!!busy}
                      onClick={() => act(`phone-yes-${offer.id}`, 'answer-by-phone', { offer_id: offer.id, accept: true })}
                    >
                      Said yes
                    </Button>
                    <Button
                      size="sm"
                      disabled={!!busy}
                      onClick={() => act(`phone-no-${offer.id}`, 'answer-by-phone', { offer_id: offer.id, accept: false })}
                    >
                      Said no
                    </Button>
                  </div>
                </div>
              ) : null}
            </Td>
          </tr>
        ))}
      </Table>
    </Panel>
  )
}

export function SupplierRequests({ shift }: { shift: ShiftDetail }) {
  const term = useTerm()
  const { timezone } = useZone()
  const requests = shift.supplier_requests || []
  if (!requests.length) return null
  return (
    <Panel title={`What the ${term('supplier', true).toLowerCase()} were sent`} description="Each request, who they offered and the result of the checks." flush>
      <Table head={[term('supplier'), 'Sent', 'Where it stands', 'Offered', 'Checks']}>
        {requests.map((request, index) => (
          <tr key={`${request.supplier}-${index}`}>
            <Td>
              <Main>{request.supplier}</Main>
            </Td>
            <Td>
              <p>{formatTime(request.sent_at, timezone)}</p>
              <Sub>by {request.sent_by}</Sub>
              {request.reminded_at ? <Sub>Reminded at {formatTime(request.reminded_at, timezone)}</Sub> : null}
            </Td>
            <Td>
              <ToneBadge tone={request.status === 'filled' ? 'emerald' : request.status === 'open' ? 'blue' : 'slate'}>
                {request.status_label}
              </ToneBadge>
            </Td>
            <Td>{request.offered || <span className="text-slate-500">No offer yet</span>}</Td>
            <Td>
              {request.checks.length ? (
                <ul className="space-y-1">
                  {request.checks.map((check) => (
                    <li key={check.key} className="flex items-start gap-1.5 text-xs">
                      {check.passed ? (
                        <Check className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Passed" />
                      ) : (
                        <X className="mt-px h-3.5 w-3.5 shrink-0 text-rose-600" aria-label="Did not pass" />
                      )}
                      <span className={check.passed ? 'text-slate-700' : 'text-rose-800'}>
                        {check.label}
                        {check.detail ? `: ${check.detail}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-slate-500">Nobody offered yet</span>
              )}
            </Td>
          </tr>
        ))}
      </Table>
    </Panel>
  )
}

export function WhoIsComing({ shift }: { shift: ShiftDetail }) {
  const { timezone, currency, locale } = useZone()
  const short = useTenantShort()
  const who = shift.who_is_coming
  if (!who) return null
  return (
    <Panel title="Who is coming">
      <FactGrid>
        <Fact label="Worker" sub={who.type}>
          {who.name}
        </Fact>
        <Fact label="Came through" sub={[who.how, who.filled_by].filter(Boolean).join(' · ') || undefined}>
          {who.works_for || (short ? `${short} staff` : 'Own staff')}
        </Fact>
        <Fact label="Filled" sub={who.filled_at ? formatDate(who.filled_at, timezone) : undefined}>
          {who.filled_at ? formatTime(who.filled_at, timezone) : '—'}
        </Fact>
        {shift.rate !== null && shift.rate !== undefined ? (
          <Fact label="Rate" sub="From the agreement">
            {formatMoney(shift.rate, currency, locale)} an hour
          </Fact>
        ) : null}
        {shift.cost !== null && shift.cost !== undefined ? (
          <Fact label="Cost of the shift">{formatMoney(shift.cost, currency, locale)}</Fact>
        ) : null}
        {shift.time_system_sent ? (
          <Fact label="Time system">
            {/* STAGED: SHF-27, INT-23. The booking is marked sent; nothing is sent to a time system yet. */}
            <StagedTag>Sent to the time system</StagedTag>
          </Fact>
        ) : null}
      </FactGrid>
    </Panel>
  )
}

export function Activity({ shift }: { shift: ShiftDetail }) {
  const { timezone } = useZone()
  return (
    <Panel title="Activity" description="Every move, with the time and who or what made it.">
      {shift.activity.length ? (
        <ol className="divide-y divide-[var(--line)]">
          {shift.activity.map((entry) => (
            <li key={entry.id} className="flex gap-4 py-2 text-[13px]">
              <time dateTime={entry.at} title={formatDate(entry.at, timezone)} className="w-12 shrink-0 tabular-nums text-slate-500">
                {formatTime(entry.at, timezone)}
              </time>
              <span className="text-slate-800">{entry.summary}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[13px] text-slate-500">Nothing yet.</p>
      )}
    </Panel>
  )
}
