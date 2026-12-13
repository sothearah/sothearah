// Builds the animated terminal card: light and dark themes, each animated and static.
// Run: node terminal.mjs  (writes four SVGs into assets/)
// Pure SVG + SMIL, no scripts, fonts or images, so it renders inside an <img> on GitHub.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// ---- Content: edit these, then re-run. Each output line is a list of [text, style] parts ----
const PROMPT = [['sotheara', 'user'], [' ~ ', 'path'], ['$ ', 'muted']]
const SESSION = [
  { cmd: 'whoami', out: [[['Phorn Sotheara', 'strong'], [' · Computer Science student at RUPP', 'text']]] },
  { cmd: 'cat focus.txt', out: [[['AI engineering · Data analytics · Full-stack development', 'text']]] },
  { cmd: 'ls projects/', out: [[['SnapPOS/', 'dir'], ['   ', 'text'], ['CamFinSight/', 'dir'], ['   ', 'text'], ['ISTEM/', 'dir']]] },
  { cmd: 'echo $STATUS', out: [[['Open to opportunities', 'strong'], [' · Phnom Penh, Cambodia', 'text']]] },
]
const TITLE = 'sotheara@github: ~'

// ---- Palette (matches the portfolio's tokens) ----
const THEMES = {
  light: {
    window: '#ffffff', bar: '#f6f1fd', border: '#e7dff2', glow: '#fbe3ef',
    text: '#475569', strong: '#283447', muted: '#64748b', title: '#526177',
    user: '#be185d', path: '#6d28d9', dir: '#6d28d9', caret: '#be185d',
    dots: ['#f9a8d4', '#d8b4fe', '#c4b5fd'],
  },
  dark: {
    window: '#111827', bar: '#1a2234', border: '#2c3850', glow: '#2a1f3d',
    text: '#c0ccdd', strong: '#edf2fa', muted: '#8394ad', title: '#adbcd0',
    user: '#f9a8d4', path: '#c4b5fd', dir: '#c4b5fd', caret: '#f9a8d4',
    dots: ['#f9a8d4', '#d8b4fe', '#a78bfa'],
  },
}

// ---- Layout: everything sits on a monospace character grid ----
const W = 1000
const FONT = 18
// textLength pins every glyph to this advance, so the grid holds in any monospace font.
const CW = FONT * 0.6
const ROW = 30
const BAR = 44
const LEFT = 32
const TOP = BAR + 28 + FONT
const ROWS = SESSION.reduce((n, s) => n + 1 + s.out.length, 0) + 1
const H = TOP + (ROWS - 1) * ROW + 26
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"
const SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
const PROMPT_COLS = PROMPT.reduce((n, [t]) => n + [...t].length, 0)

// ---- Timing (seconds) ----
const START = 0.6
const THINK = 0.45 // pause after the prompt appears, before typing
const TYPE = 0.075
const ENTER = 0.35 // pause after typing, before the output prints
const NEXT = 0.6 // pause after the output, before the next prompt
const HOLD = 4.5 // how long the finished session stays on screen
const FADE = 0.8

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const num = (n) => +n.toFixed(2)
const colX = (col) => num(LEFT + col * CW)
const rowY = (row) => TOP + row * ROW

// Works out when every prompt, keystroke and output line happens, and where each sits.
function schedule() {
  const prompts = []
  const commands = []
  const outputs = []
  const caret = []
  let t = START
  let row = 0
  for (const { cmd, out } of SESSION) {
    prompts.push({ row, at: t })
    caret.push([t, PROMPT_COLS, row])
    const steps = []
    const n = [...cmd].length
    for (let k = 1; k <= n; k++) {
      const at = t + THINK + k * TYPE
      steps.push([at, k * CW])
      caret.push([at, PROMPT_COLS + k, row])
    }
    commands.push({ row, cmd, steps })
    t += THINK + n * TYPE + ENTER
    out.forEach((parts) => outputs.push({ row: ++row, parts, at: t }))
    row += 1
    t += NEXT
  }
  prompts.push({ row, at: t })
  caret.push([t, PROMPT_COLS, row])
  return { prompts, commands, outputs, caret, total: t + HOLD + FADE }
}

// Discrete <animate> from [time, value] steps, holding `rest` before the first and after the last.
function stepped(attr, steps, total, rest) {
  const keyTimes = [0, ...steps.map(([at]) => at / total), 1].map((k) => k.toFixed(5))
  const values = [rest, ...steps.map(([, v]) => v), rest].map((v) => (typeof v === 'number' ? num(v) : v))
  return `<animate attributeName="${attr}" dur="${num(total)}s" repeatCount="indefinite" calcMode="discrete" keyTimes="${keyTimes.join(';')}" values="${values.join(';')}"/>`
}

// One run of monospace text laid on the grid, starting at `col`.
function mono(c, text, style, col, row, extra = '') {
  const weight = style === 'strong' || style === 'dir' || style === 'user' ? ' font-weight="700"' : ''
  return `<text x="${colX(col)}" y="${rowY(row)}" fill="${c[style]}"${weight} textLength="${num([...text].length * CW)}" lengthAdjust="spacing"${extra}>${esc(text)}</text>`
}

// SVG drops spaces at the edges of a <text>, so each part is trimmed and placed at its true column.
function line(c, parts, col, row) {
  return parts.map(([text, style]) => {
    const lead = text.length - text.trimStart().length
    const el = text.trim() ? mono(c, text.trim(), style, col + lead, row) : ''
    col += [...text].length
    return el
  }).join('')
}

// Shown only from `at` onward, until the loop restarts.
const appearAt = (at, total) => stepped('opacity', [[at, 1]], total, 0)

function windowChrome(c) {
  const dots = c.dots.map((fill, i) => `<circle cx="${28 + i * 20}" cy="${BAR / 2}" r="6" fill="${fill}"/>`).join('')
  return `
  <defs>
    <clipPath id="window"><rect width="${W}" height="${H}" rx="16"/></clipPath>
    <radialGradient id="glow" cx="1" cy="0" r="0.9"><stop offset="0" stop-color="${c.glow}"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient>
  </defs>
  <g clip-path="url(#window)">
    <rect width="${W}" height="${H}" fill="${c.window}"/>
    <rect width="${W}" height="${H}" fill="url(#glow)"/>
    <rect width="${W}" height="${BAR}" fill="${c.bar}"/>
    <line x1="0" y1="${BAR}" x2="${W}" y2="${BAR}" stroke="${c.border}"/>
    ${dots}
    <text x="${W / 2}" y="${BAR / 2 + 5}" text-anchor="middle" font-family="${SANS}" font-size="13" font-weight="500" fill="${c.title}">${esc(TITLE)}</text>
  </g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="15.5" fill="none" stroke="${c.border}"/>`
}

function animatedSession(c) {
  const { prompts, commands, outputs, caret, total } = schedule()
  const clips = commands.map(({ row, steps }, i) => `
    <clipPath id="cmd-${i}"><rect x="${colX(PROMPT_COLS)}" y="${rowY(row) - FONT}" width="0" height="${ROW}">${stepped('width', steps, total, 0)}</rect></clipPath>`).join('')
  const promptEls = prompts.map(({ row, at }) => `<g opacity="0">${appearAt(at, total)}${line(c, PROMPT, 0, row)}</g>`)
  const commandEls = commands.map(({ row, cmd }, i) => mono(c, cmd, 'strong', PROMPT_COLS, row, ` clip-path="url(#cmd-${i})"`))
  const outputEls = outputs.map(({ row, parts, at }) => `<g opacity="0">${appearAt(at, total)}${line(c, parts, 0, row)}</g>`)
  const caretY = caret.map(([at, , row]) => [at, rowY(row) - FONT + 2])
  const caretX = caret.map(([at, col]) => [at, colX(col) + 1])
  const fadeStart = (total - FADE) / total
  return `
  <defs>${clips}
  </defs>
  <g font-family="${MONO}" font-size="${FONT}">
    <animate attributeName="opacity" dur="${num(total)}s" repeatCount="indefinite" keyTimes="0;${fadeStart.toFixed(5)};1" values="1;1;0"/>
    ${[...promptEls, ...commandEls, ...outputEls].join('\n    ')}
    <rect x="${caretX[0][1]}" y="${caretY[0][1]}" width="${num(CW * 0.55)}" height="${FONT + 4}" rx="1.5" fill="${c.caret}" fill-opacity="0.85">
      ${stepped('x', caretX, total, caretX[0][1])}
      ${stepped('y', caretY, total, caretY[0][1])}
      <set id="blink" attributeName="opacity" to="0" begin="0.55s;blink.end+0.55s" dur="0.55s"/>
    </rect>
  </g>`
}

// Reduced-motion version: the whole session already printed, with a still caret.
function staticSession(c) {
  const { prompts, commands, outputs } = schedule()
  const last = prompts[prompts.length - 1]
  return `
  <g font-family="${MONO}" font-size="${FONT}">
    ${prompts.map(({ row }) => line(c, PROMPT, 0, row)).join('\n    ')}
    ${commands.map(({ row, cmd }) => mono(c, cmd, 'strong', PROMPT_COLS, row)).join('\n    ')}
    ${outputs.map(({ row, parts }) => line(c, parts, 0, row)).join('\n    ')}
    <rect x="${colX(PROMPT_COLS) + 1}" y="${rowY(last.row) - FONT + 2}" width="${num(CW * 0.55)}" height="${FONT + 4}" rx="1.5" fill="${c.caret}" opacity="0.85"/>
  </g>`
}

function terminal(theme, animated) {
  const c = THEMES[theme]
  const prompt = PROMPT.map(([t]) => t).join('')
  const transcript = SESSION.map(({ cmd, out }) => `${prompt}${cmd}\n${out.map((p) => p.map(([t]) => t).join('')).join('\n')}`).join('\n')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
  <title id="title">Terminal session introducing Phorn Sotheara</title>
  <desc id="desc">${esc(transcript)}</desc>${windowChrome(c)}${animated ? animatedSession(c) : staticSession(c)}
</svg>
`
}

const outDir = join(dirname(fileURLToPath(import.meta.url)), 'assets')
for (const theme of Object.keys(THEMES)) {
  writeFileSync(join(outDir, `terminal-${theme}.svg`), terminal(theme, true))
  writeFileSync(join(outDir, `terminal-${theme}-static.svg`), terminal(theme, false))
}
console.log('Wrote terminal-{light,dark}{,-static}.svg to', outDir)
