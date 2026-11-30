import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const CONTACT_HOURS = [
  { id: 'all', label: 'All 12 Frames', code: 'ROLL 04' },
  { id: '1600', label: '16:00 · Kindling', code: '3H TO DOORS' },
  { id: '1730', label: '17:30 · The Pass', code: 'FIRST LIGHT' },
  { id: '2015', label: '20:15 · Full Hearth', code: 'PEAK SERVICE' },
  { id: '2300', label: '23:00 · Last Embers', code: 'AFTER HOURS' },
]

const CONTACT_FRAMES = [
  {
    frame: '01A',
    hour: '1600',
    ratio: 'wide',
    src: '/images/editorial/hearth-coals.jpg',
    alt: 'Seasoned white oak burning down to red embers inside the open hearth',
    note: 'White oak stacked 3h before service',
    credit: 'Hearth Pit · 420°C',
  },
  {
    frame: '02A',
    hour: '1600',
    ratio: 'tall',
    src: '/images/breakfast.jpg',
    alt: 'Wild sourdough loaves and morning kitchen prep on wooden boards',
    note: '36-hour levain out of the deck',
    credit: 'Bakery Bench',
  },
  {
    frame: '03A',
    hour: '1600',
    ratio: 'square',
    src: '/images/market-fish.jpg',
    alt: 'Line-caught Pacific black cod and rockfish delivered fresh from Bodega Bay',
    note: 'Bodega Bay crate, still cold',
    credit: 'Receiving Door',
  },
  {
    frame: '04A',
    hour: '1730',
    ratio: 'landscape',
    src: '/images/editorial/dining-room.jpg',
    alt: 'Candles lit across walnut tables before the dining room opens',
    note: 'Room silent for ten more minutes',
    credit: 'Main Salon',
  },
  {
    frame: '05A',
    hour: '1730',
    ratio: 'tall',
    src: '/images/editorial/bartender.jpg',
    alt: 'First evening aperitifs shaken and poured behind the marble bar',
    note: 'Bitter citrus & bay laurel ice',
    credit: 'Bar Pass',
  },
  {
    frame: '06A',
    hour: '1730',
    ratio: 'square',
    src: '/images/garden-salad.jpg',
    alt: 'Sonoma bitter chicories dressed with grilled Meyer lemon and olive oil',
    note: 'Picked this morning in Sebastopol',
    credit: 'Garde Manger',
  },
  {
    frame: '07A',
    hour: '2015',
    ratio: 'wide',
    src: '/images/chef-team.jpg',
    alt: 'Cooks working shoulder to shoulder along the live hearth pass',
    note: 'Second seating, 8 tickets deep',
    credit: 'The Pass · Live',
  },
  {
    frame: '08A',
    hour: '2015',
    ratio: 'tall',
    src: '/images/chef-portrait.jpg',
    alt: 'Chef Matteo Vance inspecting seared meat over glowing oak grates',
    note: 'Listening to the sear',
    credit: 'Grate Two',
  },
  {
    frame: '09A',
    hour: '2015',
    ratio: 'landscape',
    src: '/images/menu/shared-pasta.jpg',
    alt: 'Hand-rolled tagliolini tossed with smoked butter and charred shallots',
    note: 'Rolled at noon, plated in 90 sec',
    credit: 'Pasta Station',
  },
  {
    frame: '10A',
    hour: '2015',
    ratio: 'square',
    src: '/images/editorial/natural-wine.jpg',
    alt: 'Uncorked coastal vintages catching candlelight on the cellar rail',
    note: '2019 Mendocino skin-contact',
    credit: 'Cellar Pour',
  },
  {
    frame: '11A',
    hour: '2300',
    ratio: 'tall',
    src: '/images/private-dining.jpg',
    alt: 'Lantern-lit garden terrace late at night after dinner plates clear',
    note: 'Last table still talking at midnight',
    credit: 'Garden Terrace',
  },
  {
    frame: '12A',
    hour: '2300',
    ratio: 'wide',
    src: '/images/menu/chocolate-dessert.jpg',
    alt: 'Warm hearth chocolate tart with smoked sea salt and crème fraîche',
    note: 'Residual heat only, fire banked',
    credit: 'Closing Plate',
  },
]

const DIPTYCHS = [
  {
    id: 'catch',
    index: '01',
    title: 'Soil & Sea to Sear',
    subtitle: 'Same-day coastal harvests brought straight into the heat of the pass.',
    leftLabel: 'DAWN · BODEGA BAY',
    rightLabel: 'DUSK · THE PASS',
    leftSrc: '/images/market-fish.jpg',
    leftAlt: 'Fresh day-boat Pacific catch on ice before service',
    rightSrc: '/images/hero-pasta.jpg',
    rightAlt: 'Finished hearth dish plated hot from the coals',
    meta: [
      ['TIME DELTA', '6 HOURS'],
      ['DISTANCE', '48 MILES'],
      ['HEAT', '700°F OAK'],
    ],
  },
  {
    id: 'room',
    index: '02',
    title: 'Stillness to Service',
    subtitle: 'An empty candlelit room at 5:15 PM becomes a warm chorus by 8:30.',
    leftLabel: '17:15 · BEFORE DOORS',
    rightLabel: '20:30 · FULL ROOM',
    leftSrc: '/images/editorial/dining-room.jpg',
    leftAlt: 'Quiet candlelit dining room before guests arrive',
    rightSrc: '/images/restaurant-interior.jpg',
    rightAlt: 'Warm glowing Flavoro dining room during evening service',
    meta: [
      ['COVERS', '72 SEATS'],
      ['SOUND', 'VINYL + HEARTH'],
      ['LIGHT', '2200K WAX'],
    ],
  },
  {
    id: 'cellar',
    index: '03',
    title: 'Cellar to Counter',
    subtitle: 'Living coastal bottles and smoked botanicals meeting at the marble bar.',
    leftLabel: 'THE CELLAR',
    rightLabel: 'THE POUR',
    leftSrc: '/images/editorial/natural-wine.jpg',
    leftAlt: 'Natural wine bottles resting in candlelight',
    rightSrc: '/images/cocktails.jpg',
    rightAlt: 'Smoked botanical cocktail garnished at the bar',
    meta: [
      ['GROWERS', '14 VINEYARDS'],
      ['INFUSION', 'CHARRED BAY'],
      ['SERVED', 'CELLAR COOL'],
    ],
  },
  {
    id: 'fire',
    index: '04',
    title: 'Raw Timber to Ember Plate',
    subtitle: 'White oak splits burn down all afternoon to kiss the final pastry.',
    leftLabel: '15:45 · WHITE OAK',
    rightLabel: '22:45 · LAST SWEET',
    leftSrc: '/images/editorial/hearth-coals.jpg',
    leftAlt: 'White oak logs glowing red inside the hearth',
    rightSrc: '/images/dessert.jpg',
    rightAlt: 'Hearth-roasted fruit and pastry dessert',
    meta: [
      ['TIMBER', 'SONOMA OAK'],
      ['BURN CYCLE', '7 HOURS'],
      ['FINISH', 'WOOD ASH'],
    ],
  },
]

const REEL_PLATES = [
  {
    num: '01',
    title: 'First Coal',
    caption: 'Split California white oak stacked at four, reduced to a crimson bed by six.',
    tag: 'HEARTH · 16:00',
    src: '/images/editorial/hearth-coals.jpg',
    align: 'top',
  },
  {
    num: '02',
    title: 'Hand-Cut Flour',
    caption: 'Heritage Petaluma wheat rolled thin enough to read newsprint through.',
    tag: 'PASTA · 17:10',
    src: '/images/menu/pasta-editorial.jpg',
    align: 'bottom',
  },
  {
    num: '03',
    title: 'The Quiet Room',
    caption: 'Beeswax tapers lit ten minutes before the first coat is taken at the door.',
    tag: 'SALON · 17:20',
    src: '/images/editorial/dining-room.jpg',
    align: 'center',
  },
  {
    num: '04',
    title: 'Citrus & Smoke',
    caption: 'Cold-pressed bergamot over a hand-chipped block, stirred with charred rosemary.',
    tag: 'BAR · 18:45',
    src: '/images/menu/cocktail.jpg',
    align: 'top',
  },
  {
    num: '05',
    title: 'Shoulder to Shoulder',
    caption: 'No shout, no pass bell — just eye contact across the eight-seat counter.',
    tag: 'PASS · 20:15',
    src: '/images/chef-team.jpg',
    align: 'bottom',
  },
  {
    num: '06',
    title: 'Sunday Morning Light',
    caption: 'Soft-poached farm eggs over hearth-charred sourdough when weekend doors open.',
    tag: 'MORNING · 10:30',
    src: '/images/menu/breakfast-eggs.jpg',
    align: 'center',
  },
  {
    num: '07',
    title: 'Under the Lanterns',
    caption: 'Heated stone and climbing jasmine where bottles stay open past midnight.',
    tag: 'TERRACE · 23:10',
    src: '/images/private-dining.jpg',
    align: 'top',
  },
]

const ROOM_INDEX = [
  {
    num: '01',
    name: 'The Open Hearth',
    detail: 'White oak grates, copper pans & eight counter seats',
    image: '/images/chef-portrait.jpg',
    href: '/pages/reservations.html?zone=hearth',
  },
  {
    num: '02',
    name: 'The Main Salon',
    detail: 'Curved walnut booths under 2200K candlelight',
    image: '/images/restaurant-interior.jpg',
    href: '/pages/reservations.html?zone=main',
  },
  {
    num: '03',
    name: 'The Living Cellar',
    detail: 'Low-intervention bottles & smoked botanical aperitifs',
    image: '/images/editorial/natural-wine.jpg',
    href: '/pages/menu.html#act-confections',
  },
  {
    num: '04',
    name: 'The Garden Terrace',
    detail: 'Lantern-lit olive trees for unhurried private suppers',
    image: '/images/private-dining.jpg',
    href: '/pages/private-dining.html',
  },
]

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Renders the bespoke editorial chapters below the 3D hero corridor on the Gallery page.
 */
export function renderGallerySections() {
  const firstDiptych = DIPTYCHS[0]

  return `
  <!-- CHAPTER 01 · DARKROOM CONTACT SHEET -->
  <section class="flg-sheet" id="gallery-contact-sheet" aria-labelledby="flg-sheet-title">
    <div class="flg-shell">
      <header class="flg-sheet-head">
        <div class="flg-sheet-intro">
          <p class="flg-kicker"><span class="flg-dot"></span> ARCHIVE ROLL 04 <span>/</span> HAYES VALLEY DARKROOM</p>
          <h2 class="flg-serif-title" id="flg-sheet-title">One evening,<br><em>twelve exposures.</em></h2>
        </div>
        <div class="flg-sheet-meta">
          <p>Shot on 35mm Tri-X &amp; Portra across a single Wednesday service—from the first split oak at four to residual embers at midnight.</p>
          <span class="flg-sheet-counter" data-sheet-count>SHOWING 12 / 12 FRAMES</span>
        </div>
      </header>

      <div class="flg-sheet-controls" role="tablist" aria-label="Filter contact sheet by service hour">
        ${CONTACT_HOURS.map((h, i) => `
          <button
            type="button"
            role="tab"
            class="flg-hour-btn${i === 0 ? ' is-active' : ''}"
            aria-selected="${i === 0 ? 'true' : 'false'}"
            data-hour-filter="${h.id}"
          >
            <span>${h.label}</span>
            <small>${h.code}</small>
          </button>
        `).join('')}
      </div>

      <div class="flg-contact-grid" data-contact-grid>
        ${CONTACT_FRAMES.map((item) => `
          <article class="flg-frame flg-frame--${item.ratio}" data-frame-hour="${item.hour}">
            <div class="flg-frame-top">
              <span class="flg-frame-num">FLV ${item.frame}</span>
              <span class="flg-frame-sprocket" aria-hidden="true"></span>
              <span class="flg-frame-credit">${escapeHtml(item.credit)}</span>
            </div>
            <button
              type="button"
              class="flg-frame-btn"
              data-lightbox="${item.src}"
              aria-label="Inspect frame ${item.frame}: ${escapeHtml(item.alt)}"
            >
              <img src="${item.src}" alt="${escapeHtml(item.alt)}" loading="lazy" decoding="async" />
              <span class="flg-frame-loupe" aria-hidden="true">
                <i data-lucide="maximize-2"></i>
                <span>INSPECT PLATE</span>
              </span>
            </button>
            <p class="flg-frame-note">${escapeHtml(item.note)}</p>
          </article>
        `).join('')}
      </div>
    </div>
  </section>

  <!-- CHAPTER 02 · TACTILE SPLIT-TONE DIPTYCHS -->
  <section class="flg-diptych" id="gallery-diptych" aria-labelledby="flg-diptych-title">
    <div class="flg-shell">
      <header class="flg-diptych-head">
        <div>
          <p class="flg-kicker flg-kicker--ink">CHAPTER 02 <span>/</span> BEFORE &amp; AFTER HEAT</p>
          <h2 class="flg-serif-title flg-serif-title--ink" id="flg-diptych-title">Drag the curtain<br><em>across the hour.</em></h2>
        </div>
        <p class="flg-diptych-lede">Every photograph in Flavoro belongs to a pair: the quiet raw state before service, and the transformation once wood smoke and guests fill the room.</p>
      </header>

      <div class="flg-diptych-layout">
        <div class="flg-diptych-tabs" role="tablist" aria-label="Select before and after diptych">
          ${DIPTYCHS.map((d, idx) => `
            <button
              type="button"
              role="tab"
              class="flg-diptych-tab${idx === 0 ? ' is-active' : ''}"
              aria-selected="${idx === 0 ? 'true' : 'false'}"
              data-diptych-select="${d.id}"
            >
              <span class="flg-tab-idx">${d.index}</span>
              <span class="flg-tab-copy">
                <strong>${escapeHtml(d.title)}</strong>
                <small>${escapeHtml(d.subtitle)}</small>
              </span>
              <i data-lucide="arrow-up-right" aria-hidden="true"></i>
            </button>
          `).join('')}
        </div>

        <div class="flg-diptych-stage-wrap">
          <div class="flg-diptych-stage" data-diptych-stage style="--split: 52%;">
            <img
              class="flg-diptych-base"
              data-diptych-right
              src="${firstDiptych.rightSrc}"
              alt="${escapeHtml(firstDiptych.rightAlt)}"
              loading="lazy"
            />
            <div class="flg-diptych-reveal">
              <img
                data-diptych-left
                src="${firstDiptych.leftSrc}"
                alt="${escapeHtml(firstDiptych.leftAlt)}"
                loading="lazy"
              />
            </div>
            <span class="flg-diptych-tag flg-diptych-tag--left" data-diptych-left-label>${escapeHtml(firstDiptych.leftLabel)}</span>
            <span class="flg-diptych-tag flg-diptych-tag--right" data-diptych-right-label>${escapeHtml(firstDiptych.rightLabel)}</span>
            <div class="flg-diptych-divider" aria-hidden="true">
              <span class="flg-diptych-knob">
                <i data-lucide="move-horizontal"></i>
              </span>
            </div>
            <input
              type="range"
              min="6"
              max="94"
              value="52"
              class="flg-diptych-range"
              data-diptych-range
              aria-label="Compare before and after moment"
            />
          </div>

          <dl class="flg-diptych-specs" data-diptych-specs>
            ${firstDiptych.meta.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}
          </dl>
        </div>
      </div>
    </div>
  </section>

  <!-- CHAPTER 03 · PINNED HORIZONTAL ARCHIVAL REEL -->
  <section class="flg-reel" id="gallery-reel" aria-labelledby="flg-reel-title">
    <div class="flg-reel-sticky" data-reel-sticky>
      <div class="flg-shell flg-reel-head">
        <div>
          <p class="flg-kicker">CHAPTER 03 <span>/</span> CURATED FOLIO</p>
          <h2 class="flg-serif-title" id="flg-reel-title">Slow plates <em>in passing.</em></h2>
        </div>
        <div class="flg-reel-progress-wrap">
          <span class="flg-reel-count" data-reel-count>01 / 07</span>
          <div class="flg-reel-bar" aria-hidden="true"><span data-reel-bar></span></div>
        </div>
      </div>

      <div class="flg-reel-viewport">
        <div class="flg-reel-track" data-reel-track>
          ${REEL_PLATES.map((plate) => `
            <article class="flg-reel-plate flg-reel-plate--${plate.align}">
              <div class="flg-reel-plate-meta">
                <span>PLATE ${plate.num}</span>
                <span>${escapeHtml(plate.tag)}</span>
              </div>
              <button
                type="button"
                class="flg-reel-media"
                data-lightbox="${plate.src}"
                aria-label="Open archival plate ${plate.num}: ${escapeHtml(plate.title)}"
              >
                <img src="${plate.src}" alt="${escapeHtml(plate.title)}" loading="lazy" decoding="async" />
              </button>
              <div class="flg-reel-copy">
                <h3>${escapeHtml(plate.title)}</h3>
                <p>${escapeHtml(plate.caption)}</p>
              </div>
            </article>
          `).join('')}
        </div>
      </div>
    </div>
  </section>

  <!-- CHAPTER 04 · THE ROOM INDEX & INVITATION -->
  <section class="flg-index" id="gallery-rooms" aria-labelledby="flg-index-title">
    <div class="flg-shell flg-index-grid">
      <div class="flg-index-main">
        <p class="flg-kicker">CHAPTER 04 <span>/</span> STEP INSIDE THE FRAME</p>
        <h2 class="flg-serif-title" id="flg-index-title">See the room.<br><em>Take a seat in it.</em></h2>

        <div class="flg-room-list" data-room-list>
          ${ROOM_INDEX.map((room, i) => `
            <a
              href="${room.href}"
              class="flg-room-item${i === 0 ? ' is-active' : ''}"
              data-room-preview="${room.image}"
              data-room-alt="${escapeHtml(room.name)}"
            >
              <span class="flg-room-num">${room.num}</span>
              <span class="flg-room-text">
                <strong>${escapeHtml(room.name)}</strong>
                <small>${escapeHtml(room.detail)}</small>
              </span>
              <i data-lucide="arrow-up-right" aria-hidden="true"></i>
            </a>
          `).join('')}
        </div>

        <div class="flg-index-actions">
          <a href="/pages/reservations.html" class="fla-btn fla-btn--accent magnetic">
            <span>Reserve a table</span>
            <i data-lucide="calendar-days"></i>
          </a>
          <a href="/pages/menu.html" class="fla-btn fla-btn--ghost">
            <span>Explore the menu</span>
            <i data-lucide="arrow-up-right"></i>
          </a>
        </div>
      </div>

      <aside class="flg-index-preview" aria-hidden="true">
        <figure class="flg-index-frame">
          <img
            src="${ROOM_INDEX[0].image}"
            alt=""
            data-room-preview-img
          />
          <figcaption data-room-preview-caption>01 / THE OPEN HEARTH</figcaption>
        </figure>
      </aside>
    </div>
  </section>

  <!-- LIGHTBOX MODAL (wired automatically by main.js) -->
  <div class="lightbox" data-lightbox-modal role="dialog" aria-modal="true" aria-label="Full-screen photograph viewer">
    <button type="button" class="lightbox-close" aria-label="Close photograph viewer">
      <i data-lucide="x"></i>
    </button>
    <img src="" alt="Expanded gallery plate" />
    <div class="lightbox-controls">
      <button type="button" data-lightbox-prev aria-label="Previous plate">← Previous</button>
      <span data-lightbox-count>1 / 1</span>
      <button type="button" data-lightbox-next aria-label="Next plate">Next →</button>
    </div>
  </div>
  `
}

/**
 * Initializes interactive filtering, split-curtain diptychs, horizontal
 * archival reel scrubbing, and room-index previews on the Gallery page.
 */
export function initGallerySections() {
  const cleanups = []
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // 1. Contact Sheet Hour Filter
  const hourBtns = [...document.querySelectorAll('[data-hour-filter]')]
  const frames = [...document.querySelectorAll('[data-frame-hour]')]
  const countEl = document.querySelector('[data-sheet-count]')

  if (hourBtns.length && frames.length) {
    const applyHourFilter = (hour) => {
      let visibleCount = 0
      frames.forEach((frame) => {
        const matches = hour === 'all' || frame.dataset.frameHour === hour
        frame.classList.toggle('is-dimmed', !matches)
        if (matches) visibleCount += 1
      })
      if (countEl) {
        countEl.textContent = hour === 'all'
          ? `SHOWING ${frames.length} / ${frames.length} FRAMES`
          : `HIGHLIGHTING ${visibleCount} OF ${frames.length} FRAMES`
      }
      hourBtns.forEach((btn) => {
        const active = btn.dataset.hourFilter === hour
        btn.classList.toggle('is-active', active)
        btn.setAttribute('aria-selected', String(active))
      })
    }

    hourBtns.forEach((btn) => {
      const onClick = () => applyHourFilter(btn.dataset.hourFilter)
      btn.addEventListener('click', onClick)
      cleanups.push(() => btn.removeEventListener('click', onClick))
    })
  }

  // 2. Interactive Split-Curtain Diptych
  const stage = document.querySelector('[data-diptych-stage]')
  const rangeInput = document.querySelector('[data-diptych-range]')
  const diptychBtns = [...document.querySelectorAll('[data-diptych-select]')]
  const leftImg = document.querySelector('[data-diptych-left]')
  const rightImg = document.querySelector('[data-diptych-right]')
  const leftLabel = document.querySelector('[data-diptych-left-label]')
  const rightLabel = document.querySelector('[data-diptych-right-label]')
  const specsEl = document.querySelector('[data-diptych-specs]')

  if (stage && rangeInput) {
    const setSplit = (pct) => {
      const clamped = Math.max(6, Math.min(94, pct))
      stage.style.setProperty('--split', `${clamped.toFixed(1)}%`)
      rangeInput.value = String(Math.round(clamped))
    }

    const onInput = (e) => setSplit(Number(e.target.value))
    rangeInput.addEventListener('input', onInput)
    cleanups.push(() => rangeInput.removeEventListener('input', onInput))

    let draggingSplit = false
    const updateFromPointer = (clientX) => {
      const rect = stage.getBoundingClientRect()
      if (!rect.width) return
      setSplit(((clientX - rect.left) / rect.width) * 100)
    }

    const onDown = (e) => {
      draggingSplit = true
      stage.setPointerCapture?.(e.pointerId)
      updateFromPointer(e.clientX)
    }
    const onMove = (e) => {
      if (!draggingSplit) return
      updateFromPointer(e.clientX)
    }
    const onUp = () => { draggingSplit = false }

    stage.addEventListener('pointerdown', onDown)
    stage.addEventListener('pointermove', onMove)
    stage.addEventListener('pointerup', onUp)
    stage.addEventListener('pointercancel', onUp)
    cleanups.push(() => {
      stage.removeEventListener('pointerdown', onDown)
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerup', onUp)
      stage.removeEventListener('pointercancel', onUp)
    })

    diptychBtns.forEach((btn) => {
      const onClick = () => {
        const match = DIPTYCHS.find((d) => d.id === btn.dataset.diptychSelect)
        if (!match) return
        diptychBtns.forEach((other) => {
          const active = other === btn
          other.classList.toggle('is-active', active)
          other.setAttribute('aria-selected', String(active))
        })
        if (leftImg) { leftImg.src = match.leftSrc; leftImg.alt = match.leftAlt }
        if (rightImg) { rightImg.src = match.rightSrc; rightImg.alt = match.rightAlt }
        if (leftLabel) leftLabel.textContent = match.leftLabel
        if (rightLabel) rightLabel.textContent = match.rightLabel
        if (specsEl) {
          specsEl.innerHTML = match.meta
            .map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`)
            .join('')
        }
        setSplit(52)
      }
      btn.addEventListener('click', onClick)
      cleanups.push(() => btn.removeEventListener('click', onClick))
    })
  }

  // 3. Pinned Horizontal Archival Reel (desktop ScrollTrigger)
  const reelSection = document.querySelector('#gallery-reel')
  const reelTrack = document.querySelector('[data-reel-track]')
  const reelBar = document.querySelector('[data-reel-bar]')
  const reelCount = document.querySelector('[data-reel-count]')

  if (reelSection && reelTrack && !reduceMotion && window.innerWidth >= 900) {
    const getScrollDistance = () => Math.max(0, reelTrack.scrollWidth - window.innerWidth + 120)

    const reelTween = gsap.to(reelTrack, {
      x: () => -getScrollDistance(),
      ease: 'none',
      scrollTrigger: {
        trigger: reelSection,
        start: 'top top',
        end: () => `+=${Math.max(900, getScrollDistance())}`,
        pin: true,
        scrub: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          if (reelBar) reelBar.style.transform = `scaleX(${self.progress.toFixed(3)})`
          if (reelCount) {
            const idx = Math.min(REEL_PLATES.length, Math.max(1, Math.round(self.progress * (REEL_PLATES.length - 1)) + 1))
            reelCount.textContent = `0${idx} / 0${REEL_PLATES.length}`
          }
        },
      },
    })
    cleanups.push(() => {
      reelTween.scrollTrigger?.kill()
      reelTween.kill()
    })
  }

  // 4. Room Index Hover / Focus Preview Swap
  const roomItems = [...document.querySelectorAll('[data-room-preview]')]
  const previewImg = document.querySelector('[data-room-preview-img]')
  const previewCaption = document.querySelector('[data-room-preview-caption]')

  if (roomItems.length && previewImg) {
    roomItems.forEach((item, index) => {
      const activate = () => {
        roomItems.forEach((other) => other.classList.toggle('is-active', other === item))
        const nextSrc = item.dataset.roomPreview
        if (nextSrc && previewImg.getAttribute('src') !== nextSrc) {
          previewImg.src = nextSrc
        }
        if (previewCaption) {
          const title = item.dataset.roomAlt || ''
          previewCaption.textContent = `0${index + 1} / ${title.toUpperCase()}`
        }
      }
      item.addEventListener('mouseenter', activate)
      item.addEventListener('focus', activate)
      cleanups.push(() => {
        item.removeEventListener('mouseenter', activate)
        item.removeEventListener('focus', activate)
      })
    })
  }

  return () => cleanups.forEach((fn) => fn())
}
