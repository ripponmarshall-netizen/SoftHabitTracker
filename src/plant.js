// The plant, drawn in code. Everything here is worked out from one number,
// `g`: how grown it is, from 0 (a seedling) to 1 (fully grown), and the flowers
// that have opened on it. The same input always gives the same plant, so a
// small change each day is a small change on screen.
//
// Pure: no browser calls until `mount`. For the same flowers, `parts` lists the
// same shapes in the same order at every size, so growing only changes attributes.
//
// Units: soil level is y = 0, up is negative, the stem starts at x = 0.

import { flower as flowerOf } from './flowers.js'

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
  [0.74, 'Filling out'],
  [0.9, 'Nearly there'],
  [1, 'Fully grown'],
]
export const stageAt = (g) => STAGES.reduce((at, s, i) => (g >= s[0] - 1e-6 ? i : at), 0)

// ---------------------------------------------------------------- shapes

const HEIGHT = 330
/** How far up its final stem the plant has reached. */
const reach = (g) => 0.105 + 0.895 * Math.pow(clamp(g), 0.82)
/** A point on the finished stem, s from 0 (soil) to 1 (top). */
const stemAt = (s) => ({ x: 13 * Math.sin(s * 4.1) - 5 * s, y: -HEIGHT * s })
const stemLean = (s) => { const a = stemAt(s - 0.01); const b = stemAt(s + 0.01); return Math.atan2(b.x - a.x, a.y - b.y) * DEG }

/** The two edges of a line of points, `width(u)` apart, u from 0 to 1 along it. */
function edges(points, width) {
  const L = []
  const R = []
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)]
    const b = points[Math.min(points.length - 1, i + 1)]
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const w = width(i / (points.length - 1)) / 2
    L.push(`${n(p.x - ((b.y - a.y) / d) * w)} ${n(p.y + ((b.x - a.x) / d) * w)}`)
    R.push(`${n(p.x + ((b.y - a.y) / d) * w)} ${n(p.y - ((b.x - a.x) / d) * w)}`)
  })
  return [L, R]
}
/** A stroke that is thick at the bottom and thin at the tip. */
function taper(points, w0, w1) {
  const [L, R] = edges(points, (u) => w0 + (w1 - w0) * u)
  const tip = points[points.length - 1]
  return `M${L.join('L')}Q${n(tip.x)} ${n(tip.y - w1)} ${R.reverse().join('L')}Z`
}

// A leaf 100 long lying along +x, its tip bending down a little: two halves and a rib.
const LEAF_TOP = 'M0 0C16 -30 62 -38 100 8C66 -4 34 -2 0 0Z'
const LEAF_LOW = 'M0 0C34 -2 66 -4 100 8C70 34 22 30 0 0Z'
const LEAF_RIB = 'M4 0C34 -2 66 -4 92 5'
const SEED_LEAF = 'M0 0C10 -24 44 -30 58 -8C62 12 26 18 0 0Z'
const SEED_RIB = 'M4 -1C22 -8 38 -11 50 -7'
const BUD = 'M0 2C-11 -4 -11 -20 0 -31C11 -20 11 -4 0 2Z'
const SEPAL = 'M0 4C-12 1 -13 -10 -8 -17C-5 -11 -3 -10 0 -16C3 -10 5 -11 8 -17C13 -10 12 1 0 4Z'

// Leaves up the main stem: where, which side, how long, how far they open.
const LEAVES = Array.from({ length: 13 }, (_, i) => {
  const s = 0.17 + i * 0.062
  return { s, side: i % 2 ? 1 : -1, size: (i < 2 ? 0.62 + i * 0.12 : 0.95 - Math.abs(i - 4) * 0.052) * (1 + 0.06 * Math.sin(i * 7)), open: 62 - i * 2.2 + 7 * Math.sin(i * 5), tone: i % 3 }
})
const BRANCHES = [
  { s: 0.38, side: 1, len: 122, start: 0.42 },
  { s: 0.41, side: -1, len: 136, start: 0.48 },
  { s: 0.64, side: 1, len: 98, start: 0.56 },
  { s: 0.7, side: -1, len: 84, start: 0.62 },
]
const branchAt = (b, u) => {
  const from = stemAt(b.s)
  return { x: from.x + b.side * b.len * (0.86 * u - 0.2 * u * u), y: from.y - b.len * (0.3 * u + 0.52 * u * u) }
}
export const GRAINS = [[-22, -1], [-9, 3], [6, -3], [17, 2], [27, 0], [-31, 2], [-15, -4], [13, 4]]

// What the next flower is stays a surprise, so every bud looks the same.
const budShapes = (key) => [[`${key}b1`, 'path', { fill: '#f1c9a4', d: BUD }], [`${key}b2`, 'path', { fill: '#6f9265', d: SEPAL }]]

/**
 * Every shape, as [key, tag, attributes, children?]. Two attributes are not SVG:
 * `sway: [phase, amount, stretch]` lets the wind turn the shape about (0, 0), and
 * `still: true` says its children never change.
 *
 * `flowers` are { id, g, open }: which flower, how grown the plant was when it
 * opened (so it keeps its place), and how open it is. `bud` is the next one on
 * its way, 0 to 1.
 */
export function parts(growth, { water = 0, food = 0, flowers = [], bud = 0 } = {}) {
  const g = clamp(growth)
  const T = reach(g)
  const out = []
  const place = (x, y, r = 0, k = 1) => `translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${n(Math.max(0.001, k))})`

  out.push(['shade', 'ellipse', { fill: 'url(#p-shade)', cx: 6, cy: 97, rx: 96, ry: 13 }])
  out.push(['pot', 'path', { fill: 'url(#p-pot)', d: 'M-56 4L56 4L44 88Q42.5 98 33 98L-33 98Q-42.5 98 -44 88Z' }])
  out.push(['under', 'path', { fill: 'url(#p-under)', d: 'M-54.5 16L54.5 16L53 28Q0 37 -53 28Z' }])
  out.push(['rim', 'path', { fill: 'url(#p-rim)', d: 'M-63 -8Q-63 -13 -58 -13L58 -13Q63 -13 63 -8L61 14Q60 19 55 19L-55 19Q-60 19 -61 14Z' }])
  out.push(['lip', 'path', { fill: 'none', stroke: '#f6b596', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.7, d: 'M-58 -10.5Q0 -9 40 -10.5' }])
  out.push(['soil', 'ellipse', { fill: '#5f4435', cx: 0, cy: -10, rx: 54, ry: 8 }])
  out.push(['mound', 'path', { fill: '#7d5c48', d: 'M-52 -10C-34 -17 -14 -19.5 2 -19.5C20 -19.5 38 -16 52 -10C40 -3.5 -40 -3.5 -52 -10Z' }])
  const wet = Math.sqrt(clamp(water))
  out.push(['wet', 'path', { fill: '#523a2d', d: 'M-52 -10C-34 -17 -14 -19.5 2 -19.5C20 -19.5 38 -16 52 -10C40 -3.5 -40 -3.5 -52 -10Z', opacity: n(wet) }])
  GRAINS.forEach(([x, y], i) => out.push([`grain${i}`, 'circle', { fill: '#e6b34a', cx: x, cy: y - 12, r: n(2.2 * clamp(food * GRAINS.length - i)) }]))

  const plant = []
  const leaf = (key, x, y, r, k, flip, tone, sway) => {
    const s = Math.max(0.001, k)
    plant.push([key, 'g', { transform: `translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${n(s)} ${n(flip ? -s : s)})` }, [
      [`${key}s`, 'g', { sway: [sway, 2.1] }, [
        [`${key}a`, 'path', { fill: `url(#p-leaf${tone})`, d: LEAF_TOP }],
        [`${key}b`, 'path', { fill: `url(#p-low${tone})`, d: LEAF_LOW }],
        [`${key}c`, 'path', { fill: 'none', stroke: '#4f7148', 'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: 0.4, d: LEAF_RIB }],
      ]],
    ]])
  }
  BRANCHES.forEach((b, i) => {
    const t = between(g, b.start, b.start + 0.36)
    const pts = Array.from({ length: 9 }, (_, k) => branchAt(b, (k / 8) * Math.max(0.02, t)))
    plant.push([`br${i}`, 'path', { fill: 'url(#p-stem)', d: taper(pts, 1 + 4.4 * t, 0.6 + 1.6 * t), opacity: t > 0.01 ? 1 : 0 }])
  })
  const pts = Array.from({ length: 25 }, (_, k) => stemAt((k / 24) * T))
  pts[0].y = -8
  plant.push(['stem', 'path', { fill: 'url(#p-stem)', d: taper(pts, 4.4 + 8.5 * g, 2.6 + 0.8 * g) }])

  // The two seed leaves it starts with. They stay, small, at the foot of the stem.
  const at = stemAt(Math.min(T * 0.93, 0.115))
  ;[-1, 1].forEach((side, i) => {
    const k = 0.66 + 0.2 * between(g, 0, 0.08) - 0.42 * between(g, 0.22, 0.5)
    plant.push([`seed${i}`, 'g', { transform: `translate(${n(at.x)} ${n(at.y)}) rotate(${side < 0 ? 180 : 0}) scale(${n(k)} ${n(k * side)}) rotate(${n(-34 + 26 * between(g, 0, 0.12))})` }, [
      [`seed${i}s`, 'g', { sway: [i * 1.4, 2.4] }, [
        [`seed${i}a`, 'path', { fill: `url(#p-leaf${i + 1})`, d: SEED_LEAF }],
        [`seed${i}b`, 'path', { fill: 'none', stroke: '#4f7148', 'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: 0.35, d: SEED_RIB }],
      ]],
    ]])
  })

  LEAVES.forEach((l, i) => {
    const age = smooth((T - l.s + 0.045) / 0.26)
    const p = stemAt(Math.min(l.s, T))
    const angle = 18 + (l.open - 18) * age // from the stem's own direction
    leaf(`lf${i}`, p.x, p.y, stemLean(l.s) - 90 + l.side * angle, l.size * age, l.side < 0, l.tone, i * 0.55)
  })
  BRANCHES.forEach((b, i) => {
    const t = between(g, b.start, b.start + 0.36)
    ;[[0.42, -1, 0.5], [0.62, 1, 0.52], [0.84, -1, 0.42], [1, 1, 0.44]].forEach(([u, side, size], k) => {
      const age = smooth((t - u + 0.06) / 0.4)
      const p = branchAt(b, Math.min(u, t))
      const q = branchAt(b, Math.min(u, t) + 0.04)
      const along = Math.atan2(q.y - p.y, q.x - p.x) * DEG
      leaf(`bl${i}${k}`, p.x, p.y, along + side * b.side * (k === 3 ? 6 : 12 + 24 * age), size * (k === 3 ? smooth(t) : age), side * b.side < 0, (i + k) % 3, 3 + i + k * 0.6)
    })
  })

  // Flowers open near the tip and keep their height as the plant grows past them.
  const spot = (i, from) => {
    const s = Math.min(T * 0.97, reach(from) * 0.93)
    const age = smooth((T - s) / 0.34)
    const side = i % 2 ? 1 : -1
    const a = stemAt(s)
    const l = 13 + 45 * age + (i % 4 > 1 ? 9 * age : 0)
    return { a, side, age, x: a.x + side * l * (0.5 + 0.36 * age), y: a.y - l * (0.86 - 0.42 * age) }
  }
  const stalk = (key, p, w) => plant.push([key, 'path', { fill: 'none', stroke: '#7f9f68', 'stroke-width': n(w), 'stroke-linecap': 'round', d: `M${n(p.a.x)} ${n(p.a.y)}Q${n(p.a.x + p.side * 5)} ${n((p.a.y + p.y) / 2 - 6)} ${n(p.x)} ${n(p.y)}` }])
  flowers.forEach((f, i) => {
    const kind = flowerOf(f.id)
    const p = spot(i, f.g)
    const open = f.open ?? 1
    const size = (0.4 + 0.3 * p.age) * (1 - 0.02 * clamp(flowers.length - 4, 0, 6))
    const [sx, sy] = kind.stalk
    stalk(`fs${i}`, p, 2 + 1.4 * p.age)
    plant.push([`fl${i}${kind.id}`, 'g', { transform: place(p.x, p.y, p.side * (kind.side ? 13 : 7), size) }, [
      [`fl${i}${kind.id}s`, 'g', { sway: [i * 0.8 + 1, 2.2] }, [
        [`fl${i}${kind.id}b`, 'g', { transform: place(0, 4, 0, 1.25), opacity: n(1 - smooth(open / 0.4)) }, budShapes(`fl${i}${kind.id}`)],
        [`fl${i}${kind.id}o`, 'g', { transform: `rotate(${n(kind.side ? 0 : -50 * (1 - open))}) scale(${n(Math.max(0.001, open))}) translate(${-sx} ${-sy})`, still: true }, kind.draw()],
      ]],
    ]])
  })
  {
    const p = spot(flowers.length, g)
    const b = bud > 0.02 ? 0.3 + 0.7 * smooth(bud) : 0
    plant.push(['nb', 'g', { transform: place(p.x, p.y + 2, p.side * 7, b * 0.62), opacity: b ? 1 : 0 }, [['nbs', 'g', { sway: [1, 2.2] }, budShapes('nb')]]])
  }
  out.push(['plant', 'g', { sway: [0, 0.55, true] }, plant])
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

// ---------------------------------------------------------------- shared colours

const GREENS = [['#93b57d', '#6f945d', '#7ea069', '#577a4c'], ['#a3c18a', '#7fa268', '#8cad76', '#65895a'], ['#84a876', '#608654', '#6e9361', '#4c7046']]
const across = (id, a, b, more = 'x1="0" y1="0" x2="100" y2="0"') => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" ${more}><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient>`
/** Gradients for the pot and leaves, as SVG text for the one shared <defs>. */
export const plantGradients = () => [
  ...GREENS.map(([a, b, c, d], i) => across(`p-leaf${i}`, a, b) + across(`p-low${i}`, c, d)),
  across('p-stem', '#92b076', '#6b8d57', 'x1="0" y1="0" x2="0" y2="-330"'),
  '<linearGradient id="p-pot" gradientUnits="userSpaceOnUse" x1="-56" y1="0" x2="56" y2="0"><stop offset="0" stop-color="#d27a56"/><stop offset="0.3" stop-color="#df8c67"/><stop offset="0.68" stop-color="#ca7050"/><stop offset="1" stop-color="#a95638"/></linearGradient>',
  '<linearGradient id="p-rim" gradientUnits="userSpaceOnUse" x1="-63" y1="0" x2="63" y2="0"><stop offset="0" stop-color="#dd8762"/><stop offset="0.3" stop-color="#ea9b77"/><stop offset="0.7" stop-color="#d67c58"/><stop offset="1" stop-color="#b86343"/></linearGradient>',
  '<linearGradient id="p-under" gradientUnits="userSpaceOnUse" x1="0" y1="17" x2="0" y2="34"><stop offset="0" stop-color="#7c3a22" stop-opacity="0.42"/><stop offset="1" stop-color="#7c3a22" stop-opacity="0"/></linearGradient>',
  '<linearGradient id="p-can" gradientUnits="userSpaceOnUse" x1="-23" y1="0" x2="23" y2="0"><stop offset="0" stop-color="#8fb0c6"/><stop offset="0.35" stop-color="#9dbdd1"/><stop offset="1" stop-color="#6f93ab"/></linearGradient>',
  '<linearGradient id="p-drop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a5cbe6"/><stop offset="1" stop-color="#5b94bd"/></linearGradient>',
  '<radialGradient id="p-shade"><stop offset="0" stop-color="#4a3018" stop-opacity="0.34"/><stop offset="0.6" stop-color="#4a3018" stop-opacity="0.16"/><stop offset="1" stop-color="#4a3018" stop-opacity="0"/></radialGradient>',
].join('')

// ---------------------------------------------------------------- as text, and on the page

const real = (k) => k !== 'sway' && k !== 'still'
const attrs = (a) => Object.entries(a).filter(([k]) => real(k)).map(([k, v]) => ` ${k}="${v}"`).join('')
/** Shapes as SVG text, for pictures that don't move. */
export const markup = (list) => list.map(([, tag, a, kids]) => (kids ? `<${tag}${attrs(a)}>${markup(kids)}</${tag}>` : `<${tag}${attrs(a)}/>`)).join('')

const NS = 'http://www.w3.org/2000/svg'

/**
 * Builds shapes inside an SVG group and keeps them up to date. `paint(list)`
 * creates what is missing and then only touches attributes that changed.
 * `wind(seconds, strength, perk)` turns whatever has a `sway`; `perk` stands the plant up taller.
 */
export function mount(root) {
  let made = new Map()
  let blown = []
  const walk = (list, parent) => {
    for (const [key, tag, a, kids] of list) {
      let m = made.get(key)
      const fresh = !m
      if (fresh) {
        m = { el: document.createElementNS(NS, tag), was: {} }
        made.set(key, m)
        parent.appendChild(m.el)
        if (a.sway) blown.push({ el: m.el, sway: a.sway })
      }
      for (const k in a) {
        if (real(k) && m.was[k] !== a[k]) {
          m.el.setAttribute(k, a[k])
          m.was[k] = a[k]
        }
      }
      // Flowers reuse one drawing, so their shapes are not tracked by key.
      if (kids && a.still) { if (fresh) m.el.innerHTML = markup(kids) } else if (kids) walk(kids, m.el)
    }
  }
  return {
    paint: (list) => walk(list, root),
    clear() { root.replaceChildren(); made = new Map(); blown = [] },
    wind(t, strength = 1, perk = 0) {
      for (const { el, sway: [phase, amount, stretch] } of blown) {
        const turn = amount * strength * (0.62 * Math.sin(t * 1.15 - phase) + 0.38 * Math.sin(t * 1.9 - phase * 1.7 + 1))
        el.setAttribute('transform', stretch && perk ? `rotate(${turn.toFixed(2)}) scale(${(1 - perk * 0.5).toFixed(4)} ${(1 + perk).toFixed(4)})` : `rotate(${turn.toFixed(2)})`)
      }
    },
  }
}
