const RESERVED_SUBDOMAINS = new Set(['www', 'api'])
const DEFAULT_BASE_DOMAIN = 'levvai.com'

export function normalizeHost(value?: string | null) {
  return (value ?? '')
    .toLowerCase()
    .replace(/\.$/, '')
    .split(':')[0]
}

export function isTenantHost(
  host: string,
  baseDomain = process.env.NEXT_PUBLIC_BASE_DOMAIN ?? DEFAULT_BASE_DOMAIN
) {
  const normalizedHost = normalizeHost(host)
  const normalizedBaseDomain = normalizeHost(baseDomain)

  if (
    !normalizedHost ||
    normalizedHost === 'localhost' ||
    normalizedHost === '127.0.0.1'
  ) {
    return false
  }
  // Local development: <tenant>.localhost stands for <tenant>.levvai.com.
  if (normalizedHost.endsWith('.localhost')) {
    const subdomain = normalizedHost.slice(0, -'.localhost'.length)
    return Boolean(subdomain && !RESERVED_SUBDOMAINS.has(subdomain))
  }
  if (!normalizedBaseDomain) return false
  if (normalizedHost.endsWith('.run.app')) return false
  if (normalizedHost === normalizedBaseDomain) return false
  if (!normalizedHost.endsWith(`.${normalizedBaseDomain}`)) return false

  const subdomain = normalizedHost.slice(
    0,
    -(`.${normalizedBaseDomain}`.length)
  )
  return Boolean(subdomain && !RESERVED_SUBDOMAINS.has(subdomain))
}

/** The tenant's subdomain, from <tenant>.<base domain> or <tenant>.localhost. */
export function tenantSubdomain(
  host: string,
  baseDomain = process.env.NEXT_PUBLIC_BASE_DOMAIN ?? DEFAULT_BASE_DOMAIN
) {
  const normalizedHost = normalizeHost(host)
  if (!isTenantHost(normalizedHost, baseDomain)) return null
  const suffix = normalizedHost.endsWith('.localhost') ? '.localhost' : `.${normalizeHost(baseDomain)}`
  return normalizedHost.slice(0, -suffix.length).split('.')[0] || null
}
