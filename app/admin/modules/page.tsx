'use client'

// CMP-16, CMP-17 (screen 23). The parts of Levv this company uses. Only
// Levv's own team may switch a part; the server says so with can_change.

import { useEffect, useState } from 'react'

import { LevvPage, LevvPageHeader, LevvPanel, LevvPanelHeader, levvUi } from '@/components/ui/levv-app'
import { apiGet, apiSend } from '@tenancy/api'
import { useTenant } from '@tenancy/TenantProvider'
import type { TenantModule } from '@tenancy/types'
import { ErrorNote, Loading, Notice } from '@tenancy/ui'

type ModulesPayload = { can_change: boolean; modules: TenantModule[] }

function Switch({ on, disabled, label, onChange }: { on: boolean; disabled: boolean; label: string; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`levv-press relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 disabled:cursor-not-allowed ${
        on ? 'bg-emerald-600' : 'bg-slate-300'
      } ${disabled ? 'opacity-70' : ''}`}
    >
      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
    </button>
  )
}

export default function ModulesPage() {
  const { config, refresh } = useTenant()
  const [data, setData] = useState<ModulesPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    apiGet<ModulesPayload>('/api/tenant/modules')
      .then(setData)
      .catch((err: Error) => setError(err.message))
  }, [])

  async function toggle(key: string, enabled: boolean) {
    setBusy(key)
    setError(null)
    try {
      setData(await apiSend<ModulesPayload>('/api/tenant/modules', { modules: { [key]: enabled } }, 'PATCH'))
      await refresh()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const companyName = config?.tenant.name || 'This company'
  const on = data?.modules.filter((module) => module.enabled) ?? []
  const off = data?.modules.filter((module) => !module.enabled) ?? []

  function section(title: string, description: string, rows: TenantModule[]) {
    return (
      <LevvPanel>
        <LevvPanelHeader className="px-5 py-4" title={title} description={description} />
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead className="bg-[var(--surface-sunken)]">
              <tr>
                <th className={levvUi.th}>Part</th>
                <th className={levvUi.th}>On or off</th>
                <th className={levvUi.th}>What it adds</th>
                <th className={levvUi.th}>What this company calls it</th>
                <th className={levvUi.th}>In Settings it adds</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {rows.map((module) => (
                <tr key={module.key}>
                  <td className={`${levvUi.td} font-medium text-slate-900`}>{module.name}</td>
                  <td className={levvUi.td}>
                    <span className="inline-flex items-center gap-2">
                      <Switch
                        on={module.enabled}
                        disabled={!data?.can_change || busy !== null}
                        label={`${module.name}: ${module.enabled ? 'on' : 'off'}`}
                        onChange={(next) => toggle(module.key, next)}
                      />
                      <span className={`text-xs font-medium ${module.enabled ? 'text-emerald-700' : 'text-slate-500'}`}>{module.enabled ? 'On' : 'Off'}</span>
                    </span>
                  </td>
                  <td className={levvUi.td}>{module.adds}</td>
                  <td className={levvUi.td}>{module.enabled ? module.label : <span className="text-slate-400">Not used</span>}</td>
                  <td className={levvUi.td}>{module.settings || <span className="text-slate-400">Nothing</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LevvPanel>
    )
  }

  return (
    <LevvPage>
      <div className="space-y-6">
        <LevvPageHeader title="Modules" description="The parts of Levv this company uses. A part that is off stays out of the menu, Home and Settings." />
        <ErrorNote message={error} />
        {!data && !error ? <Loading /> : null}
        {data ? (
          <>
            <Notice>
              One product. A company switches on the parts it needs. {companyName} uses {on.length}.
              {data.can_change ? null : ' Only Levv’s team can switch a part on or off; you can see what is used here.'}
            </Notice>
            {section('Switched on', `${on.length} ${on.length === 1 ? 'part' : 'parts'}.`, on)}
            {off.length ? section('Not switched on', 'Ready when this company wants them. Nothing is deleted when a part is switched off.', off) : null}
          </>
        ) : null}
      </div>
    </LevvPage>
  )
}
