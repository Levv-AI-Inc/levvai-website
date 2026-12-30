'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckCircle2, ShieldAlert } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { LevvNotice, LevvPage, LevvPageHeader, LevvPanel, LevvPanelHeader } from '@/components/ui/levv-app'
import { apiGet, apiSend } from '@tenancy/api'
import { useTerm } from '@tenancy/TenantProvider'
import { Button, ErrorNote, Field, inputClass } from '@tenancy/ui'

import { BackLink, useCompanyName, useLoad } from '../../_components/kit'

// SHF-02 (screens 38, 41). The agency fills in who the person is, once, and
// uploads no documents: the worker uploads their own proofs in the worker portal. The
// server looks for the same person under every agency first. A blocked person
// is stopped, and the agency is told only that they are not cleared here.

type Role = { id: number; name: string }
type AddResult = { result: 'invited' | 'joined' | 'blocked'; message: string; worker_id?: number }

const EMPTY = {
  first_name: '',
  middle_name: '',
  last_name: '',
  date_of_birth: '',
  mobile: '',
  email: '',
  supplier_ref: '',
  role_id: '',
}

export default function SupplierAddPersonPage() {
  const router = useRouter()
  const term = useTerm()
  const company = useCompanyName()
  const { data: roles } = useLoad(() => apiGet<{ roles: Role[] }>('/api/supplier/people').then((d) => d.roles))
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<AddResult | null>(null)

  const roleId = form.role_id || (roles && roles.length === 1 ? String(roles[0].id) : '')

  function set(key: keyof typeof EMPTY, value: string) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const body = { ...form, role_id: roleId ? Number(roleId) : null }
      const response = await apiSend<AddResult>('/api/supplier/people', body)
      setResult(response)
      if (response.result !== 'blocked') setForm(EMPTY)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <LevvPage width="standard">
      <form onSubmit={submit} className="space-y-6">
        <LevvPageHeader
          eyebrow={<BackLink href="/supplier/people">My people</BackLink>}
          title="Add a person"
          description={`You fill in who they are. They do their own ${term('onboarding').toLowerCase()} tasks and upload their own proofs in the ${term('worker_portal').toLowerCase()}.`}
        />

        {result && result.result === 'blocked' ? (
          // Neutral on purpose: nothing about why, or about another agency (WKR-30).
          <LevvNotice tone="slate" icon={ShieldAlert} title={result.message} />
        ) : null}

        {result && result.result !== 'blocked' ? (
          <LevvNotice
            tone="emerald"
            icon={CheckCircle2}
            title={result.message}
            action={
              result.worker_id ? (
                <Link href={`/supplier/people/${result.worker_id}`} className="text-[13px] font-semibold text-emerald-800 underline-offset-2 hover:underline">
                  Open the person
                </Link>
              ) : null
            }
          />
        ) : null}

        <ErrorNote message={error} />

        <LevvPanel>
          <LevvPanelHeader className="px-5 pt-4" title="Who they are" />
          <div className="grid grid-cols-4 gap-4 px-5 py-4">
            <Field label="First name">
              <input required className={inputClass} value={form.first_name} onChange={(e) => set('first_name', e.target.value)} autoComplete="off" />
            </Field>
            <Field label="Middle name">
              <input className={inputClass} value={form.middle_name} onChange={(e) => set('middle_name', e.target.value)} autoComplete="off" />
            </Field>
            <Field label="Last name">
              <input required className={inputClass} value={form.last_name} onChange={(e) => set('last_name', e.target.value)} autoComplete="off" />
            </Field>
            <Field label="Date of birth">
              <input required type="date" className={inputClass} value={form.date_of_birth} onChange={(e) => set('date_of_birth', e.target.value)} />
            </Field>
            <Field label="Mobile number">
              <input required type="tel" className={inputClass} value={form.mobile} onChange={(e) => set('mobile', e.target.value)} autoComplete="off" />
            </Field>
            <div className="col-span-2">
              <Field label="Email">
                <input required type="email" className={inputClass} value={form.email} onChange={(e) => set('email', e.target.value)} autoComplete="off" />
              </Field>
            </div>
            <Field label="Your own ID for them">
              <input className={inputClass} value={form.supplier_ref} onChange={(e) => set('supplier_ref', e.target.value)} autoComplete="off" />
            </Field>
            <Field label="Role">
              <select className={inputClass} value={roleId} onChange={(e) => set('role_id', e.target.value)}>
                <option value="">Pick a role</option>
                {(roles ?? []).map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="space-y-1 border-t border-[var(--line)] px-5 py-3 text-xs text-slate-500">
            <p>
              You upload no documents. Levv sends them an invite to the {term('worker_portal').toLowerCase()}, where they upload their own proofs; you then check them and
              confirm{company ? ` before they go to ${company}` : ''}.
            </p>
            <p>No government ID number is asked for or stored.</p>
          </div>
        </LevvPanel>

        <div className="flex items-center gap-2">
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Checking…' : 'Add and invite'}
          </Button>
          <Button onClick={() => router.push('/supplier/people')} disabled={busy}>
            Cancel
          </Button>
        </div>
      </form>
    </LevvPage>
  )
}
