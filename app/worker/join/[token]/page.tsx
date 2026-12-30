'use client'

import Link from 'next/link'
import { Lock } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'

import { LevvNotice } from '@/components/ui/levv-app'
import { ApiError, apiGet, apiSend } from '@tenancy/api'
import { skinStyle } from '@tenancy/skin'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { Button, ErrorNote, Field, inputClass, Loading } from '@tenancy/ui'

import { lowerFirst } from '../../_components/bits'

// ONB-16 (screen 46): from the invite link they confirm their date of birth and
// makes a sign-in. Public: they have no sign-in yet. After too many wrong tries
// the server locks the link and tells their supplier.

type Invite = {
  valid: boolean
  locked: boolean
  first_name: string
  email: string
  company: string
  supplier: string
}

export default function WorkerJoinPage({ params }: { params: { token: string } }) {
  const { config, skin } = useTenant()
  const term = useTerm()
  const token = params.token
  const [invite, setInvite] = useState<Invite | null>(null)
  const [missing, setMissing] = useState<string | null>(null)
  const [dob, setDob] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    apiGet<Invite>(`/api/portal/join/${encodeURIComponent(token)}`)
      .then(setInvite)
      .catch((err) => setMissing(err instanceof ApiError ? err.message : 'This link is not valid.'))
  }, [token])

  const company = invite?.company || config?.tenant.name || ''
  const tenant = config?.tenant
  const sideLabel = skin.sides.worker.label

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!dob) return setError('Give your date of birth.')
    if (password !== again) return setError('The two passwords are not the same.')
    setBusy(true)
    setError(null)
    try {
      const result = await apiSend<{ redirect_to: string }>(`/api/portal/join/${encodeURIComponent(token)}`, {
        date_of_birth: dob,
        password,
      })
      window.location.assign(result.redirect_to || '/worker')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
      // A wrong try may have locked the link; show that if so.
      apiGet<Invite>(`/api/portal/join/${encodeURIComponent(token)}`)
        .then(setInvite)
        .catch(() => null)
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--ground)]" style={skinStyle(skin, 'worker') as React.CSSProperties}>
      <header
        className="flex h-16 items-center gap-3 bg-[var(--rail)] px-8"
        style={{ borderTop: `4px solid ${tenant?.primary_color || 'var(--accent)'}` }}
      >
        <span
          className="flex h-10 w-10 items-center justify-center rounded-lg text-[12px] font-bold tracking-wide text-white"
          style={{ background: tenant?.primary_color || 'var(--accent)' }}
          aria-hidden
        >
          {tenant?.short_mark || company.slice(0, 2).toUpperCase()}
        </span>
        <span className="text-[14px] font-semibold text-white">{company}</span>
        {sideLabel ? (
          <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--rail)]">
            {sideLabel}
          </span>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-[520px] px-5 py-10">
        {missing ? (
          <Blocked title="This link is not valid.">
            Check the link in your message, or ask the people who invited you for a new one.
          </Blocked>
        ) : !invite ? (
          <Loading />
        ) : invite.locked ? (
          <Blocked title="This link is locked.">
            There were too many wrong tries. Ask {invite.supplier || company} for a new one.
          </Blocked>
        ) : !invite.valid ? (
          <Blocked title="This link has been used or has expired.">
            If you already made your sign-in,{' '}
            <Link href="/auth/login?next=/worker" className="font-semibold text-[var(--accent)] hover:underline">
              sign in
            </Link>
            . If not, ask {invite.supplier || company} for a new link.
          </Blocked>
        ) : (
          <>
            <form onSubmit={submit} className="rounded-xl border border-[var(--line)] bg-white px-7 py-7">
              <h1 className="text-[1.625rem] font-semibold leading-tight tracking-[-0.022em] text-slate-950">Welcome, {invite.first_name}</h1>
              <p className="mt-1 text-sm text-slate-500">
                {invite.supplier ? `${invite.supplier} added you to work at ${company}.` : `${company} added you to work with them.`}
              </p>

              <dl className="mt-5 grid gap-4 text-[13px] sm:grid-cols-2">
                {invite.supplier ? (
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Your {lowerFirst(term('supplier'))}</dt>
                    <dd className="mt-0.5 text-slate-900">{invite.supplier}</dd>
                  </div>
                ) : null}
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-slate-500">Email</dt>
                  <dd className="mt-0.5 break-all text-slate-900">{invite.email}</dd>
                </div>
              </dl>

              <div className="mt-6 space-y-4">
                <Field label="Your date of birth, to check it is you">
                  <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={inputClass} required />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Choose a password">
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={inputClass}
                      required
                    />
                  </Field>
                  <Field label="Type it again">
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={again}
                      onChange={(e) => setAgain(e.target.value)}
                      className={inputClass}
                      required
                    />
                  </Field>
                </div>
                <p className="text-xs text-slate-500">At least 12 characters, with a mix of letters, numbers and symbols.</p>
                <ErrorNote message={error} />
                <Button type="submit" variant="primary" disabled={busy}>
                  {busy ? 'Creating…' : 'Create my sign-in'}
                </Button>
              </div>
            </form>
            <div className="mt-4 rounded-lg bg-[var(--accent-soft)] px-4 py-3 text-[13px] text-slate-800">
              Next: a few short tasks in {term('onboarding')}. Have your documents ready as a file or a photo.
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function Blocked({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <LevvNotice tone="amber" icon={Lock} title={title}>
      {children}
    </LevvNotice>
  )
}
