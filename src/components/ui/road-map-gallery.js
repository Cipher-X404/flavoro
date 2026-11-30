/* ===========================================================================
   Road Map Gallery — Vanilla JS & GSAP Implementation
   ---------------------------------------------------------------------------
   Tailored specifically for Flavoro Restaurant (742 Emberwood Lane, Hayes Valley, SF).
   Instead of a rail transit map, this diagram renders real arterial road
   corridors and notable landmarks leading guests from major city points
   straight to Flavoro's wood-fired hearth.

   The business (Flavoro Hearth) is the most prominent, highlighted, and
   illuminated destination on the sheet with a glowing beacon, triple concentric
   radar rings, and a lit gold core.
   =========================================================================== */

export const ROAD_CORRIDORS = [
  {
    id: 'civic',
    name: 'Civic & Cultural District',
    short: 'City Hall / Symphony / Opera',
    tone: 1, // Ember Gold
    badge: 'Historic Landmarks',
    color: '#ef8318',
  },
  {
    id: 'performing',
    name: 'Performing Arts Corridor',
    short: 'Davies / SFJAZZ / Patricia\'s Green',
    tone: 2, // Terracotta Amber
    badge: 'Music & Arts',
    color: '#f88a08',
  },
  {
    id: 'hayes',
    name: 'Hayes Valley Promenade',
    short: 'Octavia / Blue Bottle / Boutiques',
    tone: 4, // Sage Evergreen
    badge: 'Shopping & Cafes',
    color: '#34c759',
  },
]

export const NOTABLE_JUNCTIONS = [
  // Corridor 0: Civic & Cultural District
  {
    id: 'civic-center-plaza',
    line: 0,
    order: 0,
    name: 'Civic Center Plaza',
    tag: 'City Hall Gateway',
    time: '12 min walk · Historic District',
    note: 'Start at the iconic San Francisco City Hall. Head west on Grove Street through the heart of civic architecture.',
    image: '/images/market-fish.jpg',
    x: 160,
    y: 390,
  },
  {
    id: 'asian-art-museum',
    line: 0,
    order: 1,
    name: 'Asian Art Museum',
    tag: 'Cultural Landmark',
    time: '9 min walk · Museum District',
    note: 'Pass the renowned Asian Art Museum on Larkin Street. Continue west as the neighborhood transitions to Hayes Valley.',
    image: '/images/breakfast.jpg',
    x: 350,
    y: 430,
  },
  {
    id: 'hayes-valley-playground',
    line: 0,
    order: 2,
    name: 'Hayes Valley Playground',
    tag: 'Community Green',
    time: '5 min walk · Neighborhood Heart',
    note: 'Cross through the vibrant playground park where locals gather. Hayes Valley\'s residential charm begins here.',
    image: '/images/chef-team.jpg',
    x: 640,
    y: 410,
  },

  // Corridor 1: Performing Arts Corridor
  {
    id: 'davies-symphony-hall',
    line: 1,
    order: 0,
    name: 'Davies Symphony Hall',
    tag: 'SF Symphony Home',
    time: '10 min walk · Performing Arts',
    note: 'Begin at Davies Symphony Hall on Van Ness Avenue. Follow Grove Street west into the heart of Hayes Valley.',
    image: '/images/cocktails.jpg',
    x: 170,
    y: 190,
  },
  {
    id: 'sf-jazz-center',
    line: 1,
    order: 1,
    name: 'SFJAZZ Center',
    tag: 'Jazz District',
    time: '7 min walk · Music Quarter',
    note: 'Pass the stunning SFJAZZ Center on Franklin Street. The neighborhood\'s artistic energy surrounds you.',
    image: '/images/private-dining.jpg',
    x: 400,
    y: 165,
  },
  {
    id: 'patricia-green',
    line: 1,
    order: 2,
    name: 'Patricia\'s Green',
    tag: 'Central Plaza',
    time: '4 min walk · Pedestrian Park',
    note: 'Arrive at Patricia\'s Green, Hayes Valley\'s beloved community park. Artisan shops and cafes line both sides.',
    image: '/images/chef-portrait.jpg',
    x: 670,
    y: 200,
  },

  // Corridor 2: Hayes Valley Promenade
  {
    id: 'octavia-boulevard',
    line: 2,
    order: 0,
    name: 'Octavia Boulevard',
    tag: 'Tree-Lined Promenade',
    time: '8 min walk · Modern Boulevard',
    note: 'Start where the old freeway once stood. This beautiful tree-lined boulevard transformed the neighborhood.',
    image: '/images/garden-salad.jpg',
    x: 290,
    y: 300,
  },
  {
    id: 'blue-bottle-coffee',
    line: 2,
    order: 1,
    name: 'Blue Bottle Coffee Kiosk',
    tag: 'Hayes Valley Icon',
    time: '5 min walk · Coffee Culture',
    note: 'Pass the famous Blue Bottle coffee kiosk on Linden Street. This tiny structure sparked a coffee revolution.',
    image: '/images/hero-pasta.jpg',
    x: 580,
    y: 305,
  },
  {
    id: 'hayes-street-corridor',
    line: 2,
    order: 2,
    name: 'Hayes Street Boutiques',
    tag: 'Shopping District',
    time: '2 min walk · Artisan Row',
    note: 'Stroll past independent boutiques, wine shops, and galleries. This is Hayes Valley at its most charming.',
    image: '/images/dessert.jpg',
    x: 770,
    y: 305,
  },

  // Central Shared Destination: Flavoro Hearth
  {
    id: 'flavoro-destination',
    line: -1,
    order: 99,
    name: 'Flavoro Hearth',
    tag: '★ DESTINATION · 742 EMBERWOOD LN',
    time: 'Door 742 · Hayes Valley, SF',
    note: '742 Emberwood Lane (at Franklin & Fell). Live-oak wood fire burning at 700°F, California grower gastronomy, and warm hospitality.',
    image: '/images/restaurant-interior.jpg',
    x: 880,
    y: 305,
    isDestination: true,
  },
]

const VIEW = { w: 1040, h: 560 }
const DESTINATION = { x: 880, y: 305 }

function roadCurveD(points) {
  if (!points || points.length < 2) return ''
  let d = `M ${points[0].x} ${points[0].y}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = i > 0 ? points[i - 1] : points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = i < points.length - 2 ? points[i + 2] : p2
    const cp1x = p1.x + (p2.x - p0.x) / 5
    const cp1y = p1.y + (p2.y - p0.y) / 5
    const cp2x = p2.x - (p3.x - p1.x) / 5
    const cp2y = p2.y - (p3.y - p1.y) / 5
    d += ` C ${Math.round(cp1x)} ${Math.round(cp1y)}, ${Math.round(cp2x)} ${Math.round(cp2y)}, ${p2.x} ${p2.y}`
  }
  return d
}

export function renderRoadMapGallery() {
  const line0Points = [
    NOTABLE_JUNCTIONS[0], // Civic Center Plaza
    NOTABLE_JUNCTIONS[1], // Asian Art Museum
    NOTABLE_JUNCTIONS[2], // Hayes Valley Playground
    DESTINATION,
  ]
  const line1Points = [
    NOTABLE_JUNCTIONS[3], // Davies Symphony Hall
    NOTABLE_JUNCTIONS[4], // SFJAZZ Center
    NOTABLE_JUNCTIONS[5], // Patricia\'s Green
    DESTINATION,
  ]
  const line2Points = [
    NOTABLE_JUNCTIONS[6], // Octavia Boulevard
    NOTABLE_JUNCTIONS[7], // Blue Bottle Coffee
    NOTABLE_JUNCTIONS[8], // Hayes Street Boutiques
    DESTINATION,
  ]

  const paths = [roadCurveD(line0Points), roadCurveD(line1Points), roadCurveD(line2Points)]

  return `
  <section class="rmap-wrap" data-rmap aria-labelledby="rmap-title">
    <!-- Header with filter buttons -->
    <div class="rmap-topbar">
      <div class="rmap-heading-box">
        <span class="rmap-tag"><i data-lucide="navigation"></i> HAYES VALLEY LANDMARKS &amp; ROUTES</span>
        <h3 id="rmap-title" class="rmap-title">The way to <em>Flavoro Hearth.</em></h3>
        <p class="rmap-desc">Three walking routes converge on 742 Emberwood Lane. Select any landmark or route line to view directions, travel times, and neighborhood highlights.</p>
      </div>

      <div class="rmap-corridor-tabs" role="tablist" aria-label="Walking Routes">
        <button type="button" class="rmap-tab is-active" data-corridor="all" role="tab" aria-selected="true">
          <span class="rmap-tab-dot rmap-tab-dot--all"></span>
          <span>All Routes</span>
        </button>
        ${ROAD_CORRIDORS.map(
          (c) => `
          <button type="button" class="rmap-tab" data-corridor="${c.id}" role="tab" aria-selected="false">
            <span class="rmap-tab-dot" style="background:${c.color}"></span>
            <span>${c.name.split('&')[0].trim()}</span>
          </button>
        `,
        ).join('')}
      </div>
    </div>

    <!-- The Interactive SVG Stage -->
    <div class="rmap-stage" id="rmap-stage">
      <svg class="rmap-svg" viewBox="0 0 ${VIEW.w} ${VIEW.h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Map showing walking routes to Flavoro">
        <defs>
          <pattern id="rmap-city-grid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M 36 0 L 0 0 0 36" fill="none" stroke="rgba(255, 255, 255, 0.04)" stroke-width="1" />
          </pattern>
          <radialGradient id="rmap-hearth-beacon-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#f88a08" stop-opacity="0.65" />
            <stop offset="40%" stop-color="#f88a08" stop-opacity="0.25" />
            <stop offset="100%" stop-color="#f88a08" stop-opacity="0" />
          </radialGradient>
        </defs>

        <rect width="${VIEW.w}" height="${VIEW.h}" fill="url(#rmap-city-grid)" />

        <!-- Road Lines (Casings, Surfaces, and Centre Dashes) -->
        ${paths
          .map(
            (d, i) => `
          <g class="rmap-corridor-group" data-corridor-line="${i}" style="--corridor-color:${ROAD_CORRIDORS[i].color};">
            <!-- Outer asphalt casing -->
            <path class="rmap-road-casing" d="${d}" />
            <!-- Inner road surface -->
            <path class="rmap-road-surface" d="${d}" />
            <!-- Centreline dashes -->
            <path class="rmap-road-centre" d="${d}" stroke="${ROAD_CORRIDORS[i].color}" />
            
            <!-- Moving Vehicle Marker -->
            <g class="rmap-vehicle" data-vehicle="${i}">
              <rect x="-14" y="-7" width="28" height="14" rx="4" fill="${ROAD_CORRIDORS[i].color}" stroke="#ffffff" stroke-width="1.8" />
              <circle cx="-5" cy="-3" r="1.5" fill="#ffffff" />
              <circle cx="5" cy="-3" r="1.5" fill="#ffffff" />
            </g>
          </g>
        `,
          )
          .join('')}

        <!-- Junction Stop Circles & Labels -->
        <g class="rmap-junctions-layer">
          ${NOTABLE_JUNCTIONS.filter((j) => !j.isDestination)
            .map(
              (j) => `
            <g class="rmap-junction-node" data-junction-id="${j.id}" data-corridor-id="${j.line}">
              <circle class="rmap-junction-pulse" cx="${j.x}" cy="${j.y}" r="8" stroke="${ROAD_CORRIDORS[j.line]?.color || '#f88a08'}" />
              <circle class="rmap-junction-base" cx="${j.x}" cy="${j.y}" r="8" stroke="${ROAD_CORRIDORS[j.line]?.color || '#f88a08'}" />
              <circle class="rmap-junction-core" cx="${j.x}" cy="${j.y}" r="3.5" fill="#ffffff" />
              <text class="rmap-junction-text" x="${j.x}" y="${j.y + 24}" text-anchor="middle">${j.name}</text>
              <text class="rmap-junction-time" x="${j.x}" y="${j.y + 38}" text-anchor="middle">${j.tag}</text>
            </g>
          `,
            )
            .join('')}
        </g>

        <!-- HIGHLIGHTED BUSINESS AREA: FLAVORO HEARTH -->
        <g class="rmap-destination-node" data-junction-id="flavoro-destination" transform="translate(${DESTINATION.x}, ${DESTINATION.y})">
          <!-- Concentric Ambient Radar Pulse Waves -->
          <circle class="rmap-dest-halo" cx="0" cy="0" r="70" fill="url(#rmap-hearth-beacon-glow)" />
          <circle class="rmap-dest-wave rmap-dest-wave--1" cx="0" cy="0" r="42" />
          <circle class="rmap-dest-wave rmap-dest-wave--2" cx="0" cy="0" r="30" />
          <circle class="rmap-dest-ring" cx="0" cy="0" r="22" />
          <circle class="rmap-dest-dot" cx="0" cy="0" r="15" />
          <text class="rmap-dest-num" x="0" y="5" text-anchor="middle">742</text>
          
          <!-- Crown Destination Badge -->
          <g class="rmap-dest-flag" transform="translate(0, -38)">
            <rect x="-82" y="-14" width="164" height="26" rx="13" fill="#17120e" stroke="#f88a08" stroke-width="1.8" />
            <text x="0" y="4" text-anchor="middle" font-size="10.5" font-weight="800" fill="#f88a08" letter-spacing="0.12em">★ FLAVORO HEARTH</text>
          </g>

          <text class="rmap-dest-sub" x="0" y="42" text-anchor="middle">742 Emberwood Lane · Hayes Valley</text>
        </g>
      </svg>

      <!-- Floating Interactive Preview Card (Shown on Hover/Focus) -->
      <div id="rmap-card" class="rmap-card" aria-hidden="true" style="opacity:0;pointer-events:none;">
        <div class="rmap-card-inner">
          <div class="rmap-card-photo-wrap">
            <img id="rmap-card-img" src="" alt="Junction photo" loading="lazy">
            <span id="rmap-card-tag" class="rmap-card-tag"></span>
          </div>
          <div class="rmap-card-body">
            <strong id="rmap-card-title" class="rmap-card-title"></strong>
            <p id="rmap-card-time" class="rmap-card-time"></p>
            <p id="rmap-card-note" class="rmap-card-note"></p>
            <span class="rmap-card-prompt">Click to explore landmark ↗</span>
          </div>
        </div>
        <div id="rmap-card-tail" class="rmap-card-tail"></div>
      </div>
    </div>

    <!-- Notable Junctions Approach Cards List -->
    <div class="rmap-details-strip">
      <div class="rmap-strip-header">
        <h4>Ten Notable Hayes Valley Landmarks</h4>
        <span class="rmap-strip-sub">Select any landmark for detailed walking directions</span>
      </div>
      <div class="rmap-cards-grid">
        ${NOTABLE_JUNCTIONS.map(
          (j) => `
          <div class="rmap-junction-card ${j.isDestination ? 'is-destination' : ''}" data-junction-id="${j.id}" data-corridor-id="${j.line}" tabindex="0" role="button" aria-haspopup="dialog">
            <div class="rmap-card-thumb">
              <img src="${j.image}" alt="${j.name}" loading="lazy" onerror="this.src='/images/restaurant-interior.jpg'">
              ${j.isDestination ? '<span class="dest-badge">HEARTH</span>' : ''}
            </div>
            <div class="rmap-card-info">
              <span class="rmap-info-tag">${j.tag}</span>
              <strong class="rmap-info-name">${j.name}</strong>
              <span class="rmap-info-time">${j.time}</span>
            </div>
            <div class="rmap-card-arrow"><i data-lucide="arrow-up-right"></i></div>
          </div>
        `,
        ).join('')}
      </div>
    </div>

    <!-- Modal Dialog for Junction Detailed Directions -->
    <div id="rmap-dialog" class="rmap-dialog-overlay" role="dialog" aria-modal="true" aria-hidden="true" hidden>
      <div class="rmap-dialog-panel">
        <button type="button" class="rmap-dialog-close" id="rmap-dialog-close" aria-label="Close dialog">✕</button>
        <div class="rmap-dialog-media">
          <img id="rmap-dialog-img" src="" alt="">
        </div>
        <div class="rmap-dialog-content">
          <span id="rmap-dialog-tag" class="rmap-dialog-tag"></span>
          <h3 id="rmap-dialog-title" class="rmap-dialog-title"></h3>
          <p id="rmap-dialog-time" class="rmap-dialog-time"></p>
          <div class="rmap-dialog-rule"></div>
          <p id="rmap-dialog-note" class="rmap-dialog-note"></p>
          <div class="rmap-dialog-actions">
            <a id="rmap-dialog-maps" class="button button-primary" href="https://maps.google.com/?q=742+Emberwood+Lane,+San+Francisco,+CA+94102" target="_blank" rel="noopener noreferrer">
              <span>Navigate to Flavoro</span>
              <i data-lucide="external-link"></i>
            </a>
            <div class="rmap-dialog-steppers">
              <button type="button" id="rmap-dialog-prev" class="ios-chip-btn"><i data-lucide="chevron-left"></i> Prev</button>
              <button type="button" id="rmap-dialog-next" class="ios-chip-btn">Next <i data-lucide="chevron-right"></i></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
  `
}

export function initRoadMapGallery(root = document) {
  const section = root.querySelector('[data-rmap]')
  if (!section) return () => {}

  const stage = section.querySelector('#rmap-stage')
  const card = section.querySelector('#rmap-card')
  const cardImg = section.querySelector('#rmap-card-img')
  const cardTag = section.querySelector('#rmap-card-tag')
  const cardTitle = section.querySelector('#rmap-card-title')
  const cardTime = section.querySelector('#rmap-card-time')
  const cardNote = section.querySelector('#rmap-card-note')

  const dialog = section.querySelector('#rmap-dialog')
  const dialogClose = section.querySelector('#rmap-dialog-close')
  const dialogImg = section.querySelector('#rmap-dialog-img')
  const dialogTag = section.querySelector('#rmap-dialog-tag')
  const dialogTitle = section.querySelector('#rmap-dialog-title')
  const dialogTime = section.querySelector('#rmap-dialog-time')
  const dialogNote = section.querySelector('#rmap-dialog-note')
  const dialogPrev = section.querySelector('#rmap-dialog-prev')
  const dialogNext = section.querySelector('#rmap-dialog-next')

  let currentOpenIndex = -1
  let activeCorridor = 'all'

  // Map elements
  const junctionNodes = section.querySelectorAll('.rmap-junction-node, .rmap-destination-node')
  const junctionCards = section.querySelectorAll('.rmap-junction-card')
  const corridorGroups = section.querySelectorAll('.rmap-corridor-group')
  const corridorTabs = section.querySelectorAll('.rmap-tab')

  // Find junction data
  const getJunction = (id) => NOTABLE_JUNCTIONS.find((j) => j.id === id) || NOTABLE_JUNCTIONS[0]

  // Hover Card Logic
  const showCard = (j, anchorEl) => {
    if (!card || !stage) return
    const stageRect = stage.getBoundingClientRect()
    const anchorRect = anchorEl.getBoundingClientRect()

    cardImg.src = j.image
    cardTag.textContent = j.tag
    cardTitle.textContent = j.name
    cardTime.textContent = j.time
    cardNote.textContent = j.note

    const cardWidth = 240
    const cardHeight = 190
    let x = anchorRect.left - stageRect.left + anchorRect.width / 2 - cardWidth / 2
    let y = anchorRect.top - stageRect.top - cardHeight - 14

    // Keep within bounds
    x = Math.max(10, Math.min(stageRect.width - cardWidth - 10, x))
    if (y < 10) y = anchorRect.bottom - stageRect.top + 14

    card.style.left = `${x}px`
    card.style.top = `${y}px`
    card.style.opacity = '1'
  }

  const hideCard = () => {
    if (card) card.style.opacity = '0'
  }

  // Dialog Modal Logic
  const openDialog = (index) => {
    if (!dialog) return
    const j = NOTABLE_JUNCTIONS[index]
    if (!j) return
    currentOpenIndex = index

    dialogImg.src = j.image
    dialogTag.textContent = j.tag
    dialogTitle.textContent = j.name
    dialogTime.textContent = j.time
    dialogNote.textContent = j.note

    if (dialogPrev) dialogPrev.disabled = index === 0
    if (dialogNext) dialogNext.disabled = index === NOTABLE_JUNCTIONS.length - 1

    dialog.hidden = false
    dialog.setAttribute('aria-hidden', 'false')
    dialog.classList.add('is-open')
    document.body.style.overflow = 'hidden'
  }

  const closeDialog = () => {
    if (!dialog) return
    dialog.classList.remove('is-open')
    dialog.hidden = true
    dialog.setAttribute('aria-hidden', 'true')
    document.body.style.overflow = ''
  }

  // Filter corridor
  const setCorridor = (corridorId) => {
    activeCorridor = corridorId
    corridorTabs.forEach((tab) => {
      const active = tab.dataset.corridor === corridorId
      tab.classList.toggle('is-active', active)
      tab.setAttribute('aria-selected', String(active))
    })

    const lineIndex = corridorId === 'civic' ? 0 : corridorId === 'performing' ? 1 : corridorId === 'hayes' ? 2 : -1

    corridorGroups.forEach((group, i) => {
      const on = lineIndex === -1 || lineIndex === i
      group.style.opacity = on ? '1' : '0.18'
    })

    junctionNodes.forEach((node) => {
      if (node.classList.contains('rmap-destination-node')) return
      const cId = Number(node.dataset.corridorId)
      const on = lineIndex === -1 || lineIndex === cId
      node.style.opacity = on ? '1' : '0.2'
    })

    junctionCards.forEach((c) => {
      if (c.classList.contains('is-destination')) return
      const cId = Number(c.dataset.corridorId)
      const on = lineIndex === -1 || lineIndex === cId
      c.style.display = on ? 'flex' : 'none'
    })
  }

  // Bind Events
  junctionNodes.forEach((node) => {
    const id = node.dataset.junctionId
    const j = getJunction(id)
    node.addEventListener('pointerenter', () => showCard(j, node))
    node.addEventListener('pointerleave', hideCard)
    node.addEventListener('click', () => {
      hideCard()
      const idx = NOTABLE_JUNCTIONS.findIndex((item) => item.id === id)
      if (idx >= 0) openDialog(idx)
    })
  })

  junctionCards.forEach((c) => {
    const id = c.dataset.junctionId
    const idx = NOTABLE_JUNCTIONS.findIndex((item) => item.id === id)
    c.addEventListener('click', () => openDialog(idx))
    c.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        openDialog(idx)
      }
    })
  })

  corridorTabs.forEach((tab) => {
    tab.addEventListener('click', () => setCorridor(tab.dataset.corridor))
  })

  dialogClose?.addEventListener('click', closeDialog)
  dialog?.addEventListener('click', (e) => {
    if (e.target === dialog) closeDialog()
  })

  dialogPrev?.addEventListener('click', () => {
    if (currentOpenIndex > 0) openDialog(currentOpenIndex - 1)
  })
  dialogNext?.addEventListener('click', () => {
    if (currentOpenIndex < NOTABLE_JUNCTIONS.length - 1) openDialog(currentOpenIndex + 1)
  })

  const onKey = (e) => {
    if (!dialog || dialog.hidden) return
    if (e.key === 'Escape') closeDialog()
    if (e.key === 'ArrowLeft' && currentOpenIndex > 0) openDialog(currentOpenIndex - 1)
    if (e.key === 'ArrowRight' && currentOpenIndex < NOTABLE_JUNCTIONS.length - 1) openDialog(currentOpenIndex + 1)
  }
  window.addEventListener('keydown', onKey)

  // Animated Vehicles running along the road paths
  const vehicleEls = section.querySelectorAll('.rmap-vehicle')
  const pathEls = section.querySelectorAll('.rmap-road-centre')
  let vehicleRaf = 0
  let t = 0

  const runVehicles = () => {
    t += 0.0028
    if (t > 1) t = 0

    pathEls.forEach((path, i) => {
      const v = vehicleEls[i]
      if (!v || !path) return
      const length = path.getTotalLength()
      if (!length) return
      const pos = path.getPointAtLength((t * length) % length)
      const ahead = path.getPointAtLength(((t + 0.005) * length) % length)
      const angle = Math.atan2(ahead.y - pos.y, ahead.x - pos.x) * (180 / Math.PI)
      v.setAttribute('transform', `translate(${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}) rotate(${angle.toFixed(2)})`)
    })

    vehicleRaf = requestAnimationFrame(runVehicles)
  }

  vehicleRaf = requestAnimationFrame(runVehicles)

  return () => {
    cancelAnimationFrame(vehicleRaf)
    window.removeEventListener('keydown', onKey)
    document.body.style.overflow = ''
  }
}

export default { renderRoadMapGallery, initRoadMapGallery, NOTABLE_JUNCTIONS, ROAD_CORRIDORS }
