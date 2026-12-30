// Shapes of the supplier's own Levv API (backend: apps/shifts/serializers.py
// `supplier_shift`, apps/workforce/serializers.py `worker_row`/`worker_detail`).

export type Check = {
  key: string
  label: string
  passed: boolean
  detail?: string
  date?: string | null
  by?: string
}

export type Site = { id: number; name: string; code: string; address: string }

export type Candidate = {
  worker_id: number
  name: string
  type: string
  named: boolean
  reasons: string[]
  site_shifts: number
  site_last: string | null
  oriented_on: string | null
  cleared_until: string | null
  week_hours: number | null
  nova?: string
}

export type SupplierShift = {
  id: number
  number: string
  role: string
  site: Site
  starts_at: string
  ends_at: string
  hours: number
  day_label: string
  time_label: string
  starts_in: string
  needs: string[]
  rate: number | null
  currency: string | null
  asked_for: string | null
  sent_at: string | null
  state: 'open' | 'filled_by_you' | 'covered'
  worker: { id: number; name: string } | null
  last_checks: Check[]
  last_offered: string | null
  able?: Candidate[]
  unable?: Candidate[]
  result?: { filled: boolean; checks: Check[] }
}

export type Qualification = {
  id: number
  name: string
  state: 'held' | 'waiting' | 'sent_back' | 'expired' | 'not_held'
  state_label: string
  valid_until: string | null
}

export type PersonRow = {
  id: number
  number: string
  name: string
  role: string
  status: string
  status_label: string
  clear_status: 'onboarding' | 'cleared' | 'not_cleared' | null
  clear_label: string | null
  cleared_until: string | null
  qualifications: Qualification[]
  shifts_worked: number
  expires_soon: boolean
  onboarding?: { done: number; total: number; stage: string; stage_label: string }
}

export type ProofRow = {
  requirement_id: number
  name: string
  kind: string
  needed_to_clear: boolean
  is_qualification: boolean
  expires: boolean
  state: Qualification['state']
  state_label: string
  valid_until: string | null
  expires_soon: boolean
  uploaded_by: string | null
  uploaded_at: string | null
  confirmed_by: string | null
  confirmed_at: string | null
  proof_id: number | null
  file_name?: string
  has_file?: boolean
}

export type TaskRow = {
  id: number
  name: string
  description: string
  kind: string
  expires: boolean
  status: 'todo' | 'done' | 'sent_back'
  sent_back_reason: string
  done_at: string | null
  supplier_checked_at: string | null
  uploaded?: { name: string; valid_until: string | null; file_name: string }[]
}

export type PersonDetail = PersonRow & {
  first_name: string
  last_name: string
  proofs: ProofRow[]
  tasks: TaskRow[]
  clear?: {
    status: string
    label: string | null
    at: string | null
    by: string
    until: string | null
    checks: Check[]
    stage: string
    stage_label: string
    note: string
    progress: { done: number; total: number }
    supplier_confirmed_at: string | null
    supplier_confirmed_by: string
  }
  result?: { passed: boolean; checks: Check[]; next?: 'final_yes' | 'cleared' }
}
