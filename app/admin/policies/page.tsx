'use client'

// POL-23, POL-21 (screen 22). The company's own limits, grouped by the part
// they belong to. Groups for parts that are off are not sent; one line names
// them. Only an administrator may change a limit (the server checks too).

import { useEffect, useState } from 'react'
import { History } from 'lucide-react'

import { LevvPage, LevvPageHeader, LevvPanel, LevvPanelHeader, levvUi } from '@/components/ui/levv-app'
import { apiGet, apiSend } from '@tenancy/api'
import { formatDate, formatDateTime } from '@tenancy/format'
import { useTenant, useViewer } from '@tenancy/TenantProvider'
import { Button, ErrorNote, Loading, Notice, inputClass } from '@tenancy/ui'

type Activity = { id: number; at: string; action: string; summary: string; by: string }
type Setting = {
  key: string
  label: string
  description?: string
  unit: string
  value: unknown
  updated_at: string | null
  history: Activity[]
}
type Group = { key: string; label: string; settings: Setting[] }
type PoliciesPayload = { groups: Group[]; parts_off: string[] }

type Draft = Record<string, unknown>

function editable(value: unknown) {
  return typeof value === 'number' || typeof value === 'boolean'
}

function showValue(setting: Setting, timezone?: string) {
  const { value, unit } = setting
  if (typeof value === 'boolean') return value ? 'On' : 'Off'
  if (value === null || value === undefined || value === '') return 'Not set'
  if (unit === 'date' && typeof value === 'string') return formatDate(value, timezone)
  return String(value)
}

function GroupPanel({
  group,
  canEdit,
  timezone,
  onSaved,
}: {
  group: Group
  canEdit: boolean
  timezone?: string
  onSaved: (payload: PoliciesPayload) => void
}) {
  const [draft, setDraft] = useState<Draft>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [openHistory, setOpenHistory] = useState<string | null>(null)

  const changes = Object.fromEntries(
    Object.entries(draft).filter(([key, value]) => {
      const setting = group.settings.find((item) => item.key === key)
      if (!setting) return false
      return typeof setting.value === 'number' ? value !== '' && Number(value) !== setting.value : value !== setting.value
    }),
  )
  const dirty = Object.keys(changes).length > 0

  async function save() {
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      const values = Object.fromEntries(
        Object.entries(changes).map(([key, value]) => {
          const setting = group.settings.find((item) => item.key === key)
          return [key, typeof setting?.value === 'number' ? Number(value) : value]
        }),
      )
      onSaved(await apiSend<PoliciesPayload>('/api/tenant/policies', { values }, 'PATCH'))
      setDraft({})
      setSaved(true)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <LevvPanel>
      <LevvPanelHeader className="px-5 py-4"
        title={group.label}
        actions={
          canEdit ? (
            <div className="flex items-center gap-2">
              {saved && !dirty ? <span className="text-xs text-emerald-700">Saved</span> : null}
              <Button variant="primary" size="sm" disabled={!dirty || busy} onClick={save}>
                Save
              </Button>
            </div>
          ) : null
        }
      />
      {error ? (
        <div className="px-5 pb-3">
          <ErrorNote message={error} />
        </div>
      ) : null}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead className="bg-[var(--surface-sunken)]">
            <tr>
              <th className={levvUi.th}>Rule</th>
              <th className={levvUi.th}>Limit</th>
              <th className={levvUi.th}>Unit</th>
              <th className={levvUi.th}>Last changed</th>
              <th className="w-24" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {group.settings.map((setting) => {
              const current = setting.key in draft ? draft[setting.key] : setting.value
              const last = setting.history[0]
              return [
                <tr key={setting.key}>
                  <td className={`${levvUi.td} font-medium text-slate-900`}>
                    {setting.label}
                    {setting.description ? <div className="text-xs font-normal text-slate-500">{setting.description}</div> : null}
                  </td>
                  <td className={levvUi.td}>
                    {canEdit && typeof setting.value === 'number' ? (
                      <input
                        type="number"
                        min={0}
                        step={Number.isInteger(setting.value) ? 1 : 'any'}
                        aria-label={setting.label}
                        value={current as number | string}
                        onChange={(event) => setDraft((prev) => ({ ...prev, [setting.key]: event.target.value }))}
                        className={`${inputClass} !w-28 tabular-nums`}
                      />
                    ) : canEdit && typeof setting.value === 'boolean' ? (
                      <label className="inline-flex items-center gap-2 text-[13px] text-slate-700">
                        <input
                          type="checkbox"
                          aria-label={setting.label}
                          checked={Boolean(current)}
                          onChange={(event) => setDraft((prev) => ({ ...prev, [setting.key]: event.target.checked }))}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        {current ? 'On' : 'Off'}
                      </label>
                    ) : (
                      <span className="tabular-nums text-slate-900">{showValue(setting, timezone)}</span>
                    )}
                    {canEdit && !editable(setting.value) ? <div className="text-xs text-slate-400">Set up by Levv’s team</div> : null}
                  </td>
                  <td className={levvUi.td}>{setting.unit === 'on/off' ? '' : setting.unit}</td>
                  <td className={`${levvUi.td} whitespace-nowrap text-xs text-slate-500`}>
                    {last ? (
                      <>
                        {formatDateTime(last.at, timezone)}
                        <div>{last.by}</div>
                      </>
                    ) : setting.updated_at ? (
                      <>
                        {formatDate(setting.updated_at, timezone)}
                        <div>Set up</div>
                      </>
                    ) : (
                      'Never'
                    )}
                  </td>
                  <td className="pr-4 text-right">
                    {setting.history.length ? (
                      <button
                        type="button"
                        onClick={() => setOpenHistory((key) => (key === setting.key ? null : setting.key))}
                        aria-expanded={openHistory === setting.key}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                      >
                        <History className="h-3.5 w-3.5" />
                        History
                      </button>
                    ) : null}
                  </td>
                </tr>,
                openHistory === setting.key ? (
                  <tr key={`${setting.key}-history`} className="bg-[var(--surface-sunken)]">
                    <td colSpan={5} className="px-4 py-2.5">
                      <ul className="space-y-1">
                        {setting.history.map((entry) => (
                          <li key={entry.id} className="flex gap-4 text-xs text-slate-600">
                            <span className="w-40 shrink-0 tabular-nums">{formatDateTime(entry.at, timezone)}</span>
                            <span className="flex-1">{entry.summary}</span>
                            <span>{entry.by}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                ) : null,
              ]
            })}
          </tbody>
        </table>
      </div>
    </LevvPanel>
  )
}

export default function PoliciesPage() {
  const viewer = useViewer()
  const { config } = useTenant()
  const timezone = config?.tenant.timezone
  const [data, setData] = useState<PoliciesPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const canEdit = Boolean(viewer?.is_admin)

  useEffect(() => {
    apiGet<PoliciesPayload>('/api/tenant/policies')
      .then(setData)
      .catch((err: Error) => setError(err.message))
  }, [])

  return (
    <LevvPage>
      <div className="space-y-6">
        <LevvPageHeader
          title="Compliance policies"
          description="The company’s own limits, in one list. Levv ships the kinds of rule; the company sets the numbers."
        />
        <ErrorNote message={error} />
        {!data && !error ? <Loading /> : null}
        {data ? (
          <>
            {!canEdit ? <Notice>Only an administrator can change a limit.</Notice> : null}
            {data.groups.map((group) => (
              <GroupPanel key={group.key} group={group} canEdit={canEdit} timezone={timezone} onSaved={setData} />
            ))}
            <div className="flex flex-col gap-1 rounded-xl border border-dashed border-[var(--line-strong)] px-5 py-3 text-[13px] sm:flex-row sm:items-center sm:gap-4">
              <span className="text-xs font-medium text-slate-500">Not switched on for this company</span>
              <span className="text-slate-700">
                {data.parts_off.length ? `${data.parts_off.join(' · ')}. Their rules stay hidden until the part is on.` : 'Every part that has limits is switched on.'}
              </span>
            </div>
          </>
        ) : null}
      </div>
    </LevvPage>
  )
}
