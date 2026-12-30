'use client'

import { ListChecks } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { LevvEmptyState, LevvPanel, LevvPanelHeader } from '@/components/ui/levv-app'
import { apiGet } from '@tenancy/api'
import { ErrorNote, Loading, ToneBadge } from '@tenancy/ui'

import { answerBadge, PortalPage, useWhen } from '../_components/bits'
import { AnswerCard, OfferCard } from '../_components/OfferCard'
import { usePortal } from '../_components/PortalContext'
import type { AnswerResult, Offer } from '../_components/types'

// SHF-44: every offer made to them, open and past, with their answer. Open ones
// can be answered here as on Home (SHF-45).

export default function WorkerOffersPage() {
  const { reload } = usePortal()
  const when = useWhen()
  const [offers, setOffers] = useState<Offer[] | null>(null)
  const [answers, setAnswers] = useState<AnswerResult[]>([])
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setOffers((await apiGet<{ results: Offer[] }>('/api/portal/offers')).results)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const onAnswered = (result: AnswerResult) => {
    setAnswers((list) => [result, ...list.filter((a) => a.offer.id !== result.offer.id)])
    void load()
    void reload()
  }

  const answeredIds = new Set(answers.map((a) => a.offer.id))
  const open = (offers || []).filter((o) => o.live && !answeredIds.has(o.id))

  return (
    <PortalPage title="Offers" description="Every shift you were asked to take, newest first. Saying no is never a mark against you.">
      <ErrorNote message={error} />
      {answers.map((answer) => (
        <AnswerCard key={answer.offer.id} answer={answer} />
      ))}
      {open.map((offer) => (
        <OfferCard key={offer.id} offer={offer} onAnswered={onAnswered} />
      ))}

      <LevvPanel>
        <LevvPanelHeader className="px-5 pt-4" title="Your offers" description="Open and past, with your answer." />
        {offers === null && !error ? (
          <Loading />
        ) : !offers?.length ? (
          <LevvEmptyState icon={ListChecks} title="No offers yet">
            When you are asked to take a shift, it shows here and on Home.
          </LevvEmptyState>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="border-y border-[var(--line)] bg-[var(--surface-sunken)] text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Shift</th>
                  <th className="px-4 py-2.5 font-medium">When</th>
                  <th className="px-4 py-2.5 font-medium">Site</th>
                  <th className="px-4 py-2.5 font-medium">Asked</th>
                  <th className="px-5 py-2.5 font-medium">Your answer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-slate-700">
                {offers.map((offer) => {
                  const badge = answerBadge(offer)
                  return (
                    <tr key={offer.id} className="align-top">
                      <td className="px-5 py-3 font-medium text-slate-900 tabular-nums">{offer.shift_number}</td>
                      <td className="px-4 py-3">
                        {offer.day_label} · {offer.time_label}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-900">{offer.site.name}</div>
                        <div className="text-xs text-slate-500">{offer.site.address}</div>
                      </td>
                      <td className="px-4 py-3">{offer.kind === 'all' ? 'Several staff' : 'Only you'}</td>
                      <td className="px-5 py-3">
                        <ToneBadge tone={badge.tone}>{badge.label}</ToneBadge>
                        <div className="mt-1 text-xs text-slate-500 tabular-nums">
                          {offer.answered_at
                            ? when.dateTime(offer.answered_at)
                            : offer.live
                              ? `Answer by ${when.time(offer.answer_by)}`
                              : null}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </LevvPanel>
    </PortalPage>
  )
}
