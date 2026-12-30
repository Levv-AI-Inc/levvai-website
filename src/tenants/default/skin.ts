import type { Skin } from '@tenancy/skin'

// Levv's own look (DESIGN.md), used by every tenant without a skin of its own.
const skin: Skin = {
  key: 'default',
  poweredBy: false,
  sides: {
    company: {
      rail: '#0a1330',
      railRaised: 'rgb(255 255 255 / 0.07)',
      railLine: 'rgb(255 255 255 / 0.08)',
      accent: '#2658e4',
      accentHover: '#1e46c4',
      accentSoft: '#eef4ff',
      label: '',
    },
    supplier: {
      rail: '#0f3d2e',
      railRaised: 'rgb(255 255 255 / 0.08)',
      railLine: 'rgb(255 255 255 / 0.09)',
      accent: '#15803d',
      accentHover: '#166534',
      accentSoft: '#f0fdf4',
      label: 'Supplier portal',
    },
    worker: {
      rail: '#5b2a1a',
      railRaised: 'rgb(255 255 255 / 0.08)',
      railLine: 'rgb(255 255 255 / 0.09)',
      accent: '#c2410c',
      accentHover: '#9a3412',
      accentSoft: '#fff7ed',
      label: 'Worker portal',
    },
  },
}

export default skin
