// Watering, as a pure function of time: `pour(ms)` lists every shape at that
// moment, in the same form as plant.js, so one clock drives it all and any
// moment can be drawn or tested on its own.

import { GRAINS } from './plant.js'

const clamp = (v) => Math.min(1, Math.max(0, v))
const n = (v) => Math.round(v * 100) / 100
const out = (t) => 1 - Math.pow(1 - clamp(t), 3)
const both = (t) => { const x = clamp(t); return x * x * (3 - 2 * x) }
/** Goes a little past the end, then settles. */
export const over = (t) => { const x = clamp(t) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x }

const DROP = 'M0 -4.8C1.7 -1.6 3 0 3 1.8A3 3 0 0 1 -3 1.8C-3 0 -1.7 -1.6 0 -4.8Z'
const SOIL = -10
// Where each drop lands: how far across, and how near to us, from -1 at the back to 1 at the front.
const LANDS = Array.from({ length: 26 }, (_, i) => ({ x: ((i * 47) % 71) / 71, z: ((i * 29) % 43) / 21.5 - 1 }))

/** When each part starts, in milliseconds. The scene moves the plant to match. */
export const TIMES = {
  big: { drops: 26, first: 740, gap: 50, fall: 460, food: 2350, end: 3300 },
  small: { drops: 8, first: 0, gap: 65, fall: 460, food: 620, end: 1500 },
}

export function pour(ms, { small = false, food = false } = {}) {
  const T = small ? TIMES.small : TIMES.big
  const list = []
  let tilt = 0
  let at = [0, 0]
  if (!small) {
    // It swings in, dips to take aim, pours, then lifts away.
    const come = over(ms / 640)
    const leave = both((ms - 2480) / 540)
    tilt = 16 - 6 * both(ms / 200) * (1 - both((ms - 300) / 200)) - 46 * over((ms - 400) / 520) + 46 * both((ms - 2060) / 420)
    const bob = (Math.sin(ms / 170) * 0.9 + Math.sin(ms / 61) * 0.25) * clamp((ms - 700) / 200) * (1 - leave)
    at = [92 + 52 * (1 - come) + 44 * leave, -86 - 38 * (1 - come) - 34 * leave + bob]
    const near = 1 + 0.1 * (1 - come) + 0.08 * leave // a little larger when it is closer to us
    // The far side of the opening shows more as the can tips towards the plant.
    const mouth = 5.2 + 1.6 * clamp(-tilt / 30)
    list.push(['can', 'g', { transform: `translate(${n(at[0])} ${n(at[1])}) rotate(${n(tilt)}) scale(${n(near)})`, opacity: n(clamp(ms / 200) * (1 - leave)) }, [
      ['can1', 'path', { fill: 'none', stroke: '#4c6c81', 'stroke-width': 6, 'stroke-linecap': 'round', d: 'M20 -13C47 -24 50 15 22 12' }],
      ['can1b', 'path', { fill: 'none', stroke: '#b5cfdd', 'stroke-width': 1.8, 'stroke-linecap': 'round', opacity: 0.85, d: 'M25 -15.5C42 -20 45 4 31 9.5' }],
      ['can2', 'path', { fill: 'url(#p-spout)', d: 'M-18 13L-47 -20Q-45 -25 -40 -25L-17 -4Z' }],
      ['can4', 'path', { fill: 'url(#p-can)', d: 'M-20 -20L20 -20L23.5 16C23 24 -23 24 -23.5 16Z' }],
      ['can4b', 'path', { fill: 'none', stroke: '#4c6c81', 'stroke-width': 1.1, opacity: 0.45, d: 'M-22.7 10C-18 16.6 18 16.6 22.7 10' }],
      ['can4c', 'path', { fill: '#ffffff', opacity: 0.26, d: 'M-14.5 -12C-13 -11.4 -11.6 -11 -10 -10.8L-10.8 14.6C-12.6 14.3 -14.4 13.8 -15.8 13.2Z' }],
      ['can5', 'ellipse', { fill: '#a9c6d6', cx: 0, cy: -20, rx: 20.8, ry: n(mouth + 0.9) }],
      ['can6', 'ellipse', { fill: '#3d5a6d', cx: 0, cy: -19.8, rx: 18.4, ry: n(mouth - 0.7) }],
      ['can7', 'path', { fill: '#7fb6d6', opacity: 0.85, d: `M-18 -19.4A18.4 ${n(mouth - 0.7)} 0 0 0 18 -19.4Q0 ${n(-20.6 + mouth * 0.35)} -18 -19.4Z` }],
      ['can8', 'g', { transform: 'translate(-45.5 -24.5) rotate(-41)' }, [
        ['can8a', 'path', { fill: 'url(#p-spout)', d: 'M-10.5 -1L10.5 -1L4 9L-4 9Z' }],
        ['can8b', 'ellipse', { fill: '#88a9bd', cx: 0, cy: -1.4, rx: 10.8, ry: 4 }],
        ['can8c', 'ellipse', { fill: '#c6dce7', cx: -0.4, cy: -2, rx: 9.6, ry: 3.2 }],
        ...[-6, -2, 2, 6].map((x, i) => [`can8d${i}`, 'circle', { fill: '#4c6c81', cx: x, cy: -2 + (i % 2 ? 0.7 : -0.7), r: 0.75 }]),
      ]],
    ]])
  }
  // The rose of the can, where the water leaves it.
  const a = (tilt * Math.PI) / 180
  const rose = [at[0] - 47 * Math.cos(a) + 26 * Math.sin(a), at[1] - 47 * Math.sin(a) - 26 * Math.cos(a)]
  for (let i = 0; i < T.drops; i++) {
    const { x, z } = LANDS[i]
    const u = (ms - T.first - i * T.gap) / T.fall
    const f = clamp(u)
    const near = 1 + 0.24 * z
    const landX = small ? -26 + 52 * x : -12 + 40 * x
    const landY = SOIL + 4.6 * z
    // Out of the rose in an arc: steady across, faster and faster down.
    const from = small ? [landX + 3, -168] : [rose[0] + (x - 0.5) * 9, rose[1] + 2 + z * 2]
    const px = from[0] + (landX - from[0]) * f
    const py = from[1] + (landY - from[1]) * (0.16 * f + 0.84 * f * f)
    const lean = (Math.atan2(landX - from[0], (landY - from[1]) * (0.16 + 1.68 * f)) * -180) / Math.PI
    list.push([`d${i}`, 'path', { fill: 'url(#p-drop)', d: DROP, transform: `translate(${n(px)} ${n(py)}) rotate(${n(lean)}) scale(${n(near * 0.88)} ${n(near * (0.88 + 0.3 * f))})`, opacity: u > 0 && u < 1 ? n(clamp(u * 7)) : 0 }])
    const r = (u - 1) * 1.15
    const on = r > 0 && r < 1
    list.push([`r${i}`, 'ellipse', { fill: 'none', stroke: '#bcd9ea', 'stroke-width': n(1.3 * (1 - clamp(r)) + 0.2), cx: n(landX), cy: n(landY), rx: n((2 + 9 * out(r)) * near), ry: n((0.5 + 2.1 * out(r)) * near), opacity: on ? n(0.8 * (1 - r)) : 0 }])
    // One bead jumps back up from each.
    const j = clamp(r * 1.5)
    list.push([`j${i}`, 'circle', { fill: '#a9d0e6', r: n(1.25 * near), cx: n(landX + (i % 2 ? 1 : -1) * (4 + 5 * x) * j), cy: n(landY - (10 + 8 * x) * 4 * j * (1 - j) * near), opacity: r > 0 && j < 1 ? 0.9 : 0 }])
  }
  if (food) {
    GRAINS.forEach(([x, y], i) => {
      const u = (ms - T.food - i * 55) / 470
      const f = clamp(u)
      const bounce = u > 1 ? Math.max(0, Math.sin((u - 1) * 7)) * 5 * Math.max(0, 1.45 - u) : 0
      const from = -118
      list.push([`f${i}`, 'circle', { fill: 'url(#p-grain)', r: 2.6, cx: n(x * (0.45 + 0.55 * f)), cy: n(from + (y - 12 - from) * f * f - bounce), opacity: u > 0 ? n(clamp(u * 5)) : 0 }])
    })
  }
  return list
}
