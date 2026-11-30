import { gsap } from 'gsap'

/**
 * MarqueeAlongSvgPath — Vanilla JS & GSAP Implementation
 * ---------------------------------------------------------------------------
 * Adapted from the React/Motion MarqueeAlongSvgPath component to match
 * Flavoro's Vite + Vanilla JS + GSAP + Tailwind CSS + Lucide stack.
 *
 * Pre-samples the SVG path into a uniform arc-length lookup table on init so
 * every animation frame updates pure compositor `transform: translate3d(...) rotate(...)`
 * rather than triggering CSS `offset-path` geometry recalculation during scroll.
 */

export const DEFAULT_MARQUEE_PATH =
  'M1 209.434C58.5872 255.935 387.926 325.938 482.583 209.434C600.905 63.8051 525.516 -43.2211 427.332 19.9613C329.149 83.1436 352.902 242.723 515.041 267.302C644.752 286.966 943.56 181.94 995 156.5'

export const ABOUT_MARQUEE_ITEMS = [
  { src: '/images/hero-pasta.jpg', alt: 'Handmade hearth pasta finished tableside' },
  { src: '/images/editorial/hearth-coals.jpg', alt: 'Seasoned California white oak burning down to embers' },
  { src: '/images/chef-team.jpg', alt: 'Flavoro kitchen team plating over live fire' },
  { src: '/images/cocktails.jpg', alt: 'Smoked botanical cocktails at the Flavoro bar' },
  { src: '/images/market-fish.jpg', alt: 'Day-boat Pacific catch delivered fresh from Bodega Bay' },
  { src: '/images/editorial/dining-room.jpg', alt: 'Candlelit Flavoro dining room before evening service' },
  { src: '/images/garden-salad.jpg', alt: 'Heirloom leaves and herbs from Sonoma farms' },
  { src: '/images/chef-portrait.jpg', alt: 'Chef Matteo tending the open hearth grates' },
  { src: '/images/private-dining.jpg', alt: 'The sheltered garden terrace under lantern light' },
  { src: '/images/dessert.jpg', alt: 'Hearth-roasted seasonal fruit and pastry' },
  { src: '/images/editorial/bartender.jpg', alt: 'Evening aperitifs poured at the counter' },
  { src: '/images/editorial/natural-wine.jpg', alt: 'Low-intervention coastal vintages from family vineyards' },
  { src: '/images/breakfast.jpg', alt: 'Stone-ground heritage sourdough and morning prep' },
]

const SAMPLE_COUNT = 512

const wrap = (min, max, value) => {
  const range = max - min
  return ((((value - min) % range) + range) % range) + min
}

function escapeAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * Pre-samples an SVGPathElement into uniform arc-length (x, y, angleDeg) buffers
 * so runtime animation only performs O(1) linear interpolation + translate3d.
 */
function buildPathLUT(pathEl) {
  const totalLen = pathEl.getTotalLength()
  const xs = new Float32Array(SAMPLE_COUNT + 1)
  const ys = new Float32Array(SAMPLE_COUNT + 1)
  const angles = new Float32Array(SAMPLE_COUNT + 1)

  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const pt = pathEl.getPointAtLength((i / SAMPLE_COUNT) * totalLen)
    xs[i] = pt.x
    ys[i] = pt.y
  }

  const eps = 1.5
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const dist = (i / SAMPLE_COUNT) * totalLen
    const p1 = pathEl.getPointAtLength(Math.max(0, dist - eps))
    const p2 = pathEl.getPointAtLength(Math.min(totalLen, dist + eps))
    angles[i] = Math.atan2(p2.y - p1.y, p2.x - p1.x) * (180 / Math.PI)
  }

  return { xs, ys, angles }
}

function samplePathLUT(lut, percent) {
  const t = Math.max(0, Math.min(1, percent / 100)) * SAMPLE_COUNT
  const idx0 = Math.min(SAMPLE_COUNT - 1, Math.floor(t))
  const frac = t - idx0
  const idx1 = idx0 + 1

  const x = lut.xs[idx0] + (lut.xs[idx1] - lut.xs[idx0]) * frac
  const y = lut.ys[idx0] + (lut.ys[idx1] - lut.ys[idx0]) * frac

  // Interpolate shortest angular difference to prevent ±180° flips
  let dAngle = lut.angles[idx1] - lut.angles[idx0]
  if (dAngle > 180) dAngle -= 360
  else if (dAngle < -180) dAngle += 360
  const angle = lut.angles[idx0] + dAngle * frac

  return { x, y, angle }
}

/**
 * Renders the HTML markup for the curved SVG path marquee section.
 */
export function renderMarqueeAlongSvgPath(options = {}) {
  const {
    items = ABOUT_MARQUEE_ITEMS,
    path = DEFAULT_MARQUEE_PATH,
    pathId = `fla-marquee-path-${Math.random().toString(36).slice(2, 8)}`,
    preserveAspectRatio = 'xMidYMid meet',
    showPath = true,
    viewBox = '0 0 996 330',
    baseVelocity = 8,
    direction = 'normal',
    slowdownOnHover = true,
    slowDownFactor = 0.3,
    useScrollVelocity = true,
    scrollAwareDirection = false,
    repeat = 2,
    draggable = true,
    dragSensitivity = 0.1,
    dragVelocityDecay = 0.96,
    dragAwareDirection = false,
    grabCursor = true,
    enableRollingZIndex = true,
    zIndexBase = 1,
    zIndexRange = 10,
    responsive = true,
    kicker = 'LIFE AROUND THE HEARTH',
    hint = 'Drag or hover along the curve',
  } = options

  const repeatedItems = Array.from({ length: repeat }, (_, repeatIndex) =>
    items.map((item, itemIdx) => ({
      item,
      itemIdx,
      repeatIndex,
      globalIndex: repeatIndex * items.length + itemIdx,
    }))
  ).flat()

  const config = {
    path,
    viewBox,
    baseVelocity,
    direction,
    slowdownOnHover,
    slowDownFactor,
    useScrollVelocity,
    scrollAwareDirection,
    draggable,
    dragSensitivity,
    dragVelocityDecay,
    dragAwareDirection,
    grabCursor,
    enableRollingZIndex,
    zIndexBase,
    zIndexRange,
    responsive,
  }

  const cardsHtml = repeatedItems
    .map(({ item, repeatIndex, globalIndex }) => `
        <div
          class="fla-path-marquee-item${draggable && grabCursor ? ' is-grabbable' : ''}"
          data-marquee-item
          data-index="${globalIndex}"
          style="z-index: ${zIndexBase + (globalIndex % Math.max(1, zIndexRange))};"
          ${repeatIndex > 0 ? 'aria-hidden="true"' : ''}
        >
          <figure class="fla-path-marquee-card">
            <img
              src="${escapeAttr(item.src)}"
              alt="${repeatIndex > 0 ? '' : escapeAttr(item.alt)}"
              loading="eager"
              decoding="async"
              draggable="false"
              data-eager
            />
          </figure>
        </div>
      `)
    .join('')

  return `
    <section class="fla-path-marquee-section" aria-label="Visual ribbon of Flavoro kitchen and dining moments">
      <div class="fla-shell fla-path-marquee-header">
        <p class="fla-kicker">
          <i data-lucide="flame" aria-hidden="true"></i>
          <span>${escapeAttr(kicker)}</span>
        </p>
        <p class="fla-path-marquee-hint">
          <i data-lucide="move-horizontal" aria-hidden="true"></i>
          <span>${escapeAttr(hint)}</span>
        </p>
      </div>

      <div
        class="fla-path-marquee${draggable && grabCursor ? ' is-grabbable' : ''}"
        data-marquee-svg-path
        data-marquee-config="${escapeAttr(JSON.stringify(config))}"
      >
        <div class="fla-path-marquee-canvas" data-marquee-canvas>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="100%"
            height="100%"
            viewBox="${escapeAttr(viewBox)}"
            preserveAspectRatio="${escapeAttr(preserveAspectRatio)}"
            class="fla-path-marquee-svg"
            aria-hidden="true"
          >
            <path
              id="${escapeAttr(pathId)}"
              data-marquee-path
              d="${escapeAttr(path)}"
              stroke="${showPath ? 'currentColor' : 'none'}"
              stroke-width="1.25"
              stroke-dasharray="4 6"
              fill="none"
            />
          </svg>
          ${cardsHtml}
        </div>
      </div>
    </section>
  `
}

/**
 * Initializes all SVG-path marquee instances on the page.
 * Returns a cleanup function that removes listeners, observers, and ticker callbacks.
 */
export function initMarqueeAlongSvgPath(rootSelector = '[data-marquee-svg-path]', customOptions = {}) {
  const roots = [...document.querySelectorAll(rootSelector)]
  if (!roots.length) return () => {}

  const cleanups = roots.map((container) => setupInstance(container, customOptions))
  return () => cleanups.forEach((fn) => fn())
}

function setupInstance(container, customOptions = {}) {
  let parsed = {}
  try {
    parsed = JSON.parse(container.dataset.marqueeConfig || '{}')
  } catch {
    parsed = {}
  }

  const opts = {
    viewBox: '0 0 996 330',
    baseVelocity: 8,
    direction: 'normal',
    easing: null,
    slowdownOnHover: true,
    slowDownFactor: 0.3,
    useScrollVelocity: true,
    scrollAwareDirection: false,
    draggable: true,
    dragSensitivity: 0.1,
    dragVelocityDecay: 0.96,
    dragAwareDirection: false,
    grabCursor: true,
    enableRollingZIndex: true,
    zIndexBase: 1,
    zIndexRange: 10,
    responsive: true,
    ...parsed,
    ...customOptions,
  }

  const canvas = container.querySelector('[data-marquee-canvas]')
  const pathEl = container.querySelector('[data-marquee-path]')
  const itemEls = [...container.querySelectorAll('[data-marquee-item]')]
  if (!canvas || !pathEl || !itemEls.length) return () => {}

  const lut = buildPathLUT(pathEl)
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const [, , vbWidthRaw, vbHeightRaw] = String(opts.viewBox).split(/\s+/).map(Number)
  const originalWidth = vbWidthRaw || 996
  const originalHeight = vbHeightRaw || 330

  const updateScale = () => {
    if (!opts.responsive) return
    const wrapperWidth = container.clientWidth
    const wrapperHeight = container.clientHeight
    if (!wrapperWidth || !wrapperHeight) return

    const scaleX = wrapperWidth / originalWidth
    const scaleY = wrapperHeight / originalHeight
    const rawScale = Math.min(scaleX, scaleY)
    const minScale = wrapperWidth < 640 ? 0.64 : 0.45
    const scale = Math.max(rawScale, minScale)

    const scaledWidth = originalWidth * scale
    const scaledHeight = originalHeight * scale
    const offsetX = (wrapperWidth - scaledWidth) / 2
    const offsetY = (wrapperHeight - scaledHeight) / 2

    canvas.style.width = `${originalWidth}px`
    canvas.style.height = `${originalHeight}px`
    canvas.style.transform = `translate3d(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`
    canvas.style.transformOrigin = 'top left'
  }

  updateScale()
  let resizeObserver = null
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(updateScale)
    resizeObserver.observe(container)
  }
  window.addEventListener('resize', updateScale, { passive: true })

  // Motion state
  let baseOffset = 0
  let isHovered = false
  let isDragging = false
  let isVisible = true
  let dragVelocity = 0
  let hoverFactor = 1
  let directionFactor = opts.direction === 'reverse' ? -1 : 1
  let lastPointer = { x: 0, y: 0 }

  // Passive scroll velocity tracking (decoupled from DOM writes to prevent layout thrash)
  let currentScrollY = window.scrollY
  let lastScrollY = currentScrollY
  let smoothScrollVelocity = 0
  const onScroll = () => {
    currentScrollY = window.scrollY
  }
  if (opts.useScrollVelocity || opts.scrollAwareDirection) {
    window.addEventListener('scroll', onScroll, { passive: true })
  }

  const totalItems = itemEls.length

  const applyPositions = () => {
    for (let i = 0; i < totalItems; i++) {
      const el = itemEls[i]
      const position = (i * 100) / totalItems
      const wrappedValue = wrap(0, 100, baseOffset + position)
      const finalValue = typeof opts.easing === 'function'
        ? opts.easing(wrappedValue / 100) * 100
        : wrappedValue

      const { x, y, angle } = samplePathLUT(lut, finalValue)
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${angle.toFixed(2)}deg)`
    }
  }

  applyPositions()

  const tick = (_time, deltaRatioMs) => {
    if (!isVisible) return

    const deltaMs = Math.min(deltaRatioMs || 16.67, 50)
    const dt = deltaMs / 1000

    if (opts.useScrollVelocity || opts.scrollAwareDirection) {
      const rawScrollVel = dt > 0 ? (currentScrollY - lastScrollY) / dt : 0
      lastScrollY = currentScrollY
      smoothScrollVelocity += (rawScrollVel - smoothScrollVelocity) * Math.min(1, dt * 8)
    }

    if (isDragging && opts.draggable) {
      baseOffset += dragVelocity
      dragVelocity *= 0.9
      if (Math.abs(dragVelocity) < 0.01) dragVelocity = 0
      applyPositions()
      return
    }

    const targetHover = isHovered && opts.slowdownOnHover ? opts.slowDownFactor : 1
    hoverFactor += (targetHover - hoverFactor) * Math.min(1, dt * 10)

    if (reduceMotion) {
      if (opts.draggable && Math.abs(dragVelocity) > 0.01) {
        baseOffset += dragVelocity
        dragVelocity *= opts.dragVelocityDecay
        applyPositions()
      } else {
        dragVelocity = 0
      }
      return
    }

    let moveBy = directionFactor * opts.baseVelocity * dt * hoverFactor

    const rawFactor = opts.useScrollVelocity ? (smoothScrollVelocity / 1000) * 2.5 : 0
    const velocityFactor = Math.max(-1.6, Math.min(1.6, rawFactor))

    if (opts.scrollAwareDirection && !isDragging) {
      if (velocityFactor < -0.04) directionFactor = -1
      else if (velocityFactor > 0.04) directionFactor = 1
    }

    moveBy += directionFactor * moveBy * Math.abs(velocityFactor)

    if (opts.draggable) {
      moveBy += dragVelocity

      if (opts.dragAwareDirection && Math.abs(dragVelocity) > 0.1) {
        directionFactor = Math.sign(dragVelocity)
      }

      if (Math.abs(dragVelocity) > 0.01) {
        dragVelocity *= opts.dragVelocityDecay
      } else {
        dragVelocity = 0
      }
    }

    baseOffset += moveBy
    applyPositions()
  }

  gsap.ticker.add(tick)

  let observer = null
  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isVisible = entry.isIntersecting
        }
      },
      { rootMargin: '15% 0px' }
    )
    observer.observe(container)
  }

  const onItemEnter = () => { isHovered = true }
  const onItemLeave = () => { isHovered = false }
  itemEls.forEach((el) => {
    el.addEventListener('mouseenter', onItemEnter)
    el.addEventListener('mouseleave', onItemLeave)
  })

  const onPointerDown = (e) => {
    if (!opts.draggable) return
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return
    container.setPointerCapture?.(e.pointerId)
    if (opts.grabCursor) container.classList.add('is-grabbing')
    isDragging = true
    lastPointer = { x: e.clientX, y: e.clientY }
    dragVelocity = 0
  }

  const onPointerMove = (e) => {
    if (!opts.draggable || !isDragging) return
    const dx = e.clientX - lastPointer.x
    const dy = e.clientY - lastPointer.y
    const magnitude = Math.sqrt(dx * dx + dy * dy)
    const projectedDelta = dx >= 0 ? magnitude : -magnitude
    dragVelocity = projectedDelta * opts.dragSensitivity
    lastPointer = { x: e.clientX, y: e.clientY }
  }

  const onPointerUp = (e) => {
    if (!opts.draggable) return
    if (container.hasPointerCapture?.(e.pointerId)) {
      container.releasePointerCapture(e.pointerId)
    }
    isDragging = false
    if (opts.grabCursor) container.classList.remove('is-grabbing')
  }

  container.addEventListener('pointerdown', onPointerDown)
  container.addEventListener('pointermove', onPointerMove)
  container.addEventListener('pointerup', onPointerUp)
  container.addEventListener('pointercancel', onPointerUp)

  return () => {
    gsap.ticker.remove(tick)
    observer?.disconnect()
    resizeObserver?.disconnect()
    window.removeEventListener('resize', updateScale)
    if (opts.useScrollVelocity || opts.scrollAwareDirection) {
      window.removeEventListener('scroll', onScroll)
    }
    itemEls.forEach((el) => {
      el.removeEventListener('mouseenter', onItemEnter)
      el.removeEventListener('mouseleave', onItemLeave)
    })
    container.removeEventListener('pointerdown', onPointerDown)
    container.removeEventListener('pointermove', onPointerMove)
    container.removeEventListener('pointerup', onPointerUp)
    container.removeEventListener('pointercancel', onPointerUp)
  }
}
