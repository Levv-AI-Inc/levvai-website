'use client'

// SHF-46: one shift, opened (screens 02, 04, 05, 25-29, 31). What each viewer gets is decided
// on the server; this page renders what comes back and hides the buttons the `can` flags refuse.

import Link from 'next/link'
import { useState } from 'react'
import { CheckCircle2, ChevronLeft } from 'lucide-react'

import { LevvPage, LevvPageHeader } from '@/components/ui/levv-app'
import { ApiError, apiSend } from '@tenancy/api'
import { useTenant, useTerm, useViewer } from '@tenancy/TenantProvider'
import { formatTime } from '@tenancy/format'
import { Button, ErrorNote, Field, Loading, Notice, ToneBadge, inputClass } from '@tenancy/ui'

import { Flags, NovaLine, LinkButton, usePolled, useShiftsLabel } from '../_components/parts'
import { Activity, Answers, OutBanner, ShiftFacts, SupplierRequests, WhereItStands, WhoIsComing } from '../_components/RecordSections'
import { WhoCanTakePanel } from '../_components/WhoCanTake'
import type { ShiftDetail } from '../_components/types'

type Closing = { action: 'cancel' | 'did-not-arrive'; reason: string } | null

export default function ShiftRecordPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams?: Record<string, string | string[] | undefined>
}) {
  const { config } = useTenant()
  const term = useTerm()
  const viewer = useViewer()
  const pageLabel = useShiftsLabel()
  const timezone = config?.tenant.timezone
  const locale = config?.tenant.locale || 'en-CA'
  const sent = searchParams?.sent === '1'
  const decides = !!viewer?.permissions?.shifts?.actions?.includes('decide')
  const canRequest = !!viewer?.permissions?.shifts?.actions?.includes('create')

  const { data: shift, setData, error, loading } = usePolled<ShiftDetail>(`/api/shifts/${params.id}`, undefined, 20000)
  const [busy, setBusy] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [closing, setClosing] = useState<Closing>(null)

  async function act(key: string, action: string, body: Record<string, unknown> = {}) {
    setBusy(key)
    setActionError(null)
    try {
      const updated = await apiSend<ShiftDetail>(`/api/shifts/${params.id}/${action}`, body)
      setData(updated)
      return true
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
      return false
    } finally {
      setBusy(null)
    }
  }

  async function confirmClosing() {
    if (!closing) return
    if (closing.action === 'cancel' && !closing.reason.trim()) {
      setActionError('Say why the shift is cancelled.')
      return
    }
    const done = await act(closing.action, closing.action, { reason: closing.reason.trim() })
    if (done) setClosing(null)
  }

  const back = (
    <Link href="/shifts" className="inline-flex items-center gap-1 text-[var(--accent)]">
      <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
      {pageLabel}
    </Link>
  )

  if (!shift) {
    return (
      <LevvPage width="wide">
        <div className="space-y-6">
          <LevvPageHeader eyebrow={back} title="Shift" />
          {loading ? <Loading /> : <ErrorNote message={error} />}
        </div>
      </LevvPage>
    )
  }

  const cancelLabel = decides ? 'Cancel the shift' : 'Cancel this request'
  const novaPick = shift.who_can_take?.lists.map((list) => list.able[0]).find((candidate) => candidate?.nova)
  const dateWords = new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric', timeZone: timezone }).format(
    new Date(shift.starts_at),
  )
  const day = ['Today', 'Tomorrow'].includes(shift.day_label) ? `${shift.day_label}, ${dateWords}` : shift.day_label
  const line = [
    shift.site.name,
    day,
    shift.time_label,
    shift.hours !== null && shift.hours !== undefined ? `${shift.hours.toFixed(1)} hours` : '',
    shift.starts_in && shift.starts_in !== 'started' ? `Starts in ${shift.starts_in}` : shift.starts_in === 'started' ? 'Started' : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const showRequesterView = sent || !decides

  return (
    <LevvPage width="wide">
      <div className="space-y-6">
        {sent ? (
          <Notice tone="emerald">
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden />
              <strong className="font-semibold">Your request was sent at {formatTime(shift.requested_at, timezone)}.</strong>
              <span>
                You do not need to email or call the {term('program_office').toLowerCase()}. You will get a message as soon as someone is
                coming.
              </span>
            </span>
          </Notice>
        ) : null}

        <LevvPageHeader
          eyebrow={back}
          title={
            <span className="inline-flex flex-wrap items-center gap-2.5">
              {shift.number}
              <ToneBadge tone={shift.status === 'open' ? 'blue' : shift.stand.tone}>{shift.status_label}</ToneBadge>
              <Flags flags={shift.flags} />
            </span>
          }
          description={line}
          actions={
            <>
              {sent && canRequest ? <LinkButton href="/shifts/request">Request another shift</LinkButton> : null}
              {shift.can.did_not_arrive ? (
                <Button variant="secondary" onClick={() => setClosing({ action: 'did-not-arrive', reason: '' })} disabled={!!busy}>
                  Did not arrive
                </Button>
              ) : null}
              {shift.can.cancel ? (
                <Button variant="danger" onClick={() => setClosing({ action: 'cancel', reason: '' })} disabled={!!busy}>
                  {cancelLabel}
                </Button>
              ) : null}
            </>
          }
        />

        {closing ? (
          <div className="rounded-xl border border-rose-200 bg-white px-5 py-4">
            <Field
              label={closing.action === 'cancel' ? `Why is it cancelled? Everyone with an open offer is told.` : 'What happened?'}
            >
              <textarea
                className={`${inputClass} h-auto min-h-[72px] py-2`}
                value={closing.reason}
                onChange={(e) => setClosing({ ...closing, reason: e.target.value })}
                rows={2}
                autoFocus
              />
            </Field>
            <div className="mt-3 flex gap-2">
              <Button variant="danger" onClick={confirmClosing} disabled={!!busy}>
                {busy === closing.action ? 'Saving…' : closing.action === 'cancel' ? cancelLabel : 'Record did not arrive'}
              </Button>
              <Button variant="ghost" onClick={() => setClosing(null)} disabled={!!busy}>
                {closing.action === 'cancel' ? 'Keep it' : 'Back'}
              </Button>
            </div>
          </div>
        ) : null}

        <ErrorNote message={actionError} />
        {error ? <ErrorNote message={`Could not refresh: ${error}`} /> : null}

        {decides ? <OutBanner shift={shift} busy={busy} act={act} /> : null}

        {showRequesterView ? <WhereItStands shift={shift} /> : null}

        <WhoIsComing shift={shift} />

        <ShiftFacts shift={shift} />

        {novaPick ? (
          <NovaLine>
            <strong className="font-semibold">
              Suggest {novaPick.name}, {novaPick.type.toLowerCase()}.
            </strong>{' '}
            {novaPick.nova} Fixed rules decide who is on these lists. Nova only explains.
          </NovaLine>
        ) : null}

        <Answers shift={shift} busy={busy} act={act} />

        <WhoCanTakePanel shift={shift} busy={busy} act={act} />

        <SupplierRequests shift={shift} />

        <Activity shift={shift} />
      </div>
    </LevvPage>
  )
}
