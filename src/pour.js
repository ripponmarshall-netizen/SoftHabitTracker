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

const SPOTS = [22, 10, 28, 4, 16, 24, -4, 12, 30, 7, 19, 0, 26, 14, 21, 9, 17, 5]
const DROP = 'M0 -4.6C2.2 -1.4 3.2 0 3.2 1.9A3.2 3.2 0 0 1 -3.2 1.9C-3.2 0 -2.2 -1.4 0 -4.6Z'
const SOIL = -14

/** When each part starts, in milliseconds. The scene moves the plant to match. */
export const TIMES = {
  big: { drops: 18, first: 760, gap: 72, fall: 430, food: 2350, end: 3300 },
  small: { drops: 6, first: 0, gap: 85, fall: 460, food: 620, end: 1500 },
}

export function pour(ms, { small = false, food = false } = {}) {
  const T = small ? TIMES.small : TIMES.big
  const list = []
  if (!small) {
    const come = over(ms / 620)
    const leave = both((ms - 2500) / 520)
    const tilt = 14 - 48 * both((ms - 430) / 380) + 44 * both((ms - 2080) / 380)
    const bob = Math.sin(ms / 170) * 0.8 * clamp((ms - 700) / 200) * (1 - leave)
    list.push(['can', 'g', { transform: `translate(${n(89 + 46 * (1 - come) + 40 * leave)} ${n(-82 - 34 * (1 - come) - 30 * leave + bob)}) rotate(${n(tilt)})`, opacity: n(clamp(ms / 220) * (1 - leave)) }, [
      ['can1', 'path', { fill: 'none', stroke: '#5f8198', 'stroke-width': 5, 'stroke-linecap': 'round', d: 'M19 -13C43 -22 46 13 22 10' }],
      ['can2', 'path', { fill: '#6b8ea6', d: 'M-19 11L-45 -19L-40 -23L-18 -5Z' }],
      ['can3', 'path', { fill: '#5f8198', d: 'M-55 -18Q-57 -20 -55 -22L-42 -33Q-40 -34 -38.5 -32.5L-35.5 -28.5Q-34.5 -27 -36 -25.5L-49 -14Q-51 -13 -52 -14.5Z' }],
      ['can4', 'path', { fill: 'url(#p-can)', d: 'M-20 -17Q-20 -20 -17 -20L17 -20Q20 -20 20 -17L23 16Q23 21 18 21L-18 21Q-23 21 -23 16Z' }],
      ['can5', 'path', { fill: '#5f8198', d: 'M-22 -20Q-22 -23.5 -18.5 -23.5L18.5 -23.5Q22 -23.5 22 -20Q22 -17 18.5 -17L-18.5 -17Q-22 -17 -22 -20Z' }],
      ['can6', 'path', { fill: 'none', stroke: '#ffffff', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.32, d: 'M-13 -10L-14.5 11' }],
    ]])
  }
  for (let i = 0; i < T.drops; i++) {
    const u = (ms - T.first - i * T.gap) / T.fall
    const land = SPOTS[small ? i * 2 : i] - (small ? 12 : 0)
    const from = small ? land : 35 + ((i * 7) % 5) - 2
    const top = small ? -165 : -76 + ((i * 3) % 4)
    const f = clamp(u)
    const y = top + (SOIL - top) * (0.3 * f + 0.7 * f * f)
    list.push([`d${i}`, 'path', { fill: 'url(#p-drop)', d: DROP, transform: `translate(${n(from + (land - from) * f)} ${n(y)}) rotate(${n((from - land) * 0.9 * (1 - f))})`, opacity: u > 0 && u < 1 ? n(clamp(u * 6)) : 0 }])
    const r = (u - 1) * 1.15
    list.push([`r${i}`, 'ellipse', { fill: 'none', stroke: '#a9c9e2', 'stroke-width': 1, cx: land, cy: SOIL + 1, rx: n(2 + 9 * out(r)), ry: n(0.6 + 2.4 * out(r)), opacity: r > 0 && r < 1 ? n(0.75 * (1 - r)) : 0 }])
  }
  if (food) {
    GRAINS.forEach(([x, y], i) => {
      const u = (ms - T.food - i * 55) / 470
      const f = clamp(u)
      const bounce = u > 1 ? Math.max(0, Math.sin((u - 1) * 7)) * 5 * Math.max(0, 1.45 - u) : 0
      const from = -118
      list.push([`f${i}`, 'circle', { fill: '#e6b34a', r: 2.4, cx: n(x * (0.45 + 0.55 * f)), cy: n(from + (y - 12 - from) * f * f - bounce), opacity: u > 0 ? n(clamp(u * 5)) : 0 }])
    })
  }
  return list
}
