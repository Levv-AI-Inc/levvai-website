'use client'

// Same-origin calls to the Django API with the session cookie and CSRF token,
// for the tenant-configured pages. Errors carry the server's plain-words reason.

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

function getCookie(name: string) {
  if (typeof document === 'undefined') return ''
  const match = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : ''
}

async function parse<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail =
      (payload && typeof payload === 'object' && 'detail' in payload && String((payload as { detail: unknown }).detail)) ||
      (response.status === 403 ? 'You do not have access to this.' : 'Something went wrong. Try again.')
    throw new ApiError(detail, response.status)
  }
  return payload as T
}

export async function apiGet<T>(path: string, params?: Record<string, string | number | undefined | null>): Promise<T> {
  const query = params
    ? Object.entries(params)
        .filter(([, value]) => value !== undefined && value !== null && value !== '')
        .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
        .join('&')
    : ''
  const response = await fetch(query ? `${path}?${query}` : path, {
    credentials: 'include',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
  return parse<T>(response)
}

export async function apiSend<T>(path: string, body?: unknown, method: 'POST' | 'PATCH' | 'DELETE' = 'POST'): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const csrf = getCookie('csrftoken')
  if (csrf) headers['X-CSRFToken'] = csrf
  let payload: BodyInit | undefined
  if (body instanceof FormData) {
    payload = body
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const response = await fetch(path, { method, credentials: 'include', headers, body: payload })
  return parse<T>(response)
}
