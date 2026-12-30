'use client'

import Link from 'next/link'
import { Bell } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { apiGet, apiSend } from './api'
import { useTenant } from './TenantProvider'
import { formatDateTime } from './format'

type Note = { id: number; title: string; body: string; link: string; created_at: string; read: boolean }

/** HOME-06: what changed, newest first. Red dot only when something is unread. */
export function NotificationBell() {
  const { config } = useTenant()
  const [open, setOpen] = useState(false)
  const [notes, setNotes] = useState<Note[]>([])
  const [unread, setUnread] = useState(0)
  const ref = useRef<HTMLDivElement | null>(null)

  const load = useCallback(async () => {
    try {
      const data = await apiGet<{ unread: number; results: Note[] }>('/api/notifications')
      setNotes(data.results)
      setUnread(data.unread)
    } catch {
      /* the bell stays quiet when the tenant has no notifications */
    }
  }, [])

  useEffect(() => {
    void load()
    const timer = window.setInterval(load, 30000)
    return () => window.clearInterval(timer)
  }, [load])

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const markAll = async () => {
    await apiSend('/api/notifications/read').catch(() => null)
    setUnread(0)
    setNotes((items) => items.map((n) => ({ ...n, read: true })))
  }

  const openNote = async (note: Note) => {
    setOpen(false)
    if (!note.read) {
      await apiSend(`/api/notifications/${note.id}/read`).catch(() => null)
      void load()
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value)
          void load()
        }}
        className="levv-press relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread ? <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-rose-500 ring-2 ring-white" /> : null}
      </button>
      {open ? (
        <div className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[22rem] overflow-hidden rounded-xl border border-[var(--line)] bg-white shadow-pop">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2.5">
            <span className="text-[13px] font-semibold text-slate-900">Notifications</span>
            {unread ? (
              <button type="button" onClick={markAll} className="text-xs font-medium text-[var(--accent)] hover:underline">
                Mark all read
              </button>
            ) : null}
          </div>
          <div className="max-h-[26rem] overflow-y-auto">
            {notes.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-slate-500">Nothing new.</p>
            ) : (
              notes.map((note) => (
                <Link
                  key={note.id}
                  href={note.link || '#'}
                  onClick={() => openNote(note)}
                  className={`block border-b border-[var(--line)] px-4 py-2.5 last:border-b-0 hover:bg-slate-50 ${note.read ? '' : 'bg-[var(--accent-soft)]'}`}
                >
                  <span className="block text-[13px] font-medium text-slate-900">{note.title}</span>
                  {note.body ? <span className="mt-0.5 block text-xs text-slate-600">{note.body}</span> : null}
                  <span className="mt-0.5 block text-[11px] text-slate-400">{formatDateTime(note.created_at, config?.tenant.timezone)}</span>
                </Link>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
