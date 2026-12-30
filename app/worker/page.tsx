'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, CalendarDays, CheckCircle2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { LevvNotice, LevvPanel, LevvPanelHeader, LevvStat, LevvStatStrip } from '@/components/ui/levv-app'
import { apiGet, apiSend } from '@tenancy/api'
import { useTenant, useTerm } from '@tenancy/TenantProvider'

import { daysUntil, Fact, Facts, PortalPage, useWhen } from './_components/bits'
import { AnswerCard, OfferCard } from './_components/OfferCard'
import { usePortal } from './_components/PortalContext'
import type { AnswerResult, Note } from './_components/types'

// WKR-34 (screens 49, 53): what needs their first, then their next shift and, for
// a supplier's worker, clear to work with the date it runs to. ONB-21 (screen
// 48): the day they are cleared, Home says so. SHF-45: offers are answered here.

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function WorkerHomePage() {
  const { me, reload } = usePortal()
  const { config } = useTenant()
  const term = useTerm()
  const router = useRouter()
  const when = useWhen()
  const [answers, setAnswers] = useState<AnswerResult[]>([])
  const [note, setNote] = useState<Note | null>(null)
  const [justCleared, setJustCleared] = useState(false)

  const onboardingOnly = !!me && me.menu.includes('onboarding') && !me.menu.includes('home')
  useEffect(() => {
    if (onboardingOnly) router.replace('/worker/onboarding')
  }, [onboardingOnly, router])

  // The newest thing Levv told their that they have not read yet (HOME-06).
  useEffect(() => {
    apiGet<{ results: Note[] }>('/api/notifications')
      .then((data) => setNote(data.results.find((n) => !n.read) || null))
      .catch(() => setNote(null))
  }, [])

  // ONB-21: "You are cleared to work" the first time they come back cleared.
  const workerId = me?.worker.id
  const clearStatus = me?.worker.clear_status
  const hasNextShift = !!me?.next_shift
  useEffect(() => {
    if (!workerId || me?.worker.own_staff) return
    const key = `levv.worker.${workerId}.clear`
    let seen: string | null = null
    try {
      seen = window.localStorage.getItem(key)
      if (clearStatus) window.localStorage.setItem(key, clearStatus)
    } catch {
      /* storage may be blocked; the server's notification still tells their */
    }
    if (clearStatus === 'cleared' && (seen === 'onboarding' || (seen === null && !hasNextShift))) setJustCleared(true)
  }, [workerId, clearStatus, hasNextShift, me?.worker.own_staff])

  if (!me || onboardingOnly) return null
  const { worker } = me

  const onAnswered = (result: AnswerResult) => {
    setAnswers((list) => [result, ...list.filter((a) => a.offer.id !== result.offer.id)])
    void reload()
  }
  const answeredIds = new Set(answers.map((a) => a.offer.id))
  const openOffers = me.offers.filter((o) => !answeredIds.has(o.id))
  const needsYou = openOffers.length + me.expiring.length
  const next = me.next_shift
  const firstAnswerBy = openOffers.length ? when.time(openOffers.map((o) => o.answer_by).sort()[0]) : ''
  const company = config?.tenant.name || me.company

  const readNote = async () => {
    if (!note) return
    setNote(null)
    await apiSend(`/api/notifications/${note.id}/read`).catch(() => null)
  }

  return (
    <PortalPage
      title={`${justCleared ? 'Welcome' : worker.own_staff ? 'Hi' : greeting()}, ${worker.first_name}`}
      description={
        <span className="tabular-nums">
          {worker.own_staff ? worker.type : worker.works_for} · Worker {worker.number}
        </span>
      }
    >
      {note ? (
        <div className="flex items-start gap-3 rounded-lg border border-[var(--line)] border-l-[3px] border-l-[var(--accent)] bg-white px-4 py-3 text-[13px]">
          <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
          <p className="min-w-0 flex-1 text-slate-700">
            <span className="mr-2 text-xs font-semibold text-[var(--accent)] tabular-nums">{when.time(note.created_at)}</span>
            <span className="font-semibold text-slate-900">{note.title}</span>
            {note.body ? <> {note.body}</> : null}
          </p>
          <button type="button" onClick={readNote} className="levv-press shrink-0 rounded-md px-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900">
            Got it
          </button>
        </div>
      ) : null}

      {justCleared ? (
        <LevvNotice tone="emerald" icon={CheckCircle2} title="You are cleared to work">
          You are cleared to work at {company}. {worker.works_for} can now book you for shifts, and you will get a message.
        </LevvNotice>
      ) : null}

      <LevvStatStrip>
        {worker.own_staff ? (
          <LevvStat
            label="Offers waiting"
            value={openOffers.length}
            tone={openOffers.length ? 'attention' : 'default'}
            detail={openOffers.length ? `Answer by ${firstAnswerBy}` : 'Nothing to answer'}
          />
        ) : null}
        <LevvStat
          label="Next shift"
          value={next ? `${next.day_label}, ${next.time_label.split(' ')[0]}` : 'None yet'}
          detail={next ? next.site.name : worker.own_staff ? 'Nothing booked through Levv' : `${worker.works_for} will book you`}
        />
        {!worker.own_staff ? (
          <LevvStat
            label={term('onboarding')}
            value={worker.clear_label || '—'}
            tone={worker.clear_status === 'cleared' ? 'positive' : worker.clear_status === 'not_cleared' ? 'critical' : 'attention'}
            detail={worker.cleared_until ? `Good until ${when.date(worker.cleared_until)}` : undefined}
          />
        ) : null}
        {!worker.own_staff ? (
          <LevvStat
            label="Needs you"
            value={needsYou}
            tone={needsYou ? 'attention' : 'default'}
            detail={
              needsYou
                ? me.expiring.length
                  ? me.expiring.length === 1
                    ? 'A proof is running out'
                    : `${me.expiring.length} proofs are running out`
                  : 'An offer to answer'
                : 'Nothing right now'
            }
          />
        ) : null}
      </LevvStatStrip>

      {answers.map((answer) => (
        <AnswerCard key={answer.offer.id} answer={answer} />
      ))}
      {openOffers.map((offer) => (
        <OfferCard key={offer.id} offer={offer} onAnswered={onAnswered} />
      ))}

      {me.expiring.length ? (
        <LevvPanel className="px-5 py-4">
          <LevvPanelHeader title="Needs you" />
          <div className="mt-4 space-y-2">
            {me.expiring.map((proof) => {
              const days = daysUntil(proof.valid_until)
              const ran = proof.state === 'expired' || (days !== null && days < 0)
              return (
                <LevvNotice
                  key={proof.requirement_id}
                  tone={ran ? 'rose' : 'amber'}
                  title={`Your ${proof.name} ${ran ? 'ran out' : 'runs out'} on ${when.date(proof.valid_until)}.`}
                  action={
                    <Link
                      href={`/worker/proofs?renew=${proof.requirement_id}`}
                      className="levv-press inline-flex h-8 items-center rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                    >
                      Upload the new one
                    </Link>
                  }
                >
                  Upload the new one when you have it. {worker.works_for} will check it.
                </LevvNotice>
              )
            })}
          </div>
        </LevvPanel>
      ) : null}

      <LevvPanel className="px-5 py-4">
        <LevvPanelHeader
          icon={CalendarDays}
          title={next ? 'Your next shift' : 'Your shifts'}
          description={next?.came_through ? `Booked for you by ${next.came_through}.` : undefined}
          actions={
            next ? (
              <Link
                href="/worker/shifts"
                className="levv-press inline-flex h-9 items-center rounded-lg border border-[var(--line-strong)] bg-white px-3.5 text-[13px] font-semibold text-slate-800 hover:bg-slate-50"
              >
                All my shifts
              </Link>
            ) : undefined
          }
        />
        <div className="mt-4">
          {next ? (
            <Facts>
              <Fact label="When">
                {next.day_label} · {next.time_label}
              </Fact>
              <Fact label="Where" sub={next.site.address}>
                {next.site.name}
              </Fact>
              <Fact label="Ask for">{next.ask_for}</Fact>
              <Fact label="Role">{next.role}</Fact>
              <Fact label="From the site">{next.standing_note}</Fact>
              <Fact label="Hours">
                <span className="tabular-nums">{next.hours?.toFixed(1)}</span>
              </Fact>
            </Facts>
          ) : (
            <p className="text-[13px] text-slate-600">
              {worker.own_staff
                ? 'Nothing is booked for you through Levv. Your full schedule stays where it always is.'
                : `None yet. ${worker.works_for} will book you, and you will get a message.`}
            </p>
          )}
        </div>
      </LevvPanel>
    </PortalPage>
  )
}
