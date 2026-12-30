'use client'

import { UserPlus, Users } from 'lucide-react'

import { LevvEmptyState, LevvNotice, LevvPage, LevvPageHeader, LevvPanel, LevvPanelHeader, levvUi } from '@/components/ui/levv-app'
import { apiGet } from '@tenancy/api'
import { useTerm } from '@tenancy/TenantProvider'
import { ErrorNote, Loading, ToneBadge } from '@tenancy/ui'

import { ClearBadge, LinkButton, useCompanyName, useFormat, useLoad } from '../_components/kit'
import type { PersonRow, Qualification } from '../_components/types'

// SHF-43. The agency's own people: role, clear to work, each qualification with
// its valid-until date, shifts worked, tasks done while in onboarding. The
// server sorts anything expiring soon to the top and sends only this agency's people.

type PeopleResponse = { results: PersonRow[]; roles: { id: number; name: string }[] }

export default function SupplierPeoplePage() {
  const company = useCompanyName()
  const term = useTerm()
  const fmt = useFormat()
  const { data, error, loading } = useLoad(() => apiGet<PeopleResponse>('/api/supplier/people'))

  const people = data?.results ?? []
  const qualificationNames = Array.from(new Set(people.flatMap((p) => p.qualifications.map((q) => q.name))))
  const expiring = people.filter((p) => p.expires_soon).length
  const expired = people.filter((p) => p.qualifications.some((q) => q.state === 'expired')).length

  function qualificationCell(q?: Qualification) {
    if (!q) return <span className="text-slate-400">—</span>
    if (q.state === 'expired') return <ToneBadge tone="rose">Expired {fmt.date(q.valid_until)}</ToneBadge>
    if (q.state === 'waiting') return <ToneBadge tone="blue">{q.state_label}</ToneBadge>
    return q.valid_until ? <span>Valid to {fmt.date(q.valid_until)}</span> : <span>{q.state_label}</span>
  }

  return (
    <LevvPage>
      <div className="space-y-6">
        <LevvPageHeader
          title="My people"
          description={`Your people who can work${company ? ` at ${company}` : ''}. You keep their information current here.`}
          actions={
            <LinkButton href="/supplier/people/new" variant="primary">
              <UserPlus className="h-4 w-4" />
              Add a person
            </LinkButton>
          }
        />

        <ErrorNote message={error} />

        {expiring || expired ? (
          <LevvNotice tone="amber" title="Needs you">
            {[expired ? `${expired} ${expired === 1 ? 'person has' : 'people have'} an expired proof` : null, expiring ? `${expiring} ${expiring === 1 ? 'person has' : 'people have'} something expiring soon` : null]
              .filter(Boolean)
              .join(', and ')}
            . A person with an expired proof cannot be offered for a shift that needs it.
          </LevvNotice>
        ) : null}

        {loading && !data ? (
          <Loading />
        ) : (
          <LevvPanel>
            <LevvPanelHeader
              className="px-5 py-4"
              title={`${people.length} ${people.length === 1 ? 'person' : 'people'}`}
              description="Anything expired or about to expire is at the top."
            />
            {people.length === 0 ? (
              <LevvEmptyState icon={Users} title="No people yet" action={<LinkButton href="/supplier/people/new" variant="primary">Add a person</LinkButton>}>
                Add a person and Levv invites them to the {term('worker_portal').toLowerCase()}.
              </LevvEmptyState>
            ) : (
              <div className="relative overflow-x-auto border-t border-[var(--line)]">
                <table className="w-full min-w-[1040px]">
                  <thead className="bg-[var(--surface-sunken)]">
                    <tr>
                      <th className={levvUi.th}>Person</th>
                      <th className={levvUi.th}>{term('onboarding')}</th>
                      {qualificationNames.map((name) => (
                        <th key={name} className={levvUi.th}>
                          {name}
                        </th>
                      ))}
                      <th className={levvUi.th}>Shifts worked</th>
                      <th className={levvUi.th}>
                        <span className="sr-only">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {people.map((person) => (
                      <tr key={person.id}>
                        <td className={`${levvUi.td} align-top`}>
                          <p className="font-medium text-slate-900">{person.name}</p>
                          <p className="text-xs text-slate-500">{person.role || person.number}</p>
                          {person.expires_soon ? (
                            <span className="mt-1 inline-block">
                              <ToneBadge tone="amber">Expiring soon</ToneBadge>
                            </span>
                          ) : null}
                        </td>
                        <td className={`${levvUi.td} align-top`}>
                          <ClearBadge person={person} />
                          {person.onboarding ? (
                            <p className="mt-1 text-xs text-slate-500">
                              {person.onboarding.done} of {person.onboarding.total} tasks done
                              {person.onboarding.stage_label ? ` · ${person.onboarding.stage_label}` : ''}
                            </p>
                          ) : person.clear_status === 'cleared' && person.cleared_until ? (
                            <p className="mt-1 text-xs text-slate-500">Until {fmt.date(person.cleared_until)}</p>
                          ) : null}
                        </td>
                        {qualificationNames.map((name) => (
                          <td key={name} className={`${levvUi.td} align-top`}>
                            {qualificationCell(person.qualifications.find((q) => q.name === name))}
                          </td>
                        ))}
                        <td className={`${levvUi.td} align-top tabular-nums`}>{person.shifts_worked}</td>
                        <td className={`${levvUi.td} align-top text-right`}>
                          <LinkButton href={`/supplier/people/${person.id}`} size="sm">
                            Open
                          </LinkButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </LevvPanel>
        )}
      </div>
    </LevvPage>
  )
}
