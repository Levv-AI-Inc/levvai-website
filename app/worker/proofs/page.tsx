'use client'

import { FileText, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { LevvEmptyState, LevvNotice, LevvPanel, LevvPanelHeader } from '@/components/ui/levv-app'
import { apiGet, apiSend } from '@tenancy/api'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { Button, ErrorNote, Field, inputClass, Loading, ToneBadge } from '@tenancy/ui'

import { Fact, Facts, PortalPage, todayIso, useProofState, useWhen } from '../_components/bits'
import { usePortal } from '../_components/PortalContext'
import type { Proof, UploadOption } from '../_components/types'

// WKR-35 (screen 51): each proof they hold, what it is, the date it runs to,
// whether their supplier has confirmed it, and the file. Anything about to run
// out comes first (the server sorts it). ONB-18: a new file renews a proof and
// goes to the supplier to confirm.

type ProofList = { results: Proof[]; can_upload: UploadOption[] }

export default function WorkerProofsPage() {
  const { me, reload } = usePortal()
  const { config } = useTenant()
  const term = useTerm()
  const when = useWhen()
  const proofState = useProofState()
  const [data, setData] = useState<ProofList | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [requirementId, setRequirementId] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const formRef = useRef<HTMLDivElement | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const load = useCallback(async () => {
    try {
      setData(await apiGet<ProofList>('/api/portal/proofs'))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // From Home's "Upload the new one": /worker/proofs?renew=<requirement id>.
  useEffect(() => {
    const renew = new URLSearchParams(window.location.search).get('renew')
    if (renew) setRequirementId(renew)
  }, [])

  const pick = (id: number) => {
    setRequirementId(String(id))
    setUploadError(null)
    setSent(null)
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const keptBy = me?.worker.works_for || ''
  const company = config?.tenant.name || me?.company || ''
  // A qualification that is also a document comes back twice; list it once.
  const options = (data?.can_upload || []).filter((o, i, all) => all.findIndex((x) => x.id === o.id) === i)
  const chosen = options.find((o) => String(o.id) === requirementId)

  const upload = async () => {
    if (!chosen) return setUploadError('Pick what you are uploading.')
    if (!file) return setUploadError('Pick the file.')
    if (chosen.expires && !validUntil) return setUploadError('Give the date it runs to.')
    setUploading(true)
    setUploadError(null)
    try {
      const form = new FormData()
      form.append('requirement_id', String(chosen.id))
      if (validUntil) form.append('valid_until', validUntil)
      form.append('file', file)
      setData(await apiSend<ProofList>('/api/portal/proofs', form))
      setSent(`${chosen.name} is uploaded. ${keptBy} will check it, and the new date counts once they confirm it.`)
      setRequirementId('')
      setValidUntil('')
      setFile(null)
      if (fileRef.current) fileRef.current.value = ''
      void reload()
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setUploading(false)
    }
  }

  const worker = me?.worker

  return (
    <PortalPage title="My proofs" description={company ? `What you need to work at ${company}.` : undefined}>
      <ErrorNote message={error} />

      {worker && !worker.own_staff ? (
        <LevvPanel className="px-5 py-4">
          <Facts>
            <Fact label={term('onboarding')}>
              {worker.clear_label ? (
                <ToneBadge tone={worker.clear_status === 'cleared' ? 'emerald' : worker.clear_status === 'not_cleared' ? 'rose' : 'amber'}>
                  {worker.clear_label}
                </ToneBadge>
              ) : null}
            </Fact>
            <Fact label="Good until" sub="When the first proof you need runs out">
              {worker.cleared_until ? <span className="tabular-nums">{when.date(worker.cleared_until)}</span> : null}
            </Fact>
            <Fact label="Kept by" sub="They check each proof you send.">
              {keptBy}
            </Fact>
          </Facts>
        </LevvPanel>
      ) : null}

      {data === null && !error ? (
        <Loading />
      ) : data ? (
        <LevvPanel>
          <LevvPanelHeader className="px-5 pt-4" title="Your proofs" description="Anything running out is at the top." />
          {!data.results.length ? (
            <LevvEmptyState icon={FileText} title="No proofs yet" />
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-[13px]">
                <thead className="border-y border-[var(--line)] bg-[var(--surface-sunken)] text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">What</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Valid until</th>
                    <th className="px-4 py-2.5 font-medium">Checked by {keptBy || term('supplier')}</th>
                    <th className="px-4 py-2.5 font-medium">File</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)] text-slate-700">
                  {data.results.map((proof) => {
                    const state = proofState(proof, keptBy)
                    const canRenew = options.some((o) => o.id === proof.requirement_id)
                    const action =
                      proof.state === 'not_held'
                        ? 'Add it'
                        : proof.expires_soon || proof.state === 'expired' || proof.state === 'sent_back'
                          ? 'Upload the new one'
                          : proof.state === 'waiting'
                            ? 'Replace'
                            : 'Renew'
                    const urgent = action === 'Upload the new one'
                    return (
                      <tr key={proof.requirement_id} className="align-top">
                        <td className="px-5 py-3">
                          <div className="font-medium text-slate-900">{proof.name}</div>
                          <div className="text-xs text-slate-500">
                            {proof.needed_to_clear ? 'Needed to be cleared' : proof.is_qualification ? 'Decides which shifts you can take' : null}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <ToneBadge tone={state.tone}>{state.label}</ToneBadge>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {proof.valid_until ? when.date(proof.valid_until) : <span className="text-slate-400">None</span>}
                        </td>
                        <td className="px-4 py-3">
                          {proof.confirmed_at ? (
                            <>
                              <div className="tabular-nums">{when.date(proof.confirmed_at)}</div>
                              <div className="text-xs text-slate-500">{proof.confirmed_by}</div>
                            </>
                          ) : proof.proof_id ? (
                            <span className="text-slate-500">Not yet</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {proof.file_name ? (
                            <>
                              <div className="break-all text-slate-900">{proof.file_name}</div>
                              {proof.uploaded_at ? (
                                <div className="text-xs text-slate-500 tabular-nums">
                                  {proof.uploaded_by ? `${proof.uploaded_by}, ` : ''}
                                  {when.date(proof.uploaded_at)}
                                </div>
                              ) : null}
                            </>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          {canRenew ? (
                            <Button size="sm" variant={urgent ? 'primary' : action === 'Add it' ? 'secondary' : 'ghost'} onClick={() => pick(proof.requirement_id)}>
                              {action}
                            </Button>
                          ) : null}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </LevvPanel>
      ) : null}

      {data ? (
        <div ref={formRef}>
          <LevvPanel className="px-5 py-4">
            <LevvPanelHeader
              icon={Upload}
              title="Upload a proof"
              description={`A new file for something that runs out, or one you now hold. ${keptBy || term('supplier')} confirms it.`}
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Field label="What it is">
                <select value={requirementId} onChange={(e) => setRequirementId(e.target.value)} className={inputClass}>
                  <option value="">Pick one</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="The date it runs to" hint={chosen && !chosen.expires ? 'This one does not run out.' : undefined}>
                <input
                  type="date"
                  value={validUntil}
                  min={todayIso()}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className={inputClass}
                  disabled={!!chosen && !chosen.expires}
                />
              </Field>
              <Field label="The file" hint="A PDF or a photo.">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="block w-full text-[13px] text-slate-700 file:mr-3 file:h-9 file:rounded-lg file:border file:border-[var(--line-strong)] file:bg-white file:px-3 file:text-[13px] file:font-semibold file:text-slate-800 hover:file:bg-slate-50"
                />
              </Field>
            </div>
            <div className="mt-4 space-y-3">
              <ErrorNote message={uploadError} />
              {sent ? <LevvNotice tone="emerald">{sent}</LevvNotice> : null}
              <Button variant="primary" onClick={upload} disabled={uploading}>
                {uploading ? 'Uploading…' : 'Upload'}
              </Button>
            </div>
          </LevvPanel>
        </div>
      ) : null}
    </PortalPage>
  )
}
