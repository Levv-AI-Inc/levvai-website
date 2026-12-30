'use client'

import { useState } from 'react'

import { apiSend } from '@tenancy/api'
import { Button, ToneBadge } from '@tenancy/ui'

import { ReasonDialog, useCompanyName } from './kit'
import type { SupplierShift } from './types'

/** Where one of the agency's own shifts stands. The API sends the state;
 *  coming or past is read from the shift's times. */
export function shiftStatus(shift: SupplierShift, now = Date.now()) {
  const started = new Date(shift.starts_at).getTime() <= now
  const ended = new Date(shift.ends_at).getTime() <= now
  if (shift.state === 'filled_by_you') {
    if (ended) return { label: 'Ended', tone: 'slate', coming: false }
    if (started) return { label: 'On now', tone: 'blue', coming: true }
    return { label: 'Booked', tone: 'emerald', coming: true }
  }
  if (shift.state === 'open') return { label: 'Open', tone: 'amber', coming: !ended }
  // Shifts this agency filled that have moved on (worked, invoiced, paid).
  return { label: ended ? 'Worked' : 'Covered', tone: 'slate', coming: !ended }
}

export function canTakeOff(shift: SupplierShift, now = Date.now()) {
  return shift.state === 'filled_by_you' && new Date(shift.ends_at).getTime() > now
}

export function ShiftStatusBadge({ shift }: { shift: SupplierShift }) {
  const status = shiftStatus(shift)
  return <ToneBadge tone={status.tone}>{status.label}</ToneBadge>
}

/** SHF-24. The agency takes its person off; the shift goes back out at once. */
export function TakeOffButton({
  shift,
  label = 'Take off',
  size = 'sm',
  onDone,
}: {
  shift: SupplierShift
  label?: string
  size?: 'sm' | 'md'
  onDone: (shift: SupplierShift) => void
}) {
  const [open, setOpen] = useState(false)
  const company = useCompanyName()
  const who = shift.worker?.name || 'this person'
  return (
    <>
      <Button variant="danger" size={size} onClick={() => setOpen(true)}>
        {label}
      </Button>
      {open ? (
        <ReasonDialog
          title={`Take ${who} off this shift?`}
          description={`${shift.site.name}, ${shift.day_label} · ${shift.time_label}. The shift goes back to ${company} at once and is sent out again.`}
          confirmLabel="Take off"
          onCancel={() => setOpen(false)}
          onSubmit={async (reason) => {
            const next = await apiSend<SupplierShift>(`/api/supplier/shifts/${shift.id}/drop`, { reason })
            setOpen(false)
            onDone(next)
          }}
        />
      ) : null}
    </>
  )
}
