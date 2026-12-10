// Colours and fonts shared by every generated SVG (they match the portfolio's tokens).
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const THEMES = {
  light: {
    bgFrom: '#fff7fb', bgMid: '#ffffff', bgTo: '#ebe4fb',
    glowPink: '#fbd3e6', glowLavender: '#ddd0fb', border: '#e7dff2',
    ink: '#283447', muted: '#475569', accent: '#be185d',
    nameFrom: '#be3a78', nameTo: '#6d28d9',
    pink: '#ec4899', violet: '#8b5cf6',
    pill: '#ffffff', pillOpacity: 0.8, shimmerOpacity: 0.65,
    tile: '#ffffff', tileBorder: '#e7dff2',
  },
  dark: {
    bgFrom: '#191724', bgMid: '#101827', bgTo: '#1e1a33',
    glowPink: '#3a2140', glowLavender: '#2d2452', border: '#2c3850',
    ink: '#edf2fa', muted: '#c0ccdd', accent: '#f9a8d4',
    nameFrom: '#f49ac4', nameTo: '#c4b5fd',
    pink: '#f9a8d4', violet: '#c4b5fd',
    pill: '#202c40', pillOpacity: 0.9, shimmerOpacity: 0.45,
    // Tiles stay light in dark mode so dark logos (Next.js, Ollama) remain visible.
    tile: '#f8fafc', tileBorder: '#3b4a63',
  },
}

export const SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
export const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const ASSETS = join(ROOT, 'assets')

export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export const num = (n) => +n.toFixed(2)
