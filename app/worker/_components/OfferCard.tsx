'use client'

import { CheckCircle2, Info } from 'lucide-react'
import { useState } from 'react'

import { LevvNotice, LevvPanel, LevvPanelHeader } from '@/components/ui/levv-app'
import { apiSend } from '@tenancy/api'
import { useTerm } from '@tenancy/TenantProvider'
import { Button, ErrorNote } from '@tenancy/ui'

import { Fact, Facts, useWhen } from './bits'
import type { AnswerResult, Offer } from './types'

// SHF-45: an offer in the worker portal. One person asked: Accept / Decline,
// and Accept books them. An offer to all (SHF-38): "I can take it", which does
// not book their yet.

export function OfferCard({ offer, onAnswered }: { offer: Offer; onAnswered: (result: AnswerResult) => void }) {
  const term = useTerm()
  const when = useWhen()
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const toAll = offer.kind === 'all'
  const answerBy = when.time(offer.answer_by)
  const asker = term('program_office')

  const answer = async (accept: boolean) => {
    setBusy(accept ? 'yes' : 'no')
    setError(null)
    try {
      onAnswered(await apiSend<AnswerResult>(`/api/portal/offers/${offer.id}/answer`, { accept }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <LevvPanel className="px-5 py-4">
      <LevvPanelHeader
        title={toAll ? 'Can you take this shift?' : 'An offer is waiting'}
        description={
          toAll
            ? `${asker} is asking several staff. Please answer by ${answerBy}.`
            : `${asker} is asking you. Please answer by ${answerBy}.`
        }
        actions={
          <div className="flex shrink-0 gap-2">
            <Button variant="primary" onClick={() => answer(true)} disabled={busy !== null}>
              {busy === 'yes' ? 'Sending…' : toAll ? 'I can take it' : 'Accept'}
            </Button>
            <Button onClick={() => answer(false)} disabled={busy !== null}>
              {busy === 'no' ? 'Sending…' : toAll ? "I can't" : 'Decline'}
            </Button>
          </div>
        }
      />
      {toAll ? (
        <LevvNotice tone="amber" className="mt-4" title="Saying yes does not book you yet.">
          {asker} will pick one person and tell you by {answerBy}.
        </LevvNotice>
      ) : null}
      <div className="mt-4">
        <OfferFacts offer={offer} />
      </div>
      {error ? (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      ) : null}
    </LevvPanel>
  )
}

function OfferFacts({ offer }: { offer: Offer }) {
  return (
    <Facts>
      <Fact label="When">
        {offer.day_label} · {offer.time_label}
      </Fact>
      <Fact label="Where" sub={offer.site.address}>
        {offer.site.name}
      </Fact>
      <Fact label="Hours">
        <span className="tabular-nums">{offer.hours?.toFixed(1)}</span>
      </Fact>
      <Fact label="Role">{offer.role}</Fact>
      <Fact label="Shift">
        <span className="tabular-nums">{offer.shift_number}</span>
      </Fact>
      <Fact label="From the site">{offer.standing_note}</Fact>
    </Facts>
  )
}

/** What they sees right after they answer. */
export function AnswerCard({ answer }: { answer: AnswerResult }) {
  const { result, message, ask_for, offer } = answer
  const shift = `${offer.day_label}, ${offer.time_label}, at ${offer.site.name}.`
  if (result === 'booked') {
    return (
      <LevvPanel className="px-5 py-4">
        <LevvNotice tone="emerald" icon={CheckCircle2} title="You are booked">
          {shift} It is on your shifts now.
          {ask_for ? <> Ask for {ask_for}.</> : null}
        </LevvNotice>
        <div className="mt-4">
          <OfferFacts offer={offer} />
        </div>
      </LevvPanel>
    )
  }
  if (result === 'said_yes') {
    return (
      <LevvNotice tone="amber" icon={Info} title="You said you can take it.">
        {message || 'You are not booked yet.'} {shift}
      </LevvNotice>
    )
  }
  if (result === 'gone') {
    return (
      <LevvNotice tone="slate" icon={Info} title="This shift has been covered">
        {message && message !== 'This shift has been covered.' ? `${message} ` : ''}
        {shift} Thank you.
      </LevvNotice>
    )
  }
  return (
    <LevvNotice tone="slate" icon={Info} title="You said no">
      {message} {shift}
    </LevvNotice>
  )
}
