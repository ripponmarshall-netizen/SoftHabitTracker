// The plant, drawn in code. Everything here is worked out from one number,
// `g`: how grown it is, from 0 (a seedling) to 1 (full bloom). The same number
// always gives the same plant, so a small change each day is a small change on
// screen, and the drawing stays sharp at any size.
//
// Pure: no browser calls until `mount`. `parts(g)` lists every shape in a fixed
// order, so growing only changes attributes and never rebuilds the drawing.
//
// Units: soil level is y = 0, up is negative, the stem starts at x = 0.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (t) => { const x = clamp(t); return x * x * (3 - 2 * x) }
const between = (g, a, b) => smooth((g - a) / (b - a))
const n = (v) => Math.round(v * 100) / 100
const DEG = 180 / Math.PI

export const STAGES = [
  [0, 'Seedling'],
  [0.14, 'Young plant'],
  [0.34, 'In leaf'],
  [0.54, 'Branching out'],
  [0.74, 'In bud'],
  [0.88, 'Flowering'],
  [1, 'Full bloom'],
]
export const stageAt = (g) => STAGES.reduce((at, s, i) => (g >= s[0] - 1e-6 ? i : at), 0)

// ---------------------------------------------------------------- shapes

const HEIGHT = 330
/** How far up its final stem the plant has reached. */
const reach = (g) => 0.105 + 0.895 * Math.pow(clamp(g), 0.82)
/** A point on the finished stem, s from 0 (soil) to 1 (top). */
const stemAt = (s) => ({ x: 13 * Math.sin(s * 4.1) - 5 * s, y: -HEIGHT * s })
const stemLean = (s) => { const a = stemAt(s - 0.01); const b = stemAt(s + 0.01); return Math.atan2(b.x - a.x, a.y - b.y) * DEG }

/** A stroke that is thick at the bottom and thin at the tip. */
function taper(points, w0, w1) {
  const L = []
  const R = []
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)]
    const b = points[Math.min(points.length - 1, i + 1)]
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const w = (w0 + (w1 - w0) * (i / (points.length - 1))) / 2
    L.push([p.x - ((b.y - a.y) / d) * w, p.y + ((b.x - a.x) / d) * w])
    R.push([p.x + ((b.y - a.y) / d) * w, p.y - ((b.x - a.x) / d) * w])
  })
  const tip = points[points.length - 1]
  return `M${L.map((p) => p.map(n).join(' ')).join('L')}Q${n(tip.x)} ${n(tip.y - w1)} ${R.reverse().map((p) => p.map(n).join(' ')).join('L')}Z`
}

// A leaf 100 long lying along +x, its tip bending down a little: two halves and a rib.
const LEAF_TOP = 'M0 0C16 -30 62 -38 100 8C66 -4 34 -2 0 0Z'
const LEAF_LOW = 'M0 0C34 -2 66 -4 100 8C70 34 22 30 0 0Z'
const LEAF_RIB = 'M4 0C34 -2 66 -4 92 5'
const SEED_LEAF = 'M0 0C10 -24 44 -30 58 -8C62 12 26 18 0 0Z'
const PETAL = 'M0 0C-20 -14 -27 -42 -13 -55C-7 -60 -3 -55 0 -53C3 -55 7 -60 13 -55C27 -42 20 -14 0 0Z'
const PETAL_IN = 'M0 0C-7 -10 -8 -24 0 -33C8 -24 7 -10 0 0Z'
const BUD = 'M0 2C-11 -4 -11 -20 0 -31C11 -20 11 -4 0 2Z'
const SEPAL = 'M0 4C-12 1 -13 -10 -8 -17C-5 -11 -3 -10 0 -16C3 -10 5 -11 8 -17C13 -10 12 1 0 4Z'

// Leaves up the main stem: where, which side, how long, how far they open.
const LEAVES = Array.from({ length: 13 }, (_, i) => {
  const s = 0.17 + i * 0.062
  return { s, side: i % 2 ? 1 : -1, size: (i < 2 ? 0.62 + i * 0.12 : 0.95 - Math.abs(i - 4) * 0.052) * (1 + 0.06 * Math.sin(i * 7)), open: 62 - i * 2.2 + 7 * Math.sin(i * 5), tone: i % 3 }
})
// Side branches, each ending in a flower.
const BRANCHES = [
  { s: 0.38, side: 1, len: 122, start: 0.42, bloom: 0.86 },
  { s: 0.41, side: -1, len: 136, start: 0.48, bloom: 0.9 },
  { s: 0.64, side: 1, len: 98, start: 0.56, bloom: 0.93 },
  { s: 0.7, side: -1, len: 74, start: 0.62, bloom: 0.955 },
]
const branchAt = (b, u) => {
  const from = stemAt(b.s)
  return { x: from.x + b.side * b.len * (0.86 * u - 0.2 * u * u), y: from.y - b.len * (0.3 * u + 0.52 * u * u) }
}

export const BLOOMS = ['coral', 'butter', 'blue', 'plum']
const GRAINS = [[-22, 0], [-9, 4], [6, -2], [17, 3], [27, 0], [-31, 3], [-15, -3], [13, 6]]

/** Every shape, as [key, tag, attributes, children?]. The order and keys never change. */
export function parts(growth, { water = 0, food = 0, bloom = 'coral' } = {}) {
  const g = clamp(growth)
  const T = reach(g)
  const colour = BLOOMS.includes(bloom) ? bloom : BLOOMS[0]
  const out = []
  const at = (x, y, r = 0, k = 1, ky = k) => `translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${n(Math.max(0.0001, k))} ${n(Math.max(0.0001, ky))})`

  // Pot
  out.push(['shade', 'ellipse', { class: 'p-shade', cx: 0, cy: 98, rx: 84, ry: 9 }])
  out.push(['pot', 'path', { class: 'p-pot', d: 'M-56 4L56 4L43 90Q42 98 34 98L-34 98Q-42 98 -43 90Z' }])
  out.push(['pot2', 'path', { class: 'p-pot-side', d: 'M22 4L56 4L43 90Q42 98 34 98L14 98Q22 60 22 4Z' }])
  out.push(['rim', 'path', { class: 'p-rim', d: 'M-63 -8Q-63 -13 -58 -13L58 -13Q63 -13 63 -8L61 14Q60 19 55 19L-55 19Q-60 19 -61 14Z' }])
  out.push(['soil', 'ellipse', { class: 'p-soil', cx: 0, cy: -10, rx: 54, ry: 8 }])
  out.push(['wet', 'ellipse', { class: 'p-wet', cx: 0, cy: -10, rx: n(54 * Math.sqrt(clamp(water))), ry: n(8 * Math.sqrt(clamp(water))) }])
  GRAINS.forEach(([x, y], i) => out.push([`grain${i}`, 'circle', { class: 'p-grain', cx: x, cy: y - 11, r: n(2.3 * clamp(food * GRAINS.length - i)) }]))

  const plant = []
  // Branches sit behind the stem
  BRANCHES.forEach((b, i) => {
    const t = between(g, b.start, b.start + 0.36)
    const pts = Array.from({ length: 9 }, (_, k) => branchAt(b, (k / 8) * Math.max(0.02, t)))
    plant.push([`br${i}`, 'path', { class: 'p-stem', d: taper(pts, 1 + 4.4 * t, 0.6 + 1.6 * t), opacity: t > 0.01 ? 1 : 0 }])
  })
  const pts = Array.from({ length: 25 }, (_, k) => stemAt((k / 24) * T))
  pts[0].y = -6
  plant.push(['stem', 'path', { class: 'p-stem', d: taper(pts, 4.2 + 8.5 * g, 2.6 + 0.8 * g) }])

  const leaf = (key, x, y, r, k, flip, tone, sway) => {
    const f = flip ? -1 : 1
    plant.push([key, 'g', { transform: `translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${n(Math.max(0.0001, k))} ${n(Math.max(0.0001, k) * f)})` }, [
      [`${key}s`, 'g', { class: `sway s${sway % 5}` }, [
        [`${key}a`, 'path', { class: `p-leaf t${tone}`, d: LEAF_TOP }],
        [`${key}b`, 'path', { class: `p-leaf-low t${tone}`, d: LEAF_LOW }],
        [`${key}c`, 'path', { class: 'p-rib', d: LEAF_RIB }],
      ]],
    ]])
  }

  // The two seed leaves it starts with. They stay, small, at the foot of the stem.
  const seedAt = stemAt(Math.min(T * 0.93, 0.115))
  const seedSize = 0.66 + 0.2 * between(g, 0, 0.08) - 0.42 * between(g, 0.22, 0.5)
  ;[-1, 1].forEach((side, i) => {
    plant.push([`seed${i}`, 'g', { transform: `translate(${n(seedAt.x)} ${n(seedAt.y)}) rotate(${n(side < 0 ? 180 : 0)}) scale(${n(seedSize)} ${n(seedSize * side)}) rotate(${n(-34 + 26 * between(g, 0, 0.12))})` }, [
      [`seed${i}s`, 'g', { class: `sway s${i}` }, [[`seed${i}a`, 'path', { class: `p-leaf t${i + 1}`, d: SEED_LEAF }]]],
    ]])
  })

  LEAVES.forEach((l, i) => {
    const age = smooth((T - l.s + 0.045) / 0.26)
    const p = stemAt(Math.min(l.s, T))
    const angle = 18 + (l.open - 18) * age // from the stem's own direction
    const r = stemLean(l.s) - 90 + l.side * angle
    leaf(`lf${i}`, p.x, p.y, r, l.size * age, l.side < 0, l.tone, i)
  })

  BRANCHES.forEach((b, i) => {
    const t = between(g, b.start, b.start + 0.36)
    ;[[0.42, -1, 0.5], [0.62, 1, 0.52], [0.84, -1, 0.4]].forEach(([u, side, size], k) => {
      const age = smooth((t - u + 0.06) / 0.4)
      const p = branchAt(b, Math.min(u, t))
      const q = branchAt(b, Math.min(u, t) + 0.04)
      const along = Math.atan2(q.y - p.y, q.x - p.x) * DEG
      leaf(`bl${i}${k}`, p.x, p.y, along + side * b.side * (12 + 24 * age), size * age, side * b.side < 0, (i + k) % 3, i + k * 2)
    })
  })

  // Buds, then flowers: one at the top, one on each branch
  const flower = (key, x, y, lean, size, budFrom, bloomFrom, bloomTo) => {
    const bud = between(g, budFrom, bloomFrom)
    const open = between(g, bloomFrom, bloomTo)
    plant.push([key, 'g', { transform: at(x, y, lean, size) }, [
      [`${key}s`, 'g', { class: 'sway s2' }, [
        [`${key}bud`, 'g', { transform: at(0, 0, 0, (0.35 + 0.75 * bud) * (bud > 0 ? 1 : 0)), opacity: n(1 - smooth((open - 0.35) / 0.3)) }, [
          [`${key}b1`, 'path', { class: `p-petal ${colour}`, d: BUD }],
          [`${key}b2`, 'path', { class: 'p-leaf t1', d: SEPAL }],
        ]],
        [`${key}open`, 'g', { transform: at(0, -10, -16 * (1 - open), open) }, [
          ...[0, 72, 144, 216, 288].map((a, k) => [`${key}p${k}`, 'g', { transform: `rotate(${a})` }, [
            [`${key}q${k}`, 'path', { class: `p-petal ${colour}`, d: PETAL }],
            [`${key}r${k}`, 'path', { class: `p-petal-in ${colour}`, d: PETAL_IN }],
          ]]),
          [`${key}c`, 'circle', { class: 'p-heart', cx: 0, cy: 0, r: 8 }],
          [`${key}d`, 'circle', { class: 'p-heart-in', cx: 0, cy: 0, r: 3.4 }],
        ]],
      ]],
    ]])
  }
  BRANCHES.forEach((b, i) => {
    const t = between(g, b.start, b.start + 0.36)
    const p = branchAt(b, t)
    flower(`fb${i}`, p.x, p.y, b.side * 20, 0.62 - i * 0.03, 0.72 + i * 0.03, b.bloom, Math.min(1, b.bloom + 0.09))
  })
  const top = stemAt(T)
  flower('ft', top.x, top.y, stemLean(T) * 0.5, 0.86, 0.7, 0.85, 0.96)

  out.push(['plant', 'g', { class: 'plant-sway' }, plant])
  return out
}

/** Where to stand: scale and position so the plant fills the frame, moving back as it grows. */
export function camera(growth, w, h, { top = 0, bottom = 0, near = 175 } = {}) {
  const g = clamp(growth)
  const tall = 112 + near + (HEIGHT + 62 - near) * Math.pow(g, 0.7)
  const wide = 280 + 50 * between(g, 0.2, 0.85)
  const k = Math.min((h - top - bottom) / tall, w / wide)
  return { x: w / 2, y: h - bottom - 104 * k, k }
}

// ---------------------------------------------------------------- as text, and on the page

const attrs = (a) => Object.entries(a).map(([k, v]) => ` ${k}="${v}"`).join('')
const text = ([, tag, a, kids]) => (kids ? `<${tag}${attrs(a)}>${kids.map(text).join('')}</${tag}>` : `<${tag}${attrs(a)}/>`)

/** The plant as SVG text, for pictures that don't move. */
export const plantMarkup = (g, opts) => parts(g, opts).map(text).join('')

const NS = 'http://www.w3.org/2000/svg'

/** Builds the plant inside an SVG group once; the returned function then moves it to any growth. */
export function mount(group) {
  const made = new Map()
  const walk = (list, parent) => {
    for (const [key, tag, a, kids] of list) {
      let m = made.get(key)
      if (!m) {
        m = { el: document.createElementNS(NS, tag), was: {} }
        made.set(key, m)
        parent.appendChild(m.el)
      }
      for (const k in a) {
        if (m.was[k] !== a[k]) {
          m.el.setAttribute(k, a[k])
          m.was[k] = a[k]
        }
      }
      if (kids) walk(kids, m.el)
    }
  }
  return (g, opts) => walk(parts(g, opts), group)
}
