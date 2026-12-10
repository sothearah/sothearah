// Builds the tech-stack card (light and dark) from the logos in assets/icons.
// Run: node scripts/stack.mjs
// Each logo is inlined as a nested <svg>, so the card is one self-contained image for GitHub's <img>.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { THEMES, SANS, ASSETS, esc } from './theme.mjs'

// ---- Content: edit groups, labels or order, then re-run. `icon` is a file name in assets/icons ----
const GROUPS = [
  { title: 'Languages', items: [['python', 'Python'], ['java', 'Java'], ['javascript', 'JavaScript'], ['html', 'HTML'], ['css', 'CSS']] },
  { title: 'AI & data', items: [['ollama', 'Ollama'], ['rag', 'RAG'], ['postgresql', 'PostgreSQL'], ['power-bi', 'Power BI'], ['excel', 'Excel']] },
  { title: 'Frontend', items: [['react', 'React'], ['nextjs', 'Next.js'], ['tailwind', 'Tailwind CSS']] },
  { title: 'Tools', items: [['git', 'Git'], ['docker', 'Docker']] },
]

// ---- Layout: groups fill a two-column grid ----
const W = 1000
const PAD = 40
const COL_W = (W - PAD * 2) / 2
const TILE = 64
const STEP = 92
const TITLE_H = 34
const ROW_H = TITLE_H + TILE + 40
const ROWS = Math.ceil(GROUPS.length / 2)
const H = PAD * 2 + ROWS * ROW_H - 16

// Inline a logo file as a nested <svg>, prefixing its ids so logos can't clash with each other.
function logo(icon, x, y, size) {
  const source = readFileSync(join(ASSETS, 'icons', `${icon}.svg`), 'utf8')
  const [, attrs, inner] = source.match(/<svg([^>]*)>([\s\S]*)<\/svg>/)
  const viewBox = attrs.match(/viewBox="([^"]+)"/)[1]
  const body = inner
    .replace(/id="([^"]+)"/g, `id="${icon}-$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${icon}-$1)`)
    .replace(/href="#([^"]+)"/g, `href="#${icon}-$1"`)
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet">${body}</svg>`
}

function tile(c, [icon, label], x, y) {
  const cx = x + TILE / 2
  return `
    <rect x="${x}" y="${y}" width="${TILE}" height="${TILE}" rx="16" fill="${c.tile}" stroke="${c.tileBorder}"/>
    ${logo(icon, x + 14, y + 14, TILE - 28)}
    <text x="${cx}" y="${y + TILE + 22}" text-anchor="middle" font-family="${SANS}" font-size="13" font-weight="500" fill="${c.ink}">${esc(label)}</text>`
}

function group(c, { title, items }, index) {
  const x = PAD + (index % 2) * COL_W
  const y = PAD + Math.floor(index / 2) * ROW_H
  // Tiles sit STEP apart, leaving room for labels wider than the tile.
  const tiles = items.map((item, i) => tile(c, item, x + i * STEP, y + TITLE_H))
  return `
    <text x="${x}" y="${y + 14}" font-family="${SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="${c.accent}">${esc(title.toUpperCase())}</text>${tiles.join('')}`
}

function card(theme) {
  const c = THEMES[theme]
  const names = GROUPS.flatMap((g) => g.items.map(([, label]) => label)).join(', ')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
  <title id="title">Tech stack</title>
  <desc id="desc">${esc(names)}</desc>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c.bgFrom}"/>
      <stop offset="0.5" stop-color="${c.bgMid}"/>
      <stop offset="1" stop-color="${c.bgTo}"/>
    </linearGradient>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="19.5" fill="url(#bg)" stroke="${c.border}"/>${GROUPS.map((g, i) => group(c, g, i)).join('')}
</svg>
`
}

for (const theme of Object.keys(THEMES)) writeFileSync(join(ASSETS, `stack-${theme}.svg`), card(theme))
console.log('Wrote stack-{light,dark}.svg to', ASSETS)
