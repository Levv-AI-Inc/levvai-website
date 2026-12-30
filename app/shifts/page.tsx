'use client'

// SHF-06, SHF-18, SHF-41, SHF-42, NOVA-17: the Shifts page (screen 03). The tenant names it
// (term 'shifts_page'); a viewer who only asks for cover sees it under their menu's label.

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, Download, Moon, Plus } from 'lucide-react'

import { LevvEmptyState, LevvPage, LevvPageHeader, LevvSearchField, LevvSelect, LevvStat, LevvStatStrip } from '@/components/ui/levv-app'
import { ApiError, apiGet, apiSend } from '@tenancy/api'
import { useTenant, useTerm, useViewer } from '@tenancy/TenantProvider'
import { Button, ErrorNote, Loading, NeedTag, ToneBadge } from '@tenancy/ui'

import {
  Flags,
  LinkButton,
  Main,
  NovaLine,
  Panel,
  StandCell,
  Sub,
  Table,
  Td,
  article,
  timeLeftLabel,
  usePolled,
  useShiftsLabel,
  useTenantShort,
} from './_components/parts'
import type { RequestOptions, ShiftList, ShiftSummary } from './_components/types'

const STATUSES = [
  { key: 'open', label: 'Open' },
  { key: 'filled', label: 'Filled' },
  { key: 'worked', label: 'Worked' },
  { key: 'invoiced', label: 'Invoiced' },
  { key: 'paid', label: 'Paid' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'not_filled', label: 'Not filled' },
]

const FIRST_FILLED = 5

export default function ShiftsPage() {
  const { config } = useTenant()
  const term = useTerm()
  const viewer = useViewer()
  const title = useShiftsLabel()
  const short = useTenantShort()
  const timezone = config?.tenant.timezone
  const locale = config?.tenant.locale || 'en-CA'
  const shiftsAccess = viewer?.permissions?.shifts
  const decides = !!shiftsAccess?.actions?.includes('decide')
  const sitesScope = shiftsAccess?.scope === 'sites'

  const [site, setSite] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [onlyOvernight, setOnlyOvernight] = useState(false)
  const [showAllFilled, setShowAllFilled] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [siteOptions, setSiteOptions] = useState<{ id: number; name: string }[]>([])

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const params = useMemo(() => ({ site: site || undefined, status: status || undefined, q: q || undefined }), [site, status, q])
  const { data, error, loading, reload } = usePolled<ShiftList>('/api/shifts', params, 30000)

  // The site filter lists the sites this person may ask for, and any site seen on the page.
  useEffect(() => {
    apiGet<RequestOptions>('/api/shifts/request-options')
      .then((options) => setSiteOptions((current) => mergeSites(current, options.sites)))
      .catch(() => undefined)
  }, [])
  useEffect(() => {
    if (!data) return
    const seen = [...data.needs_someone, ...data.filled_today, ...data.coming, ...(data.recent || [])].map((s) => s.site)
    setSiteOptions((current) => mergeSites(current, seen))
  }, [data])

  async function remind(shift: ShiftSummary) {
    setBusyId(shift.id)
    setActionError(null)
    try {
      await apiSend(`/api/shifts/${shift.id}/remind`, {})
      await reload()
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
    } finally {
      setBusyId(null)
    }
  }

  const overnightIds = useMemo(() => new Set(data?.overnight?.shift_ids || []), [data])
  const keep = (shift: ShiftSummary) => !onlyOvernight || overnightIds.has(shift.id)
  const needsSomeone = (data?.needs_someone || []).filter(keep)
  const filledToday = (data?.filled_today || []).filter(keep)
  const filledShown = showAllFilled ? filledToday : filledToday.slice(0, FIRST_FILLED)

  const nowLabel = data?.now
    ? new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: timezone,
      }).format(new Date(data.now))
    : ''
  const supplierWord = term('supplier').toLowerCase()
  const suppliersWord = term('supplier', true).toLowerCase()

  return (
    <LevvPage width="wide">
      <div className="space-y-6">
        <LevvPageHeader
          title={title}
          description={`${sitesScope ? 'Every shift at your sites.' : 'Every vacant shift, at every site.'}${nowLabel ? ` ${nowLabel}.` : ''}`}
          actions={
            <>
              <LinkButton href="/api/shifts/export" download>
                <Download className="h-4 w-4" aria-hidden />
                Download
              </LinkButton>
              {data?.can_request ? (
                <LinkButton href="/shifts/request" variant="primary">
                  <Plus className="h-4 w-4" aria-hidden />
                  Request a shift
                </LinkButton>
              ) : null}
            </>
          }
        />

        <ErrorNote message={error && !data ? error : null} />
        <ErrorNote message={actionError} />

        {loading && !data ? <Loading /> : null}

        {data ? (
          <>
            {data.overnight ? (
              <div className="flex flex-col gap-3 rounded-xl bg-[var(--rail,#0a1330)] px-5 py-4 text-[13px] text-white sm:flex-row sm:items-center">
                <span className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--nova,#3fb6f7)]">
                  <Moon className="h-3.5 w-3.5" aria-hidden />
                  While {term('shifts_page').toLowerCase()} was closed
                </span>
                <p className="min-w-0 flex-1 leading-relaxed text-white/90">{overnightText(data.overnight, suppliersWord)}</p>
                <button
                  type="button"
                  onClick={() => setOnlyOvernight((value) => !value)}
                  className="shrink-0 text-[13px] font-semibold text-white underline underline-offset-2 hover:text-white/80"
                >
                  {onlyOvernight ? 'Show every shift' : `See the ${data.overnight.count}`}
                </button>
              </div>
            ) : null}

            <LevvStatStrip>
              <LevvStat label="Needs you" value={data.counts.needs_you} detail="New, or came back with no taker" />
              <LevvStat label="Waiting for an answer" value={data.counts.waiting} detail="A worker has been asked" />
              <LevvStat
                label={`With ${article(supplierWord)} ${supplierWord}`}
                value={data.counts.with_supplier}
                detail="Sent, no name yet"
              />
              <LevvStat
                label="At risk"
                value={data.counts.at_risk}
                detail="Still open close to the start"
                tone={data.counts.at_risk ? 'attention' : 'default'}
              />
              <LevvStat label="Filled today" value={data.counts.filled_today} detail="Someone is coming" tone="positive" />
            </LevvStatStrip>

            {data.nova ? <NovaLine>{data.nova}</NovaLine> : null}

            <div className="flex flex-wrap items-center gap-2">
              <LevvSelect aria-label="Site" value={site} onChange={(e) => setSite(e.target.value)} className="w-52">
                <option value="">Every site</option>
                {siteOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </LevvSelect>
              <LevvSelect aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-44">
                <option value="">Any status</option>
                {STATUSES.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </LevvSelect>
              <LevvSearchField
                aria-label="Search shifts"
                placeholder="Shift number, site or worker"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full sm:w-72"
              />
            </div>

            <Panel
              title="Needs someone"
              description={decides ? 'Shifts that need you first, then soonest start.' : 'Open shifts, soonest start first.'}
              flush
            >
              {needsSomeone.length ? (
                <Table head={['Shift', 'When', 'Needs', 'Where it stands', 'Time left', 'Next']}>
                  {needsSomeone.map((shift) => (
                    <tr key={shift.id}>
                      <Td>
                        <Link href={`/shifts/${shift.id}`} className="font-semibold text-slate-900 hover:text-[var(--accent)]">
                          {shift.number}
                        </Link>
                        <Sub>{shift.site.name}</Sub>
                      </Td>
                      <Td>
                        <Main>
                          {shift.day_label} · {shift.time_label}
                        </Main>
                        <Sub>Starts in {shift.starts_in}</Sub>
                        {shift.flags.length ? (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            <Flags flags={shift.flags} />
                          </div>
                        ) : null}
                      </Td>
                      <Td>
                        {shift.needs.length ? (
                          <div className="flex flex-wrap gap-1">
                            {shift.needs.map((need) => (
                              <NeedTag key={need}>{need}</NeedTag>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-500">None</span>
                        )}
                      </Td>
                      <Td className="max-w-[300px]">
                        <StandCell stand={shift.stand} />
                      </Td>
                      <Td className="whitespace-nowrap">{timeLeftLabel(shift.stand.time_left)}</Td>
                      <Td>
                        <NextButton shift={shift} decides={decides} busy={busyId === shift.id} onRemind={() => remind(shift)} />
                      </Td>
                    </tr>
                  ))}
                </Table>
              ) : (
                <LevvEmptyState icon={CalendarClock} title="Nothing needs someone">
                  {onlyOvernight ? 'Every shift that came in while closed has someone.' : 'Every open shift has someone, or none match the filters.'}
                </LevvEmptyState>
              )}
            </Panel>

            <Panel
              title="Filled today"
              description={`${filledToday.length} ${filledToday.length === 1 ? 'shift' : 'shifts'}.`}
              actions={
                filledToday.length > FIRST_FILLED ? (
                  <Button variant="ghost" size="sm" onClick={() => setShowAllFilled((value) => !value)}>
                    {showAllFilled ? 'Show fewer' : `Show all ${filledToday.length}`}
                  </Button>
                ) : null
              }
              flush
            >
              {filledToday.length ? (
                <>
                  <Table head={['Shift', 'When', 'Site', 'Who is coming', 'Came through']}>
                    {filledShown.map((shift) => (
                      <tr key={shift.id}>
                        <Td>
                          <Link href={`/shifts/${shift.id}`} className="font-semibold text-slate-900 hover:text-[var(--accent)]">
                            {shift.number}
                          </Link>
                        </Td>
                        <Td>
                          {shift.day_label} · {shift.time_label}
                        </Td>
                        <Td>{shift.site.name}</Td>
                        <Td>
                          <Main>{shift.who_is_coming?.name || 'Nobody yet'}</Main>
                          <Sub>{shift.who_is_coming?.type}</Sub>
                        </Td>
                        <Td>
                          <Main>{cameThrough(shift, short)}</Main>
                          <Sub>{shift.came_through || shift.who_is_coming?.how}</Sub>
                        </Td>
                      </tr>
                    ))}
                  </Table>
                  <p className="border-t border-[var(--line)] px-5 py-3 text-xs text-slate-500">
                    Showing {filledShown.length} of {filledToday.length}.
                  </p>
                </>
              ) : (
                <p className="px-5 py-4 text-[13px] text-slate-500">No shift is filled for today yet.</p>
              )}
            </Panel>

            {data.recent ? (
              <Panel title="Recent requests" description="Shifts at your sites that are no longer open, newest first." flush>
                {data.recent.length ? (
                  <Table head={['Shift', 'When', 'Site', 'Status', 'Who is coming']}>
                    {data.recent.filter(keep).map((shift) => (
                      <tr key={shift.id}>
                        <Td>
                          <Link href={`/shifts/${shift.id}`} className="font-semibold text-slate-900 hover:text-[var(--accent)]">
                            {shift.number}
                          </Link>
                        </Td>
                        <Td>
                          {shift.day_label} · {shift.time_label}
                        </Td>
                        <Td>{shift.site.name}</Td>
                        <Td>
                          <ToneBadge tone={shift.stand.tone}>{shift.status_label}</ToneBadge>
                        </Td>
                        <Td>
                          <Main>{shift.who_is_coming?.name || 'Nobody'}</Main>
                          <Sub>
                            {shift.who_is_coming
                              ? [shift.who_is_coming.type, shift.who_is_coming.works_for].filter(Boolean).join(' · ')
                              : ''}
                          </Sub>
                        </Td>
                      </tr>
                    ))}
                  </Table>
                ) : (
                  <p className="px-5 py-4 text-[13px] text-slate-500">No earlier requests yet.</p>
                )}
              </Panel>
            ) : null}
          </>
        ) : null}
      </div>
    </LevvPage>
  )
}

function NextButton({
  shift,
  decides,
  busy,
  onRemind,
}: {
  shift: ShiftSummary
  decides: boolean
  busy: boolean
  onRemind: () => void
}) {
  if (decides && shift.next_action === 'remind_supplier') {
    return (
      <div className="flex flex-col items-start gap-1.5">
        <Button size="sm" variant="primary" onClick={onRemind} disabled={busy}>
          {busy ? 'Reminding…' : 'Remind'}
        </Button>
        <Link href={`/shifts/${shift.id}`} className="text-xs font-medium text-slate-500 hover:text-slate-900">
          Open
        </Link>
      </div>
    )
  }
  if (shift.next_action === 'see_answers') {
    return (
      <LinkButton href={`/shifts/${shift.id}#answers`} size="sm" variant="primary">
        See answers
      </LinkButton>
    )
  }
  const needsYou = ['new', 'with_team', 'back'].includes(shift.stand.key)
  return (
    <LinkButton href={`/shifts/${shift.id}`} size="sm" variant={needsYou && decides ? 'primary' : 'secondary'}>
      Open
    </LinkButton>
  )
}

function cameThrough(shift: ShiftSummary, short: string) {
  const who = shift.who_is_coming
  if (!who) return ''
  if (who.works_for) return who.works_for
  return short ? `${short} staff` : 'Own staff'
}

function overnightText(strip: NonNullable<ShiftList['overnight']>, suppliersWord: string) {
  const window = strip.closed_from && strip.opened_at ? `${strip.closed_from} to ${strip.opened_at}: ` : ''
  const came = `${strip.count} ${strip.count === 1 ? 'request' : 'requests'} came in.`
  const filled =
    strip.filled === strip.count
      ? ` ${strip.count === 1 ? 'It was' : `All ${strip.count} were`} filled by ${suppliersWord} before you opened.`
      : ` ${strip.filled} filled by ${suppliersWord}.`
  const open = strip.open ? ` ${strip.open} still open.` : ''
  const fastest = strip.fastest_minutes !== null ? ` The fastest took ${strip.fastest_minutes} minutes.` : ''
  return `${window}${came}${filled}${open}${fastest}`
}

function mergeSites(current: { id: number; name: string }[], more: { id: number; name: string }[]) {
  const byId = new Map(current.map((site) => [site.id, site]))
  more.forEach((site) => {
    if (!byId.has(site.id)) byId.set(site.id, { id: site.id, name: site.name })
  })
  return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name))
}
