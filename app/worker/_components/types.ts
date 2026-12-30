// The shapes of the worker portal API (backend: apps/workforce/views.py Portal*
// views, apps/shifts/serializers.py worker_offer / worker_shift,
// apps/workforce/serializers.py proof_rows / task_rows).

export type MenuKey = 'home' | 'offers' | 'shifts' | 'proofs' | 'details' | 'onboarding'

export type Site = { id: number; name: string; code: string; address: string }

export type Offer = {
  id: number
  kind: 'one' | 'all'
  shift_number: string
  site: Site
  day_label: string
  time_label: string
  starts_at: string
  hours: number
  role: string
  standing_note: string
  answer: 'pending' | 'accepted' | 'declined' | 'expired' | 'gone' | 'withdrawn'
  answer_label: string
  answer_by: string
  answered_at: string | null
  live: boolean
  covered: boolean
  booked: boolean
}

export type AnswerResult = {
  result: 'booked' | 'said_yes' | 'declined' | 'gone'
  message: string
  ask_for?: string
  offer: Offer
}

export type Shift = {
  id: number
  number: string
  site: Site
  day_label: string
  time_label: string
  starts_at: string
  ends_at: string
  hours: number
  role: string
  ask_for: string
  standing_note: string
  status: string
  status_label: string
  past: boolean
  came_through: string | null
}

export type ProofState = 'held' | 'waiting' | 'sent_back' | 'expired' | 'not_held'

export type Proof = {
  requirement_id: number
  name: string
  kind: string
  needed_to_clear: boolean
  is_qualification: boolean
  expires: boolean
  state: ProofState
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

export type UploadOption = { id: number; name: string; expires: boolean }

export type PortalWorker = {
  id: number
  number: string
  first_name: string
  name: string
  type: string
  own_staff: boolean
  works_for: string
  status: string
  clear_status: 'onboarding' | 'cleared' | 'not_cleared' | null
  clear_label: string | null
  cleared_until: string | null
  onboarding_stage: string
}

export type PortalMe = {
  worker: PortalWorker
  company: string
  menu: MenuKey[]
  offers: Offer[]
  recent_answers: Offer[]
  next_shift: Shift | null
  expiring: Proof[]
  tasks: { done: number; total: number } | null
}

export type TaskUpload = { name: string; valid_until: string | null; file_name: string }

export type OnboardingTask = {
  id: number
  name: string
  description: string
  kind: 'details' | 'document' | 'certificates' | 'agreement'
  expires: boolean
  status: 'todo' | 'done' | 'sent_back'
  sent_back_reason: string
  done_at: string | null
  supplier_checked_at: string | null
  options?: { id: number; name: string }[]
  uploaded?: TaskUpload[]
}

export type OnboardingData = {
  stage: string
  stage_label: string
  note: string
  progress: { done: number; total: number }
  tasks: OnboardingTask[]
  supplier: string
  can_send: boolean
}

export type Details = {
  number: string
  first_name: string
  last_name: string
  date_of_birth: string | null
  email: string
  mobile: string
  address: string
  emergency_contact: string
  works_for: string
  sent_to_confirm?: string[]
}

export type Note = { id: number; title: string; body: string; link: string; created_at: string; read: boolean }
