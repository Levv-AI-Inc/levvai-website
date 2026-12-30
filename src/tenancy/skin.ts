import type { Side } from './types'

// A skin is how a tenant looks: the colours of each side of Levv (SPL-14) and
// the copy around its mark. Skins live in src/tenants/<key>/skin.ts; the
// backend's TenantProfile.skin picks one. A skin never changes behaviour.

export type SideColours = {
  rail: string
  railRaised: string
  railLine: string
  accent: string
  accentHover: string
  accentSoft: string
  // The label that says whose view this is ("Agency portal").
  label: string
}

export type Skin = {
  key: string
  sides: Record<Side, SideColours>
  poweredBy: boolean
}

export function skinStyle(skin: Skin, side: Side): Record<string, string> {
  const colours = skin.sides[side]
  return {
    '--rail': colours.rail,
    '--rail-raised': colours.railRaised,
    '--rail-line': colours.railLine,
    '--accent': colours.accent,
    '--accent-hover': colours.accentHover,
    '--accent-soft': colours.accentSoft,
  }
}

export function applySkin(skin: Skin, side: Side) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  Object.entries(skinStyle(skin, side)).forEach(([name, value]) => root.style.setProperty(name, value))
  root.dataset.side = side
  root.dataset.skin = skin.key
}
