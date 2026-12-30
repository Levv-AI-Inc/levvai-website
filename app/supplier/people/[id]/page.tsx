'use client'

import { Bell, CheckCircle2, ClipboardCheck, FileText, ListChecks, Mail, XCircle } from 'lucide-react'
import { useState } from 'react'

import { LevvDetailTile, LevvEmptyState, LevvNotice, LevvPage, LevvPageHeader, LevvPanel, LevvPanelHeader, levvUi } from '@/components/ui/levv-app'
import { apiGet, apiSend } from '@tenancy/api'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { Button, ErrorNote, Loading, Notice, ToneBadge } from '@tenancy/ui'

import { BackLink, ChecksList, ClearBadge, ReasonDialog, useCompanyName, useFormat, useLoad } from '../../_components/kit'
import type { PersonDetail, ProofRow, TaskRow } from '../../_components/types'

// SHF-43, ONB-19 (screen 39). One of the agency's people: where clear to work
// stands, the tasks they sent (each can be sent back with a reason), each proof
// with who uploaded and who confirmed it, and "Confirm and send" when it is
// with the agency. Levv's own check runs on the server after the confirm.

const TASK_TONE: Record<TaskRow['status'], string> = { done: 'emerald', todo: 'slate', sent_back: 'amber' }
const TASK_LABEL: Record<TaskRow['status'], string> = { done: 'Done', todo: 'To do', sent_back: 'Sent back' }
const PROOF_TONE: Record<ProofRow['state'], string> = { held: 'emerald', waiting: 'blue', sent_back: 'amber', expired: 'rose', not_held: 'slate' }

export default function SupplierPersonPage({ params }: { params: { id: string } }) {
  const { config } = useTenant()
  const term = useTerm()
  const company = useCompanyName()
  const fmt = useFormat()
  const { data: person, setData, error, loading } = useLoad(() => apiGet<PersonDetail>(`/api/supplier/people/${params.id}`))
  const [busy, setBusy] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [sendBack, setSendBack] = useState<TaskRow | null>(null)
  const [confirmResult, setConfirmResult] = useState<PersonDetail['result'] | null>(null)

  async function act(key: string, path: string, body?: unknown, done?: string) {
    setBusy(key)
    setActionError(null)
    setMessage(null)
    try {
      const next = await apiSend<PersonDetail>(`/api/supplier/people/${params.id}/${path}`, body)
      setData(next)
      if (next.result) setConfirmResult(next.result)
      if (done) setMessage(done)
      return next
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
      return null
    } finally {
      setBusy(null)
    }
  }

  if (loading && !person) {
    return (
      <LevvPage>
        <Loading />
      </LevvPage>
    )
  }

  if (!person) {
    return (
      <LevvPage>
        <div className="space-y-6">
          <LevvPageHeader eyebrow={<BackLink href="/supplier/people">My people</BackLink>} title="A person" />
          <ErrorNote message={error || 'This person is not one of your people.'} />
        </div>
      </LevvPage>
    )
  }

  const clear = person.clear
  const stage = clear?.stage || ''
  const withYou = stage === 'with_supplier'
  const invited = stage === 'invited'
  const onboarding = person.status === 'onboarding'
  const supplierName = config?.supplier?.name || ''
  const canSendBack = stage === 'with_supplier' || stage === 'tasks'

  return (
    <LevvPage>
      <div className="space-y-6">
        {withYou ? (
          <LevvNotice tone="blue" icon={Bell} title={`${person.first_name} has done every task.`}>
            Check what they sent, then confirm it{company ? ` and send them to ${company}` : ''}.
          </LevvNotice>
        ) : null}

        <LevvPageHeader
          eyebrow={<BackLink href="/supplier/people">My people</BackLink>}
          title={
            <span className="inline-flex items-center gap-3">
              {person.name}
              <ClearBadge person={person} />
            </span>
          }
          description={[person.role, person.number].filter(Boolean).join(' · ')}
          actions={
            invited ? (
              <Button disabled={busy !== null} onClick={() => void act('resend', 'resend-invite', undefined, 'The invite has been sent again.')}>
                <Mail className="h-4 w-4" />
                {busy === 'resend' ? 'Sending…' : 'Resend invite'}
              </Button>
            ) : null
          }
        />

        <ErrorNote message={actionError || error} />
        {message ? <Notice tone="emerald">{message}</Notice> : null}

        <div className="grid grid-cols-4 gap-3">
          <LevvDetailTile label={term('onboarding')} value={clear?.label || person.clear_label || '—'} />
          <LevvDetailTile label="Cleared until" value={person.cleared_until ? fmt.date(person.cleared_until) : '—'} />
          <LevvDetailTile label="Stage" value={clear?.stage_label || person.status_label} />
          <LevvDetailTile label="Tasks done" value={clear ? `${clear.progress.done} of ${clear.progress.total}` : '—'} />
        </div>
        {clear?.note ? <Notice tone="amber">{clear.note}</Notice> : null}
        {clear?.supplier_confirmed_at ? (
          <p className="text-[13px] text-slate-500">
            Confirmed by {clear.supplier_confirmed_by || 'you'} · {fmt.dateTime(clear.supplier_confirmed_at)}
          </p>
        ) : null}

        {confirmResult ? <ConfirmResult result={confirmResult} company={company} dateOf={fmt.date} /> : null}

        {/* The tasks they sent (screen 39) */}
        <LevvPanel>
          <LevvPanelHeader
            className="px-5 py-4"
            icon={ListChecks}
            title="What they sent"
            description={withYou ? 'Open each thing and check it against the original you hold.' : 'Their tasks in the worker portal.'}
          />
          {person.tasks.length === 0 ? (
            <LevvEmptyState title="No tasks" />
          ) : (
            <div className="relative overflow-x-auto border-t border-[var(--line)]">
              <table className="w-full min-w-[960px]">
                <thead className="bg-[var(--surface-sunken)]">
                  <tr>
                    <th className={levvUi.th}>What</th>
                    <th className={levvUi.th}>What they gave</th>
                    <th className={levvUi.th}>Status</th>
                    <th className={levvUi.th}>
                      <span className="sr-only">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {person.tasks.map((task) => (
                    <tr key={task.id}>
                      <td className={`${levvUi.td} align-top`}>
                        <p className="font-medium text-slate-900">{task.name}</p>
                        {task.description ? <p className="mt-0.5 max-w-[48ch] text-xs text-slate-500">{task.description}</p> : null}
                      </td>
                      <td className={`${levvUi.td} align-top`}>
                        <TaskGave task={task} />
                      </td>
                      <td className={`${levvUi.td} align-top`}>
                        <ToneBadge tone={TASK_TONE[task.status]}>{TASK_LABEL[task.status]}</ToneBadge>
                        {task.supplier_checked_at ? <p className="mt-1 text-xs text-slate-500">Checked {fmt.dateTime(task.supplier_checked_at)}</p> : null}
                      </td>
                      <td className={`${levvUi.td} align-top text-right`}>
                        {canSendBack && task.status === 'done' ? (
                          <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => setSendBack(task)}>
                            Send back
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {withYou ? (
            <div className="space-y-3 border-t border-[var(--line)] px-5 py-4">
              <label className="flex items-start gap-2 text-[13px] text-slate-800">
                <input type="checkbox" className="mt-0.5 h-4 w-4" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
                <span>I have checked these documents. They are genuine and current{supplierName ? `, and ${supplierName} holds the originals` : ''}.</span>
              </label>
              <Button variant="primary" disabled={!checked || busy !== null} onClick={() => void act('confirm', 'confirm')}>
                <ClipboardCheck className="h-4 w-4" />
                {busy === 'confirm' ? 'Checking…' : `Confirm and send to ${company}`}
              </Button>
            </div>
          ) : null}
        </LevvPanel>

        {/* Each proof: file, valid until, uploaded by/at, confirmed by/at */}
        <LevvPanel>
          <LevvPanelHeader className="px-5 py-4" icon={FileText} title="Proofs" description="Anything about to expire is at the top. You stay answerable for your people's proofs." />
          <div className="relative overflow-x-auto border-t border-[var(--line)]">
            <table className="w-full min-w-[1040px]">
              <thead className="bg-[var(--surface-sunken)]">
                <tr>
                  <th className={levvUi.th}>Proof</th>
                  <th className={levvUi.th}>Status</th>
                  <th className={levvUi.th}>File</th>
                  <th className={levvUi.th}>Valid until</th>
                  <th className={levvUi.th}>Uploaded</th>
                  <th className={levvUi.th}>Confirmed</th>
                  <th className={levvUi.th}>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {person.proofs.map((proof) => (
                  <tr key={proof.requirement_id}>
                    <td className={`${levvUi.td} align-top font-medium text-slate-900`}>
                      {proof.name}
                      {proof.needed_to_clear ? <p className="text-xs font-normal text-slate-500">Needed to clear</p> : null}
                    </td>
                    <td className={`${levvUi.td} align-top`}>
                      <ToneBadge tone={PROOF_TONE[proof.state]}>{proof.state_label}</ToneBadge>
                      {proof.expires_soon ? <p className="mt-1 text-xs text-amber-700">Expires soon</p> : null}
                    </td>
                    <td className={`${levvUi.td} align-top`}>{proof.file_name || <span className="text-slate-400">—</span>}</td>
                    <td className={`${levvUi.td} align-top tabular-nums`}>{proof.valid_until ? fmt.date(proof.valid_until) : '—'}</td>
                    <td className={`${levvUi.td} align-top`}>
                      <ByAt by={proof.uploaded_by} at={proof.uploaded_at} dateTime={fmt.dateTime} />
                    </td>
                    <td className={`${levvUi.td} align-top`}>
                      <ByAt by={proof.confirmed_by} at={proof.confirmed_at} dateTime={fmt.dateTime} />
                    </td>
                    <td className={`${levvUi.td} align-top text-right`}>
                      {/* A renewed proof they uploaded, waiting for the agency (SHF-04, ONB-19). */}
                      {!onboarding && proof.state === 'waiting' && proof.proof_id ? (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busy !== null}
                          onClick={() => void act(`proof-${proof.proof_id}`, 'confirm-proof', { proof_id: proof.proof_id }, `${proof.name} is confirmed.`)}
                        >
                          {busy === `proof-${proof.proof_id}` ? 'Confirming…' : 'Confirm'}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </LevvPanel>

        {clear?.checks?.length ? (
          <LevvPanel>
            <LevvPanelHeader className="px-5 py-4" icon={ClipboardCheck} title={`${term('onboarding')} checks`} description="What Levv checks before they can be offered a shift." />
            <div className="border-t border-[var(--line)]">
              <ChecksList checks={clear.checks} dateOf={fmt.date} />
            </div>
          </LevvPanel>
        ) : null}
      </div>

      {sendBack ? (
        <ReasonDialog
          title={`Send back: ${sendBack.name}`}
          description={`${person.first_name} is told the reason and fixes this task only.`}
          confirmLabel="Send back"
          onCancel={() => setSendBack(null)}
          onSubmit={async (reason) => {
            const next = await apiSend<PersonDetail>(`/api/supplier/people/${params.id}/send-back-task`, { task_id: sendBack.id, reason })
            setData(next)
            setMessage(`${sendBack.name} was sent back to ${person.first_name}.`)
            setSendBack(null)
            setChecked(false)
          }}
        />
      ) : null}
    </LevvPage>
  )
}

function TaskGave({ task }: { task: TaskRow }) {
  const fmt = useFormat()
  if (task.status === 'sent_back') return <span className="text-amber-800">Sent back: {task.sent_back_reason}</span>
  if (task.status === 'todo') return <span className="text-slate-500">Not done yet</span>
  if (task.uploaded && task.uploaded.length) {
    return (
      <ul className="space-y-1">
        {task.uploaded.map((file) => (
          <li key={`${file.name}-${file.file_name}`}>
            <span className="text-slate-900">{file.name}</span>
            <span className="block text-xs text-slate-500">
              {[file.file_name, file.valid_until ? `valid until ${fmt.date(file.valid_until)}` : null].filter(Boolean).join(' · ')}
            </span>
          </li>
        ))}
      </ul>
    )
  }
  if (task.kind === 'certificates') return <span className="text-slate-500">None held</span>
  if (task.kind === 'agreement') return <span>Accepted {fmt.dateTime(task.done_at)}</span>
  return <span>Done {fmt.dateTime(task.done_at)}</span>
}

function ByAt({ by, at, dateTime }: { by: string | null; at: string | null; dateTime: (v?: string | null) => string }) {
  if (!by && !at) return <span className="text-slate-400">—</span>
  return (
    <span>
      {by || '—'}
      {at ? <span className="block text-xs text-slate-500">{dateTime(at)}</span> : null}
    </span>
  )
}

function ConfirmResult({ result, company, dateOf }: { result: NonNullable<PersonDetail['result']>; company: string; dateOf: (v?: string | null) => string }) {
  const title = result.passed
    ? result.next === 'final_yes'
      ? `Levv's check passed. ${company ? `Sent to ${company}` : 'Sent'} for the final yes.`
      : "Levv's check passed. They are cleared to work."
    : "Levv's check did not pass. It stays with you until it does."
  return (
    <LevvPanel>
      <div className="px-5 py-4">
        <div className="flex items-center gap-2">
          {result.passed ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-rose-600" />}
          <h2 className="text-[15px] font-semibold text-slate-950">{title}</h2>
        </div>
      </div>
      <div className="border-t border-[var(--line)]">
        <ChecksList checks={result.checks} dateOf={dateOf} />
      </div>
    </LevvPanel>
  )
}
