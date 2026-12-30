'use client'

import { useCallback, useEffect, useState } from 'react'

import { LevvNotice, LevvPanel, LevvPanelHeader } from '@/components/ui/levv-app'
import { apiGet, apiSend } from '@tenancy/api'
import { Button, ErrorNote, Field, inputClass, Loading } from '@tenancy/ui'

import { Fact, Facts, PortalPage, useWhen } from '../_components/bits'
import type { Details } from '../_components/types'

// WKR-36 (screen 52): name, date of birth, contact details and emergency
// contact, with who they works for and their worker number. Contact fields change
// at once; a new name or date of birth goes to their supplier (or the company,
// for own staff) to confirm.

const CONTACT = ['email', 'mobile', 'address', 'emergency_contact'] as const
const IDENTITY = ['first_name', 'last_name', 'date_of_birth'] as const
type EditKey = (typeof CONTACT)[number] | (typeof IDENTITY)[number]
type Draft = Record<EditKey, string>

const FIELD_WORDS: Record<string, string> = {
  first_name: 'first name',
  last_name: 'last name',
  date_of_birth: 'date of birth',
}

function draftFrom(details: Details): Draft {
  return {
    first_name: details.first_name || '',
    last_name: details.last_name || '',
    date_of_birth: details.date_of_birth || '',
    email: details.email || '',
    mobile: details.mobile || '',
    address: details.address || '',
    emergency_contact: details.emergency_contact || '',
  }
}

export default function WorkerDetailsPage() {
  const when = useWhen()
  const [details, setDetails] = useState<Details | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState<{ contact: boolean; toConfirm: string[] } | null>(null)

  const load = useCallback(async () => {
    try {
      setDetails(await apiGet<Details>('/api/portal/details'))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const startEdit = () => {
    if (!details) return
    setDraft(draftFrom(details))
    setEditing(true)
    setSaved(null)
    setSaveError(null)
  }

  const save = async () => {
    if (!details || !draft) return
    const original = draftFrom(details)
    const changes: Partial<Draft> = {}
    ;[...CONTACT, ...IDENTITY].forEach((key) => {
      if (draft[key].trim() !== original[key]) changes[key] = draft[key].trim()
    })
    if (!Object.keys(changes).length) {
      setEditing(false)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      const result = await apiSend<Details>('/api/portal/details', changes, 'PATCH')
      setDetails(result)
      setSaved({ contact: CONTACT.some((key) => key in changes), toConfirm: result.sent_to_confirm || [] })
      setEditing(false)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setSaving(false)
    }
  }

  const set = (key: EditKey) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setDraft((d) => (d ? { ...d, [key]: event.target.value } : d))

  const worksFor = details?.works_for || ''

  return (
    <PortalPage
      title="My details"
      description="Keep these current, so messages reach you."
      actions={
        details && !editing ? (
          <Button onClick={startEdit}>Change my details</Button>
        ) : null
      }
    >
      <ErrorNote message={error} />
      {saved ? (
        <LevvNotice tone="emerald" title="Saved.">
          {saved.contact ? 'Your new contact details are used from now on. ' : ''}
          {saved.toConfirm.length
            ? `Your new ${saved.toConfirm.map((f) => FIELD_WORDS[f] || f).join(' and ')} went to ${worksFor} to confirm. It shows here once they do.`
            : ''}
        </LevvNotice>
      ) : null}

      {!details && !error ? (
        <Loading />
      ) : details ? (
        <>
          <LevvPanel className="px-5 py-4">
            <LevvPanelHeader
              title="Who you are"
              description={`A change to your name or date of birth goes to ${worksFor} to confirm.`}
            />
            <div className="mt-4">
              {editing && draft ? (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="First name">
                    <input value={draft.first_name} onChange={set('first_name')} className={inputClass} />
                  </Field>
                  <Field label="Last name">
                    <input value={draft.last_name} onChange={set('last_name')} className={inputClass} />
                  </Field>
                  <Field label="Date of birth">
                    <input type="date" value={draft.date_of_birth} onChange={set('date_of_birth')} className={inputClass} />
                  </Field>
                </div>
              ) : (
                <Facts columns={4}>
                  <Fact label="Name">
                    {details.first_name} {details.last_name}
                  </Fact>
                  <Fact label="Date of birth">
                    <span className="tabular-nums">{when.date(details.date_of_birth)}</span>
                  </Fact>
                  <Fact label="Worker number">
                    <span className="tabular-nums">{details.number}</span>
                  </Fact>
                  <Fact label="Works for">{worksFor}</Fact>
                </Facts>
              )}
            </div>
          </LevvPanel>

          <LevvPanel className="px-5 py-4">
            <LevvPanelHeader title="How we reach you" description={editing ? 'These change at once.' : undefined} />
            <div className="mt-4">
              {editing && draft ? (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Mobile">
                    <input type="tel" value={draft.mobile} onChange={set('mobile')} className={inputClass} />
                  </Field>
                  <Field label="Email">
                    <input type="email" value={draft.email} onChange={set('email')} className={inputClass} />
                  </Field>
                  <Field label="Address">
                    <input value={draft.address} onChange={set('address')} className={inputClass} />
                  </Field>
                </div>
              ) : (
                <Facts>
                  <Fact label="Mobile">
                    <span className="tabular-nums">{details.mobile}</span>
                  </Fact>
                  <Fact label="Email">{details.email}</Fact>
                  <Fact label="Address">{details.address}</Fact>
                </Facts>
              )}
            </div>
          </LevvPanel>

          <LevvPanel className="px-5 py-4">
            <LevvPanelHeader title="In an emergency" />
            <div className="mt-4">
              {editing && draft ? (
                <div className="max-w-xl">
                  <Field label="Who to call, and their phone number" hint="Their name, how you know them, and their phone number.">
                    <input value={draft.emergency_contact} onChange={set('emergency_contact')} className={inputClass} />
                  </Field>
                </div>
              ) : (
                <Facts columns={2}>
                  <Fact label="Contact">{details.emergency_contact}</Fact>
                </Facts>
              )}
            </div>
          </LevvPanel>

          {editing ? (
            <div className="space-y-3">
              <ErrorNote message={saveError} />
              <div className="flex gap-2">
                <Button variant="primary" onClick={save} disabled={saving}>
                  {saving ? 'Saving…' : 'Save'}
                </Button>
                <Button variant="ghost" onClick={() => setEditing(false)} disabled={saving}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </PortalPage>
  )
}
