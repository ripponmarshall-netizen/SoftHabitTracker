import { html, useEffect, useLayoutEffect, useRef } from '../vendor/htm-preact.js'
import { gradients } from './flowers.js'
import { camera, mount, parts, plantGradients } from './plant.js'
import { over, pour as pourAt } from './pour.js'

export const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** One hidden drawing that holds every shared colour. Put it on the page once. */
export const Colours = () => html`<svg class="colours" width="0" height="0" aria-hidden="true"><defs dangerouslySetInnerHTML=${{ __html: `${plantGradients()}${gradients()}
  <radialGradient id="p-glow"><stop offset="0.5" style="stop-color:var(--sun);stop-opacity:.55"/><stop offset="1" style="stop-color:var(--sun);stop-opacity:0"/></radialGradient>
  <radialGradient id="p-sun" cx="0.36" cy="0.28" r="0.85"><stop offset="0" style="stop-color:var(--sun)"/><stop offset="0.35" style="stop-color:var(--sun)"/><stop offset="1" style="stop-color:var(--sun-low)"/></radialGradient>
  <radialGradient id="p-light"><stop offset="0" style="stop-color:var(--sun);stop-opacity:.7"/><stop offset="1" style="stop-color:var(--sun);stop-opacity:0"/></radialGradient>
  <linearGradient id="p-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ground)"/><stop offset="1" style="stop-color:var(--ground-low)"/></linearGradient>` }} /></svg>`

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const MOTES = Array.from({ length: 8 }, (_, i) => ({ x: ((i * 37 + 11) % 100) / 100, y: ((i * 53 + 20) % 70) / 100, r: 1.1 + (i % 3) * 0.5, p: i * 1.7 }))
const REST = 25000 // the wind drops after this long without a touch, to save the battery

/**
 * The plant in its place: sky, sun, table and pot.
 *
 * `g`, `water`, `food`, `bud` (each 0 to 1) and `flowers` are where the plant should
 * be; when they change it moves there. `from` is what to show first: { g, flowers },
 * with `flowers` the number already open. A new `pour.key` waters it on the way, and
 * adds plant food when `pour.food` is true. `room` lifts the plant to clear a taller panel.
 * While `hold` is true it stays as it is, so nothing is missed behind a sheet.
 */
export function Scene({ g, from, water = 0, food = 0, bud = 0, flowers = [], small = false, room = 0, instant = false, hold = false, pour, onSettled, label }) {
  const svg = useRef()
  const el = useRef({})
  const it = useRef(null)
  if (!it.current) {
    it.current = {
      now: { g: from ? from.g : g, water: from ? 0 : water, food: from ? 0 : food, bud: from ? 0 : bud },
      open: flowers.map((_, i) => (from && i >= from.flowers ? 0 : 1)),
      flowers, size: [0, 0], gust: 0, lean: 0, speed: 0, touched: 0, awake: true, move: null, frame: 0, poured: small ? pour?.key : undefined,
    }
  }
  const me = it.current
  me.settled = onSettled

  // Everything below runs on one clock, so nothing drifts apart.
  const act = useRef(null)
  if (!act.current) {
    const paint = () => {
      const [w, h] = me.size
      if (!w) return
      const bottom = me.small ? 12 : Math.min(250, Math.max(206, h * 0.275)) + me.room
      const c = camera(me.now.g, w, h, { top: me.small ? 10 : Math.max(118, h * 0.15), bottom, near: me.small ? 105 : 200 })
      el.current.cam.setAttribute('transform', `translate(${c.x.toFixed(2)} ${c.y.toFixed(2)}) scale(${c.k.toFixed(4)})`)
      const table = h - bottom - (me.small ? 16 : 34)
      el.current.ground?.setAttribute('d', `M0 ${table}H${w}V${h}H0Z`)
      el.current.light?.setAttribute('transform', `translate(${w * 0.42} ${table + 40}) scale(${w * 0.62} 46)`)
      const r = me.small ? h * 0.36 : Math.min(w * 0.4, h * 0.22)
      const y = me.small ? h * 0.44 : table - r * 1.34
      el.current.sun.setAttribute('transform', `translate(${w / 2} ${y}) scale(${r})`)
      me.plant.paint(parts(me.now.g, { ...me.now, flowers: me.flowers.map((f, i) => ({ ...f, open: me.open[i] })) }))
    }
    const wind = (t, strength, perk) => {
      // Leaves trail behind the stem when it swings.
      me.plant.wind(t / 1000, strength, perk, me.lean, Math.max(-16, Math.min(16, me.speed * -0.11)))
      const [w, h] = me.size
      el.current.motes?.childNodes.forEach((m, i) => {
        const p = MOTES[i]
        const y = (p.y * h - ((t / 1000) * (5 + i)) % (h * 0.7) + h * 0.7) % (h * 0.7)
        m.setAttribute('cx', (p.x * w + Math.sin(t / 2600 + p.p) * 16).toFixed(1))
        m.setAttribute('cy', (y + h * 0.04).toFixed(1))
        m.setAttribute('opacity', (0.5 * Math.min(1, strength) * Math.sin(Math.PI * Math.min(1, y / (h * 0.7)))).toFixed(2))
      })
    }
    let last = 0
    let before = 0
    let calm = 1
    const tick = (t) => {
      me.frame = 0
      if (!me.awake) return
      let perk = 0
      const m = me.move
      if (m) {
        m.t0 ??= t
        const ms = t - m.t0
        const at = ([a, b]) => Math.min(1, Math.max(0, (ms - a) / b))
        for (const k in m.when) if (k !== 'open') me.now[k] = m.from[k] + (m.to[k] - m.from[k]) * ease(at(m.when[k]))
        me.open = me.flowers.map((_, i) => (i < m.known ? 1 : over(at([m.when.open[0] + (i - m.known) * 260, m.when.open[1]]))))
        const p = (ms - m.when.g[0]) / (m.when.g[1] * 1.15)
        if (m.watering && p > 0 && p < 1) perk = Math.sin(p * Math.PI * 3) * Math.exp(-p * 3.4) * 0.045
        if (m.watering) me.pour.paint(pourAt(ms, { small: me.small, food: m.food }))
        // The drops patter on the leaves as they pass.
        if (m.watering && ms > (me.small ? 150 : 1000) && ms < (me.small ? 900 : 2500)) me.gust = Math.max(me.gust, 0.9)
        paint()
        if (ms >= m.last) act.current.finish()
      }
      // A touch pushes the plant over, and it springs back.
      const dt = Math.min(0.034, (t - before) / 1000)
      before = t
      const swinging = Math.abs(me.lean) > 0.02 || Math.abs(me.speed) > 0.4
      if (swinging) {
        me.speed += (-85 * me.lean - 4.6 * me.speed) * dt
        me.lean += me.speed * dt
      } else me.lean = me.speed = 0
      // The wind is slow, so half the frames are plenty when nothing else moves.
      if (m || swinging || t - last > 30) {
        const idle = t - me.touched > REST && !m
        calm += ((idle ? 0 : 1) - calm) * 0.03
        me.gust *= 0.965
        wind(t, calm * (1 + me.gust), perk)
        last = t
        if (idle && calm < 0.01) return
      }
      me.frame = requestAnimationFrame(tick)
    }
    act.current = {
      paint,
      run() { if (!me.frame && me.awake && !reduced()) me.frame = requestAnimationFrame(tick) },
      touch(strength = 0) { me.touched = performance.now(); me.gust = Math.min(4, me.gust + strength); this.run() },
      /** A finger on one side pushes it towards the other. */
      push(x) {
        const side = Math.max(-1, Math.min(1, (x - me.size[0] / 2) / (me.size[0] * 0.3)))
        if (!reduced()) me.speed = Math.max(-70, Math.min(70, me.speed - (side < 0 ? -1 : 1) * (22 + 30 * (1 - Math.abs(side)))))
        this.touch(1.6)
      },
      finish() {
        const to = me.move?.to
        me.move = null
        if (to) me.now = { ...to }
        me.open = me.flowers.map(() => 1)
        me.pour.clear()
        paint()
        me.settled?.()
      },
    }
  }
  me.small = small
  me.room = room

  useLayoutEffect(() => {
    me.plant = mount(el.current.plant)
    me.pour = mount(el.current.pour)
    const measure = () => {
      const b = svg.current.getBoundingClientRect()
      if (!b.width) return
      // A page transition can scale the box for a moment; the layout size is the true one.
      me.size = [svg.current.clientWidth || b.width, svg.current.clientHeight || b.height]
      svg.current.setAttribute('viewBox', `0 0 ${me.size[0]} ${me.size[1]}`)
      act.current.paint()
    }
    measure()
    me.touched = performance.now()
    act.current.run()
    let ro
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(measure); ro.observe(svg.current) }
    let io
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(([e]) => { me.awake = e.isIntersecting; if (me.awake) act.current.touch() })
      io.observe(svg.current)
    }
    const wake = () => { if (!document.hidden) act.current.touch() }
    document.addEventListener('visibilitychange', wake)
    return () => { ro?.disconnect(); io?.disconnect(); document.removeEventListener('visibilitychange', wake); cancelAnimationFrame(me.frame); me.awake = false }
  }, [])

  const names = flowers.map((f) => f.id).join()
  useEffect(() => {
    if (hold) return
    const same = me.flowers.filter((f, i) => flowers[i]?.id === f.id).length
    if (same < me.flowers.length) me.plant.clear()
    const known = me.fresh === undefined && from ? from.flowers : Math.min(same, flowers.length)
    me.fresh = false
    me.flowers = flowers
    const to = { g, water, food, bud }
    const watering = Boolean(pour && pour.key !== me.poured)
    me.poured = pour?.key
    me.pour.clear()
    const moved = Object.keys(to).some((k) => me.now[k] !== to[k]) || known < flowers.length
    if (instant || reduced() || !moved) { me.move = { to }; act.current.finish(); return }
    // [starts at, lasts], in milliseconds
    const when = !watering ? { g: [0, 700], water: [0, 400], food: [0, 300], bud: [0, 500], open: [200, 900] }
      : small ? { g: [420, 1000], water: [330, 700], food: [1300, 100], bud: [500, 900], open: [900, 1000] }
        : { g: [1700, 2200], water: [1000, 1500], food: [3150, 100], bud: [2300, 1400], open: [3300, 1300] }
    const extra = flowers.length > known ? when.open[0] + when.open[1] + (flowers.length - known - 1) * 260 : 0
    const last = Math.max(watering ? (small ? 1500 : 3300) : 0, when.g[0] + when.g[1], extra)
    me.move = { from: { ...me.now }, to, known, when, last, watering, food: Boolean(pour?.food) }
    me.touched = performance.now()
    act.current.run()
  }, [g, water, food, bud, names, pour?.key, instant, hold])
  useEffect(() => { act.current.paint() }, [room, small])

  return html`
    <svg class=${`scene${small ? ' small' : ''}`} ref=${svg} role="img" aria-label=${label} onPointerDown=${(e) => act.current.push(e.clientX - svg.current.getBoundingClientRect().left)}>
      <g ref=${(e) => { el.current.sun = e }}><circle r="1.55" fill="url(#p-glow)" /><circle r="1" fill="url(#p-sun)" /></g>
      ${!small && html`<path fill="url(#p-ground)" ref=${(e) => { el.current.ground = e }} /><circle r="1" fill="url(#p-light)" ref=${(e) => { el.current.light = e }} />`}
      ${!small && html`<g fill="#fffdf5" ref=${(e) => { el.current.motes = e }}>${MOTES.map((m, i) => html`<circle key=${i} r=${m.r} opacity="0" />`)}</g>`}
      <g ref=${(e) => { el.current.cam = e }}><g ref=${(e) => { el.current.plant = e }} /><g ref=${(e) => { el.current.pour = e }} /></g>
    </svg>`
}
