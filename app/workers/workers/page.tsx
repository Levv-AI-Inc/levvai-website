'use client'

// WKR-24, WKR-06, SHF-05 (screen 07). One list for own staff and every
// supplier's workers, a tab for each worker type with its count. What each
// viewer may see is decided on the server.

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, Users } from 'lucide-react'

import {
  LevvEmptyState,
  LevvPage,
  LevvPageHeader,
  LevvSearchField,
  LevvSelect,
  LevvStat,
  LevvStatStrip,
  LevvToolbar,
  levvUi,
} from '@/components/ui/levv-app'
import { apiGet } from '@tenancy/api'
import { formatDate } from '@tenancy/format'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { ErrorNote, Loading, NeedTag, ToneBadge } from '@tenancy/ui'

type Qualification = { id: number; name: string; state: string; state_label: string; valid_until: string | null }

type WorkerRow = {
  id: number
  number: string
  name: string
  role: string
  type: { key: string; name: string }
  works_for: string
  own_staff: boolean
  status: string
  status_label: string
  clear_status: string | null
  clear_label: string | null
  cleared_until: string | null
  home_site: string | null
  last_shift: { date: string; site: string } | null
  qualifications: Qualification[]
  onboarding?: { done: number; total: number; stage: string; stage_label: string }
  possible_duplicate_of?: { id: number; name: string }
}

type Option = { id: number; name: string }

type WorkerList = {
  tabs: { key: string; name: string; count: number }[]
  results: WorkerRow[]
  filters: { suppliers: Option[]; sites: Option[]; qualifications: Option[] }
}

const STATUS_TONE: Record<string, string> = { active: 'emerald', onboarding: 'blue', offboarding: 'amber', closed: 'slate' }
const CLEAR_TONE: Record<string, string> = { cleared: 'emerald', onboarding: 'blue', not_cleared: 'rose' }
const CLEAR_OPTIONS = [
  { key: 'cleared', label: 'Cleared' },
  { key: 'onboarding', label: 'Being checked' },
  { key: 'not_cleared', label: 'Not cleared' },
]

export default function WorkersPage() {
  const term = useTerm()
  const { config } = useTenant()
  const timezone = config?.tenant.timezone
  const [tab, setTab] = useState('all')
  const [supplier, setSupplier] = useState('')
  const [site, setSite] = useState('')
  const [qualification, setQualification] = useState('')
  const [clear, setClear] = useState('')
  const [expiresSoon, setExpiresSoon] = useState(false)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [data, setData] = useState<WorkerList | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let live = true
    setLoading(true)
    apiGet<WorkerList>('/api/workforce/workers', {
      type: tab === 'all' ? undefined : tab,
      supplier,
      site,
      qualification,
      clear,
      q: query,
      expires_soon: expiresSoon ? 1 : undefined,
    })
      .then((payload) => {
        if (!live) return
        setData(payload)
        setError(null)
      })
      .catch((err: Error) => live && setError(err.message))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [tab, supplier, site, qualification, clear, query, expiresSoon])

  const rows = useMemo(() => data?.results ?? [], [data])
  const ownName = config?.tenant.short_mark || config?.tenant.name || 'Own'
  const ownCount = rows.filter((row) => row.own_staff).length
  const supplierCount = rows.length - ownCount
  const notCleared = rows.filter((row) => row.clear_status === 'not_cleared').length
  const beingChecked = rows.filter((row) => row.clear_status === 'onboarding').length
  const filtered = Boolean(supplier || site || qualification || clear || query || expiresSoon)

  function reset() {
    setSupplier('')
    setSite('')
    setQualification('')
    setClear('')
    setExpiresSoon(false)
    setSearch('')
  }

  return (
    <LevvPage>
      <div className="space-y-6">
        <LevvPageHeader
          title={term('worker', true)}
          description={`One list of everyone who can cover a shift: ${ownName} staff and every ${term('supplier').toLowerCase()} worker.`}
        />

        {data ? (
          <LevvStatStrip>
            <LevvStat label={`${ownName} staff`} value={ownCount} detail="In this list" />
            <LevvStat
              label={`Through ${term('supplier', true).toLowerCase()}`}
              value={supplierCount}
              detail={`Across ${data.filters.suppliers.length} ${term('supplier', data.filters.suppliers.length !== 1).toLowerCase()}`}
            />
            <LevvStat label="Being checked" value={beingChecked} tone={beingChecked ? 'attention' : 'default'} detail={term('onboarding')} />
            <LevvStat label="Not cleared" value={notCleared} tone={notCleared ? 'critical' : 'default'} detail="Cannot be offered a shift" />
          </LevvStatStrip>
        ) : null}

        <div>
          <div role="tablist" aria-label="Worker types" className="flex gap-1 overflow-x-auto border-b border-[var(--line)]">
            {(data?.tabs ?? [{ key: 'all', name: 'All', count: 0 }]).map((item) => {
              const active = item.key === tab
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.key)}
                  className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors ${
                    active ? 'border-[var(--accent)] text-slate-950' : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {item.name} <span className="tabular-nums text-slate-400">{data ? item.count : ''}</span>
                </button>
              )
            })}
          </div>
        </div>

        <LevvToolbar>
          <LevvSearchField
            className="w-full sm:w-64"
            placeholder="Search name or number"
            aria-label="Search workers"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <LevvSelect aria-label="Works for" value={supplier} onChange={(event) => setSupplier(event.target.value)} className="w-48">
            <option value="">Works for: all</option>
            {data?.filters.suppliers.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </LevvSelect>
          <LevvSelect aria-label="Home site" value={site} onChange={(event) => setSite(event.target.value)} className="w-48">
            <option value="">Home site: all</option>
            {data?.filters.sites.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </LevvSelect>
          <LevvSelect aria-label="Qualification" value={qualification} onChange={(event) => setQualification(event.target.value)} className="w-48">
            <option value="">Qualification: all</option>
            {data?.filters.qualifications.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </LevvSelect>
          <LevvSelect aria-label={term('onboarding')} value={clear} onChange={(event) => setClear(event.target.value)} className="w-48">
            <option value="">{term('onboarding')}: all</option>
            {CLEAR_OPTIONS.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </LevvSelect>
          <label className="inline-flex h-9 items-center gap-2 rounded-lg px-2 text-[13px] text-slate-700">
            <input type="checkbox" checked={expiresSoon} onChange={(event) => setExpiresSoon(event.target.checked)} className="h-4 w-4 rounded border-slate-300" />
            Expires soon
          </label>
          {filtered ? (
            <button type="button" onClick={reset} className={levvUi.ghostButton}>
              Reset
            </button>
          ) : null}
        </LevvToolbar>

        <ErrorNote message={error} />

        <div className={levvUi.tableShell}>
          {loading && !data ? (
            <Loading />
          ) : rows.length === 0 ? (
            <LevvEmptyState icon={Users} title={`No ${term('worker', true).toLowerCase()} match`}>
              Try another tab, or clear the filters.
            </LevvEmptyState>
          ) : (
            <div className="relative overflow-x-auto">
              <table className={`w-full min-w-[1080px] ${loading ? 'opacity-60' : ''}`}>
                <thead className="bg-[var(--surface-sunken)]">
                  <tr>
                    <th className={levvUi.th}>{term('worker')}</th>
                    <th className={levvUi.th}>Type</th>
                    <th className={levvUi.th}>Works for</th>
                    <th className={levvUi.th}>Status</th>
                    <th className={levvUi.th}>{term('onboarding')}</th>
                    <th className={levvUi.th}>Qualifications</th>
                    <th className={levvUi.th}>Home site</th>
                    <th className={levvUi.th}>Last shift</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {rows.map((row) => (
                    <tr key={row.id} className="group relative hover:bg-[var(--surface-sunken)]">
                      <td className={levvUi.td}>
                        <Link href={`/workers/${row.id}`} className="font-medium text-slate-950 after:absolute after:inset-0 focus-visible:outline-none">
                          {row.name}
                        </Link>
                        <div className="text-xs tabular-nums text-slate-500">
                          {row.number}
                          {row.role ? ` · ${row.role}` : ''}
                        </div>
                      </td>
                      <td className={levvUi.td}>
                        <span className="whitespace-nowrap"><NeedTag>{row.type.name}</NeedTag></span>
                      </td>
                      <td className={levvUi.td}>{row.works_for}</td>
                      <td className={levvUi.td}>
                        <div className="flex flex-col items-start gap-1">
                          <ToneBadge tone={STATUS_TONE[row.status]}>{row.status_label}</ToneBadge>
                          {row.onboarding ? (
                            <span className="text-xs tabular-nums text-slate-500">
                              {row.onboarding.done} of {row.onboarding.total} tasks · {row.onboarding.stage_label}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className={levvUi.td}>
                        {row.own_staff ? (
                          <span className="text-slate-500">Not needed</span>
                        ) : row.clear_status ? (
                          <div className="flex flex-col items-start gap-1">
                            <ToneBadge tone={CLEAR_TONE[row.clear_status]}>{row.clear_label}</ToneBadge>
                            {row.clear_status === 'cleared' && row.cleared_until ? (
                              <span className="text-xs tabular-nums text-slate-500">Until {formatDate(row.cleared_until, timezone)}</span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-slate-500">Not started</span>
                        )}
                      </td>
                      <td className={levvUi.td}>
                        <div className="flex max-w-[240px] flex-wrap gap-1">
                          {row.qualifications.length === 0 ? <span className="text-slate-400">None</span> : null}
                          {row.qualifications.map((item) =>
                            item.state === 'expired' ? (
                              <ToneBadge key={item.id} tone="rose">
                                {item.name} expired
                              </ToneBadge>
                            ) : item.state === 'waiting' ? (
                              <ToneBadge key={item.id} tone="amber">
                                {item.name} waiting
                              </ToneBadge>
                            ) : (
                              <NeedTag key={item.id}>{item.name}</NeedTag>
                            ),
                          )}
                        </div>
                      </td>
                      <td className={levvUi.td}>{row.home_site || <span className="text-slate-400">None</span>}</td>
                      <td className={`${levvUi.td} tabular-nums`}>
                        {row.last_shift ? formatDate(row.last_shift.date, timezone) : <span className="text-slate-400">None yet</span>}
                      </td>
                      <td className="pr-3 text-slate-300">
                        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data && rows.length ? (
            <div className="border-t border-[var(--line)] px-4 py-2.5 text-xs tabular-nums text-slate-500">
              Showing {rows.length} of {data.tabs.find((item) => item.key === tab)?.count ?? rows.length}.
            </div>
          ) : null}
        </div>
      </div>
    </LevvPage>
  )
}
