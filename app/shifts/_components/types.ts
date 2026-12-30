// The JSON shapes of the shift cover API (backend: apps/shifts/serializers.py and views.py).

export type Stand = {
  key: string
  label: string
  tone: string
  text: string
  time_left: number | null
  yes?: number | null
  reminded?: boolean
}

export type Flag = { key: string; label: string }

export type WhoIsComing = {
  id: number
  name: string
  short_name: string
  type: string
  works_for: string | null
  own_staff: boolean
  how: string
  filled_at: string | null
  filled_by: string | null
}

export type ShiftSummary = {
  id: number
  number: string
  site: { id: number; name: string; code: string; address: string }
  role: { id: number; name: string }
  starts_at: string
  ends_at: string
  hours: number | null
  day_label: string
  time_label: string
  starts_in: string
  needs: string[]
  status: string
  status_label: string
  stand: Stand
  flags: Flag[]
  who_is_coming: WhoIsComing | null
  requested_by: string
  requested_at: string
  next_action: 'open' | 'see_answers' | 'remind_supplier' | null
  came_through?: string
}

export type Overnight = {
  count: number
  filled: number
  open: number
  fastest_minutes: number | null
  closed_from: string
  opened_at: string
  shift_ids: number[]
}

export type ShiftList = {
  counts: {
    needs_you: number
    waiting: number
    with_supplier: number
    at_risk: number
    filled_today: number
    open: number
  }
  needs_someone: ShiftSummary[]
  filled_today: ShiftSummary[]
  coming: ShiftSummary[]
  overnight: Overnight | null
  nova: string
  can_request: boolean
  now: string
  recent?: ShiftSummary[]
}

export type Candidate = {
  worker_id: number
  name: string
  type: string
  named: boolean
  reasons: string[]
  site_shifts: number
  site_last: string | null
  oriented_on: string | null
  declined_at: string | null
  nova: string
  hours_now?: number | null
  hours_after?: number | null
  contracted?: number | null
  over_overtime?: boolean
  over_contracted?: boolean
}

export type StaffList = {
  number: number
  label: string
  able: Candidate[]
  unable: Candidate[]
}

export type SupplierRow = {
  id: number
  name: string
  rank: number | null
  usual: boolean
  rate: number | null
  able: number
  know_site: number
  top: { name: string; shifts: number } | null
  nova: string
  open_request: boolean
}

export type WhoCanTake = {
  button: 'assign' | 'ask'
  assign_above_days: number
  lists: StaffList[]
  offer_all_count: number
  suppliers: SupplierRow[]
}

export type Offer = {
  id: number
  worker: string
  worker_id: number
  type: string
  kind: 'one' | 'all'
  sent_at: string
  answer_by: string
  answer: 'pending' | 'accepted' | 'declined' | 'expired' | 'gone' | 'withdrawn'
  answer_label: string
  answered_at: string | null
  by_phone: boolean
  hours_after: number | null
  over_overtime: boolean | null
}

export type Check = { key: string; label: string; passed: boolean; detail?: string }

export type SupplierRequest = {
  supplier: string
  status: string
  status_label: string
  sent_at: string
  sent_by: string
  reminded_at: string | null
  offered: string | null
  checks: Check[]
}

export type ActivityEntry = { id: number; at: string; action: string; summary: string; by: string }

export type ShiftDetail = ShiftSummary & {
  reason: string
  note: string
  named_worker: { id: number; name: string } | null
  cost_center: { code: string; name: string } | null
  standing_note: string
  activity: ActivityEntry[]
  time_system_sent: boolean
  can: { cancel: boolean; decide: boolean; did_not_arrive: boolean }
  rate?: number | null
  cost?: number | null
  approved_hours?: number | null
  actual_start?: string | null
  actual_end?: string | null
  offers?: Offer[]
  supplier_requests?: SupplierRequest[]
  who_can_take?: WhoCanTake
}

export type RequestOptions = {
  sites: {
    id: number
    name: string
    address: string
    needs: { id: number; name: string }[]
    goes: { open: boolean; text: string }
  }[]
  primary_site_id: number | null
  roles: { id: number; name: string }[]
  qualifications: { id: number; name: string }[]
  reasons: { key: string; label: string }[]
}
