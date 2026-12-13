// Builds the GitHub streak card (total contributions, current streak, longest streak).
// Run: GITHUB_TOKEN=... node streak.mjs  (writes assets/streak-light.svg and assets/streak-dark.svg)
// A daily GitHub Action (.github/workflows/streak.yml) re-runs this so the card stays live.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const USER = process.env.STREAK_USER || 'sothearah'
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
if (!TOKEN) throw new Error('Set GITHUB_TOKEN (or GH_TOKEN) to a GitHub token.')

// Same palette as the banner (generate.mjs): pink accent, pink-to-violet gradient.
const THEMES = {
  dark: {
    bg: '#101827', border: '#2c3850', number: '#edf2fa', label: '#edf2fa', date: '#c0ccdd',
    divider: '#2c3850', ringFrom: '#f49ac4', ringTo: '#c4b5fd', fire: '#f9a8d4', accent: '#f9a8d4',
  },
  light: {
    bg: '#ffffff', border: '#e7dff2', number: '#283447', label: '#283447', date: '#475569',
    divider: '#e7dff2', ringFrom: '#be3a78', ringTo: '#6d28d9', fire: '#be185d', accent: '#be185d',
  },
}

// ---- Data ----
async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'streak-card' },
    body: JSON.stringify({ query, variables }),
  })
  const json = await res.json()
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors || json))
  return json.data
}

async function contributionDays() {
  const { user } = await gql('query($login:String!){user(login:$login){createdAt}}', { login: USER })
  const now = new Date()
  const days = new Map()
  // The API returns at most one year per query, so ask year by year.
  for (let year = new Date(user.createdAt).getUTCFullYear(); year <= now.getUTCFullYear(); year++) {
    const from = new Date(Date.UTC(year, 0, 1)).toISOString()
    const to = year === now.getUTCFullYear() ? now.toISOString() : new Date(Date.UTC(year, 11, 31, 23, 59, 59)).toISOString()
    const data = await gql(
      `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){
        contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`,
      { login: USER, from, to },
    )
    for (const w of data.user.contributionsCollection.contributionCalendar.weeks)
      for (const d of w.contributionDays) days.set(d.date, d.contributionCount)
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count }))
}

function stats(days) {
  const today = days[days.length - 1].date
  const total = days.reduce((n, d) => n + d.count, 0)
  const first = days.find((d) => d.count > 0)?.date ?? today

  let longest = { length: 0, start: today, end: today }
  let run = null
  for (const d of days) {
    if (d.count > 0) {
      run = run ? { ...run, length: run.length + 1, end: d.date } : { length: 1, start: d.date, end: d.date }
      if (run.length > longest.length) longest = run
    } else run = null
  }

  // A day with no contributions yet doesn't break the streak until it is over.
  let i = days.length - 1
  if (days[i].count === 0) i--
  let current = { length: 0, start: today, end: today }
  if (i >= 0 && days[i].count > 0) {
    const end = days[i].date
    let start = end, length = 0
    while (i >= 0 && days[i].count > 0) { start = days[i].date; length++; i-- }
    current = { length, start, end }
  }
  return { total, first, today, current, longest }
}

// ---- Drawing ----
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
function fmt(iso, thisYear, forceYear = false) {
  const [y, m, d] = iso.split('-').map(Number)
  return `${MONTHS[m - 1]} ${d}${forceYear || y !== thisYear ? `, ${y}` : ''}`
}
const range = (a, b, y) => (a === b ? fmt(a, y) : `${fmt(a, y)} - ${fmt(b, y)}`)
const n = (x) => x.toLocaleString('en-US')

// Material Design "local_fire_department" icon (Apache 2.0), 24x24.
const FIRE = 'M12 12.9l-2.13 2.09c-.56.56-.87 1.29-.87 2.07C9 18.68 10.35 20 12 20s3-1.32 3-2.94c0-.78-.31-1.52-.87-2.07L12 12.9zM16 6l-.44.55C14.38 8.02 12 7.19 12 5.3V2S4 6 4 13c0 2.92 1.56 5.47 3.89 6.86-.56-.79-.89-1.76-.89-2.8 0-2.32 1.65-4.48 3.68-5.73l.32-.2.32.2c2.03 1.25 3.68 3.41 3.68 5.73 0 1.02-.32 1.97-.86 2.76 2.37-1.4 3.86-3.98 3.86-6.88 0-2.59-.88-4.98-2.38-6.88L16 6z'

function svg(s, t) {
  const year = Number(s.today.slice(0, 4))
  const W = 495, H = 195
  const FONT = "'Segoe UI', Ubuntu, 'Helvetica Neue', Sans-Serif"
  const side = (x, value, label, sub, delay) => `
  <g style="animation-delay:${delay}s" class="fade">
    <text x="${x}" y="70" class="num">${value}</text>
    <text x="${x}" y="106" class="lbl">${label}</text>
    <text x="${x}" y="136" class="date">${sub}</text>
  </g>`
  const currentRange = s.current.length ? range(s.current.start, s.current.end, year) : fmt(s.today, year)
  const longestRange = s.longest.length ? range(s.longest.start, s.longest.end, year) : fmt(s.today, year)

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t">
  <title id="t">${n(s.total)} total contributions, current streak ${s.current.length} days, longest streak ${s.longest.length} days</title>
  <style>
    text { font-family: ${FONT}; text-anchor: middle; }
    .num { font-size: 28px; font-weight: 700; fill: ${t.number}; }
    .lbl { font-size: 14px; font-weight: 400; fill: ${t.label}; }
    .date { font-size: 12px; font-weight: 400; fill: ${t.date}; }
    .fade { opacity: 0; animation: fade .6s ease-out forwards; }
    .ring { stroke-dasharray: 252; stroke-dashoffset: 252; animation: draw 1.1s .2s ease-out forwards; }
    .fire { opacity: 0; animation: pop .5s 1.1s ease-out forwards; transform-origin: 247.5px 31px; transform-box: view-box; }
    @keyframes fade { to { opacity: 1; } }
    @keyframes draw { to { stroke-dashoffset: 0; } }
    @keyframes pop { 0% { opacity: 0; transform: scale(.4); } 70% { opacity: 1; transform: scale(1.15); } 100% { opacity: 1; transform: scale(1); } }
    @media (prefers-reduced-motion: reduce) { .fade, .fire { animation: none; opacity: 1; } .ring { animation: none; stroke-dashoffset: 0; } }
  </style>
  <defs>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.ringFrom}"/><stop offset="1" stop-color="${t.ringTo}"/></linearGradient>
    <mask id="gap"><rect width="${W}" height="${H}" fill="#fff"/><circle cx="247.5" cy="31" r="13" fill="#000"/></mask>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${t.bg}" stroke="${t.border}"/>
  <line x1="165" y1="28" x2="165" y2="170" stroke="${t.divider}" stroke-width="1"/>
  <line x1="330" y1="28" x2="330" y2="170" stroke="${t.divider}" stroke-width="1"/>
  ${side(82.5, n(s.total), 'Total Contributions', `${fmt(s.first, year, true)} - Present`, 0.3)}
  <g mask="url(#gap)">
    <circle class="ring" cx="247.5" cy="71" r="40" fill="none" stroke="url(#ring)" stroke-width="5" stroke-linecap="round" transform="rotate(-90 247.5 71)"/>
  </g>
  <g class="fire"><path d="${FIRE}" fill="${t.fire}" transform="translate(235.5 19)"/></g>
  <g style="animation-delay:.6s" class="fade">
    <text x="247.5" y="81" class="num">${s.current.length}</text>
    <text x="247.5" y="140" class="lbl" style="font-weight:700;fill:${t.accent}">Current Streak</text>
    <text x="247.5" y="164" class="date">${currentRange}</text>
  </g>
  ${side(412.5, n(s.longest.length), 'Longest Streak', longestRange, 0.9)}
</svg>
`
}

const s = stats(await contributionDays())
const out = join(dirname(fileURLToPath(import.meta.url)), 'assets')
for (const [name, theme] of Object.entries(THEMES)) writeFileSync(join(out, `streak-${name}.svg`), svg(s, theme))
console.log(`total ${s.total} since ${s.first}; current ${s.current.length} (${s.current.start}..${s.current.end}); longest ${s.longest.length} (${s.longest.start}..${s.longest.end})`)
