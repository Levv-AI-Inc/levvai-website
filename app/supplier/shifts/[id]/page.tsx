'use client'

import { CheckCircle2, Users } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { LevvEmptyState, LevvNotice, LevvPage, LevvPageHeader, LevvPanel, LevvPanelHeader, LevvStatusBadge, levvUi } from '@/components/ui/levv-app'
import { apiGet, apiSend } from '@tenancy/api'
import { Button, ErrorNote, Loading, NeedTag, ToneBadge } from '@tenancy/ui'

import { BackLink, ChecksList, rateText, useCompanyName, useFormat, useLoad } from '../../_components/kit'
import { TakeOffButton, canTakeOff } from '../../_components/shifts'
import type { Candidate, Check, SupplierShift } from '../../_components/types'

// SHF-20, SHF-21, SHF-26 (screens 12, 33, 34). The agency picks one of its
// people. Levv runs the four checks on the server; the first valid offer fills
// the shift. The API never sends a cost centre or a requester's note.

export default function SupplierOfferPage({ params }: { params: { id: string } }) {
  const company = useCompanyName()
  const fmt = useFormat()
  const { data: shift, setData, error, loading, reload } = useLoad(() => apiGet<SupplierShift>(`/api/supplier/shifts/${params.id}`))
  const [offering, setOffering] = useState<number | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [result, setResult] = useState<{ filled: boolean; checks: Check[]; name: string } | null>(null)
  const [takenOff, setTakenOff] = useState<string | null>(null)

  async function offer(candidate: Candidate) {
    setOffering(candidate.worker_id)
    setActionError(null)
    setResult(null)
    try {
      const next = await apiSend<SupplierShift>(`/api/supplier/shifts/${params.id}/offer`, { worker_id: candidate.worker_id })
      setData(next)
      if (next.result) setResult({ ...next.result, name: candidate.name })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
      void reload()
    } finally {
      setOffering(null)
    }
  }

  if (loading && !shift) {
    return (
      <LevvPage>
        <Loading />
      </LevvPage>
    )
  }

  if (!shift) {
    return (
      <LevvPage>
        <div className="space-y-6">
          <LevvPageHeader eyebrow={<BackLink href="/supplier/shifts">Open shifts</BackLink>} title="Offer a person" />
          <ErrorNote message={error || 'This shift is not with you.'} />
        </div>
      </LevvPage>
    )
  }

  const isOpen = shift.state === 'open'
  const filledByYou = shift.state === 'filled_by_you'
  const failed = result && !result.filled ? result.checks.filter((c) => !c.passed) : []

  return (
    <LevvPage>
      <div className="space-y-6">
        {takenOff ? (
          <LevvNotice tone="amber" title={`${takenOff} is off this shift.`}>
            The shift is open again and has gone back out. {takenOff} is not offered for it again.
          </LevvNotice>
        ) : null}
        {result?.filled && filledByYou ? (
          <LevvNotice tone="emerald" icon={CheckCircle2} title={`Filled. ${shift.worker?.name || result.name} is booked.`}>
            {company ? `Nobody at ${company} has to confirm. They have been told who is coming.` : 'They have been told who is coming.'}
          </LevvNotice>
        ) : null}

        <LevvPageHeader
          eyebrow={<BackLink href="/supplier/shifts">Open shifts</BackLink>}
          title={
            isOpen ? (
              'Offer a person'
            ) : (
              <span className="inline-flex items-center gap-3">
                {shift.number}
                {filledByYou ? <ToneBadge tone="emerald">Filled</ToneBadge> : <ToneBadge tone="slate">Covered</ToneBadge>}
              </span>
            )
          }
          description={
            isOpen
              ? `Pick one of your people. Levv checks them before the shift is filled.${company ? ` The first valid offer fills it; nobody at ${company} has to confirm.` : ''}`
              : `${shift.site.name}, ${shift.site.address} · ${shift.day_label} · ${shift.time_label} · ${shift.hours} hours`
          }
          actions={
            filledByYou && canTakeOff(shift) ? (
              <TakeOffButton shift={shift} label="Take this person off" size="md" onDone={() => { setResult(null); setTakenOff(shift.worker?.name || 'Your person'); void reload() }} />
            ) : null
          }
        />

        <ErrorNote message={actionError || error} />

        {shift.state === 'covered' ? (
          <LevvNotice tone="slate" title="This shift has been covered">
            It is no longer open to you.
          </LevvNotice>
        ) : null}

        <ShiftSummary shift={shift} money={fmt.money} />

        {failed.length ? (
          <LevvNotice tone="amber" title={`Not filled. ${result?.name} did not pass: ${failed.map((c) => c.label.toLowerCase()).join('; ')}.`}>
            Nothing was booked. Offer another person.
          </LevvNotice>
        ) : null}

        {result ? (
          <ChecksPanel checks={result.checks} title="The checks Levv ran" />
        ) : filledByYou && shift.last_checks.length ? (
          <ChecksPanel checks={shift.last_checks} title="The checks Levv ran" />
        ) : null}

        {isOpen ? (
          <>
            <AbleTable shift={shift} offering={offering} onOffer={(c) => void offer(c)} />
            <UnableTable people={shift.unable ?? []} />
          </>
        ) : null}
      </div>
    </LevvPage>
  )
}

function SummaryItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-[13px] text-slate-900">{children}</dd>
    </div>
  )
}

function ShiftSummary({ shift, money }: { shift: SupplierShift; money: (v?: number | null, c?: string | null) => string }) {
  return (
    <LevvPanel>
      <dl className="grid grid-cols-3 gap-x-8 gap-y-4 px-5 py-4">
        <SummaryItem label="Shift">
          {shift.number}
          <span className="block text-xs text-slate-500">{shift.role}</span>
        </SummaryItem>
        <SummaryItem label="When">
          {shift.day_label} · {shift.time_label}
          {shift.state === 'open' && shift.starts_in ? <span className="block text-xs text-slate-500">Starts in {shift.starts_in}</span> : null}
        </SummaryItem>
        <SummaryItem label="Site">
          {shift.site.name}
          <span className="block text-xs text-slate-500">{shift.site.address}</span>
        </SummaryItem>
        <SummaryItem label="Needs">
          {shift.needs.length ? (
            <span className="flex flex-wrap gap-1">
              {shift.needs.map((need) => (
                <NeedTag key={need}>{need}</NeedTag>
              ))}
            </span>
          ) : (
            'None'
          )}
        </SummaryItem>
        <SummaryItem label={shift.state === 'filled_by_you' ? 'Who is going' : 'Asked for by name'}>
          {shift.state === 'filled_by_you' ? shift.worker?.name : shift.asked_for || 'Nobody'}
        </SummaryItem>
        <SummaryItem label="Rate">{rateText(shift, money)}</SummaryItem>
      </dl>
    </LevvPanel>
  )
}

function ChecksPanel({ checks, title }: { checks: Check[]; title: string }) {
  const passed = checks.filter((c) => c.passed).length
  return (
    <LevvPanel>
      <LevvPanelHeader
        className="px-5 py-4"
        title={title}
        description={passed === checks.length ? `All ${checks.length} passed.` : `${passed} of ${checks.length} passed.`}
      />
      <div className="border-t border-[var(--line)]">
        <ChecksList checks={checks} />
      </div>
    </LevvPanel>
  )
}

function siteText(candidate: Candidate) {
  const oriented = candidate.oriented_on ? 'Oriented' : 'Not oriented'
  return `${oriented} · ${candidate.site_shifts} ${candidate.site_shifts === 1 ? 'shift' : 'shifts'}`
}

function AbleTable({ shift, offering, onOffer }: { shift: SupplierShift; offering: number | null; onOffer: (c: Candidate) => void }) {
  const fmt = useFormat()
  // The server lists the named person first; keep that order.
  const able = shift.able ?? []
  const hasNamed = able.some((c) => c.named)
  return (
    <LevvPanel>
      <LevvPanelHeader
        className="px-5 py-4"
        title="Can take it"
        description={`${able.length} of your people.${hasNamed ? ' The one asked for is first.' : ''}`}
      />
      {able.length === 0 ? (
        <LevvEmptyState icon={Users} title="None of your people can take this shift">
          Each person below says why.
        </LevvEmptyState>
      ) : (
        <div className="relative overflow-x-auto border-t border-[var(--line)]">
          <table className="w-full min-w-[960px]">
            <thead className="bg-[var(--surface-sunken)]">
              <tr>
                <th className={levvUi.th}>Person</th>
                <th className={levvUi.th}>Cleared until</th>
                <th className={levvUi.th}>Holds what it needs</th>
                <th className={levvUi.th}>Knows the site</th>
                <th className={levvUi.th}>Booked this week</th>
                <th className={levvUi.th}>
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {able.map((candidate, index) => (
                <tr key={candidate.worker_id}>
                  <td className={`${levvUi.td} align-top`}>
                    <span className="inline-flex items-center gap-2 font-medium text-slate-900">
                      {candidate.name}
                      {candidate.named ? <LevvStatusBadge tone="amber" dot={false}>Asked for</LevvStatusBadge> : null}
                    </span>
                  </td>
                  <td className={`${levvUi.td} align-top`}>
                    <ToneBadge tone="emerald">Cleared</ToneBadge>
                    {candidate.cleared_until ? <p className="mt-1 text-xs text-slate-500">{fmt.date(candidate.cleared_until)}</p> : null}
                  </td>
                  <td className={`${levvUi.td} align-top`}>{shift.needs.length ? shift.needs.join(', ') : 'Nothing extra'}</td>
                  <td className={`${levvUi.td} align-top`}>{siteText(candidate)}</td>
                  <td className={`${levvUi.td} align-top tabular-nums`}>{candidate.week_hours ?? 0} h</td>
                  <td className={`${levvUi.td} align-top text-right`}>
                    <Button
                      size="sm"
                      variant={index === 0 ? 'primary' : 'secondary'}
                      disabled={offering !== null}
                      onClick={() => onOffer(candidate)}
                    >
                      {offering === candidate.worker_id ? 'Checking…' : 'Offer'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </LevvPanel>
  )
}

function UnableTable({ people }: { people: Candidate[] }) {
  if (people.length === 0) return null
  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4" title="Cannot take it" description="Each with the reason." />
      <div className="relative overflow-x-auto border-t border-[var(--line)]">
        <table className="w-full min-w-[720px]">
          <thead className="bg-[var(--surface-sunken)]">
            <tr>
              <th className={`${levvUi.th} w-1/4`}>Person</th>
              <th className={levvUi.th}>Why not</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {people.map((candidate) => (
              <tr key={candidate.worker_id}>
                <td className={`${levvUi.td} font-medium text-slate-900`}>
                  <span className="inline-flex items-center gap-2">
                    {candidate.name}
                    {candidate.named ? <LevvStatusBadge tone="amber" dot={false}>Asked for</LevvStatusBadge> : null}
                  </span>
                </td>
                <td className={levvUi.td}>{candidate.reasons.join('. ')}.</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </LevvPanel>
  )
}
