// Thirty flowers, drawn in code. Each `draw()` returns shapes as
// [key, tag, attributes, children?] around (0, 0), about 50 units from the
// middle to the edge, so the same drawing works on the plant and as a badge.
//
// Colour comes from shared gradients (see `gradients`), which run from the
// middle of the flower outwards. They look the same however a petal is turned.

const r2 = (v) => Math.round(v * 100) / 100
const range = (n) => Array.from({ length: n }, (_, i) => i)
const DEG = Math.PI / 180

// ---------------------------------------------------------------- petals

/** One petal pointing up from (0, 0): `l` long, `w` wide each side of the middle. */
export function petal(l, w, tip = 'round') {
  const p = (x, y) => `${r2(x * w)} ${r2(-y * l)}`
  const both = (left, top, right) => `M0 0${left}${top}${right}Z`
  if (tip === 'point') return both(`C${p(-0.6, 0.16)} ${p(-1.05, 0.42)} ${p(-0.86, 0.66)}`, `C${p(-0.7, 0.84)} ${p(-0.2, 0.93)} ${p(0, 1)}C${p(0.2, 0.93)} ${p(0.7, 0.84)} ${p(0.86, 0.66)}`, `C${p(1.05, 0.42)} ${p(0.6, 0.16)} 0 0`)
  if (tip === 'slim') return both(`C${p(-0.5, 0.1)} ${p(-1, 0.45)} ${p(-1, 0.8)}`, `C${p(-1, 0.94)} ${p(-0.5, 1)} ${p(0, 1)}C${p(0.5, 1)} ${p(1, 0.94)} ${p(1, 0.8)}`, `C${p(1, 0.45)} ${p(0.5, 0.1)} 0 0`)
  if (tip === 'notch') return both(`C${p(-0.6, 0.14)} ${p(-1.08, 0.48)} ${p(-0.96, 0.76)}`, `C${p(-0.88, 0.95)} ${p(-0.5, 1.03)} ${p(-0.28, 0.99)}Q${p(-0.1, 0.96)} ${p(0, 0.86)}Q${p(0.1, 0.96)} ${p(0.28, 0.99)}C${p(0.5, 1.03)} ${p(0.88, 0.95)} ${p(0.96, 0.76)}`, `C${p(1.08, 0.48)} ${p(0.6, 0.14)} 0 0`)
  if (tip === 'ruffle') return both(`C${p(-0.5, 0.14)} ${p(-1, 0.4)} ${p(-1, 0.7)}`, `Q${p(-1.08, 0.84)} ${p(-0.82, 0.88)}Q${p(-0.74, 1.02)} ${p(-0.46, 0.95)}Q${p(-0.24, 1.07)} ${p(0, 0.98)}Q${p(0.24, 1.07)} ${p(0.46, 0.95)}Q${p(0.74, 1.02)} ${p(0.82, 0.88)}Q${p(1.08, 0.84)} ${p(1, 0.7)}`, `C${p(1, 0.4)} ${p(0.5, 0.14)} 0 0`)
  if (tip === 'fringe') return both(`C${p(-0.4, 0.2)} ${p(-0.9, 0.5)} ${p(-1, 0.8)}`, `L${p(-0.78, 0.9)}L${p(-0.68, 0.84)}L${p(-0.48, 0.99)}L${p(-0.34, 0.9)}L${p(-0.12, 1.02)}L${p(0, 0.92)}L${p(0.12, 1.02)}L${p(0.34, 0.9)}L${p(0.48, 0.99)}L${p(0.68, 0.84)}L${p(0.78, 0.9)}L${p(1, 0.8)}`, `C${p(0.9, 0.5)} ${p(0.4, 0.2)} 0 0`)
  return both(`C${p(-0.55, 0.12)} ${p(-1.06, 0.42)} ${p(-1, 0.7)}`, `C${p(-0.95, 0.9)} ${p(-0.5, 1)} ${p(0, 1)}C${p(0.5, 1)} ${p(0.95, 0.9)} ${p(1, 0.7)}`, `C${p(1.06, 0.42)} ${p(0.55, 0.12)} 0 0`)
}

/** `n` petals in a circle. `line` is the thin edge that keeps petals apart. */
const ring = (key, n, l, w, tip, fill, { turn = 0, line, width = 0.9, x = 0, y = 0 } = {}) => {
  const d = petal(l, w, tip)
  return range(n).map((i) => [`${key}${i}`, 'path', { d, fill, ...(line && { stroke: line, 'stroke-width': width }), transform: `translate(${x} ${y}) rotate(${r2((360 / n) * i + turn)})` }])
}
const dot = (key, x, y, r, fill, more) => [key, 'circle', { cx: r2(x), cy: r2(y), r, fill, ...more }]
const shape = (key, d, fill, more) => [key, 'path', { d, fill, ...more }]
const stroke = (key, d, colour, width, more) => [key, 'path', { d, fill: 'none', stroke: colour, 'stroke-width': width, 'stroke-linecap': 'round', ...more }]
const group = (key, transform, kids) => [key, 'g', { transform }, kids]
/** Dots spread evenly over a disc, the way seeds sit in a flower. */
const seeds = (key, n, radius, size, fill) => range(n).map((i) => {
  const a = i * 137.508 * DEG
  const d = radius * Math.sqrt((i + 0.5) / n)
  return dot(`${key}${i}`, d * Math.cos(a), d * Math.sin(a), size, fill)
})
const stamens = (key, n, l, colour, tip, { size = 1.9, turn = 0, width = 1, y = 0 } = {}) => range(n).flatMap((i) => {
  const a = ((360 / n) * i + turn) * DEG
  const reach = l * (i % 2 ? 0.8 : 1)
  const x = reach * Math.sin(a)
  const v = y - reach * Math.cos(a)
  return [stroke(`${key}l${i}`, `M0 ${y}L${r2(x)} ${r2(v)}`, colour, width), dot(`${key}d${i}`, x, v, size, tip)]
})
const paint = (id, k = 0) => `url(#fl-${id}${k})`

// ---------------------------------------------------------------- the thirty

// tones: gradients as [middle, edge]. stalk: where the stem joins, for flowers seen from the side.
const SIDE = { tulip: [0, 36], lavender: [0, 48], bluebell: [-14, 50], paradise: [-8, 51], lotus: [0, 30] }
const F = (id, name, line, tones, draw) => {
  let made
  return { id, name, line, tones, stalk: SIDE[id] || [0, 0], side: id in SIDE, draw: () => (made ||= draw((k = 0) => paint(id, k))) }
}

export const FLOWERS = [
  F('rose', 'Rose', 'People have grown it for thousands of years.', [['#a83a4a', '#df6f78'], ['#a83a4a', '#d45f6b'], ['#8f2c3d', '#c64f5e']], (p) => [
    ...ring('a', 5, 49, 27, 'round', p(0), { line: '#b14452' }),
    ...ring('b', 5, 38, 22, 'round', p(1), { turn: 36, line: '#a23a49' }),
    ...ring('c', 4, 27, 17, 'round', p(2), { turn: 12, line: '#8f2f3f' }),
    dot('d', 0, 0, 13, '#b9475699'), stroke('e', 'M-9 2C-9 -8 8 -10 9 0C9 8 -4 9 -5 1C-5 -5 4 -5 4 0', '#7f2435', 1.6),
  ]),
  F('tulip', 'Tulip', 'It closes at night and opens again in the morning.', [['#c9443f', '#ef8a72'], ['#d9574b', '#f6a288']], (p) => [
    shape('a', 'M-13 34C-40 22 -40 -14 -27 -44C-14 -32 -5 -20 0 -6Z', p(0), { stroke: '#c04a40', 'stroke-width': 0.9 }),
    shape('b', 'M13 34C40 22 40 -14 27 -44C14 -32 5 -20 0 -6Z', p(0), { stroke: '#c04a40', 'stroke-width': 0.9 }),
    shape('c', 'M0 40C-30 34 -27 -14 0 -46C27 -14 30 34 0 40Z', p(1), { stroke: '#c8503f', 'stroke-width': 0.9 }),
    stroke('d', 'M0 32C-3 10 -2 -12 0 -34', '#d2604e', 1.2, { opacity: 0.6 }),
  ]),
  F('sunflower', 'Sunflower', 'Young ones turn to follow the sun.', [['#e39a1e', '#f7c948'], ['#d98a16', '#f1b832']], (p) => [
    ...ring('a', 16, 50, 9, 'point', p(1), { turn: 11, line: '#cf8a1c' }),
    ...ring('b', 16, 46, 8.5, 'point', p(0), { line: '#d6921f' }),
    dot('c', 0, 0, 21, '#5a3a24'), dot('d', 0, 0, 13, '#6e4a2e'), ...seeds('s', 46, 19.5, 1.25, '#a3743f'),
  ]),
  F('daisy', 'Daisy', 'Its name comes from “day’s eye”, as it opens in the morning.', [['#e7e0d2', '#ffffff']], (p) => [
    ...ring('a', 15, 48, 6.6, 'slim', p(0), { line: '#d5ccba' }), dot('c', 0, 0, 13.5, '#f0b429'), ...seeds('s', 22, 11.5, 1.2, '#d2911a'),
  ]),
  F('lavender', 'Lavender', 'Bees love it, and it keeps its scent long after it dries.', [['#8d74bd', '#8d74bd']], () => [
    stroke('a', 'M0 50L0 -34', '#7f9a68', 3),
    ...range(7).flatMap((i) => {
      const y = 28 - i * 11
      const s = 1.12 - i * 0.085
      return [
        ...[-1, 1].map((d) => shape(`p${i}${d}`, petal(15 * s, 6.4 * s), i % 2 ? '#9f87cc' : '#8a70bb', { transform: `translate(${d * 2} ${y}) rotate(${d * 62})` })),
        shape(`m${i}`, petal(13 * s, 6 * s), '#b39ddb', { transform: `translate(0 ${y})` }),
      ]
    }),
  ]),
  F('peony', 'Peony', 'A single plant can live for a hundred years.', [['#d9738f', '#f6c3cf'], ['#cf6384', '#f0a7ba'], ['#c25476', '#e88fa7']], (p) => [
    ...ring('a', 8, 50, 20, 'ruffle', p(0), { line: '#de8fa5' }), ...ring('b', 7, 40, 17, 'ruffle', p(1), { turn: 20, line: '#d57d97' }),
    ...ring('c', 6, 29, 14, 'ruffle', p(2), { turn: 8, line: '#c76a86' }), ...ring('d', 5, 17, 9, 'ruffle', '#d9738f', { turn: 30, line: '#b9567a' }), dot('e', 0, 0, 4, '#f3cf72'),
  ]),
  F('hibiscus', 'Hibiscus', 'Each bloom lasts a day or two, and another follows.', [['#8f1f2c', '#f0735c']], (p) => [
    ...ring('a', 5, 50, 27, 'ruffle', p(0), { line: '#c9483f' }),
    ...range(5).flatMap((i) => [-13, 0, 13].map((t) => stroke(`v${i}${t}`, 'M0 -12Q1 -26 0 -39', '#c23f3a', 0.9, { transform: `rotate(${i * 72 + t})`, opacity: 0.5 }))),
    dot('b', 0, 0, 9, '#7c1a27'), stroke('c', 'M0 0C6 -10 13 -18 25 -25', '#f7d9a8', 3.6),
    ...range(7).map((i) => dot(`d${i}`, 12 + i * 2.4 + (i % 2 ? 2.6 : -2.6), -16 - i * 1.7 + (i % 2 ? 3 : -3), 1.8, '#f6cf5f')), dot('e', 27, -26, 2.8, '#b9303a'),
  ]),
  F('orchid', 'Orchid', 'There are more than 25,000 kinds.', [['#b65aa0', '#eab8dc'], ['#c06aac', '#f3cfe8']], (p) => [
    ...[0, 128, 232].map((a, i) => shape(`a${i}`, petal(48, 14, 'point'), p(0), { transform: `rotate(${a})`, stroke: '#c983b8', 'stroke-width': 0.9 })),
    ...[-76, 76].map((a, i) => shape(`b${i}`, petal(49, 27), p(1), { transform: `rotate(${a})`, stroke: '#c983b8', 'stroke-width': 0.9 })),
    shape('c', 'M0 2C-13 4 -16 16 -8 20C-6 28 6 28 8 20C16 16 13 4 0 2Z', '#a23a86'), shape('d', 'M0 5C-5 7 -5 15 0 18C5 15 5 7 0 5Z', '#f2c14e'), dot('e', 0, -1, 5, '#fbeaf6'),
  ]),
  F('lily', 'Lily', 'It grows from a bulb and comes back each year.', [['#e58aa6', '#fbe3ea']], (p) => [
    ...ring('a', 3, 50, 13, 'point', p(0), { turn: 60, line: '#e3a5b8' }), ...ring('b', 3, 50, 15.5, 'point', p(0), { line: '#e3a5b8' }),
    ...range(6).map((i) => stroke(`v${i}`, 'M0 -6L0 -38', '#d97b98', 1.1, { transform: `rotate(${i * 60})`, opacity: 0.55 })),
    ...range(6).flatMap((i) => [[-3.4, -15], [3.2, -19], [-2.4, -24]].map(([x, y], k) => dot(`f${i}${k}`, x, y, 1, '#b8456b', { transform: `rotate(${i * 60})` }))),
    ...stamens('s', 6, 25, '#c8d08a', '#a4501f', { size: 2.5, turn: 30, width: 1.4 }), dot('c', 0, 0, 3.6, '#cfd68f'),
  ]),
  F('daffodil', 'Daffodil', 'One of the first flowers of spring.', [['#eec03c', '#fbe58c'], ['#d9771a', '#f6a832']], (p) => [
    ...ring('a', 3, 49, 17, 'point', p(0), { turn: 60, line: '#dfb63f' }), ...ring('b', 3, 49, 17, 'point', p(0), { line: '#dfb63f' }),
    ...ring('c', 8, 20, 9, 'ruffle', p(1), { line: '#d5781c' }), dot('d', 0, 0, 10.5, '#c9691a'), dot('e', 0, 0, 7.5, '#a9530f'), ...stamens('s', 5, 5, '#f6c545', '#fbdc7a', { size: 1.5 }),
  ]),
  F('cherry', 'Cherry blossom', 'In Japan, people gather each spring to see it.', [['#ec9ab2', '#fde6ec']], (p) => [
    ...ring('a', 5, 47, 22, 'notch', p(0), { line: '#eeb0c1' }), ...stamens('s', 12, 20, '#e07f9c', '#f3c04f', { size: 1.8 }), dot('c', 0, 0, 4.4, '#d9688a'),
  ]),
  F('poppy', 'Poppy', 'Its petals are creased like paper when they first open.', [['#7d1712', '#e8503a'], ['#8c1c15', '#f06a4d']], (p) => [
    ...ring('a', 2, 49, 36, 'ruffle', p(0), { turn: 90, line: '#bf3a2a' }), ...ring('b', 2, 48, 36, 'ruffle', p(1), { line: '#c8432f' }),
    ...stamens('s', 20, 17, '#3a2320', '#2b1a18', { size: 1.7 }), dot('c', 0, 0, 8, '#6f8455'), ...range(8).map((i) => stroke(`v${i}`, 'M0 0L0 -6', '#46583a', 1.2, { transform: `rotate(${i * 45})` })),
  ]),
  F('hydrangea', 'Hydrangea', 'The soil can turn it from pink to blue.', [['#6c8fd0', '#a9c4ee'], ['#8c86cf', '#c6bdf0']], () => [
    dot('z', 0, 0, 42, '#6f8cc7'),
    ...[...range(11).map((i) => [40 * Math.sin(i * 32.73 * DEG), -40 * Math.cos(i * 32.73 * DEG), i]), ...range(7).map((i) => [23 * Math.sin((i * 51.4 + 20) * DEG), -23 * Math.cos((i * 51.4 + 20) * DEG), i + 1]), [0, 0, 2]].flatMap(([x, y, k], i) => [
      group(`g${i}`, `translate(${r2(x * 0.92)} ${r2(y * 0.92)}) rotate(${(i * 37) % 90})`, [
        ...ring(`p${i}`, 4, 13, 7.2, 'round', ['#a9c4ee', '#93b2e6', '#bfb6ec', '#b7d0f3'][k % 4], { line: '#6f8fc9', width: 0.8 }), dot(`c${i}`, 0, 0, 1.9, '#f4efd2'),
      ]),
    ]),
  ]),
  F('marigold', 'Marigold', 'Thousands are strung into garlands for Diwali.', [['#c75d10', '#f7a52c'], ['#c2560e', '#f39222'], ['#b84c0c', '#ec7d1a']], (p) => [
    ...ring('a', 12, 48, 13, 'ruffle', p(0), { line: '#d9791b' }), ...ring('b', 11, 38, 11, 'ruffle', p(1), { turn: 15, line: '#cd6b15' }),
    ...ring('c', 9, 28, 9.5, 'ruffle', p(2), { turn: 5, line: '#bf5c10' }), ...ring('d', 7, 17, 7, 'ruffle', '#e57615', { turn: 20, line: '#b2520d' }), dot('e', 0, 0, 4.5, '#c45a0e'),
  ]),
  F('carnation', 'Carnation', 'Cut ones can last two weeks in a vase.', [['#c8506f', '#f59db0'], ['#bb4264', '#ee869e'], ['#ab3558', '#e2708c']], (p) => [
    ...ring('a', 9, 49, 18, 'fringe', p(0), { line: '#d76c86' }), ...ring('b', 8, 38, 15, 'fringe', p(1), { turn: 18, line: '#c95b78' }),
    ...ring('c', 6, 27, 13, 'fringe', p(2), { turn: 6, line: '#b84b69' }), ...ring('d', 5, 15, 8, 'fringe', '#cf5676', { turn: 24, line: '#a13a5a' }),
  ]),
  F('iris', 'Iris', 'Named after the Greek goddess of the rainbow.', [['#f2c23e', '#7b63b8'], ['#5e4a9e', '#a894dc']], (p) => [
    ...[0, 120, 240].map((a, i) => shape(`s${i}`, petal(44, 13, 'round'), p(1), { transform: `rotate(${a})`, stroke: '#6a55a8', 'stroke-width': 0.9 })),
    ...[60, 180, 300].map((a, i) => shape(`f${i}`, petal(50, 21, 'ruffle'), p(0), { transform: `rotate(${a})`, stroke: '#5f4a9f', 'stroke-width': 0.9 })),
    ...[60, 180, 300].flatMap((a, i) => [-9, 0, 9].map((t) => stroke(`v${i}${t}`, 'M0 -20L0 -36', '#e9e2fb', 0.9, { transform: `rotate(${a + t})`, opacity: 0.55 }))),
    ...[60, 180, 300].map((a, i) => stroke(`y${i}`, 'M0 -4L0 -20', '#f4c445', 4.6, { transform: `rotate(${a})` })), dot('c', 0, 0, 5, '#8f7bcb'),
  ]),
  F('dahlia', 'Dahlia', 'It is Mexico’s national flower.', [['#8e2f5e', '#d9698f'], ['#852858', '#cd5a84'], ['#782250', '#bd4b78']], (p) => [
    ...ring('a', 14, 50, 9.5, 'point', p(0), { line: '#b84c78' }), ...ring('b', 14, 41, 8.6, 'point', p(1), { turn: 13, line: '#a94270' }),
    ...ring('c', 12, 32, 7.8, 'point', p(2), { turn: 4, line: '#983964' }), ...ring('d', 9, 22, 6.4, 'point', '#a93c6b', { turn: 16, line: '#7e2a53' }), ...ring('e', 6, 12, 4.6, 'point', '#8e2f5b', { line: '#6c2147' }),
  ]),
  F('lotus', 'Lotus', 'It rises through muddy water and opens clean.', [['#e78fae', '#fcdce6'], ['#dd7a9d', '#f8c4d4']], (p) => [
    ...[-78, 78, -58, 58].map((a, i) => shape(`a${i}`, petal(52, 14, 'point'), p(1), { transform: `translate(0 24) rotate(${a})`, stroke: '#d98aa6', 'stroke-width': 0.9 })),
    ...[-36, 36].map((a, i) => shape(`b${i}`, petal(62, 16, 'point'), p(0), { transform: `translate(0 26) rotate(${a})`, stroke: '#de95ae', 'stroke-width': 0.9 })),
    ...[-16, 16].map((a, i) => shape(`c${i}`, petal(68, 16, 'point'), p(1), { transform: `translate(0 28) rotate(${a})`, stroke: '#de95ae', 'stroke-width': 0.9 })),
    shape('d', petal(66, 17, 'point'), p(0), { transform: 'translate(0 30)', stroke: '#de95ae', 'stroke-width': 0.9 }),
    ...[-46, 46, -22, 22].map((a, i) => shape(`e${i}`, petal(36, 13, 'point'), p(0), { transform: `translate(0 32) rotate(${a * 1.35})`, stroke: '#de95ae', 'stroke-width': 0.9 })),
  ]),
  F('magnolia', 'Magnolia', 'Its family is older than bees.', [['#cf7f9c', '#fdf1f1'], ['#c87293', '#f7dfe4']], (p) => [
    ...ring('a', 5, 50, 19, 'round', p(1), { turn: 36, line: '#e0b3bf' }), ...ring('b', 4, 46, 19, 'round', p(0), { turn: 8, line: '#e4bcc6' }),
    ...stamens('s', 10, 10, '#c26a88', '#d98aa0', { size: 1.5 }), shape('c', petal(15, 5.4), '#b9c088', { transform: 'translate(0 5)' }),
  ]),
  F('jasmine', 'Jasmine', 'Its scent is strongest after dark.', [['#e8e3b8', '#ffffff']], (p) => [
    ...ring('a', 6, 48, 12.5, 'point', p(0), { line: '#d9d4bd' }), dot('c', 0, 0, 5.4, '#dfc75c'), dot('d', 0, 0, 2.4, '#a98f2c'),
  ]),
  F('camellia', 'Camellia', 'Tea comes from the leaves of a close relative.', [['#c94a5e', '#f3909c'], ['#c04257', '#ea7d8b'], ['#b23a50', '#de6b7b']], (p) => [
    ...ring('a', 8, 49, 21, 'round', p(0), { line: '#d4606f' }), ...ring('b', 7, 38, 18, 'round', p(1), { turn: 22, line: '#c95666' }),
    ...ring('c', 6, 27, 14, 'round', p(2), { turn: 6, line: '#b94c5d' }), ...ring('d', 5, 17, 10, 'round', '#d15a6c', { turn: 28, line: '#a63f51' }), ...ring('e', 3, 9, 6.5, 'round', '#bb4659', { line: '#933245' }),
  ]),
  F('anemone', 'Anemone', 'Its name comes from the Greek word for wind.', [['#e9ecf8', '#6f7fc4'], ['#dfe4f5', '#8593d2']], (p) => [
    ...ring('a', 5, 49, 21, 'round', p(0), { turn: 36, line: '#5f70b8' }), ...ring('b', 5, 47, 20, 'round', p(1), { line: '#6677bd' }),
    ...stamens('s', 22, 18, '#3b3a5c', '#262644', { size: 1.8 }), dot('c', 0, 0, 8.4, '#22223c'), dot('d', -2, -2, 3, '#4b4b72'),
  ]),
  F('cosmos', 'Cosmos', 'It does well even in poor soil.', [['#b4467f', '#eb9cc4']], (p) => [
    ...ring('a', 8, 49, 17, 'ruffle', p(0), { line: '#cf73a1' }), ...range(8).map((i) => stroke(`v${i}`, 'M0 -14L0 -40', '#c4639a', 0.9, { transform: `rotate(${i * 45})`, opacity: 0.5 })),
    dot('c', 0, 0, 9.5, '#f0b429'), ...seeds('s', 16, 8, 1.2, '#b97713'),
  ]),
  F('bluebell', 'Bluebell', 'In spring it turns whole woods blue.', [['#6b74c9', '#6b74c9']], () => [
    stroke('a', 'M-14 52C-12 10 -8 -28 8 -42C16 -48 25 -42 27 -34', '#7f9a68', 3),
    ...[[-11, 8, 24, 1], [-9, -6, -24, 0.95], [-4, -22, 26, 0.95], [3, -35, -14, 0.88], [17, -44, 6, 0.85], [27, -35, 14, 0.72]].map(([x, y, a, s], i) => group(`b${i}`, `translate(${x} ${y}) rotate(${a > 0 ? -a : -a}) translate(${a > 0 ? 12 : -10} 4) scale(${s})`, [
      stroke(`s${i}`, `M${a > 0 ? -12 : 10} -6Q0 -10 0 0`, '#7f9a68', 1.8),
      shape(`p${i}`, 'M0 -2C-9 0 -9 12 -9 18C-12 22 -14 23 -16 22C-13 28 -8 27 -5 24C-3 28 3 28 5 24C8 27 13 28 16 22C14 23 12 22 9 18C9 12 9 0 0 -2Z', i % 2 ? '#7b86d8' : '#6873c8', { stroke: '#5660b2', 'stroke-width': 0.8 }),
      stroke(`l${i}`, 'M-3 4L-4 18M3 4L4 18', '#a9b1ec', 1, { opacity: 0.7 }),
    ])),
  ]),
  F('gardenia', 'Gardenia', 'Its petals turn from white to cream as they age.', [['#e9ddb2', '#fffdf4'], ['#e2d5a4', '#fdf8e4'], ['#d9ca92', '#f7efd0']], (p) => [
    ...ring('a', 6, 49, 22, 'round', p(0), { line: '#ddd2b0' }), ...ring('b', 6, 37, 17, 'round', p(1), { turn: 30, line: '#d6caa3' }),
    ...ring('c', 5, 25, 13, 'round', p(2), { turn: 10, line: '#cabd92' }), ...ring('d', 3, 14, 9, 'round', '#f1e6be', { turn: 40, line: '#bfb184' }),
  ]),
  F('frangipani', 'Frangipani', 'Its scent is strongest at night.', [['#f2a71d', '#fff9ea']], (p) => [
    ...ring('a', 5, 50, 22, 'round', p(0), { line: '#e8d6a8', width: 1.1 }),
    ...range(5).map((i) => stroke(`v${i}`, 'M0 -4C9 -14 15 -26 13 -41', '#e9c77c', 1.4, { transform: `rotate(${i * 72})`, opacity: 0.8 })), dot('c', 0, 0, 3, '#d98a12'),
  ]),
  F('bougainvillea', 'Bougainvillea', 'The bright parts are leaves. The flowers are the tiny white tubes.', [['#a92a6e', '#e85aa0'], ['#b5317a', '#f07ab4']], (p) => [
    ...[[-19, 14, 20], [20, 12, 70], [0, -18, 0]].map(([x, y, a], k) => group(`g${k}`, `translate(${x} ${y}) rotate(${a}) scale(0.66)`, [
      ...ring(`p${k}`, 3, 48, 24, 'point', p(k % 2), { line: '#b83a7b', width: 1.2 }), ...range(3).map((i) => stroke(`v${k}${i}`, 'M0 -8L0 -38', '#c04585', 1.2, { transform: `rotate(${i * 120})`, opacity: 0.6 })),
      ...range(3).flatMap((i) => [stroke(`t${k}${i}`, 'M0 0L0 -12', '#f3dfc0', 3, { transform: `rotate(${i * 120 + 60})` }), dot(`w${k}${i}`, 0, -14, 4, '#fffaf0', { transform: `rotate(${i * 120 + 60})` })]),
    ])),
  ]),
  F('pansy', 'Pansy', 'Its name comes from the French word for thought.', [['#5a3b8f', '#9474cc'], ['#f2c23e', '#f8dd83']], (p) => [
    ...[-30, 30].map((a, i) => shape(`a${i}`, petal(50, 27), p(0), { transform: `rotate(${a})`, stroke: '#5b4195', 'stroke-width': 0.9 })),
    ...[-98, 98].map((a, i) => shape(`b${i}`, petal(46, 25), p(1), { transform: `rotate(${a})`, stroke: '#d5ab3a', 'stroke-width': 0.9 })), shape('c', petal(47, 34, 'notch'), p(1), { transform: 'rotate(180)', stroke: '#d5ab3a', 'stroke-width': 0.9 }),
    ...[-98, 98, 180].map((a, i) => shape(`f${i}`, petal(27, 13, 'ruffle'), '#4a2d78', { transform: `rotate(${a})` })), dot('d', 0, 0, 4.6, '#f6c945'), dot('e', 0, 1, 2, '#e07f1c'),
  ]),
  F('paradise', 'Bird of paradise', 'Birds perch on it to reach the nectar.', [['#e2691b', '#f9a03a']], () => [
    ...[[-30, 44], [-6, 52], [16, 50], [38, 42]].map(([a, l], i) => shape(`o${i}`, petal(l, 8.5, 'point'), i % 2 ? '#f59a2f' : '#ee7f1f', { transform: `translate(-6 12) rotate(${a})`, stroke: '#cf6512', 'stroke-width': 0.9 })),
    shape('b', petal(40, 5.5, 'point'), '#3f5bb0', { transform: 'translate(-4 12) rotate(56)' }), shape('c', petal(30, 4.5, 'point'), '#5674cc', { transform: 'translate(-4 12) rotate(68)' }),
    shape('d', 'M-24 24C-14 4 14 4 50 10C22 16 4 26 -14 32Z', '#6f9265'), shape('e', 'M-24 24C-8 14 20 10 50 10C22 16 4 26 -14 32Z', '#5d7f55'), stroke('f', 'M-18 12C-2 6 22 6 46 10', '#cf5b4e', 1.8), stroke('g', 'M-19 27C-20 36 -14 44 -8 52', '#6f9265', 6),
  ]),
  F('lignum', 'Lignum vitae', 'It is Jamaica’s national flower.', [['#4b63b8', '#8fa6e6']], (p) => [
    ...[[-22, 13, 14], [22, 15, 40], [0, -17, 0]].map(([x, y, a], k) => group(`g${k}`, `translate(${x} ${y}) rotate(${a}) scale(0.62)`, [
      ...ring(`p${k}`, 5, 49, 17, 'slim', p(0), { line: '#4f67b6', width: 1.2 }), ...stamens(`s${k}`, 10, 19, '#dfe5fa', '#f4c43d', { size: 3, width: 1.5 }), dot(`c${k}`, 0, 0, 5, '#e9b93a'),
    ])),
  ]),
]

export const FLOWER_IDS = FLOWERS.map((f) => f.id)
const BY_ID = new Map(FLOWERS.map((f) => [f.id, f]))
export const flower = (id) => BY_ID.get(id) || FLOWERS[0]

/** Every gradient the flowers use, as SVG text for one shared <defs>. */
export const gradients = () => FLOWERS.flatMap((f) => f.tones.map(([a, b], k) => `<radialGradient id="fl-${f.id}${k}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="50"><stop offset="0.08" stop-color="${a}"/><stop offset="0.72" stop-color="${b}"/></radialGradient>`)).join('')
