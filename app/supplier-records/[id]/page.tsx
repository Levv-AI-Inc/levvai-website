'use client'

// One supplier record with its agreement (screen 10). SUPP-17, SUPP-22,
// SUPP-24..27, SUPP-35, SUPP-40, SUPP-42, SUPP-32. Rates are sent only to
// those allowed to see them; a hidden amount arrives as null.

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Users } from 'lucide-react'

import { LevvDetailTile, LevvEmptyState, LevvPage, LevvPanel, LevvPanelHeader, levvUi } from '@/components/ui/levv-app'
import { apiGet } from '@tenancy/api'
import { formatDate, formatDateTime, formatMoney } from '@tenancy/format'
import { useTenant, useTerm } from '@tenancy/TenantProvider'
import { ErrorNote, Loading, NeedTag, ToneBadge } from '@tenancy/ui'

type Line = {
  role: string
  where: string
  rate: number | null
  no_rate: boolean
  overtime_multiple: number | null
  site_order: { site: string; rank: number }[]
}
type Agreement = {
  number: string
  name: string
  valid_from: string | null
  valid_to: string | null
  currency: string
  file_name: string
  status: string
  status_label: string
  lines: Line[]
}
type Contact = { name: string; title: string; email: string; status: string; access: string[]; last_sign_in: string | null }
type WorkerRow = {
  id: number
  number: string
  name: string
  role: string
  type: { key: string; name: string }
  status: string
  status_label: string
  clear_status: string | null
  clear_label: string | null
  cleared_until: string | null
  home_site: string | null
  last_shift: { date: string; site: string } | null
  onboarding?: { done: number; total: number; stage_label: string }
}
type SupplierRecord = {
  id: number
  number: string
  name: string
  type: string
  supplies: string
  active_workers: number
  agreement_ends: string | null
  owner: string
  status: string
  status_label: string
  legal_name: string
  vendor_reference: string
  licence_number: string
  licence_valid_until: string | null
  insurance_valid_until: string | null
  after_hours_phone: string
  payment_terms_days: number | null
  invoice_frequency: string
  invoice_creator: string
  flags: string[]
  agreements: Agreement[]
  contacts: Contact[]
  workers: WorkerRow[]
}

type TabKey = 'overview' | 'rates' | 'workers' | 'contacts'

const STATUS_TONE: Record<string, string> = { active: 'emerald', invited: 'blue', inactive: 'slate' }
const AGREEMENT_TONE: Record<string, string> = { published: 'emerald', waiting: 'amber', ended: 'slate' }
const WORKER_TONE: Record<string, string> = { active: 'emerald', onboarding: 'blue', offboarding: 'amber', closed: 'slate' }
const CLEAR_TONE: Record<string, string> = { cleared: 'emerald', onboarding: 'blue', not_cleared: 'rose' }

function ordinal(rank: number) {
  const suffix = rank % 100 >= 11 && rank % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[rank % 10] || 'th'
  return `${rank}${suffix}`
}

function Muted({ children = 'None' }: { children?: ReactNode }) {
  return <span className="text-slate-400">{children}</span>
}

function Head({ cells }: { cells: ReactNode[] }) {
  return (
    <thead className="bg-[var(--surface-sunken)]">
      <tr>
        {cells.map((cell, index) => (
          <th key={index} className={levvUi.th}>
            {cell}
          </th>
        ))}
      </tr>
    </thead>
  )
}

export default function SupplierRecordPage() {
  const params = useParams<{ id: string }>()
  const id = params?.id
  const term = useTerm()
  const { config } = useTenant()
  const timezone = config?.tenant.timezone
  const [data, setData] = useState<SupplierRecord | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<TabKey>('overview')

  useEffect(() => {
    if (!id) return
    apiGet<SupplierRecord>(`/api/workforce/suppliers/${id}`)
      .then(setData)
      .catch((err: Error) => setError(err.message))
  }, [id])

  const supplierWord = term('supplier')
  const back = (
    <Link href="/supplier-records" className="inline-flex items-center gap-1 hover:text-slate-900">
      <ChevronLeft className="h-4 w-4" />
      {term('supplier', true)}
    </Link>
  )

  if (!data) {
    return (
      <LevvPage>
        <div className="space-y-4">
          <div className="text-[13px] font-medium text-slate-500">{back}</div>
          {error ? <ErrorNote message={error} /> : <Loading />}
        </div>
      </LevvPage>
    )
  }

  // The backend's labels use the product's word; the screen says the tenant's.
  const localise = (text: string) => text.replace(/\bsupplier\b/g, supplierWord.toLowerCase())
  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'rates', label: 'Rates' },
    { key: 'workers', label: `${term('worker', true)} (${data.workers.length})` },
    { key: 'contacts', label: 'Contacts' },
  ]

  return (
    <LevvPage>
      <div className="space-y-6">
        <header className="space-y-2">
          <div className="text-[13px] font-medium text-slate-500">{back}</div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[1.625rem] font-semibold leading-tight tracking-[-0.022em] text-slate-950">{data.name}</h1>
            <ToneBadge tone={STATUS_TONE[data.status]}>{data.status_label}</ToneBadge>
            {data.flags.map((flag) => (
              <ToneBadge key={flag} tone="amber">
                {flag}
              </ToneBadge>
            ))}
          </div>
          <p className="text-sm text-slate-500">
            {[supplierWord, data.type, data.number, data.owner ? `Owner: ${data.owner}` : null].filter(Boolean).join(' · ')}
          </p>
        </header>

        <nav role="tablist" aria-label={`${supplierWord} record`} className="flex gap-1 overflow-x-auto border-b border-[var(--line)]">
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
            </button>
          ))}
        </nav>

        {tab === 'overview' ? (
          <div className="space-y-6">
            <LevvPanel>
              <LevvPanelHeader className="px-5 py-4" title="Details" />
              <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 lg:grid-cols-3">
                <LevvDetailTile label="Legal name" value={data.legal_name || <Muted />} />
                <LevvDetailTile label="Vendor reference" value={data.vendor_reference || <Muted />} />
                <LevvDetailTile label="What they supply" value={data.supplies} />
                <LevvDetailTile
                  label="Licence"
                  value={
                    data.licence_number ? (
                      <span className="tabular-nums">
                        {data.licence_number}
                        {data.licence_valid_until ? <span className="block text-xs font-normal text-slate-500">Valid until {formatDate(data.licence_valid_until, timezone)}</span> : null}
                      </span>
                    ) : (
                      <Muted />
                    )
                  }
                />
                <LevvDetailTile
                  label="Insurance valid until"
                  value={data.insurance_valid_until ? <span className="tabular-nums">{formatDate(data.insurance_valid_until, timezone)}</span> : <Muted />}
                />
                <LevvDetailTile label="After-hours phone" value={data.after_hours_phone || <Muted />} />
                <LevvDetailTile label="Cleared workers" value={<span className="tabular-nums">{data.active_workers}</span>} />
                <LevvDetailTile
                  label="Agreement ends"
                  value={data.agreement_ends ? <span className="tabular-nums">{formatDate(data.agreement_ends, timezone)}</span> : <Muted>No agreement</Muted>}
                />
              </div>
            </LevvPanel>
            <LevvPanel>
              <LevvPanelHeader className="px-5 py-4" title="Invoices and payment" />
              <div className="grid gap-3 px-5 pb-5 sm:grid-cols-3">
                <LevvDetailTile label="Who creates the invoice" value={localise(data.invoice_creator)} />
                <LevvDetailTile label="How often" value={data.invoice_frequency} />
                <LevvDetailTile
                  label="Payment terms"
                  value={data.payment_terms_days ? `${data.payment_terms_days} days after approval` : <span className="text-amber-800">No payment terms</span>}
                />
              </div>
            </LevvPanel>
          </div>
        ) : null}

        {tab === 'rates' ? (
          data.agreements.length === 0 ? (
            <LevvPanel>
              <LevvEmptyState title="No agreement yet">Rates come from the agreement once it is loaded.</LevvEmptyState>
            </LevvPanel>
          ) : (
            <div className="space-y-6">
              {data.agreements.map((agreement) => (
                <div key={agreement.number} className="space-y-6">
                  <LevvPanel>
                    <LevvPanelHeader className="px-5 py-4" title="The agreement" description="The one contract behind every shift." />
                    <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 lg:grid-cols-3">
                      <LevvDetailTile label="Name" value={agreement.name} />
                      <LevvDetailTile
                        label="Valid"
                        value={
                          <span className="tabular-nums">
                            {agreement.valid_from ? formatDate(agreement.valid_from, timezone) : 'Open'} to {agreement.valid_to ? formatDate(agreement.valid_to, timezone) : 'open'}
                          </span>
                        }
                      />
                      <LevvDetailTile label="Status" value={<ToneBadge tone={AGREEMENT_TONE[agreement.status]}>{agreement.status_label}</ToneBadge>} />
                      <LevvDetailTile label="Currency" value={agreement.currency} />
                      <LevvDetailTile label="File" value={agreement.file_name || <Muted />} />
                      <LevvDetailTile label="Number" value={<span className="tabular-nums">{agreement.number}</span>} />
                    </div>
                  </LevvPanel>
                  <LevvPanel>
                    <LevvPanelHeader className="px-5 py-4" title={`Lines: what ${data.name} supplies, where, and at what rate`} description="A shift is priced from the line for its role and site." />
                    {agreement.lines.length === 0 ? (
                      <p className="px-5 pb-5 text-[13px] text-slate-500">No lines on this agreement.</p>
                    ) : (
                      <div className="relative overflow-x-auto">
                        <table className="w-full">
                          <Head cells={['Role', 'Where', 'Rate', 'Overtime', 'Asked at each site']} />
                          <tbody className="divide-y divide-[var(--line)]">
                            {agreement.lines.map((line, index) => (
                              <tr key={index}>
                                <td className={`${levvUi.td} font-medium text-slate-900`}>{line.role}</td>
                                <td className={levvUi.td}>{line.where}</td>
                                <td className={`${levvUi.td} tabular-nums`}>
                                  {line.rate !== null ? `${formatMoney(line.rate, agreement.currency)} an hour` : line.no_rate ? <Muted>No rate set</Muted> : <Muted>Not shown</Muted>}
                                </td>
                                <td className={`${levvUi.td} tabular-nums`}>{line.overtime_multiple !== null ? `${line.overtime_multiple} times` : <Muted>Not shown</Muted>}</td>
                                <td className={levvUi.td}>
                                  {line.site_order.length === 0 ? (
                                    <Muted>Not asked first anywhere</Muted>
                                  ) : (
                                    <div className="flex flex-wrap gap-1">
                                      {[...line.site_order]
                                        .sort((a, b) => a.rank - b.rank || a.site.localeCompare(b.site))
                                        .map((entry) =>
                                          entry.rank === 1 ? (
                                            <ToneBadge key={entry.site} tone="emerald">
                                              Usual for {entry.site}
                                            </ToneBadge>
                                          ) : (
                                            <NeedTag key={entry.site}>
                                              {ordinal(entry.rank)} for {entry.site}
                                            </NeedTag>
                                          ),
                                        )}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </LevvPanel>
                </div>
              ))}
            </div>
          )
        ) : null}

        {tab === 'workers' ? (
          <div className={levvUi.tableShell}>
            {data.workers.length === 0 ? (
              <LevvEmptyState icon={Users} title={`No ${term('worker', true).toLowerCase()} yet`} />
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[860px]">
                  <Head cells={[term('worker'), 'Type', 'Status', term('onboarding'), 'Home site', 'Last shift', '']} />
                  <tbody className="divide-y divide-[var(--line)]">
                    {data.workers.map((row) => (
                      <tr key={row.id} className="group relative hover:bg-[var(--surface-sunken)]">
                        <td className={levvUi.td}>
                          <Link href={`/workers/${row.id}`} className="font-medium text-slate-950 after:absolute after:inset-0">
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
                        <td className={levvUi.td}>
                          <div className="flex flex-col items-start gap-1">
                            <ToneBadge tone={WORKER_TONE[row.status]}>{row.status_label}</ToneBadge>
                            {row.onboarding ? (
                              <span className="text-xs tabular-nums text-slate-500">
                                {row.onboarding.done} of {row.onboarding.total} tasks · {row.onboarding.stage_label}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className={levvUi.td}>
                          {row.clear_status ? (
                            <div className="flex flex-col items-start gap-1">
                              <ToneBadge tone={CLEAR_TONE[row.clear_status]}>{row.clear_label}</ToneBadge>
                              {row.clear_status === 'cleared' && row.cleared_until ? (
                                <span className="text-xs tabular-nums text-slate-500">Until {formatDate(row.cleared_until, timezone)}</span>
                              ) : null}
                            </div>
                          ) : (
                            <Muted>Not started</Muted>
                          )}
                        </td>
                        <td className={levvUi.td}>{row.home_site || <Muted />}</td>
                        <td className={`${levvUi.td} tabular-nums`}>{row.last_shift ? formatDate(row.last_shift.date, timezone) : <Muted>None yet</Muted>}</td>
                        <td className="pr-3 text-slate-300">
                          <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {tab === 'contacts' ? (
          <div className={levvUi.tableShell}>
            {data.contacts.length === 0 ? (
              <LevvEmptyState title="No contacts yet" />
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full">
                  <Head cells={['Name', 'Job title', 'Email', 'May do', 'Status']} />
                  <tbody className="divide-y divide-[var(--line)]">
                    {data.contacts.map((contact) => (
                      <tr key={contact.email}>
                        <td className={`${levvUi.td} font-medium text-slate-900`}>{contact.name || contact.email}</td>
                        <td className={levvUi.td}>{contact.title || <Muted />}</td>
                        <td className={levvUi.td}>{contact.email}</td>
                        <td className={levvUi.td}>
                          {contact.access.length ? contact.access.map((item, index) => (index === 0 ? item.charAt(0).toUpperCase() + item.slice(1) : item)).join(', ') : <Muted>Nothing</Muted>}
                        </td>
                        <td className={levvUi.td}>
                          <div className="flex flex-col items-start gap-1">
                            <ToneBadge tone={contact.status === 'Active' ? 'emerald' : 'slate'}>{contact.status}</ToneBadge>
                            <span className="text-xs tabular-nums text-slate-500">
                              {contact.last_sign_in ? `Last sign-in ${formatDateTime(contact.last_sign_in, timezone)}` : 'Not signed in yet'}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </LevvPage>
  )
}
