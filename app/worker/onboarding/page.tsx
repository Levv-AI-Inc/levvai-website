'use client'

import { CheckCircle2, Send } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { LevvNotice, LevvPanel } from '@/components/ui/levv-app'
import { apiGet, apiSend } from '@tenancy/api'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { Button, ErrorNote, Field, inputClass, Loading, ToneBadge } from '@tenancy/ui'

import { PortalPage, todayIso, useWhen } from '../_components/bits'
import { usePortal } from '../_components/PortalContext'
import type { Details, OnboardingData, OnboardingTask } from '../_components/types'

// ONB-17 (screen 47): their short list of tasks and how many are done. Each task
// is one of: confirm details, upload a document with the date it runs to (and
// the certificates they hold, ONB-18), accept an agreement. When all are done
// they press Send and their supplier is told. A task sent back shows why.

export default function WorkerOnboardingPage() {
  const { me, reload } = usePortal()
  const { config } = useTenant()
  const term = useTerm()
  const [data, setData] = useState<OnboardingData | null>(null)
  const [details, setDetails] = useState<Details | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [justSent, setJustSent] = useState(false)

  const load = useCallback(async () => {
    try {
      const [onboarding, mine] = await Promise.all([
        apiGet<OnboardingData>('/api/portal/onboarding'),
        apiGet<Details>('/api/portal/details').catch(() => null),
      ])
      setData(onboarding)
      setDetails(mine)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const company = config?.tenant.name || me?.company || ''
  const sendTo = data?.supplier || company
  const title = term('onboarding')

  const afterTask = (next: OnboardingData) => {
    setData(next)
    setOpen(null)
    void reload()
  }

  const submit = async () => {
    setSending(true)
    setSendError(null)
    try {
      setData(await apiSend<OnboardingData>('/api/portal/onboarding/submit'))
      setJustSent(true)
      setOpen(null)
      void reload()
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setSending(false)
    }
  }

  if (!data) {
    return (
      <PortalPage title={title}>
        {error ? <ErrorNote message={error} /> : <Loading />}
      </PortalPage>
    )
  }

  const { done, total } = data.progress
  const allDone = total > 0 && done === total
  const editable = data.can_send
  const sent = data.stage === 'with_supplier'

  return (
    <PortalPage
      title={title}
      description={
        <span className="tabular-nums">
          {done} of {total} done.
          {editable ? (allDone ? ` Send it to ${sendTo} when you are ready.` : ' You can stop and come back.') : ''}
        </span>
      }
      actions={
        editable ? (
          <Button variant="primary" onClick={submit} disabled={!allDone || sending}>
            <Send className="h-4 w-4" />
            {sending ? 'Sending…' : `Send to ${sendTo}`}
          </Button>
        ) : null
      }
    >
      <ErrorNote message={error || sendError} />

      {sent || justSent ? (
        <LevvNotice tone="emerald" icon={CheckCircle2} title={`Sent to ${sendTo}.`}>
          They will check what you sent. You will get a message.
        </LevvNotice>
      ) : data.stage === 'final_yes' ? (
        <LevvNotice tone="blue" title={`${sendTo} confirmed what you sent.`}>
          {company} gives the final yes. You will get a message.
        </LevvNotice>
      ) : data.stage === 'done' ? (
        <LevvNotice tone="emerald" icon={CheckCircle2} title="You are cleared to work." />
      ) : null}

      {data.note && editable ? (
        <LevvNotice tone="amber" title="Please fix one task.">
          {data.note}
        </LevvNotice>
      ) : null}

      <LevvPanel>
        <div className="hidden grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_110px_110px] gap-4 border-b border-[var(--line)] bg-[var(--surface-sunken)] px-5 py-2.5 text-xs font-medium text-slate-500 md:grid rounded-t-xl">
          <span>Task</span>
          <span>What you gave</span>
          <span>Status</span>
          <span />
        </div>
        <ol className="divide-y divide-[var(--line)]">
          {data.tasks.map((task, index) => (
            <TaskRow
              key={task.id}
              task={task}
              index={index}
              editable={editable}
              open={open === task.id}
              onToggle={() => setOpen(open === task.id ? null : task.id)}
              details={details}
              sendTo={sendTo}
              onDone={afterTask}
            />
          ))}
        </ol>
      </LevvPanel>

      <div className="rounded-lg bg-[var(--accent-soft)] px-4 py-3 text-[13px] text-slate-800">
        {data.supplier
          ? `${data.supplier} checks what you sent. Then ${company} clears you to work. You will get a message.`
          : `${company} checks what you sent and clears you to work. You will get a message.`}
      </div>
    </PortalPage>
  )
}

function statusBadge(task: OnboardingTask) {
  if (task.status === 'done') return <ToneBadge tone="emerald">Done</ToneBadge>
  if (task.status === 'sent_back') return <ToneBadge tone="rose">Sent back</ToneBadge>
  return <ToneBadge tone="slate">To do</ToneBadge>
}

function TaskRow({
  task,
  index,
  editable,
  open,
  onToggle,
  details,
  sendTo,
  onDone,
}: {
  task: OnboardingTask
  index: number
  editable: boolean
  open: boolean
  onToggle: () => void
  details: Details | null
  sendTo: string
  onDone: (next: OnboardingData) => void
}) {
  const when = useWhen()
  const done = task.status === 'done'
  const canChange = editable || task.status === 'sent_back'
  const actionLabel = !canChange ? (task.kind === 'agreement' || task.uploaded?.length ? 'View' : null) : done ? 'Change' : 'Start'

  let gave: React.ReactNode = <span className="text-slate-400">Not done yet</span>
  if (task.kind === 'details' && done) gave = 'Confirmed.'
  if (task.kind === 'agreement' && done) gave = `Read and accepted${task.done_at ? ` ${when.dateTime(task.done_at)}` : ''}.`
  if ((task.kind === 'document' || task.kind === 'certificates') && task.uploaded?.length) {
    gave = (
      <ul className="space-y-1">
        {task.uploaded.map((u) => (
          <li key={`${u.name}-${u.file_name}`}>
            <span className="break-all text-slate-900">{u.file_name || u.name}</span>
            <span className="block text-xs text-slate-500 tabular-nums">
              {task.kind === 'certificates' ? `${u.name}, ` : ''}
              {u.valid_until ? `valid until ${when.date(u.valid_until)}` : 'no end date'}
            </span>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <li className="px-5 py-4">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_110px_110px] md:items-start md:gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-slate-900">
            {index + 1}. {task.name}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">{task.kind === 'agreement' ? 'Read it and accept.' : task.description}</div>
        </div>
        <div className="min-w-0 text-[13px] text-slate-700">{gave}</div>
        <div>{statusBadge(task)}</div>
        <div className="md:text-right">
          {actionLabel ? (
            <Button size="sm" variant={!done && canChange ? 'primary' : 'secondary'} onClick={onToggle}>
              {open ? 'Close' : actionLabel}
            </Button>
          ) : null}
        </div>
      </div>

      {task.status === 'sent_back' && task.sent_back_reason ? (
        <div className="mt-3">
          <LevvNotice tone="rose" title={`${sendTo} sent this back.`}>
            {task.sent_back_reason}
          </LevvNotice>
        </div>
      ) : null}

      {open ? (
        <div className="mt-4 rounded-lg bg-[var(--surface-sunken)] px-4 py-4">
          {task.kind === 'details' ? (
            <DetailsTask task={task} details={details} sendTo={sendTo} canChange={canChange} onDone={onDone} />
          ) : task.kind === 'agreement' ? (
            <AgreementTask task={task} canChange={canChange} onDone={onDone} />
          ) : canChange ? (
            <UploadTask task={task} onDone={onDone} />
          ) : (
            <p className="text-[13px] text-slate-600">Your tasks have been sent. Wait for {sendTo}.</p>
          )}
        </div>
      ) : null}
    </li>
  )
}

function useTaskPost(taskId: number, onDone: (next: OnboardingData) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const post = async (body?: unknown) => {
    setBusy(true)
    setError(null)
    try {
      onDone(await apiSend<OnboardingData>(`/api/portal/onboarding/${taskId}`, body))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, post }
}

function DetailsTask({
  task,
  details,
  sendTo,
  canChange,
  onDone,
}: {
  task: OnboardingTask
  details: Details | null
  sendTo: string
  canChange: boolean
  onDone: (next: OnboardingData) => void
}) {
  const when = useWhen()
  const { busy, error, post } = useTaskPost(task.id, onDone)
  const [mobile, setMobile] = useState(details?.mobile || '')
  const [address, setAddress] = useState(details?.address || '')
  const [emergency, setEmergency] = useState(details?.emergency_contact || '')

  return (
    <div className="space-y-4">
      {details ? (
        <dl className="grid gap-4 text-[13px] sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium text-slate-500">Name</dt>
            <dd className="mt-0.5 text-slate-900">
              {details.first_name} {details.last_name}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Date of birth</dt>
            <dd className="mt-0.5 text-slate-900 tabular-nums">{when.date(details.date_of_birth)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Email</dt>
            <dd className="mt-0.5 break-all text-slate-900">{details.email}</dd>
          </div>
        </dl>
      ) : null}
      <p className="text-xs text-slate-500">If your name or date of birth is wrong, tell {sendTo}.</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Mobile">
          <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} className={inputClass} disabled={!canChange} />
        </Field>
        <Field label="Address">
          <input value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} disabled={!canChange} />
        </Field>
        <Field label="Emergency contact" hint="Their name and phone number">
          <input value={emergency} onChange={(e) => setEmergency(e.target.value)} className={inputClass} disabled={!canChange} />
        </Field>
      </div>
      <ErrorNote message={error} />
      {canChange ? (
        <Button
          variant="primary"
          disabled={busy}
          onClick={() => post({ mobile: mobile.trim(), address: address.trim(), emergency_contact: emergency.trim() })}
        >
          {busy ? 'Saving…' : 'Confirm my details'}
        </Button>
      ) : null}
    </div>
  )
}

function UploadTask({ task, onDone }: { task: OnboardingTask; onDone: (next: OnboardingData) => void }) {
  const { busy, error, setError, post } = useTaskPost(task.id, onDone)
  const certificates = task.kind === 'certificates'
  const [requirementId, setRequirementId] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const held = new Set((task.uploaded || []).map((u) => u.name))

  const send = async () => {
    if (certificates && !requirementId) return setError('Pick the certificate.')
    if (!file) return setError('Pick the file.')
    if ((certificates || task.expires) && !validUntil) return setError('Give the date it runs to.')
    const form = new FormData()
    if (certificates) form.append('requirement_id', requirementId)
    if (validUntil) form.append('valid_until', validUntil)
    form.append('file', file)
    await post(form)
  }

  return (
    <div className="space-y-4">
      {certificates ? (
        <p className="text-[13px] text-slate-600">
          Add each certificate you hold, one at a time. A certificate you do not hold only limits which shifts you can take.
          {task.options?.length ? (
            <span className="mt-1 block text-xs text-slate-500">
              Not added yet: {task.options.filter((o) => !held.has(o.name)).map((o) => o.name).join(', ') || 'none'}
            </span>
          ) : null}
        </p>
      ) : task.uploaded?.length ? (
        <p className="text-[13px] text-slate-600">A new file replaces the one you sent, until it is confirmed.</p>
      ) : null}
      <div className={`grid gap-4 ${certificates ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {certificates ? (
          <Field label="Which certificate">
            <select value={requirementId} onChange={(e) => setRequirementId(e.target.value)} className={inputClass}>
              <option value="">Pick one</option>
              {(task.options || []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                  {held.has(o.name) ? ' (added)' : ''}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field label="The file" hint="A PDF or a photo.">
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,image/*"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-[13px] text-slate-700 file:mr-3 file:h-9 file:rounded-lg file:border file:border-[var(--line-strong)] file:bg-white file:px-3 file:text-[13px] file:font-semibold file:text-slate-800 hover:file:bg-slate-50"
          />
        </Field>
        {certificates || task.expires ? (
          <Field label="The date it runs to">
            <input type="date" value={validUntil} min={todayIso()} onChange={(e) => setValidUntil(e.target.value)} className={inputClass} />
          </Field>
        ) : null}
      </div>
      <ErrorNote message={error} />
      <Button variant="primary" onClick={send} disabled={busy}>
        {busy ? 'Uploading…' : certificates ? 'Add this certificate' : 'Upload'}
      </Button>
    </div>
  )
}

function AgreementTask({ task, canChange, onDone }: { task: OnboardingTask; canChange: boolean; onDone: (next: OnboardingData) => void }) {
  const when = useWhen()
  const { busy, error, post } = useTaskPost(task.id, onDone)
  const done = task.status === 'done'
  return (
    <div className="space-y-4">
      <div className="max-h-72 overflow-y-auto whitespace-pre-line rounded-lg border border-[var(--line)] bg-white px-4 py-3 text-[13px] leading-relaxed text-slate-800">
        {task.description}
      </div>
      <ErrorNote message={error} />
      {done ? (
        <p className="text-[13px] text-slate-600">
          You accepted it{task.done_at ? ` ${when.dateTime(task.done_at)}` : ''}.
        </p>
      ) : canChange ? (
        <Button variant="primary" onClick={() => post()} disabled={busy}>
          {busy ? 'Saving…' : 'I have read it, and I accept'}
        </Button>
      ) : null}
    </div>
  )
}
