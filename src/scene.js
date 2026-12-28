import { html, useEffect, useLayoutEffect, useRef } from '../vendor/htm-preact.js'
import { camera, mount } from './plant.js'

export const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

// Where the plant food lands on the soil
const FALL = [-24, -13, -4, 7, 16, 26, -31, 11]

/**
 * The plant in its place: sky, sun, table and pot.
 *
 * `g`, `water` and `food` (each 0 to 1) are where the plant should be. When they
 * change it moves there. `from` is the growth to show first. A new `pour.key`
 * waters it on the way: with the can on the big scene, with a few drops on the
 * small one, and with plant food too when `pour.food` is true. `room` lifts the
 * plant to clear a taller panel.
 */
export function Scene({ g, from, water = 0, food = 0, bloom, small = false, room = 0, instant = false, pour, still = false, onSettled, label }) {
  const svg = useRef()
  const plant = useRef()
  const cam = useRef()
  const ground = useRef()
  const sun = useRef()
  const now = useRef({ g: from ?? g, water: from === undefined ? water : 0, food: from === undefined ? food : 0 })
  const size = useRef([0, 0])
  const paint = useRef()
  const settled = useRef(onSettled)
  settled.current = onSettled

  const draw = () => {
    const [w, h] = size.current
    if (!w) return
    const bottom = small ? 10 : Math.min(236, Math.max(196, h * 0.26)) + room
    const c = camera(now.current.g, w, h, { top: small ? 8 : Math.max(124, h * 0.155), bottom, near: small ? 105 : 200 })
    cam.current.setAttribute('transform', `translate(${c.x} ${c.y}) scale(${c.k})`)
    const table = h - bottom - (small ? 16 : 34)
    ground.current?.setAttribute('d', `M0 ${table}H${w}V${h}H0Z`)
    const r = small ? h * 0.36 : Math.min(w * 0.4, h * 0.24)
    sun.current.setAttribute('r', r)
    sun.current.setAttribute('cx', w * 0.5)
    sun.current.setAttribute('cy', small ? h * 0.44 : table - r * 1.32)
    paint.current(now.current.g, { ...now.current, bloom })
  }
  const drawNow = useRef(draw)
  drawNow.current = draw

  useLayoutEffect(() => {
    paint.current = mount(plant.current)
    const measure = () => {
      const b = svg.current.getBoundingClientRect()
      if (!b.width) return
      size.current = [b.width, b.height]
      svg.current.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`)
      drawNow.current()
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(svg.current)
    return () => ro.disconnect()
  }, [])

  const poured = useRef(small ? pour?.key : undefined)
  useEffect(() => {
    const start = { ...now.current }
    const end = { g, water, food }
    const watering = Boolean(pour && pour.key !== poured.current && !still)
    poured.current = pour?.key
    const finish = () => { now.current = end; drawNow.current(); settled.current?.() }
    if (instant || reduced() || (start.g === g && start.water === water && start.food === food)) { finish(); return undefined }
    // [starts at, lasts], in milliseconds
    const at = !watering ? { g: [0, 700], water: [0, 400], food: [0, 300] }
      : small ? { g: [450, 1100], water: [350, 700], food: [900, 250] }
        : { g: [1900, 2300], water: [800, 1500], food: [2500, 500] }
    const last = Math.max(...Object.values(at).map(([a, b]) => a + b))
    const t0 = performance.now()
    let frame = 0
    const step = (t) => {
      const ms = t - t0
      if (ms >= last) return finish()
      for (const k in at) now.current[k] = start[k] + (end[k] - start[k]) * ease(Math.min(1, Math.max(0, (ms - at[k][0]) / at[k][1])))
      drawNow.current()
      frame = requestAnimationFrame(step)
      return undefined
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [g, water, food, pour?.key, instant, still])
  useEffect(() => drawNow.current(), [bloom])

  // The leaves only move while the scene can be seen.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(([e]) => svg.current?.classList.toggle('asleep', !e.isIntersecting))
    io.observe(svg.current)
    return () => io.disconnect()
  }, [])
  const nudge = () => {
    if (reduced()) return
    plant.current.classList.remove('nudge')
    plant.current.getBoundingClientRect()
    plant.current.classList.add('nudge')
  }
  useEffect(() => { if (small && pour) nudge() }, [pour?.key])

  const showPour = pour && !still
  return html`
    <svg class=${`scene${small ? ' small' : ''}`} ref=${svg} role="img" aria-label=${label} onClick=${small ? undefined : nudge}>
      <circle class="sun" ref=${sun} />
      ${!small && html`<path class="ground" ref=${ground} />`}
      <g ref=${cam}>
        <g ref=${plant} />
        ${showPour && html`
          <g class="pour" key=${pour.key} aria-hidden="true">
            ${!small && html`
              <g transform="translate(-9 0)"><g class="can"><g class="can-tip">
                <path class="can-line" d="M112 -98C146 -104 148 -62 118 -60" />
                <path class="can-spout" d="M84 -66L55 -88L50 -83L80 -52Z" />
                <path class="can-spout" d="M58 -94L44 -81L48 -77L63 -89Z" />
                <path class="can-body" d="M78 -98L116 -98L121 -46Q121 -42 117 -42L78 -42Q74 -42 74 -46Z" />
                <path class="can-lip" d="M75 -103L119 -103L119 -95L75 -95Z" />
              </g></g></g>`}
            ${Array.from({ length: small ? 5 : 16 }, (_, i) => html`
              <path key=${i} class="drop" d="M0 -5.5C2.7 -1.6 3.9 0 3.9 2.4A3.9 3.9 0 0 1 -3.9 2.4C-3.9 0 -2.7 -1.6 0 -5.5Z"
                style=${{ '--x': `${small ? [-20, 14, -4, 24, -12][i] : 36 - (i % 4) * 5}px`, '--i': i }} />`)}
            ${pour.food && FALL.map((x, i) => html`<circle key=${`f${i}`} class="grain" r="3" style=${{ '--x': `${x}px`, '--i': i }} />`)}
          </g>`}
      </g>
    </svg>`
}
