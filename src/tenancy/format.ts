// Formatting for the tenant-configured pages, in the tenant's locale and time zone.

export function zone(timezone?: string) {
  return timezone || undefined
}

export function formatTime(value?: string | null, timezone?: string, locale = 'en-CA') {
  if (!value) return ''
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zone(timezone) }).format(new Date(value))
}

export function formatDate(value?: string | null, timezone?: string, locale = 'en-CA') {
  if (!value) return ''
  const date = value.length === 10 ? new Date(`${value}T12:00:00`) : new Date(value)
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric', timeZone: value.length === 10 ? undefined : zone(timezone) }).format(date)
}

export function formatDateTime(value?: string | null, timezone?: string, locale = 'en-CA') {
  if (!value) return ''
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: zone(timezone),
  }).format(new Date(value))
}

export function formatMoney(value?: number | null, currency = 'CAD', locale = 'en-CA') {
  if (value === null || value === undefined) return ''
  const symbol = currency === 'CAD' ? 'CA$' : ''
  const number = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
  return symbol ? `${symbol}${number}` : `${currency} ${number}`
}

export function formatHours(value?: number | null) {
  if (value === null || value === undefined) return ''
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

export function minutesLabel(minutes?: number | null) {
  if (minutes === null || minutes === undefined) return ''
  if (minutes <= 0) return 'time is up'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  return `${hours} h ${String(minutes % 60).padStart(2, '0')} min`
}
