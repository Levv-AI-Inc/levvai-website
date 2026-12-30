import type { Skin } from '@tenancy/skin'

// Community Living Toronto's skin (SPL-14, CMP-15). Faraz, 24 Dec: navy and
// blue for CLT's own people, green for an agency partner, terracotta for a
// worker. The CLT tile and its colour are stand-ins until CLT sends its logo;
// they come from the backend (TenantProfile.short_mark, primary_color).
// The words ("Agency partner", "Scheduling") are not here: they come from the
// tenant's terms in tenants/clt/tenant.toml on the backend.
const skin: Skin = {
  key: 'clt',
  poweredBy: true,
  sides: {
    company: {
      rail: '#0b1736',
      railRaised: 'rgb(255 255 255 / 0.08)',
      railLine: 'rgb(255 255 255 / 0.09)',
      accent: '#3b5bdb',
      accentHover: '#2f4ac0',
      accentSoft: '#eef2ff',
      label: '',
    },
    supplier: {
      rail: '#0e3b2c',
      railRaised: 'rgb(255 255 255 / 0.08)',
      railLine: 'rgb(255 255 255 / 0.1)',
      accent: '#1f8a52',
      accentHover: '#18703f',
      accentSoft: '#ecfdf3',
      label: 'Agency portal',
    },
    worker: {
      rail: '#6b2e1f',
      railRaised: 'rgb(255 255 255 / 0.09)',
      railLine: 'rgb(255 255 255 / 0.1)',
      accent: '#c4562f',
      accentHover: '#a64624',
      accentSoft: '#fdf1ec',
      label: 'Worker portal',
    },
  },
}

export default skin
