// Builds the GitHub profile banner: light and dark themes, each animated and static.
// Run: node generate.mjs  (writes the four SVGs into assets/)
// Pure SVG + SMIL, no scripts, fonts or images, so it renders inside an <img> on GitHub.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// ---- Content: edit these, then re-run ----
const GREETING = 'Hello, I am'
const NAME = 'Phorn Sotheara'
const ROLES = ['Computer Science student', 'Full-stack developer', 'AI engineer', 'Data analytics enthusiast']
const STATIC_TAGLINE = 'Computer Science student · Full-stack & AI engineering'
const STATUS = ['Open to opportunities', 'Based in Phnom Penh']

// ---- Palette (matches the portfolio's tokens) ----
const THEMES = {
  light: {
    bgFrom: '#fff7fb', bgMid: '#ffffff', bgTo: '#ebe4fb',
    glowPink: '#fbd3e6', glowLavender: '#ddd0fb', border: '#e7dff2',
    ink: '#283447', muted: '#475569', accent: '#be185d',
    nameFrom: '#be3a78', nameTo: '#6d28d9',
    pink: '#ec4899', violet: '#8b5cf6',
    pill: '#ffffff', pillOpacity: 0.8, shimmerOpacity: 0.65,
  },
  dark: {
    bgFrom: '#191724', bgMid: '#101827', bgTo: '#1e1a33',
    glowPink: '#3a2140', glowLavender: '#2d2452', border: '#2c3850',
    ink: '#edf2fa', muted: '#c0ccdd', accent: '#f9a8d4',
    nameFrom: '#f49ac4', nameTo: '#c4b5fd',
    pink: '#f9a8d4', violet: '#c4b5fd',
    pill: '#202c40', pillOpacity: 0.9, shimmerOpacity: 0.45,
  },
}

// ---- Layout ----
const W = 1000
const H = 250
const LEFT = 64
const SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"
const ROLE_SIZE = 22
const ROLE_Y = 190
// textLength pins every glyph to this advance, so the typing clip and caret line up in any monospace font.
const CHAR_W = ROLE_SIZE * 0.6
const ROLE_X = LEFT + CHAR_W * 2
const RING = { x: 850, y: 158, outer: 78, inner: 50 }

// ---- Typing timing (seconds) ----
const TYPE = 0.09
const ERASE = 0.04
const HOLD = 1.8
const GAP = 0.45

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const num = (n) => +n.toFixed(2)

// One shared loop: each role types, holds, erases, then hands over to the next.
// Returns per-role [time, width] steps and the total loop length.
function typingTimeline() {
  let t = GAP
  const roles = ROLES.map((role) => {
    const n = [...role].length
    const steps = []
    for (let k = 1; k <= n; k++) steps.push([t + k * TYPE, k * CHAR_W])
    const eraseStart = t + n * TYPE + HOLD
    for (let k = 1; k <= n; k++) steps.push([eraseStart + k * ERASE, (n - k) * CHAR_W])
    t = eraseStart + n * ERASE + GAP
    return steps
  })
  return { roles, total: t }
}

// Discrete <animate> from [time, value] steps, holding `rest` before the first and after the last.
function steppedAnimate(attr, steps, total, rest) {
  const keyTimes = [0, ...steps.map(([t]) => t / total), 1].map((k) => k.toFixed(5))
  const values = [rest, ...steps.map(([, v]) => v), rest].map(num)
  return `<animate attributeName="${attr}" dur="${num(total)}s" repeatCount="indefinite" calcMode="discrete" keyTimes="${keyTimes.join(';')}" values="${values.join(';')}"/>`
}

function defs(c, animated) {
  return `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c.bgFrom}"/>
      <stop offset="0.5" stop-color="${c.bgMid}"/>
      <stop offset="1" stop-color="${c.bgTo}"/>
    </linearGradient>
    <radialGradient id="glow-pink"><stop offset="0" stop-color="${c.glowPink}"/><stop offset="1" stop-color="${c.glowPink}" stop-opacity="0"/></radialGradient>
    <radialGradient id="glow-lavender"><stop offset="0" stop-color="${c.glowLavender}"/><stop offset="1" stop-color="${c.glowLavender}" stop-opacity="0"/></radialGradient>
    <radialGradient id="core" cx="0.35" cy="0.35" r="0.75"><stop offset="0" stop-color="${c.pink}"/><stop offset="1" stop-color="${c.violet}"/></radialGradient>
    <linearGradient id="name" gradientUnits="userSpaceOnUse" x1="${LEFT}" y1="0" x2="${LEFT + 440}" y2="0">
      <stop offset="0" stop-color="${c.nameFrom}"/>
      <stop offset="1" stop-color="${c.nameTo}"/>
    </linearGradient>
    ${animated ? `<linearGradient id="shimmer" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="140" y2="0">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="${c.shimmerOpacity}"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
      <animateTransform attributeName="gradientTransform" type="translate" dur="7s" repeatCount="indefinite" keyTimes="0;0.55;1" values="-160 0;-160 0;${LEFT + 480} 0"/>
    </linearGradient>` : ''}
    <linearGradient id="fade-x" gradientUnits="userSpaceOnUse" x1="560" y1="0" x2="700" y2="0">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="1" stop-color="#ffffff"/>
    </linearGradient>
    <mask id="right-side" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">
      <rect width="${W}" height="${H}" fill="url(#fade-x)"/>
    </mask>
    <clipPath id="card"><rect width="${W}" height="${H}" rx="20"/></clipPath>
    <filter id="soft-glow" x="-100%" y="-100%" width="300%" height="300%">
      <feGaussianBlur stdDeviation="3" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>`
}

// Soft glows drifting slowly behind everything.
function background(c, animated) {
  const drift = (values, dur) => animated
    ? `<animateTransform attributeName="transform" type="translate" dur="${dur}s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.5;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" values="${values}"/>`
    : ''
  return `
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <ellipse cx="110" cy="20" rx="380" ry="170" fill="url(#glow-pink)">${drift('0 0;70 30;0 0', 18)}</ellipse>
    <ellipse cx="900" cy="240" rx="430" ry="200" fill="url(#glow-lavender)">${drift('0 0;-80 -25;0 0', 22)}</ellipse>`
}

// Tiny dots rising and fading on the right, each on its own offset (staggered rhythm).
function particles(c, animated) {
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const dots = Array.from({ length: 16 }, (_, i) => {
    const x = num(580 + rand() * 400)
    const y = num(50 + rand() * 180)
    const r = num(1.2 + rand() * 1.8)
    const fill = i % 2 ? c.violet : c.pink
    if (!animated) return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="0.45"/>`
    const dur = num(6 + rand() * 4)
    const begin = num(i * 0.6)
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="0">
        <animate attributeName="opacity" begin="${begin}s" dur="${dur}s" repeatCount="indefinite" keyTimes="0;0.5;1" values="0;0.8;0"/>
        <animateTransform attributeName="transform" type="translate" begin="${begin}s" dur="${dur}s" repeatCount="indefinite" values="0 0;0 -36"/>
      </circle>`
  })
  return `
    <g mask="url(#right-side)" filter="url(#soft-glow)">
      ${dots.join('\n      ')}
    </g>`
}

// Two dashed rings turning in opposite directions, with a dot orbiting each.
function orbit(c, animated) {
  const { x, y, outer, inner } = RING
  const spin = (from, to, dur) => animated
    ? `<animateTransform attributeName="transform" type="rotate" from="${from}" to="${to}" dur="${dur}s" repeatCount="indefinite"/>`
    : ''
  const circlePath = (r, sweep) => `M 0 ${-r} A ${r} ${r} 0 1 ${sweep} 0 ${r} A ${r} ${r} 0 1 ${sweep} 0 ${-r}`
  const dot = (r, size, fill, sweep, dur, still) => animated
    ? `<circle r="${size}" fill="${fill}" filter="url(#soft-glow)"><animateMotion dur="${dur}s" repeatCount="indefinite" path="${circlePath(r, sweep)}"/></circle>`
    : `<circle cx="${still[0]}" cy="${still[1]}" r="${size}" fill="${fill}" filter="url(#soft-glow)"/>`
  return `
    <g transform="translate(${x} ${y})">
      <circle r="${outer}" fill="none" stroke="${c.violet}" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="2 9" stroke-linecap="round">${spin(0, 360, 60)}</circle>
      <circle r="${inner}" fill="none" stroke="${c.pink}" stroke-opacity="0.4" stroke-width="1.5" stroke-dasharray="12 7" stroke-linecap="round">${spin(360, 0, 40)}</circle>
      <circle r="18" fill="url(#core)" filter="url(#soft-glow)">${animated ? '<animate attributeName="r" dur="4s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.5;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" values="17;21;17"/>' : ''}</circle>
      ${dot(outer, 4, c.pink, 1, 14, [num(outer * 0.71), num(-outer * 0.71)])}
      ${dot(inner, 3, c.violet, 0, 9, [num(-inner * 0.87), num(inner * 0.5)])}
    </g>`
}

// Pill in the top right: two status lines cross-fading (text swap), with a colour-shimmering dot.
function status(c, animated) {
  const pillW = 236
  const px = RING.x - pillW / 2
  // One fades fully out before the other fades in, so the two lines never overlap.
  const fade = ([keyTimes, values]) => animated
    ? `<animate attributeName="opacity" dur="9s" repeatCount="indefinite" keyTimes="${keyTimes}" values="${values}"/>`
    : ''
  const label = (text, timing, opacity) =>
    `<text x="${px + 40}" y="54" font-family="${SANS}" font-size="14" font-weight="500" fill="${c.muted}" opacity="${opacity}">${esc(text)}${fade(timing)}</text>`
  return `
    <rect x="${px}" y="32" width="${pillW}" height="34" rx="17" fill="${c.pill}" fill-opacity="${c.pillOpacity}" stroke="${c.border}"/>
    <circle cx="${px + 24}" cy="49" r="5" fill="${c.pink}">${animated ? `<animate attributeName="fill" dur="4s" repeatCount="indefinite" values="${c.pink};${c.violet};${c.pink}"/>` : ''}</circle>
    ${label(STATUS[0], ['0;0.44;0.47;0.97;1', '1;1;0;0;1'], 1)}
    ${animated ? label(STATUS[1], ['0;0.47;0.5;0.94;0.97;1', '0;0;1;1;0;0'], 0) : ''}`
}

function heading(c, animated) {
  const nameAttrs = `x="${LEFT}" y="140" font-family="${SANS}" font-size="56" font-weight="700" letter-spacing="-1"`
  return `
    <text x="${LEFT}" y="82" font-family="${SANS}" font-size="20" font-weight="500" fill="${c.muted}">${esc(GREETING)}</text>
    <text ${nameAttrs} fill="url(#name)">${esc(NAME)}</text>
    ${animated ? `<text ${nameAttrs} fill="url(#shimmer)" aria-hidden="true">${esc(NAME)}</text>` : ''}`
}

// Roles typed in and erased one after another: each role is revealed by a clip rect whose width
// steps one character at a time, and the caret follows the same steps.
function roles(c, animated) {
  const prompt = `<text x="${LEFT}" y="${ROLE_Y}" font-family="${MONO}" font-size="${ROLE_SIZE}" font-weight="600" fill="${c.accent}">&gt;</text>`
  if (!animated) {
    return `
    ${prompt}
    <text x="${ROLE_X}" y="${ROLE_Y}" font-family="${SANS}" font-size="19" font-weight="500" fill="${c.ink}">${esc(STATIC_TAGLINE)}</text>`
  }
  const { roles: timelines, total } = typingTimeline()
  const clips = ROLES.map((_, i) => `
    <clipPath id="type-${i}">
      <rect x="${num(ROLE_X)}" y="${ROLE_Y - ROLE_SIZE}" width="0" height="${ROLE_SIZE + 10}">
        ${steppedAnimate('width', timelines[i], total, 0)}
      </rect>
    </clipPath>`).join('')
  const texts = ROLES.map((role, i) =>
    `<text x="${num(ROLE_X)}" y="${ROLE_Y}" font-family="${MONO}" font-size="${ROLE_SIZE}" fill="${c.ink}" textLength="${num([...role].length * CHAR_W)}" lengthAdjust="spacing" clip-path="url(#type-${i})">${esc(role)}</text>`).join('\n    ')
  const caretSteps = timelines.flat().map(([t, w]) => [t, ROLE_X + w + 1])
  return `
    ${clips}
    ${prompt}
    ${texts}
    <rect x="${num(ROLE_X + 1)}" y="${ROLE_Y - ROLE_SIZE * 0.82}" width="2.5" height="${ROLE_SIZE * 1.05}" rx="1.25" fill="${c.accent}">
      ${steppedAnimate('x', caretSteps, total, ROLE_X + 1)}
      <set id="blink" attributeName="opacity" to="0" begin="0.55s;blink.end+0.55s" dur="0.55s"/>
    </rect>`
}

function banner(theme, animated) {
  const c = THEMES[theme]
  const description = `${GREETING} ${NAME}. ${ROLES.join(', ')}. ${STATUS.join('. ')}.`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
  <title id="title">${esc(`${NAME} – GitHub profile banner`)}</title>
  <desc id="desc">${esc(description)}</desc>${defs(c, animated)}
  <g clip-path="url(#card)">${background(c, animated)}${particles(c, animated)}${orbit(c, animated)}${status(c, animated)}${heading(c, animated)}${roles(c, animated)}
  </g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="19.5" fill="none" stroke="${c.border}"/>
</svg>
`
}

const outDir = join(dirname(fileURLToPath(import.meta.url)), 'assets')
for (const theme of Object.keys(THEMES)) {
  writeFileSync(join(outDir, `banner-${theme}.svg`), banner(theme, true))
  writeFileSync(join(outDir, `banner-${theme}-static.svg`), banner(theme, false))
}
console.log('Wrote banner-{light,dark}{,-static}.svg to', outDir)
