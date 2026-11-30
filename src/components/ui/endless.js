import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

// Local only: every distinct culinary, hearth, and room photograph in public/images.
export const ENDLESS_IMAGE_URLS = [
  '/images/hero-pasta.jpg',
  '/images/restaurant-interior.jpg',
  '/images/cocktails.jpg',
  '/images/private-dining.jpg',
  '/images/chef-team.jpg',
  '/images/dessert.jpg',
  '/images/editorial/hearth-coals.jpg',
  '/images/editorial/dining-room.jpg',
  '/images/market-fish.jpg',
  '/images/editorial/bartender.jpg',
  '/images/garden-salad.jpg',
  '/images/breakfast.jpg',
  '/images/chef-portrait.jpg',
  '/images/editorial/natural-wine.jpg',
  '/images/menu/pasta-editorial.jpg',
  '/images/menu/shared-pasta.jpg',
  '/images/menu/cocktail.jpg',
  '/images/menu/chocolate-dessert.jpg',
  '/images/menu/breakfast-eggs.jpg',
  '/images/hero-film-poster.jpg',
]

const TOTAL = ENDLESS_IMAGE_URLS.length
const Z_FAR = -3300
const Z_NEAR = 520
const RANGE = Z_NEAR - Z_FAR
const FADE_IN = 0.08
const FADE_OUT = 0.06

function opacityForProgress(progress) {
  if (progress < FADE_IN) return Math.max(0, progress / FADE_IN)
  if (progress > 1 - FADE_OUT) return Math.max(0, (1 - progress) / FADE_OUT)
  return 1
}

function getLayout() {
  const width = window.innerWidth
  const height = window.innerHeight
  const isMobile = width < 768
  // Desktop: wider cards with a taller aspect ratio and a generous max.
  // Height cap raised to 88% of viewport so cards feel immersive even on
  // shorter screens; width cap lifted to 460px for 1440p+ displays.
  const planeW = isMobile
    ? Math.min(width * 0.46, 240)
    : Math.min(width * 0.30, 460)
  const planeH = isMobile
    ? Math.min(planeW * 1.9, height * 0.70)
    : Math.min(planeW * 1.72, height * 0.88)
  return {
    planeW,
    planeH,
    offsetX: isMobile ? width * 0.26 : Math.min(width * 0.295, 420),
    offsetYStep: isMobile ? 10 : 18,
    angle: isMobile ? 12 : 15,
  }
}

/**
 * Renders the HTML markup for the Endless 3D corridor section inside a sticky
 * viewport wrapper so the hero content cleanly scrolls out once the corridor ends.
 */
export function renderEndlessSection(options = {}) {
  const title = options.title || 'Life around our hearth.'
  const eyebrow = options.eyebrow || 'A VISUAL CHRONICLE'
  const subline = options.subline || 'Morning prep at dawn, wine poured at dusk, and laughter echoing late into the night.'
  const caption = options.caption || 'Flavoro Restaurant · Hayes Valley, San Francisco'

  const planesHtml = ENDLESS_IMAGE_URLS.map(
    (url, index) => `
      <div class="endless-plane" data-index="${index}">
        <img src="${url}" alt="Flavoro atmosphere visual ${index + 1}" loading="eager" decoding="async" data-eager>
      </div>
    `
  ).join('')

  return `
    <section class="endless-root" aria-label="Endless 3D image corridor">
      <div class="endless-sticky">
        <div class="endless-scene">
          <div class="endless-world">
            ${planesHtml}
          </div>
        </div>

        <div class="endless-title-wrap">
          <span class="endless-eyebrow">${eyebrow}</span>
          <h1 class="endless-title">${title}</h1>
          <p class="endless-subline">${subline}</p>
        </div>

        <div class="endless-footer">
          <svg
            class="endless-globe"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            height="24"
            width="24"
            aria-hidden="true"
          >
            <path
              stroke="currentColor"
              stroke-width="1"
              d="M23 12c0 -6.075 -4.925 -11 -11 -11m11 11c0 6.075 -4.925 11 -11 11m11 -11c0 2.21 -4.925 4 -11 4S1 14.21 1 12M12 1C5.925 1 1 5.925 1 12M12 1c2.761 0 5 4.925 5 11s-2.239 11 -5 11m0 -22C9.239 1 7 5.925 7 12s2.239 11 5 11M1 12c0 6.075 4.925 11 11 11"
            />
          </svg>
          <p class="endless-caption">${caption}</p>
        </div>
      </div>
    </section>
  `
}

/**
 * Initializes the 3D GSAP perspective corridor driven by a single synchronized
 * ScrollTrigger across the sticky scroll distance.
 */
export function initEndlessCorridor(rootSelector = '.endless-root') {
  const root = typeof rootSelector === 'string' ? document.querySelector(rootSelector) : rootSelector
  if (!root) return () => {}

  const world = root.querySelector('.endless-world')
  if (!world) return () => {}

  const planes = Array.from(world.querySelectorAll('.endless-plane'))
  if (!planes.length) return () => {}

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  gsap.set(world, { force3D: true })

  let layout = getLayout()
  const planeData = planes.map((plane, index) => {
    const isLeft = index % 2 === 0
    return {
      plane,
      isLeft,
      yBand: (index % 3) - 1,
      startProgress: index / TOTAL,
      lastZIndex: -1,
    }
  })

  const applyLayout = () => {
    layout = getLayout()
    const { planeW, planeH } = layout
    planeData.forEach(({ plane }) => {
      plane.style.width = `${planeW}px`
      plane.style.height = `${planeH}px`
    })
  }

  const updatePlanes = (scrollProgress) => {
    const travel = scrollProgress * 1.25
    for (let i = 0; i < planeData.length; i++) {
      const item = planeData[i]
      const cycleProgress = (travel + item.startProgress) % 1
      const z = Z_FAR + cycleProgress * RANGE
      const opacity = opacityForProgress(cycleProgress)
      const nextZIndex = Math.round(cycleProgress * 1000)

      const x = item.isLeft ? -layout.offsetX : layout.offsetX
      const y = item.yBand * layout.offsetYStep
      const rotY = item.isLeft ? layout.angle : -layout.angle
      item.plane.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotY}deg)`
      item.plane.style.opacity = opacity.toFixed(3)
      if (nextZIndex !== item.lastZIndex) {
        item.lastZIndex = nextZIndex
        item.plane.style.zIndex = String(nextZIndex)
      }
    }
  }

  applyLayout()
  updatePlanes(0)

  let st = null
  if (!reduceMotion) {
    st = ScrollTrigger.create({
      trigger: root,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1.2,
      onUpdate: (self) => updatePlanes(self.progress),
    })
  }

  const handleResize = () => {
    applyLayout()
    updatePlanes(st ? st.progress : 0)
    ScrollTrigger.refresh()
  }

  window.addEventListener('resize', handleResize, { passive: true })

  return () => {
    window.removeEventListener('resize', handleResize)
    st?.kill()
    gsap.killTweensOf(planes)
  }
}
