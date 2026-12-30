'use client'

// People and access. Users (PPL-01, PPL-03, PPL-11), Teams (PPL-14, PPL-32),
// Sites (CMP-06, CMP-14) and Roles (PPL-08, PPL-30). Read only on 14 Jan.

import { useEffect, useState, type ReactNode } from 'react'

import { LevvEmptyState, LevvPage, LevvPageHeader, levvUi } from '@/components/ui/levv-app'
import { apiGet } from '@tenancy/api'
import { formatDateTime } from '@tenancy/format'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { ErrorNote, Loading, NeedTag, ToneBadge } from '@tenancy/ui'

type UserRow = {
  membership_id: number
  number: string
  name: string
  email: string
  role: string
  status: string
  sites: { id: number; name: string; primary: boolean }[]
  teams: string[]
  last_sign_in: string | null
}
type TeamRow = {
  key: string
  name: string
  any_member_can_act: boolean
  hours_label: string
  timezone: string
  open_now: boolean
  members: string[]
}
type SiteRow = {
  id: number
  code: string
  name: string
  address: string
  status: string
  program_kind: string
  cost_center: string | null
  needs: string[]
  standing_note: string
  supervisors: string[]
  supplier_order: string[]
}
type RoleRow = {
  base_role: string
  name: string
  description: string
  permissions: Record<string, { scope: string; actions?: string[] }>
  fields: Record<string, boolean>
  menu: string[]
}

type TabKey = 'users' | 'teams' | 'sites' | 'roles'

const ENDPOINTS: Record<TabKey, string> = {
  users: '/api/people/users',
  teams: '/api/people/teams',
  sites: '/api/people/sites',
  roles: '/api/tenant/roles',
}

const SCOPE_WORDS: Record<string, string> = { all: 'all', sites: 'their sites', own: 'their own', none: 'none' }

function Muted({ children = 'None' }: { children?: ReactNode }) {
  return <span className="text-slate-400">{children}</span>
}

function Shell({ head, children, minWidth = 900 }: { head: string[]; children: ReactNode; minWidth?: number }) {
  return (
    <div className={levvUi.tableShell}>
      <div className="relative overflow-x-auto">
        <table className="w-full" style={{ minWidth }}>
          <thead className="bg-[var(--surface-sunken)]">
            <tr>
              {head.map((cell) => (
                <th key={cell} className={levvUi.th}>
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">{children}</tbody>
        </table>
      </div>
    </div>
  )
}

export default function PeoplePage() {
  const term = useTerm()
  const { config } = useTenant()
  const timezone = config?.tenant.timezone
  const [tab, setTab] = useState<TabKey>('users')
  const [cache, setCache] = useState<Partial<Record<TabKey, unknown[]>>>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (cache[tab]) return
    let live = true
    setError(null)
    apiGet<unknown[]>(ENDPOINTS[tab])
      .then((rows) => live && setCache((prev) => ({ ...prev, [tab]: rows })))
      .catch((err: Error) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [tab, cache])

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'users', label: 'Users' },
    { key: 'teams', label: 'Teams' },
    { key: 'sites', label: 'Sites' },
    { key: 'roles', label: 'Roles' },
  ]
  const rows = cache[tab]
  const menuLabels: Record<string, string> = Object.fromEntries(
    (config?.menu ?? []).flatMap((section) => section.items.map((item) => [item.key, item.label])),
  )
  const menuWord = (key: string) => menuLabels[key] || key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ')

  return (
    <LevvPage>
      <div className="space-y-6">
        <LevvPageHeader title="People and access" description="Who signs in, the teams they work in, the sites and what each role covers." />

        <nav role="tablist" aria-label="People and access" className="flex gap-1 overflow-x-auto border-b border-[var(--line)]">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              onClick={() => setTab(item.key)}
              className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors ${
                tab === item.key ? 'border-[var(--accent)] text-slate-950' : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.label}
              {cache[item.key] ? <span className="ml-1 tabular-nums text-slate-400">{cache[item.key]?.length}</span> : null}
            </button>
          ))}
        </nav>

        <ErrorNote message={error} />
        {!rows && !error ? <Loading /> : null}
        {rows && rows.length === 0 ? (
          <div className={levvUi.tableShell}>
            <LevvEmptyState title="Nothing here yet" />
          </div>
        ) : null}

        {rows && rows.length && tab === 'users' ? (
          <Shell head={['Name', 'Email', 'Role', 'Sites', 'Teams', 'Last sign-in']}>
            {(rows as UserRow[]).map((user) => (
              <tr key={user.membership_id}>
                <td className={levvUi.td}>
                  <div className="font-medium text-slate-950">{user.name}</div>
                  <div className="text-xs tabular-nums text-slate-500">
                    {user.number}
                    {user.status !== 'Active' ? ` · ${user.status}` : ''}
                  </div>
                </td>
                <td className={levvUi.td}>{user.email}</td>
                <td className={levvUi.td}>{user.role}</td>
                <td className={levvUi.td}>
                  {user.sites.length ? (
                    <div className="flex flex-wrap gap-1">
                      {user.sites.map((site) => (
                        <NeedTag key={site.id}>
                          {site.name}
                          {site.primary ? <span className="ml-1 font-semibold text-slate-900">· Primary</span> : null}
                        </NeedTag>
                      ))}
                    </div>
                  ) : (
                    <Muted>All or none</Muted>
                  )}
                </td>
                <td className={levvUi.td}>{user.teams.length ? user.teams.join(', ') : <Muted />}</td>
                <td className={`${levvUi.td} tabular-nums`}>{user.last_sign_in ? formatDateTime(user.last_sign_in, timezone) : <Muted>Never</Muted>}</td>
              </tr>
            ))}
          </Shell>
        ) : null}

        {rows && rows.length && tab === 'teams' ? (
          <Shell head={['Team', 'Members', 'Who acts', 'Hours', 'Now']} minWidth={760}>
            {(rows as TeamRow[]).map((team) => (
              <tr key={team.key}>
                <td className={`${levvUi.td} font-medium text-slate-950`}>{team.name}</td>
                <td className={levvUi.td}>{team.members.length ? team.members.join(', ') : <Muted />}</td>
                <td className={levvUi.td}>{team.any_member_can_act ? 'Any one member can act' : 'Each member acts on their own'}</td>
                <td className={levvUi.td}>
                  {team.hours_label || <Muted>Not set</Muted>}
                  {team.timezone ? <div className="text-xs text-slate-500">{team.timezone}</div> : null}
                </td>
                <td className={levvUi.td}>
                  <ToneBadge tone={team.open_now ? 'emerald' : 'slate'}>{team.open_now ? 'Open now' : 'Closed now'}</ToneBadge>
                </td>
              </tr>
            ))}
          </Shell>
        ) : null}

        {rows && rows.length && tab === 'sites' ? (
          <Shell head={['Site', 'Address', 'Kind of program', 'Cost centre', 'Needs', 'Supervisors', `${term('supplier', true)}, in order`]} minWidth={1100}>
            {(rows as SiteRow[]).map((site) => (
              <tr key={site.id}>
                <td className={levvUi.td}>
                  <div className="font-medium text-slate-950">{site.name}</div>
                  <div className="text-xs tabular-nums text-slate-500">
                    {site.code}
                    {site.status !== 'Active' ? ` · ${site.status}` : ''}
                  </div>
                </td>
                <td className={levvUi.td}>{site.address}</td>
                <td className={levvUi.td}>{site.program_kind || <Muted />}</td>
                <td className={`${levvUi.td} tabular-nums`}>{site.cost_center || <Muted />}</td>
                <td className={levvUi.td}>
                  {site.needs.length ? (
                    <div className="flex flex-wrap gap-1">
                      {site.needs.map((need) => (
                        <NeedTag key={need}>{need}</NeedTag>
                      ))}
                    </div>
                  ) : (
                    <Muted />
                  )}
                </td>
                <td className={levvUi.td}>{site.supervisors.length ? site.supervisors.join(', ') : <Muted />}</td>
                <td className={levvUi.td}>
                  {site.supplier_order.length ? (
                    <ol className="space-y-0.5">
                      {site.supplier_order.map((name, index) => (
                        <li key={name} className="tabular-nums">
                          <span className="text-slate-400">{index + 1}.</span> {name}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <Muted />
                  )}
                </td>
              </tr>
            ))}
          </Shell>
        ) : null}

        {rows && rows.length && tab === 'roles' ? (
          <Shell head={['Role', 'What it covers', 'Sees', 'Menu']} minWidth={900}>
            {(rows as RoleRow[]).map((role) => {
              const covers = Object.entries(role.permissions || {}).filter(([, value]) => value.scope !== 'none')
              const sees = Object.entries(role.fields || {})
                .filter(([, value]) => value)
                .map(([key]) => key)
              return (
                <tr key={role.base_role}>
                  <td className={levvUi.td}>
                    <div className="font-medium text-slate-950">{role.name}</div>
                    {role.description ? <div className="text-xs text-slate-500">{role.description}</div> : null}
                  </td>
                  <td className={levvUi.td}>
                    {role.base_role === 'admin' && covers.length === 0 ? (
                      'Everything'
                    ) : covers.length ? (
                      <ul className="space-y-0.5">
                        {covers.map(([resource, value]) => (
                          <li key={resource}>
                            <span className="font-medium text-slate-900">{resource.charAt(0).toUpperCase() + resource.slice(1)}</span>
                            <span className="text-slate-500">
                              {' '}
                              ({SCOPE_WORDS[value.scope] || value.scope}): {(value.actions || []).join(', ') || 'view'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <Muted>Nothing</Muted>
                    )}
                  </td>
                  <td className={levvUi.td}>{sees.length ? sees.map((key) => key.charAt(0).toUpperCase() + key.slice(1)).join(', ') : <Muted>No hours, rates or documents</Muted>}</td>
                  <td className={levvUi.td}>{role.menu.length ? role.menu.map(menuWord).join(', ') : <Muted />}</td>
                </tr>
              )
            })}
          </Shell>
        ) : null}
      </div>
    </LevvPage>
  )
}
