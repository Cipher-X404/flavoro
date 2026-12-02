import './admin-dashboard.css'
import './dashboard-os.css'
import { initDashboardOS, downloadFile, prepareDashboardPhoto } from './dashboard-os.js'
import { gsap } from 'gsap'
import {
  createIcons,
  Flame,
  CalendarDays,
  ClipboardList,
  UtensilsCrossed,
  Mail,
  BookOpen,
  Megaphone,
  Settings2,
  Bell,
  X,
  Check,
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
  ArrowUpRight,
  Search,
  Download,
  RotateCcw,
  Clock,
  Users,
  AlertTriangle,
  Globe,
  LogOut,
  Eye,
  Printer,
  Ban,
  Copy,
} from 'lucide'
import { isSignedIn, logout } from './local-auth.js'
import {
  getMenuItems,
  saveMenuItems,
  getTables,
  getSettings as getHouseSettings,
  resetCollection,
  resetAllData,
  exportSnapshot,
} from './data/store.js'
import {
  RESERVATION_STATUS,
  RESERVATION_STATUS_LABELS,
  KITCHEN_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  setReservationStatus,
  setKitchenStatus,
  assignTable,
  setPaymentStatus,
  cancelReservation,
  deleteReservation,
  listReservations,
  getAdminStats,
  getReservationDetails,
  getReservationMealOrder,
  getTodayReservations,
  saveAvailabilitySettings,
  toggleBlockedDate,
  toggleBlockedSlot,
  updateTableConfig,
  addTable,
  deleteTable,
} from './data/reservations.js'
import {
  ZONES,
  getFloorOverview,
  generateSlotTimes,
  isDateBlocked,
  getBlockedDateInfo,
  describeServiceWindow,
} from './data/availability.js'
import { isServiceDay, getServiceStatus, HOUSE } from './data/contact.js'
import { listCustomers, getCustomerDirectory, updateCustomer, getCustomerStats } from './data/customers.js'
import {
  getDashboardNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from './data/notifications.js'
import {
  INQUIRY_TOPICS,
  INQUIRY_STATUS,
  listInquiries,
  setInquiryStatus,
  listDispatchSubscribers,
} from './data/inquiries.js'
import {
  JOURNAL_STRANDS,
  JOURNAL_IMAGE_PRESETS,
  getPublishedPosts,
  getDraftPosts,
  saveDraft,
  publishPost,
  unpublishPost,
  deletePost,
  duplicatePost,
  countWords,
  readingMinutes,
} from './data/journal-store.js'
import {
  todayISO,
  formatDateLong,
  formatDateShort,
  formatTime12,
  addDays,
  weekdayIndex,
  WEEKDAY_LONG,
  relativeTimeLabel,
} from './data/datetime.js'
import { getUpdate, saveUpdate, getSettings as getSiteCopy, saveSettings as saveSiteCopy } from './dashboard-data.js'

const icons = {
  Flame, CalendarDays, ClipboardList, UtensilsCrossed, Mail, BookOpen, Megaphone, Settings2,
  Bell, X, Check, Plus, Pencil, Trash2, ChevronDown, ArrowUpRight, Search, Download, RotateCcw,
  Clock, Users, AlertTriangle, Globe, LogOut, Eye, Printer, Ban, Copy,
}

const drawIcons = () => createIcons({ icons, attrs: { 'aria-hidden': 'true' }, nameAttr: 'data-lucide' })

const root = document.querySelector('#dashboard')
root.classList.add('tp-root')
if (!isSignedIn('admin')) {
  location.replace('/pages/admin-login.html')
}

const escape = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const clean = (value) => String(value ?? '').trim().replace(/[<>]/g, '')
const money = (value) => `$${Number(value || 0).toFixed(2)}`
const when = (iso) => relativeTimeLabel(new Date(iso).getTime())
const stamp = (text, tone = '') => `<span class="tp-stamp ${tone}">${escape(text)}</span>`

/* ------------------------------------------------------------------ state */

const NAV = [
  ['service', 'flame', 'Today'],
  ['book', 'clipboard-list', 'Bookings'],
  ['floor', 'calendar-days', 'Floor'],
  ['carte', 'utensils-crossed', 'Menu'],
  ['letters', 'mail', 'Inbox'],
  ['journal', 'book-open', 'Journal'],
  ['notices', 'megaphone', 'Notices'],
  ['house', 'settings-2', 'Settings'],
]

let current = 'service'
let bookTab = 'bookings'
let menuQuery = ''
let menuCategory = 'all'
const bookFilters = { query: '', status: 'all', scope: 'upcoming', date: '' }
const openDockets = new Set()
let floorDate = todayISO()
let journalEditing = null // null | { post } while the editor sheet is up
let clockTimer = null

/* ------------------------------------------------------------------ toast */

function toast(text) {
  const el = root.querySelector('#tp-toast')
  if (!el) return
  el.textContent = text
  el.classList.add('is-visible')
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => el.classList.remove('is-visible'), 3200)
}

const fail = (error) => toast(error?.message || 'That change was refused. Check the values and try again.')

/* ------------------------------------------------------------------ shell */

function serviceLine() {
  const status = getServiceStatus()
  return `
    <span class="tp-dot ${status.open ? 'is-open' : ''}" aria-hidden="true"></span>
    <b>${escape(status.label)}</b>
    <span>·</span>
    <span>${escape(HOUSE.tzLabel)}</span>
    <span>·</span>
    <time id="tp-clock">${escape(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: HOUSE.timeZone }))}</time>
  `
}

function startClock() {
  if (clockTimer) clearInterval(clockTimer)
  const tick = () => {
    const el = root.querySelector('#tp-clock')
    if (el) el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: HOUSE.timeZone })
  }
  tick()
  clockTimer = setInterval(tick, 1000)
}

function shell() {
  const unread = getUnreadCount({ audience: 'admin' })
  root.innerHTML = `
    <a class="os-skip" href="#tp-main">Skip to content</a><main class="tp-main" id="tp-main" tabindex="-1"></main>

    <nav class="tp-rail-wrap" aria-label="Back of house sections">
      <div class="tp-rail" id="tp-rail">
        ${NAV.map(([id, ic, label]) => railItem(id, ic, label)).join('')}
        <span class="tp-rail-gap" aria-hidden="true"></span>
        <button type="button" class="tp-rail-item os-dock-utility" id="tp-bell" aria-label="Notifications${unread ? `, ${unread} unread` : ''}" aria-haspopup="dialog" aria-expanded="false"><i data-lucide="bell"></i>${unread ? `<span class="tp-bell-count">${unread}</span>` : ''}<span>Updates</span></button>
        <a class="tp-rail-item os-dock-utility" href="/index.html" aria-label="Return to website"><i data-lucide="globe"></i><span>Website</span></a>
        <button type="button" class="tp-rail-item os-dock-utility" data-signout aria-label="Sign out"><i data-lucide="log-out"></i><span>Sign out</span></button>
      </div>
    </nav>

    <div class="tp-scrim" id="tp-scrim" hidden></div>
    <aside class="tp-notif-panel" id="tp-notif" aria-hidden="true" role="dialog" aria-modal="true" aria-label="Notifications">
      <div class="tp-notif-head">
        <h2>Notifications</h2>
        <button type="button" class="tp-x" id="tp-notif-close" aria-label="Close notifications"><i data-lucide="x"></i></button>
      </div>
      <div class="tp-notif-toolbar">
        <span id="tp-notif-tally"></span>
        <button type="button" id="tp-notif-readall">Mark all read</button>
      </div>
      <div class="tp-notif-list" id="tp-notif-list"></div>
    </aside>

    <div class="tp-toast" id="tp-toast" role="status" aria-live="polite"></div>
    <div id="tp-modal-root"></div>
  `

  root.querySelector('[data-signout]').addEventListener('click', () => {
    logout('admin')
    location.replace('/pages/admin-login.html')
  })

  root.querySelector('#tp-bell').addEventListener('click', openNotifications)
  root.querySelector('#tp-notif-close').addEventListener('click', closeNotifications)
  root.querySelector('#tp-scrim').addEventListener('click', closeNotifications)
  root.querySelector('#tp-notif-readall').addEventListener('click', () => {
    markAllNotificationsRead({ audience: 'admin' })
    renderNotifications()
    refreshBell()
    toast('All notifications marked read.')
  })
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    if (root.querySelector('#tp-notif')?.classList.contains('is-open')) closeNotifications()
    const modal = root.querySelector('#tp-modal-root .tp-modal')
    if (modal) closeModal()
  })

  // Rail keyboard movement: arrows and Home/End move between sections.
  const rail = root.querySelector('#tp-rail')
  rail.addEventListener('keydown', (event) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
    if (!keys.includes(event.key)) return
    const items = [...rail.querySelectorAll('.tp-rail-item[data-nav]')]
    const index = items.indexOf(document.activeElement)
    if (index < 0) return
    event.preventDefault()
    const next = event.key === 'ArrowRight' ? index + 1
      : event.key === 'ArrowLeft' ? index - 1
      : event.key === 'Home' ? 0
      : items.length - 1
    const target = items[(next + items.length) % items.length]
    target.focus()
    target.click()
  })

  drawIcons()
  initDashboardOS(root)
  startClock()
}

function railItem(id, ic, label) {
  const badge = railBadge(id)
  return `
    <button type="button" class="tp-rail-item ${current === id ? 'is-active' : ''}" data-nav="${id}"
      aria-label="${label}${badge ? `, ${badge}` : ''}" ${current === id ? 'aria-current="page"' : ''}>
      <i data-lucide="${ic}"></i>
      <span class="tp-rail-label">${label}${badge ? `<b class="tp-dock-badge">${badge}</b>` : ''}</span>
    </button>
  `
}

/* Live counts on the rail, read from the stores each time the shell renders. */
function railBadge(id) {
  if (id === 'book') {
    const pending = getAdminStats().pending
    return pending || ''
  }
  if (id === 'letters') {
    const open = listInquiries().filter((item) => item.status === 'new').length
    return open || ''
  }
  if (id === 'journal') {
    const drafts = getDraftPosts().length
    return drafts || ''
  }
  return ''
}

function refreshRail() {
  const rail = root.querySelector('#tp-rail')
  if (!rail) return
  rail.querySelectorAll('.tp-rail-item[data-nav]').forEach((item) => {
    const id = item.dataset.nav
    const [ , ic, label ] = NAV.find(([nid]) => nid === id)
    const badge = railBadge(id)
    item.classList.toggle('is-active', id === current)
    if (id === current) item.setAttribute('aria-current', 'page')
    else item.removeAttribute('aria-current')
    item.setAttribute('aria-label', `${label}${badge ? `, ${badge}` : ''}`)
    item.innerHTML = `
      <i data-lucide="${ic}"></i>
      <span class="tp-rail-label">${label}${badge ? `<b class="tp-dock-badge">${badge}</b>` : ''}</span>
    `
  })
  drawIcons()
}

function refreshBell() {
  const bell = root.querySelector('#tp-bell')
  if (!bell) return
  const unread = getUnreadCount({ audience: 'admin' })
  bell.setAttribute('aria-label', `Notifications${unread ? `, ${unread} unread` : ''}`)
  bell.querySelector('.tp-bell-count')?.remove()
  if (unread) {
    const dot = document.createElement('span')
    dot.className = 'tp-bell-count'
    dot.textContent = unread
    bell.appendChild(dot)
  }
}

/* ------------------------------------------------------------------ show */

function show(panel) {
  current = NAV.some(([id]) => id === panel) ? panel : 'service'
  history.replaceState(null, '', `${location.pathname}${location.search}#${current}`)
  const main = root.querySelector('#tp-main')
  main.innerHTML = PANELS[current]()
  drawIcons()
  refreshRail()
  bind()
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.fromTo(main.children, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out', stagger: 0.04, clearProps: 'all' })
  }
  window.scrollTo({ top: 0, behavior: 'auto' })
}

function panelHead(tab, title, lead, actions = '') {
  return `
    <div class="tp-panel">
      <div class="tp-panel-head">
        <span class="tp-tab">${tab}</span>
        <div>
          <h1>${title}</h1>
          ${lead ? `<p class="tp-lead">${lead}</p>` : ''}
        </div>
        ${actions ? `<div class="tp-head-actions">${actions}</div>` : ''}
      </div>
  `
}

function sectionHead(title, count, actions = '') {
  return `
    <div class="tp-section-head">
      <h2>${title}</h2>
      <span class="tp-count">${count}</span>
      ${actions}
    </div>
  `
}

/* =========================================================================
   SERVICE — today's board
   ========================================================================= */

function servicePanel() {
  const stats = getAdminStats()
  const today = getTodayReservations().filter(r => !['cancelled', 'no_show'].includes(r.status)).sort((a,b) => a.time.localeCompare(b.time))
  const upcoming = listReservations({ upcomingOnly: true, sort: 'schedule' }).filter(r => ['confirmed','pending','seated'].includes(r.status))
  const arrivals = today.length ? today : upcoming.slice(0,4)
  const letters = listInquiries().filter(i => i.status === 'new')
  const tables = getFloorOverview(todayISO())
  const days = Array.from({length: 7}, (_, i) => {
    const date = addDays(todayISO(), i)
    const bookings = listReservations({date}).filter(r => !['cancelled','no_show'].includes(r.status))
    return {date, covers: bookings.reduce((n,r) => n + Number(r.partySize),0), count: bookings.length}
  })
  const max = Math.max(1, ...days.map(d => d.covers))
  const pending = listReservations({status:'pending', sort:'schedule'}).slice(0,3)
  return `
    <div class="os-mast"><span class="os-wordmark"><i data-lucide="flame"></i> flavoro<span class="os-mast-divider"></span><small>THE PASS</small></span><span class="os-date">${escape(new Date().toLocaleDateString('en-US', {weekday:'long', month:'long',day:'numeric'}))}<span class="os-local">On this browser</span></span></div>
    <section class="os-admin-intro">
      <div><div class="os-eyebrow"><span class="os-live-dot"></span> A GOOD EVENING STARTS HERE</div><h1>A little order.<br><em>A lot of soul.</em></h1><p>The details are yours. The evening is theirs.<br>Let’s make it one worth coming back for.</p><div class="os-intro-actions"><a class="os-button dark" href="/pages/reservations.html"><i data-lucide="plus"></i> New reservation</a><button class="os-button light" data-go="book">Open the book <i data-lucide="arrow-up-right"></i></button></div></div>
      <div class="os-service-photo"><img src="/images/restaurant-interior.jpg" alt="The warmly lit Flavoro dining room"><div class="os-photo-caption"><span class="os-live-dot"></span> THE HOUSE, RIGHT NOW <span>THE DINING ROOM</span></div><div class="os-photo-note"><span class="os-eyebrow">READY WHEN YOU ARE</span><strong>Set the scene.</strong><div class="tp-service-line" role="status">${serviceLine()}</div><button data-go="floor" aria-label="Manage the dining room"><i data-lucide="arrow-up-right"></i></button></div></div>
    </section>
    <section class="os-metrics" aria-label="Service snapshot">
      ${[[stats.todayCovers,'Expected covers','users','Across today’s bookings','book'],[today.length,'Tables booked','calendar-days','On the book for today','book'],[stats.pending,'To confirm','clock','A little attention needed','book'],[stats.kitchenQueue,'In the kitchen','utensils-crossed','Queued or being prepared','kitchen']].map(([n,label,ic,note,target]) => `<button class="os-metric" ${target === 'kitchen' ? 'data-kitchen' : `data-go="${target}"`}><span class="os-metric-label">${label}<i data-lucide="${ic}"></i></span><strong>${String(n).padStart(2,'0')}</strong><span class="os-metric-note">${target==='book' && label==='To confirm' && !n ? 'Everything is up to date' : note}<i data-lucide="arrow-up-right"></i></span></button>`).join('')}
    </section>
    <div class="os-admin-grid">
      <section class="os-card os-arrivals"><div class="os-card-head"><div><span class="os-eyebrow">THE GUEST LIST</span><h2>${today.length ? 'Tonight’s arrivals' : 'Next through the door'}<span class="os-inline-count">${arrivals.length}</span></h2></div><button class="os-text-link" data-go="book">View all <i data-lucide="arrow-up-right"></i></button></div>
      <div class="os-arrival-labels"><span>GUEST</span><span>SITTING</span><span>STATUS</span></div>
      ${arrivals.length ? arrivals.slice(0,4).map((r,i) => `<div class="os-arrival"><span class="os-guest-avatar tone-${i%3}">${escape((r.guest?.name || 'G').split(' ').map(n=>n[0]).slice(0,2).join(''))}</span><div class="os-guest-info"><b>${escape(r.guest?.name || 'Walk-in')}</b><small>${r.partySize} guests · ${escape(r.zoneName || r.tableName || 'Dining room')}</small></div><div class="os-arrival-time"><b>${escape(formatTime12(r.time))}</b><small>${escape(formatDateShort(r.date))}</small></div>${stamp(RESERVATION_STATUS_LABELS[r.status] || r.status, r.status)}<button class="os-round-button" data-go="book" aria-label="Open booking for ${escape(r.guest?.name)}"><i data-lucide="arrow-up-right"></i></button></div>`).join('') : '<div class="os-empty"><i data-lucide="calendar-days"></i><h3>A little room for possibility.</h3><p>No reservations on the horizon. New bookings will appear here.</p><a class="os-text-link" href="/pages/reservations.html">Make a reservation ↗</a></div>'}
      <div class="os-card-foot"><span class="os-live-dot"></span> Connected to the reservation book <button data-go="book" class="os-text-link">Manage bookings</button></div></section>
      <section class="os-card os-room"><div class="os-card-head"><div><span class="os-eyebrow">A PLACE FOR EVERYONE</span><h2>The room</h2></div><button class="os-round-button" data-go="floor" aria-label="Manage floor"><i data-lucide="arrow-up-right"></i></button></div><div class="os-floor-plan">${tables.slice(0,12).map((t,i) => `<button data-go="floor" class="os-floor-table ${t.status==='out_of_service' ? 'offline' : t.bookings.length ? 'booked' : ''} shape-${i%3}" aria-label="${escape(t.name)}, ${t.bookings.length} bookings, ${t.seats} seats"><span>${escape(t.name.replace(/Table /i,''))}</span><small>${t.seats} seats</small></button>`).join('')}</div><div class="os-floor-legend"><span><i></i>No bookings</span><span><i></i>Booked today</span><span>${tables.length} tables</span></div></section>
      <section class="os-card os-week"><div class="os-card-head"><div><span class="os-eyebrow">LOOKING A LITTLE AHEAD</span><h2>Seven evenings</h2></div><span class="os-soft-label">Expected covers</span></div><div class="os-week-bars">${days.map((d,i) => `<button data-day-view="${d.date}" aria-label="${formatDateShort(d.date)}, ${d.covers} covers, ${d.count} bookings"><b>${d.covers}</b><div class="os-bar-track"><span style="height:${Math.max(3,d.covers/max*100)}%" class="${i===0?'today':''}"></span></div><small>${i===0?'Today':new Date(d.date+'T12:00:00').toLocaleDateString('en-US',{weekday:'short'})}</small></button>`).join('')}</div></section>
      <section class="os-card os-attention"><div class="os-card-head"><div><span class="os-eyebrow">THE SMALL THINGS MATTER</span><h2>A moment of your time</h2></div><span class="os-attention-dot">${stats.pending+letters.length}</span></div>${pending.map(r=>`<button class="os-task" data-go="book"><span class="os-task-icon"><i data-lucide="calendar-days"></i></span><span><b>${escape(r.guest?.name || 'A guest')} is waiting</b><small>${r.partySize} guests · ${formatDateShort(r.date)} · Confirm their evening</small></span><i data-lucide="chevron-down" class="os-task-arrow"></i></button>`).join('')}<button class="os-task" data-go="letters"><span class="os-task-icon peach"><i data-lucide="mail"></i></span><span><b>${letters.length ? `${letters.length} letters to the house` : 'The inbox is all caught up'}</b><small>${letters.length ? 'A personal reply goes a long way.' : 'Concierge requests will find you here.'}</small></span><i data-lucide="arrow-up-right"></i></button><button class="os-task" data-go="journal"><span class="os-task-icon lavender"><i data-lucide="book-open"></i></span><span><b>${getDraftPosts().length} stories in the making</b><small>Your journal desk is ready when you are.</small></span><i data-lucide="arrow-up-right"></i></button></section>
    </div><footer class="os-footnote"><span>Made for the way we host.</span><span>FLAVORO · BACK OF HOUSE</span><span>Local preview · Changes stay in this browser</span></footer>`
}

/* =========================================================================
   THE BOOK — reservations ledger + guest directory
   ========================================================================= */

function bookPanel() {
  const actions = `
    <div class="tp-seg" role="tablist" aria-label="Book sections">
      <button type="button" role="tab" aria-selected="${bookTab === 'bookings'}" class="${bookTab === 'bookings' ? 'is-active' : ''}" data-book-tab="bookings">Bookings</button>
      <button type="button" role="tab" aria-selected="${bookTab === 'kitchen'}" class="${bookTab === 'kitchen' ? 'is-active' : ''}" data-book-tab="kitchen">Kitchen</button>
      <button type="button" role="tab" aria-selected="${bookTab === 'guests'}" class="${bookTab === 'guests' ? 'is-active' : ''}" data-book-tab="guests">Guest ledger</button>
    </div>
  `
  return `
    ${panelHead('The book', 'Every <em>table.</em>', 'The running ledger of the dining room — confirm, seat, reassign or release, and keep notes on the guests behind the bookings.', actions)}
    </div>
    ${bookTab === 'bookings' ? bookingsSection() : bookTab === 'kitchen' ? kitchenSection() : guestsSection()}
  `
}

function kitchenSection() {
  const queue = listReservations({sort:'schedule'}).filter(r => ['confirmed','seated'].includes(r.status) && ['queued','preparing','ready'].includes(r.kitchenStatus))
  return `<section class="tp-section">${sectionHead('At the pass', `${queue.length} active pre-orders`)}<div class="os-kitchen-grid">${queue.map(r => {
    const order = getReservationMealOrder(r.id)
    return `<article class="os-card os-kitchen-ticket"><span class="os-eyebrow">${escape(r.reference)} · ${escape(formatDateShort(r.date))}</span><h2>${escape(r.guest?.name || 'Guest')}</h2><p>${escape(formatTime12(r.time))} · ${r.partySize} guests · ${escape(r.tableName || r.zoneName || 'Unassigned')}</p>${r.dietary ? `<p class="os-allergy"><i data-lucide="alert-triangle"></i>${escape(r.dietary)}</p>`:''}<ul>${(order?.items || []).map(i=>`<li><b>${i.qty || i.quantity || 1} ×</b> ${escape(i.name)}</li>`).join('') || '<li>Open the booking for meal details.</li>'}</ul><label class="tp-label">Kitchen status<select data-book-kitchen="${r.id}">${Object.entries(KITCHEN_STATUS_LABELS).map(([v,l])=>`<option value="${v}" ${v===r.kitchenStatus?'selected':''}>${escape(l)}</option>`).join('')}</select></label><button class="os-text-link" data-book-details>Open reservations ↗</button></article>`
  }).join('') || '<div class="os-empty"><h3>A clear pass.</h3><p>Confirmed pre-orders appear here as they reach the kitchen.</p></div>'}</div></section>`
}

function bookingsSection() {
  const stats = getAdminStats()
  const today = todayISO()
  let list = listReservations({
    status: bookFilters.status,
    date: bookFilters.date || undefined,
    query: bookFilters.query || undefined,
    sort: bookFilters.scope === 'past' ? 'recent' : 'schedule',
  })
  if (bookFilters.scope === 'upcoming') {
    list = list.filter((r) => r.date >= today && ![RESERVATION_STATUS.cancelled, RESERVATION_STATUS.completed, RESERVATION_STATUS.no_show].includes(r.status))
  } else if (bookFilters.scope === 'past') {
    list = list.filter((r) => r.date < today || [RESERVATION_STATUS.cancelled, RESERVATION_STATUS.completed, RESERVATION_STATUS.no_show].includes(r.status))
  }

  return `
    <div class="tp-filters">
      <label class="tp-field-inline"><i data-lucide="search"></i>
        <input type="search" id="tp-book-q" placeholder="Name, reference, email…" value="${escape(bookFilters.query)}" aria-label="Search bookings">
      </label>
      <label class="tp-field-inline"><span style="font-size:11px;font-weight:700;letter-spacing:.12em;color:var(--ink-3)">STATUS</span>
        <select id="tp-book-status" aria-label="Filter by status">
          <option value="all">All statuses</option>
          ${Object.entries(RESERVATION_STATUS_LABELS).map(([value, label]) => `<option value="${value}" ${bookFilters.status === value ? 'selected' : ''}>${label}</option>`).join('')}
        </select>
      </label>
      <label class="tp-field-inline"><span style="font-size:11px;font-weight:700;letter-spacing:.12em;color:var(--ink-3)">DATE</span>
        <input type="date" id="tp-book-date" value="${escape(bookFilters.date)}" aria-label="Filter by date">
      </label>
      <div class="tp-seg" id="tp-book-scope">
        ${['upcoming', 'past', 'all'].map((scope) => `<button type="button" data-scope="${scope}" class="${bookFilters.scope === scope ? 'is-active' : ''}">${scope[0].toUpperCase() + scope.slice(1)}</button>`).join('')}
      </div>
      <button type="button" class="tp-btn line sm" id="tp-book-csv"><i data-lucide="download"></i> Export CSV</button><button type="button" class="tp-btn line sm" id="tp-book-clear">Clear filters</button><span id="tp-book-tally" style="font-size:10px;color:var(--ink-3);margin-left:auto">${list.length} ${list.length === 1 ? 'entry' : 'entries'} shown</span>
    </div>

    <div id="tp-book-results">${list.length ? `
      <div class="tp-ledger" id="tp-book-ledger">
        ${list.map((reservation, index) => docketRow(reservation, index)).join('')}
      </div>
    ` : `
      <p class="tp-empty">No bookings match this view. Widen the scope or clear the filters.</p>
    `}</div>
  `
}

function docketRow(reservation, index) {
  const s = reservation.status
  const isOpen = openDockets.has(reservation.id)
  const terminal = [RESERVATION_STATUS.cancelled, RESERVATION_STATUS.completed, RESERVATION_STATUS.no_show].includes(s)
  const primary = s === RESERVATION_STATUS.pending
    ? `<button type="button" class="tp-btn orange sm" data-book-act="confirm" data-id="${reservation.id}"><i data-lucide="check"></i><span>Confirm</span></button>`
    : s === RESERVATION_STATUS.confirmed
      ? `<button type="button" class="tp-btn sm" data-book-act="seat" data-id="${reservation.id}"><span>Seat</span></button>`
      : s === RESERVATION_STATUS.seated
        ? `<button type="button" class="tp-btn sm" data-book-act="complete" data-id="${reservation.id}"><span>Complete</span></button>`
        : ''
  return `
    <div class="tp-ledger-row ${isOpen ? 'is-open' : ''}">
      <span class="tp-index">${String(index + 1).padStart(2, '0')}</span>
      <span class="tp-when"><b>${escape(formatTime12(reservation.time))}</b><span>${escape(formatDateShort(reservation.date))}</span></span>
      <span class="tp-guest"><b>${escape(reservation.guest?.name || 'Walk-in')}</b><span>${escape(reservation.reference)}</span></span>
      <span class="tp-covers">${reservation.partySize}<span>covers</span></span>
      <span class="tp-table-cell"><b>${escape(reservation.tableName || 'Table on the night')}</b>${escape(reservation.zoneName || '')}</span>
      <span>${stamp(RESERVATION_STATUS_LABELS[s] || s, s)}</span>
      <span class="tp-row-actions">
        ${primary}
        <button type="button" class="tp-btn line sm" data-book-expand="${reservation.id}" aria-expanded="${isOpen}">
          <span>Details</span><i data-lucide="${isOpen ? 'chevron-down' : 'chevron-down'}"></i>
        </button>
        ${s === RESERVATION_STATUS.confirmed ? `<button type="button" class="tp-btn line sm" data-book-act="no-show" data-id="${reservation.id}"><span>No-show</span></button>` : ''}
        ${!terminal && s !== RESERVATION_STATUS.pending ? `<button type="button" class="tp-btn line sm" data-book-act="cancel" data-id="${reservation.id}"><i data-lucide="ban"></i><span>Release</span></button>` : ''}
        ${s === RESERVATION_STATUS.pending ? `<button type="button" class="tp-btn line sm" data-book-act="decline" data-id="${reservation.id}"><i data-lucide="ban"></i><span>Decline</span></button>` : ''}
      </span>
      ${isOpen ? docketDetail(reservation) : ''}
    </div>
  `
}

function docketDetail(reservation) {
  const details = getReservationDetails(reservation.id)
  const order = getReservationMealOrder(reservation.id)
  const tables = getTables()
  const lines = order?.items || []
  const total = lines.reduce((sum, line) => sum + Number(line.price || 0) * Number(line.qty || 0), 0)

  return `
    <div class="tp-docket">
      <div>
        <h4>Pre-order</h4>
        ${lines.length ? `
          <ul>
            ${lines.map((line) => `
              <li><b>${escape(line.name)}</b> × ${line.qty}<small>${money(line.price)} each</small></li>
            `).join('')}
          </ul>
          <div class="tp-total"><span>Pre-order total</span><span>${money(total)}</span></div>
        ` : '<p class="tp-section-note" style="margin-top:0">No pre-order — the table orders when seated.</p>'}
        <h4 style="margin-top:16px">Notes</h4>
        <p style="font-size:13px">${escape(details?.reservation?.notes || 'None left by the guest.')}</p>${reservation.dietary ? `<p class="os-allergy" style="margin-top:12px"><i data-lucide="alert-triangle"></i>${escape(reservation.dietary)}</p>` : ''}
      </div>
      <div>
        <h4>The arrangement</h4>
        <dl class="tp-kv">
          <dt>Reference</dt><dd>${escape(reservation.reference)}</dd>
          <dt>Guest</dt><dd>${escape(reservation.guest?.name || '')}<br><span style="color:var(--ink-3)">${escape(reservation.guest?.email || '')} ${escape(reservation.guest?.phone || '')}</span></dd>
          <dt>Occasion</dt><dd>${escape(details?.reservation?.occasion || '—')}</dd>
          <dt>Experience</dt><dd>${escape(details?.reservation?.experience || '—')}</dd>
          <dt>Booked</dt><dd>${escape(when(details?.reservation?.createdAt))} · via ${escape(details?.reservation?.source || 'site')}</dd>
        </dl>
        <label class="tp-label" style="margin-top:12px">Table
          <select data-book-assign="${reservation.id}">
            <option value="">Unassigned — table on the night</option>
            ${tables.map((table) => `<option value="${escape(table.id)}" ${reservation.tableId === table.id ? 'selected' : ''}>${escape(table.name)} · ${escape(table.zone)} · ${table.seats} seats</option>`).join('')}
          </select>
        </label>
      </div>
      <div>
        <h4>Kitchen &amp; payment</h4>
        <label class="tp-label">Kitchen
          <select data-book-kitchen="${reservation.id}">
            ${Object.entries(KITCHEN_STATUS_LABELS).map(([value, label]) => `<option value="${value}" ${reservation.kitchenStatus === value ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
        <label class="tp-label" style="margin-top:10px">Payment
          <select data-book-pay="${reservation.id}">
            ${Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => `<option value="${value}" ${reservation.paymentStatus === value ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
        <h4 style="margin-top:16px">History</h4>
        <ul>
          ${(details?.history || []).slice(0, 5).map((entry) => `<li><b>${escape(entry.summary || entry.action)}</b><small>${escape(when(entry.createdAt))} · ${escape(entry.actor || '')}</small></li>`).join('') || '<li class="tp-section-note" style="border:0">No history yet.</li>'}
        </ul>
        <div class="tp-row-actions" style="margin-top:14px">
          <button type="button" class="tp-btn line sm" data-book-act="reinstate" data-id="${reservation.id}" ${[RESERVATION_STATUS.cancelled, RESERVATION_STATUS.no_show].includes(reservation.status) ? '' : 'hidden'}><i data-lucide="rotate-ccw"></i><span>Reinstate</span></button>
          <button type="button" class="tp-btn line sm" data-book-act="delete" data-id="${reservation.id}"><i data-lucide="trash-2"></i><span>Remove record</span></button>
        </div>
      </div>
    </div>
  `
}

function guestsSection() {
  const directory = getCustomerDirectory()
  return `
    ${directory.length ? `
      <div class="tp-ledger">
        ${directory.map((guest, index) => {
          const stats = getGuestStatsInline(guest)
          return `
            <div class="tp-table-line">
              <span class="tp-index">${String(index + 1).padStart(2, '0')}</span>
              <span class="tp-t-name">${escape(guest.name || 'Unnamed')}${stamp(guest.type === 'registered' ? 'Registered' : 'Guest', guest.type === 'registered' ? '' : 'dim')}</span>
              <span class="tp-t-bookings">${escape(guest.email || '')}<br>${escape(guest.phone || '')}</span>
              <span class="tp-t-meta">${stats}</span>
              <span class="tp-t-bookings">${guest.lastBooking ? `Last: ${escape(formatDateShort(guest.lastBooking.date))} · ${escape(guest.lastBooking.reference)}` : 'No bookings yet'}</span>
              <span class="tp-t-bookings">${guest.notes ? escape(String(guest.notes).slice(0, 80)) : '<span style="color:var(--ink-3)">No notes</span>'}</span>
              <span class="tp-row-actions">
                <button type="button" class="tp-btn line sm" data-guest-notes="${guest.id}" data-name="${escape(guest.name || '')}"><i data-lucide="pencil"></i><span>Notes</span></button>
              </span>
            </div>
          `
        }).join('')}
      </div>
    ` : `
      <p class="tp-empty">The guest ledger is empty. It fills itself as people book and sign up.</p>
    `}
  `
}

function getGuestStatsInline(guest) {
  let stats = { totalBookings: 0, covers: 0 }
  try { stats = getCustomerStats(guest.id) } catch { /* a customer without bookings still shows a line */ }
  return `<b>${stats.totalBookings}</b> bookings · <b>${stats.covers}</b> covers enjoyed`
}

/* =========================================================================
   FLOOR — tables, blocked dates and sittings
   ========================================================================= */

function floorPanel() {
  const overview = getFloorOverview(floorDate)
  const settings = getHouseSettings()
  const blockedDate = isDateBlocked(floorDate)
  const blockedInfo = blockedDate ? getBlockedDateInfo(floorDate) : null
  const slots = generateSlotTimes(floorDate)
  const blockedSlots = (settings.blockedSlots || []).filter((entry) => entry.date === floorDate)
  const upcomingClosures = (settings.blockedDates || [])
    .map((entry) => (typeof entry === 'string' ? { date: entry, reason: 'Closed' } : entry))
    .filter((entry) => entry.date >= todayISO())
    .sort((a, b) => a.date.localeCompare(b.date))

  return `
    ${panelHead('The floor', 'The <em>room.</em>', 'Every table, zone and sitting for the chosen evening — with the dates the house keeps dark.', `
      <label class="tp-field-inline"><span style="font-size:11px;font-weight:700;letter-spacing:.12em;color:var(--ink-3)">EVENING</span>
        <input type="date" id="tp-floor-date" value="${escape(floorDate)}" aria-label="Floor date">
      </label>
      <button type="button" class="tp-btn orange" id="tp-add-table"><i data-lucide="plus"></i><span>Add table</span></button>
    `)}
    </div>

    ${blockedInfo ? `
      <div class="tp-form-error" style="margin-bottom:26px"><i data-lucide="alert-triangle" style="width:14px;height:14px;vertical-align:-2px"></i>
        The house is dark on this date — ${escape(blockedInfo.reason || 'closed')}. Bookings cannot land on it until it is unblocked below.</div>
    ` : ''}

    <div class="tp-section">
      ${sectionHead(formatDateLong(floorDate), describeServiceWindow(floorDate))}
      ${ZONES.map((zone) => {
        const tables = overview.filter((table) => table.zoneId === zone.id)
        if (!tables.length) return ''
        return `
          <div class="tp-zone">
            <div class="tp-zone-head"><h3>${escape(zone.name)}</h3><span>${tables.length} tables</span></div>
            <div class="tp-ledger">
              ${tables.map((table) => tableLine(table)).join('')}
            </div>
          </div>
        `
      }).join('')}
    </div>

    <div class="tp-section">
      ${sectionHead('Dark sittings', blockedSlots.length ? `${blockedSlots.length} held back` : 'All open')}
      ${slots.length ? `
        <div class="tp-filters">
          <label class="tp-field-inline"><span style="font-size:11px;font-weight:700;letter-spacing:.12em;color:var(--ink-3)">SITTING</span>
            <select id="tp-block-slot-time">${slots.map((time) => `<option value="${escape(time)}">${escape(formatTime12(time))}</option>`).join('')}</select>
          </label>
          <label class="tp-field-inline"><input type="text" id="tp-block-slot-reason" placeholder="Reason (private tasting…)" style="width:220px" aria-label="Reason"></label>
          <button type="button" class="tp-btn line sm" id="tp-block-slot"><i data-lucide="ban"></i><span>Hold back</span></button>
        </div>
      ` : '<p class="tp-empty">No sittings generated for this date.</p>'}
      ${blockedSlots.length ? `
        <div class="tp-ledger">
          ${blockedSlots.map((entry) => `
            <div class="tp-rule-row">
              <span class="tp-r-name">${escape(formatTime12(entry.time))}<small>${escape(entry.reason || 'Held back')}</small></span>
              <span class="tp-r-now">${stamp('Held', 'dim')}</span>
              <span class="tp-r-now"><button type="button" class="tp-btn line sm" data-unblock-slot="${escape(entry.time)}"><i data-lucide="rotate-ccw"></i><span>Release</span></button></span>
            </div>
          `).join('')}
        </div>
      ` : '<p class="tp-section-note">Every generated sitting is bookable.</p>'}
    </div>

    <div class="tp-section">
      ${sectionHead('Dark dates', upcomingClosures.length ? `${upcomingClosures.length} ahead` : 'None ahead')}
      <div class="tp-filters">
        <label class="tp-field-inline"><input type="date" id="tp-block-date" aria-label="Date to close"></label>
        <label class="tp-field-inline"><input type="text" id="tp-block-date-reason" placeholder="Reason (private event…)" style="width:220px" aria-label="Reason"></label>
        <button type="button" class="tp-btn line sm" id="tp-block-date-btn"><i data-lucide="ban"></i><span>Keep dark</span></button>
      </div>
      ${upcomingClosures.length ? `
        <div class="tp-ledger">
          ${upcomingClosures.map((entry) => `
            <div class="tp-rule-row">
              <span class="tp-r-name">${escape(formatDateLong(entry.date))}<small>${escape(entry.reason || 'Closed')}</small></span>
              <span class="tp-r-now">${stamp('Dark', 'dim')}</span>
              <span class="tp-r-now"><button type="button" class="tp-btn line sm" data-unblock-date="${escape(entry.date)}"><i data-lucide="rotate-ccw"></i><span>Open again</span></button></span>
            </div>
          `).join('')}
        </div>
      ` : '<p class="tp-section-note">Every evening on the horizon is bookable.</p>'}
    </div>
  `
}

function tableLine(table) {
  const bookings = table.bookings || []
  const out = table.status === 'out_of_service'
  return `
    <div class="tp-table-line ${out ? 'is-out' : ''}">
      <span class="tp-t-id">${escape(table.id)}</span>
      <span class="tp-t-name">${escape(table.name)}</span>
      <span class="tp-t-meta">${escape(table.zone)} · ${table.seats} seats${table.minSeats > 1 ? ` (from ${table.minSeats})` : ''}${Array.isArray(table.features) && table.features.length ? ` · ${escape(table.features.join(', '))}` : ''}</span>
      <span>${out ? stamp('Out of service', 'void') : stamp('In service')}</span>
      <span class="tp-t-bookings">${bookings.length ? bookings.map((booking) => `${escape(formatTime12(booking.time))} ${escape(booking.guest?.name || '')}`).join('<br>') : '<span style="color:var(--ink-3)">No bookings this evening</span>'}</span>
      <span class="tp-row-actions">
        <button type="button" class="tp-btn line sm" data-table-edit="${escape(table.id)}"><i data-lucide="pencil"></i><span>Edit</span></button>
        <button type="button" class="tp-btn line sm" data-table-toggle="${escape(table.id)}"><span>${out ? 'Return to service' : 'Take out of service'}</span></button>
        <button type="button" class="tp-btn line sm" data-table-delete="${escape(table.id)}"><i data-lucide="trash-2"></i><span>Remove</span></button>
      </span>
    </div>
  `
}

/* =========================================================================
   CARTE — the menu ledger
   ========================================================================= */

function cartePanel() {
  const items = getMenuItems()
  return `
    ${panelHead('The carte', 'A little <em>good taste.</em>', 'Every dish, price and dietary note the site and the pre-order system read. Changes take effect immediately.', `
      <button type="button" class="tp-btn orange" id="tp-add-dish"><i data-lucide="plus"></i><span>Add dish</span></button>
    `)}
    </div>

    <div class="os-menu-toolbar"><label class="os-menu-search"><i data-lucide="search"></i><input id="tp-menu-search" type="search" aria-label="Search menu dishes" placeholder="Find a dish, an ingredient…" value="${escape(menuQuery)}"></label><div class="tp-seg" aria-label="Filter dishes by service">${[['all','Everything'],['breakfast','Morning'],['lunch','Midday'],['dinner','Evening'],['drinks','Cellar']].map(([id,label])=>`<button data-menu-category="${id}" aria-pressed="${menuCategory===id}" class="${menuCategory===id?'is-active':''}">${label}</button>`).join('')}</div><span id="tp-menu-tally" aria-live="polite"></span></div>
    <div class="os-menu-studio">${items.map((item,index) => dishLine(item,index)).join('')}</div><p class="tp-empty" id="tp-menu-empty" hidden>No dishes match this view. Try another ingredient or service.</p>
  `
}

function dishLine(item, index) {
  const diet = Array.isArray(item.diet) ? item.diet.map((tag) => `<span class="tp-diet-mini">${escape(tag)}</span>`).join('') : ''
  const service = item.category === 'breakfast' ? 'Morning' : item.category === 'lunch' ? 'Midday' : item.category === 'drinks' ? 'Cellar' : 'Evening'
  return `
    <article class="tp-dish-line" data-menu-name="${escape(`${item.name} ${item.description || ''}`.toLowerCase())}" data-menu-service="${escape(item.category)}">
      <span class="tp-index">${String(index + 1).padStart(2, '0')}</span>
      <img src="${escape(item.image || '/images/hero-pasta.jpg')}" alt="" loading="lazy">
      <span class="tp-d-what"><span class="tp-d-name">${escape(item.name)}</span><span class="tp-d-desc">${escape(item.description || '')}</span></span>
      <span class="tp-d-cat">${escape(item.categoryLabel || item.category || '')} · ${service}${diet ? `<br>${diet}` : ''}</span>
      <span class="tp-d-price">${money(item.price)}</span>
      <span class="tp-row-actions">
        <button type="button" class="tp-btn line sm" data-dish-edit="${escape(item.id)}"><i data-lucide="pencil"></i><span>Edit</span></button>
        <button type="button" class="tp-btn line sm" data-dish-delete="${escape(item.id)}"><i data-lucide="trash-2"></i><span>Remove</span></button>
      </span>
    </article>
  `
}

/* =========================================================================
   LETTERS — concierge inquiries + the dispatch list
   ========================================================================= */

function lettersPanel() {
  const letters = listInquiries()
  const subs = listDispatchSubscribers()
  return `
    ${panelHead('The tray', 'Guest <em>letters.</em>', 'Requests that came through the concierge form, and the guests who asked to receive the dispatch.', '')}
    </div>

    <div class="tp-section">
      ${sectionHead('In the tray', `${letters.filter((l) => l.status === 'new').length} awaiting reply`)}
      ${letters.length ? `
        <div class="tp-ledger">
          ${letters.map((letter, index) => letterRow(letter, index)).join('')}
        </div>
      ` : '<p class="tp-empty">The tray is empty. When a guest writes through the contact page, the letter lands here.</p>'}
    </div>

    <div class="tp-section">
      ${sectionHead('The dispatch list', `${subs.length} subscribed`)}
      ${subs.length ? `
        <div class="tp-ledger">
          ${subs.map((sub, index) => `
            <div class="tp-rule-row">
              <span class="tp-index" style="font-size:inherit">${String(index + 1).padStart(2, '0')}</span>
              <span class="tp-r-name">${escape(sub.email)}<small>Since ${escape(formatDateShort(String(sub.createdAt || sub.since || '').slice(0, 10)))}</small></span>
              <span class="tp-r-now">${stamp('On the list')}</span>
            </div>
          `).join('')}
        </div>
      ` : '<p class="tp-section-note">Nobody has asked for the dispatch yet. The sign-up lives at the foot of the contact page.</p>'}
    </div>
  `
}

function letterRow(letter, index) {
  const s = letter.status
  return `
    <div class="tp-letter">
      <span class="tp-index">${String(index + 1).padStart(2, '0')}</span>
      <div class="tp-letter-body">
        <b>${escape(letter.name)}</b>
        <div class="tp-l-meta">${escape(letter.email)}${letter.phone ? ` · ${escape(letter.phone)}` : ''} · ${escape(letter.reference)} · ${escape(when(letter.createdAt))}</div>
        <p>${escape(letter.message)}</p>
        ${letter.statusNote ? `<p style="color:var(--ink-3);font-size:12.5px;margin-top:5px">Note: ${escape(letter.statusNote)}</p>` : ''}
      </div>
      <div class="tp-letter-side"><b>Topic</b>${escape(letter.topicLabel || INQUIRY_TOPICS[letter.topic] || letter.topic)}</div>
      <div class="tp-letter-side"><b>Party</b>${escape(letter.partySize || '—')}${letter.date ? `<br>${escape(letter.date)} ${escape(letter.window || '')}` : ''}</div>
      <span>${stamp(INQUIRY_STATUS[s] || s, s === 'new' ? 'pending' : s === 'answered' ? 'orange' : 'dim')}</span>
      <span class="tp-row-actions">
        <button type="button" class="tp-btn line sm" data-letter-reply="${escape(letter.reference)}"><i data-lucide="mail"></i><span>Reply in app</span></button>
        ${s === 'new' ? `<button type="button" class="tp-btn orange sm" data-letter-act="answered" data-ref="${escape(letter.reference)}"><i data-lucide="check"></i><span>Mark answered</span></button>` : ''}
        ${s !== 'closed' ? `<button type="button" class="tp-btn line sm" data-letter-act="closed" data-ref="${escape(letter.reference)}"><span>Close</span></button>` : ''}
        ${s !== 'new' ? `<button type="button" class="tp-btn line sm" data-letter-act="new" data-ref="${escape(letter.reference)}"><i data-lucide="rotate-ccw"></i><span>Reopen</span></button>` : ''}
      </span>
    </div>
  `
}

/* =========================================================================
   JOURNAL — the writing desk that feeds the site
   ========================================================================= */

function journalPanel() {
  const drafts = getDraftPosts()
  const published = getPublishedPosts()
  return `
    ${panelHead('The desk', 'Journal <em>desk.</em>', 'Drafts and published dispatches. Publishing moves a piece onto the public site with its own address.', `
      <button type="button" class="tp-btn orange" id="tp-new-post"><i data-lucide="plus"></i><span>New draft</span></button>
    `)}
    </div>

    <div class="tp-section">
      ${sectionHead('In the drawer', `${drafts.length} drafts`)}
      ${drafts.length ? `
        <div class="tp-ledger">
          ${drafts.map((post, index) => postLine(post, index)).join('')}
        </div>
      ` : '<p class="tp-empty">The drawer is empty. Start a draft and it waits here until it is ready.</p>'}
    </div>

    <div class="tp-section">
      ${sectionHead('On the site', `${published.length} published`)}
      ${published.length ? `
        <div class="tp-ledger">
          ${published.map((post, index) => postLine(post, index)).join('')}
        </div>
      ` : '<p class="tp-section-note">Nothing published yet. A piece needs a lead photograph and an author before it can go out.</p>'}
    </div>
  `
}

function postLine(post, index) {
  const isDraft = post.status === 'draft'
  return `
    <div class="tp-post-line">
      <span class="tp-index">${String(index + 1).padStart(2, '0')}</span>
      <span><span class="tp-p-title">${escape(post.title)}</span><br><span class="tp-p-meta">${escape(post.eyebrow || '')}</span></span>
      <span class="tp-p-meta">${escape(post.date || '')}<br>${countWords(post)} words · ${readingMinutes(post)} min</span>
      <span class="tp-p-meta">${escape(post.author || '—')}</span>
      <span>${stamp(isDraft ? 'Draft' : 'Published', isDraft ? 'pending' : '')}</span>
      <span class="tp-row-actions">
        <button type="button" class="tp-btn line sm" data-post-act="edit" data-id="${escape(post.id)}"><i data-lucide="pencil"></i><span>Edit</span></button>
        <button type="button" class="tp-btn line sm" data-post-act="preview" data-id="${escape(post.id)}"><i data-lucide="eye"></i><span>Proof</span></button>
        ${isDraft
          ? `<button type="button" class="tp-btn orange sm" data-post-act="publish" data-id="${escape(post.id)}"><i data-lucide="printer"></i><span>Publish</span></button>`
          : `<button type="button" class="tp-btn line sm" data-post-act="unpublish" data-id="${escape(post.id)}"><i data-lucide="rotate-ccw"></i><span>Unpublish</span></button>`}
        <button type="button" class="tp-btn line sm" data-post-act="duplicate" data-id="${escape(post.id)}"><i data-lucide="copy"></i><span>Duplicate</span></button>
        <button type="button" class="tp-btn line sm" data-post-act="delete" data-id="${escape(post.id)}" aria-label="Delete ${escape(post.title)}"><i data-lucide="trash-2"></i></button>
      </span>
    </div>
  `
}

/* =========================================================================
   NOTICES — the banner and the homepage words
   ========================================================================= */

function noticesPanel() {
  const notice = getUpdate() || {}
  const copy = getSiteCopy()
  return `
    ${panelHead('The noticeboard', 'What the <em>front says.</em>', 'Two messages reach guests before they ever book: the arrival banner and the homepage invitation. Both are composed here, proofed beside the form.', '')}
    </div>

    <div class="tp-section">
      ${sectionHead('Arrival banner', notice.enabled ? 'Live on the site' : 'Not showing')}
      <div class="tp-duo">
        <form class="tp-form" id="tp-notice-form">
          <label class="tp-label">Eyebrow<small>The small line above the heading</small>
            <input name="eyebrow" maxlength="45" value="${escape(notice.eyebrow || 'A note from the house')}">
          </label>
          <label class="tp-label">Heading
            <input name="title" maxlength="80" value="${escape(notice.title || '')}" placeholder="Game week begins Thursday">
          </label>
          <label class="tp-label">Message
            <textarea name="message" maxlength="300" rows="3" placeholder="What guests should know before they arrive…">${escape(notice.message || '')}</textarea>
          </label>
          <div class="tp-form-grid">
            <label class="tp-label">Button label<small>Optional</small>
              <input name="buttonLabel" maxlength="35" value="${escape(notice.buttonLabel || '')}" placeholder="See the menu">
            </label>
            <label class="tp-label">Button address<small>An internal page path</small>
              <input name="buttonUrl" maxlength="200" value="${escape(notice.buttonUrl || '')}" placeholder="/pages/menu.html">
            </label>
          </div>
          <label class="tp-check">
            <input type="checkbox" name="enabled" ${notice.enabled ? 'checked' : ''}>
            <span>Show on the site<small>The banner appears on every public page until it is cleared.</small></span>
          </label>
          <div class="tp-form-actions">
            <button type="submit" class="tp-btn orange"><i data-lucide="check"></i><span>Save &amp; show</span></button>
            <button type="button" class="tp-btn line" id="tp-notice-clear"><i data-lucide="trash-2"></i><span>Clear the banner</span></button>
          </div>
        </form>
        <div class="tp-proof">
          <span class="tp-proof-tag">Proof — as visitors see it</span>
          <div class="tp-proof-banner">
            <small data-proof="eyebrow">${escape(notice.eyebrow || 'A note from the house')}</small>
            <h3 data-proof="title">${escape(notice.title || 'A little something new at the table.')}</h3>
            <p data-proof="message">${escape(notice.message || 'The message you type appears here as you write it.')}</p>
            <span class="tp-proof-btn" data-proof="button">${escape(notice.buttonLabel || 'See the menu')} ↗</span>
          </div>
        </div>
      </div>
    </div>

    <div class="tp-section">
      ${sectionHead('Homepage invitation', 'The first words guests read')}
      <div class="tp-duo">
        <form class="tp-form" id="tp-copy-form">
          <div class="tp-form-grid thirds">
            <label class="tp-label">First line
              <input name="headline" maxlength="35" required value="${escape(copy.headline)}">
            </label>
            <label class="tp-label">Accent line
              <input name="accent" maxlength="35" required value="${escape(copy.accent)}">
            </label>
            <label class="tp-label">Closing line
              <input name="subline" maxlength="50" required value="${escape(copy.subline)}">
            </label>
          </div>
          <label class="tp-label">Hours line
            <input name="hours" maxlength="60" value="${escape(copy.hours || '')}">
          </label>
          <div class="tp-form-actions">
            <button type="submit" class="tp-btn orange"><i data-lucide="check"></i><span>Save the invitation</span></button>
          </div>
        </form>
        <div class="tp-proof">
          <span class="tp-proof-tag">Proof — homepage hero</span>
          <div class="tp-proof-hero">
            <h3 data-proof2="headline">${escape(copy.headline)}<br><em>${escape(copy.accent)}</em></h3>
            <p data-proof2="subline">${escape(copy.subline)}</p>
            <span class="tp-proof-hours" data-proof2="hours">${escape(copy.hours || '')}</span>
          </div>
        </div>
      </div>
    </div>
  `
}

/* =========================================================================
   HOUSE — service rules, opening hours, data tools
   ========================================================================= */

const HOUSE_RULES = [
  ['slotIntervalMinutes', 'Sitting interval', 'Minutes between generated sittings', 10],
  ['reservationDurationMinutes', 'Table duration', 'How long a table is held', 90],
  ['turnoverBufferMinutes', 'Turnover buffer', 'Breathing room before the next party', 15],
  ['lastSeatingOffsetMinutes', 'Last seating', 'Minutes before close the book stops', 60],
  ['leadTimeHours', 'Booking lead time', 'How soon before a sitting guests may book', 1],
  ['advanceBookingDays', 'Booking horizon', 'How far ahead the book opens', 60],
  ['minPartySize', 'Smallest party', 'Minimum covers accepted online', 1],
  ['maxPartySize', 'Largest party', 'Maximum covers accepted online', 8],
  ['depositPerGuest', 'Deposit per guest', 'Simulated hold at booking', 0],
]

function housePanel() {
  const settings = getHouseSettings()
  const days = [0, 1, 2, 3, 4, 5, 6]
  return `
    ${panelHead('House rules', 'The <em>rules.</em>', 'How the book behaves: sittings, party sizes, deposits and the hours the door is open. The booking engine reads these directly.', '')}
    </div>

    <div class="tp-section">
      ${sectionHead('Numbers the engine reads', 'Booking rules')}
      <form class="tp-form" id="tp-rules-form">
        <div class="tp-ledger" style="border-bottom:1px solid var(--rule)">
          ${HOUSE_RULES.map(([key, name, note]) => `
            <div class="tp-rule-row">
              <span class="tp-r-name">${name}<small>${note}</small></span>
              <label class="tp-label"><input type="number" name="${key}" aria-label="${escape(name)}" value="${Number(settings[key])}" min="0" step="1"></label>
              <span class="tp-r-now">Now ${escape(String(settings[key]))}</span>
            </div>
          `).join('')}
        </div>
        <div class="tp-form-grid" style="max-width:640px">
          <label class="tp-check"><input type="checkbox" name="autoConfirm" ${settings.autoConfirm ? 'checked' : ''}><span>Auto-confirm bookings<small>Online requests are confirmed the moment they land.</small></span></label>
          <label class="tp-check"><input type="checkbox" name="allowGuestBookings" ${settings.allowGuestBookings ? 'checked' : ''}><span>Allow guest bookings<small>People may book without an account.</small></span></label>
          <label class="tp-check"><input type="checkbox" name="notificationsEnabled" ${settings.notificationsEnabled ? 'checked' : ''}><span>In-app notifications<small>Confirmations and kitchen notes are written to the bell.</small></span></label>
        </div>
        <label class="tp-label" style="max-width:640px">Note shown to guests<small>Printed at the foot of the booking page</small>
          <textarea name="notesForGuests" maxlength="300" rows="3">${escape(settings.notesForGuests || '')}</textarea>
        </label>
        <div class="tp-form-actions">
          <button type="submit" class="tp-btn orange"><i data-lucide="check"></i><span>Save the rules</span></button>
          <button type="button" class="tp-btn line" id="tp-rules-revert"><i data-lucide="rotate-ccw"></i><span>Revert edits</span></button>
        </div>
      </form>
    </div>

    <div class="tp-section">
      ${sectionHead('Door hours', 'Seven days')}
      <div class="tp-day-row" style="border-bottom:1px solid var(--rule);font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3)">
        <b>Day</b><b>Open</b><b>From</b><b>Until</b><span></span>
      </div>
      <form id="tp-hours-form">
        ${days.map((day) => {
          const hours = settings.openingHours?.[day]
          return `
            <div class="tp-day-row ${!hours ? 'is-closed' : ''}" data-day-row="${day}">
              <b>${WEEKDAY_LONG[day]}</b>
              <label class="tp-check"><input type="checkbox" data-day-closed="${day}" ${!hours ? 'checked' : ''}><span>${hours ? 'Open' : 'Closed'}</span></label>
              <input type="time" data-day-open="${day}" value="${escape(hours?.open || '17:30')}" ${!hours ? 'disabled' : ''} aria-label="${WEEKDAY_LONG[day]} opening time">
              <input type="time" data-day-close="${day}" value="${escape(hours?.close || '22:00')}" ${!hours ? 'disabled' : ''} aria-label="${WEEKDAY_LONG[day]} closing time">
              <span class="tp-day-note" style="color:var(--ink-3);font-size:12px">${hours ? `${escape(formatTime12(hours.open))} – ${escape(formatTime12(hours.close))}` : 'Dark — no service'}</span>
            </div>
          `
        }).join('')}
        <div class="tp-form-actions" style="margin-top:16px">
          <button type="submit" class="tp-btn orange"><i data-lucide="check"></i><span>Save the hours</span></button>
        </div>
      </form>
    </div>

    <div class="tp-section">
      ${sectionHead('The books themselves', 'Data tools')}
      <div class="tp-ledger">
        <div class="tp-rule-row">
          <span class="tp-r-name">Export a snapshot<small>Every reservation, guest, dish and setting as one JSON file</small></span>
          <span class="tp-r-now">${stamp('Local only', 'dim')}</span>
          <span class="tp-r-now"><button type="button" class="tp-btn line sm" id="tp-export"><i data-lucide="download"></i><span>Download</span></button></span>
        </div>
        <div class="tp-rule-row">
          <span class="tp-r-name">Reset the floor<small>Return every table to its evening default</small></span>
          <span class="tp-r-now">${stamp('Floor only')}</span>
          <span class="tp-r-now"><button type="button" class="tp-btn line sm" id="tp-reset-floor"><i data-lucide="rotate-ccw"></i><span>Reset floor</span></button></span>
        </div>
        <div class="tp-rule-row">
          <span class="tp-r-name">Restore seed data<small>Wipe bookings and return the demonstration ledgers to their first evening</small></span>
          <span class="tp-r-now">${stamp('Irreversible', 'pending')}</span>
          <span class="tp-r-now"><button type="button" class="tp-btn line sm" id="tp-reset-all"><i data-lucide="alert-triangle"></i><span>Restore</span></button></span>
        </div>
      </div>
    </div>
  `
}

/* =========================================================================
   MODALS
   ========================================================================= */

let modalOpener = null
function openModal(html) {
  modalOpener = document.activeElement
  const holder = root.querySelector('#tp-modal-root')
  holder.innerHTML = `
    <div class="tp-modal" role="dialog" aria-modal="true" aria-label="Restaurant editor">
      <div class="tp-modal-backdrop" data-modal-close></div>
      <div class="tp-sheet">${html}</div>
    </div>
  `
  drawIcons()
  holder.querySelector('[data-modal-close]').addEventListener('click', closeModal)
  holder.querySelectorAll('[data-modal-x]').forEach((btn) => btn.addEventListener('click', closeModal))
  const sheet = holder.querySelector('.tp-sheet')
  sheet.querySelector('input, select, textarea, button')?.focus()
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.fromTo(sheet, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' })
  }
  return sheet
}

function closeModal() {
  root.querySelector('#tp-modal-root').innerHTML = ''
  if (modalOpener?.isConnected) modalOpener.focus()
}

/* ------------------------------------------------------------- dish modal */

function dishModal(id) {
  const item = id ? getMenuItems().find((dish) => dish.id === id) : null
  const d = item || { name: '', category: 'dinner', price: '', description: '', image: JOURNAL_IMAGE_PRESETS[3]?.url || '/images/hero-pasta.jpg', diet: [] }
  const IMAGES = [
    ['/images/hero-pasta.jpg', 'Wood-fired pasta'],
    ['/images/market-fish.jpg', 'Day-boat fish'],
    ['/images/garden-salad.jpg', 'Garden harvest'],
    ['/images/restaurant-interior.jpg', 'Dining room platter'],
    ['/images/breakfast.jpg', 'Morning sourdough'],
    ['/images/menu/breakfast-eggs.jpg', 'Breakfast eggs'],
    ['/images/menu/chocolate-dessert.jpg', 'Chocolate dessert'],
    ['/images/dessert.jpg', 'Embers dessert'],
    ['/images/cocktails.jpg', 'Cellar cocktail'],
    ['/images/menu/cocktail.jpg', 'Botanical cocktail'],
    ['/images/menu/pasta-editorial.jpg', 'Hand-rolled pasta'],
  ]

  openModal(`
    <div class="tp-sheet-head">
      <div><span class="tp-tab">Carte revision</span><h2>${item ? escape(item.name) : 'A new dish'}</h2></div>
      <button type="button" class="tp-x" data-modal-x aria-label="Close"><i data-lucide="x"></i></button>
    </div>
    <form class="tp-form" id="tp-dish-form">
      <label class="tp-label">Name
        <input name="name" maxlength="80" required value="${escape(d.name)}" placeholder="Wood-fired heritage ribeye">
      </label>
      <div class="tp-form-grid">
        <label class="tp-label">Service
          <select name="category">
            <option value="breakfast" ${d.category === 'breakfast' ? 'selected' : ''}>Morning</option>
            <option value="lunch" ${d.category === 'lunch' ? 'selected' : ''}>Midday</option>
            <option value="dinner" ${d.category === 'dinner' ? 'selected' : ''}>Evening</option>
            <option value="drinks" ${d.category === 'drinks' ? 'selected' : ''}>Confections &amp; cellar</option>
          </select>
        </label>
        <label class="tp-label">Price (USD)
          <input name="price" type="number" min="0" max="9999" step="0.01" required value="${escape(d.price)}" placeholder="38.00">
        </label>
      </div>
      <label class="tp-label">Description
        <textarea name="description" maxlength="300" rows="3" required placeholder="Ingredients, the fire it sees, the season it belongs to…">${escape(d.description)}</textarea>
      </label>
      <label class="tp-label">Photograph
        <select name="image">
          ${d.image && !IMAGES.some(([value])=>value===d.image) ? `<option value="${escape(d.image)}" selected>Current photograph</option>` : ''}
          ${IMAGES.map(([value, label]) => `<option value="${escape(value)}" ${d.image === value ? 'selected' : ''}>${label}</option>`).join('')}
        </select>
      </label>
      <label class="tp-label os-upload-zone">Or upload a dish photograph<input type="file" id="tp-dish-photo" accept="image/jpeg,image/png,image/webp,image/avif"><span id="tp-dish-photo-status" role="status"></span></label>
      <fieldset>
        <legend class="tp-label" style="margin-bottom:8px">Dietary notes</legend>
        <div style="display:flex;gap:18px;flex-wrap:wrap">
          ${['vegetarian', 'gluten-free', 'spicy'].map((tag) => `
            <label class="tp-check"><input type="checkbox" name="diet" value="${tag}" ${(d.diet || []).includes(tag) ? 'checked' : ''}><span>${tag}</span></label>
          `).join('')}
        </div>
      </fieldset>
      <div class="tp-form-actions">
        <button type="submit" class="tp-btn orange"><i data-lucide="check"></i><span>${item ? 'Save the dish' : 'Add to the carte'}</span></button>
        <button type="button" class="tp-btn line" data-modal-x><span>Discard</span></button>
      </div>
    </form>
  `)

  root.querySelector('#tp-dish-photo').addEventListener('change', async event => {
    const form = root.querySelector('#tp-dish-form')
    const button = form.querySelector('[type="submit"]')
    const status = form.querySelector('#tp-dish-photo-status')
    if (!event.target.files?.[0]) return
    button.disabled = true
    status.textContent = 'Preparing photograph…'
    try {
      const image = await prepareDashboardPhoto(event.target.files[0])
      form.elements.image.add(new Option('Uploaded photograph',image,true,true))
      status.textContent = 'Photograph ready to save.'
    } catch(error) { status.textContent = error.message }
    finally { button.disabled = false }
  })
  root.querySelector('#tp-dish-form').addEventListener('submit', (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const category = form.get('category')
    const labels = { breakfast: 'Morning', lunch: 'Midday', dinner: 'Evening', drinks: 'Confections & Drinks' }
    const next = {
      ...(item || { id: 'dish-' + crypto.randomUUID(), ingredients: [], addons: [], pairing: '', allergens: [], badge: '', prepTime: '', calories: '' }),
      name: clean(form.get('name')),
      category,
      categoryLabel: labels[category] || 'Mains',
      price: Number(form.get('price')),
      description: clean(form.get('description')),
      image: form.get('image'),
      diet: form.getAll('diet'),
    }
    const list = getMenuItems()
    if (item) list.splice(list.findIndex((dish) => dish.id === item.id), 1, next)
    else list.unshift(next)
    saveMenuItems(list)
    closeModal()
    show('carte')
    toast(item ? `"${next.name}" updated on the carte.` : `"${next.name}" added to the carte.`)
  })
}

/* ------------------------------------------------------------ table modal */

function tableModal(id) {
  const table = id ? getTables().find((entry) => entry.id === id) : null
  openModal(`
    <div class="tp-sheet-head">
      <div><span class="tp-tab">Floor revision</span><h2>${table ? escape(table.name) : 'A new table'}</h2></div>
      <button type="button" class="tp-x" data-modal-x aria-label="Close"><i data-lucide="x"></i></button>
    </div>
    <form class="tp-form" id="tp-table-form">
      <div class="tp-form-grid">
        <label class="tp-label">Name
          <input name="name" maxlength="60" value="${escape(table?.name || '')}" placeholder="Table 09">
        </label>
        <label class="tp-label">Zone
          <select name="zoneId">
            ${ZONES.map((zone) => `<option value="${escape(zone.id)}" ${table?.zoneId === zone.id ? 'selected' : ''}>${escape(zone.name)}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="tp-form-grid">
        <label class="tp-label">Seats<small>Capacity</small>
          <input name="seats" type="number" min="1" max="40" required value="${escape(table?.seats ?? 4)}">
        </label>
        <label class="tp-label">From<small>Smallest party this table takes</small>
          <input name="minSeats" type="number" min="1" max="40" required value="${escape(table?.minSeats ?? 1)}">
        </label>
      </div>
      <label class="tp-label">Features<small>Comma separated — Booth, Window, Chef view…</small>
        <input name="features" value="${escape(Array.isArray(table?.features) ? table.features.join(', ') : '')}">
      </label>
      <label class="tp-check"><input type="checkbox" name="reservable" ${table?.reservable === false ? '' : 'checked'}><span>Bookable online<small>Offline tables keep their bookings to the phone book.</small></span></label>
      <div class="tp-form-actions">
        <button type="submit" class="tp-btn orange"><i data-lucide="check"></i><span>${table ? 'Save the table' : 'Set the table'}</span></button>
        <button type="button" class="tp-btn line" data-modal-x><span>Discard</span></button>
      </div>
    </form>
  `)

  root.querySelector('#tp-table-form').addEventListener('submit', (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const features = clean(form.get('features')).split(',').map((part) => part.trim()).filter(Boolean).slice(0, 5)
    const patch = {
      name: clean(form.get('name')),
      zoneId: form.get('zoneId'),
      seats: Number(form.get('seats')),
      minSeats: Number(form.get('minSeats')),
      features,
      reservable: form.has('reservable'),
    }
    try {
      if (table) updateTableConfig(table.id, patch)
      else addTable(patch)
      closeModal()
      show('floor')
      toast(table ? `${patch.name || table.name} updated.` : `${patch.name || 'New table'} set on the floor.`)
    } catch (error) {
      fail(error)
    }
  })
}

/* ------------------------------------------------------------ guest modal */

function guestModal(id, name) {
  const guest = listCustomers().find((entry) => entry.id === id)
  openModal(`
    <div class="tp-sheet-head">
      <div><span class="tp-tab">Guest ledger</span><h2>${escape(name || guest?.name || 'Guest')}</h2></div>
      <button type="button" class="tp-x" data-modal-x aria-label="Close"><i data-lucide="x"></i></button>
    </div>
    <form class="tp-form" id="tp-guest-form">
      <label class="tp-label">House notes<small>Allergies, occasions, the corner they prefer — read at the pass before every service</small>
        <textarea name="notes" maxlength="400" rows="5" placeholder="Prefers the hearth counter. Nut allergy — brief the kitchen.">${escape(guest?.notes || '')}</textarea>
      </label>
      <div class="tp-form-actions">
        <button type="submit" class="tp-btn orange"><i data-lucide="check"></i><span>Save notes</span></button>
        <button type="button" class="tp-btn line" data-modal-x><span>Discard</span></button>
      </div>
    </form>
  `)
  root.querySelector('#tp-guest-form').addEventListener('submit', (event) => {
    event.preventDefault()
    const notes = clean(new FormData(event.currentTarget).get('notes'))
    updateCustomer(id, { notes })
    closeModal()
    show('book')
    toast(`Notes saved for ${name || 'guest'}.`)
  })
}

/* ------------------------------------------------------- journal editor */

function blankDraft() {
  return {
    title: '',
    strand: JOURNAL_STRANDS[0].key,
    volume: '',
    dek: '',
    author: 'Amara Okafor',
    role: 'Chef & patron',
    date: formatDateLong(todayISO()),
    image: JOURNAL_IMAGE_PRESETS[0]?.url || '',
    caption: '',
    pullQuote: '',
    body: '',
    sections: [],
    sidebar: [['', ''], ['', ''], ['', '']],
    closeNote: '',
    id: undefined,
    status: 'draft',
  }
}

function fromPost(post) {
  return {
    ...blankDraft(),
    ...post,
    id: post.id,
    body: (post.paragraphs || []).join('\n\n'),
    sections: (post.sections || []).map((section) => ({ heading: section.heading || '', body: (section.paragraphs || []).join('\n\n') })),
    sidebar: [...(post.sidebar?.items || [['', ''], ['', ''], ['', '']]), ['', ''], ['', '']].slice(0, 3).map((pair) => [pair[0] || '', pair[1] || '']),
    status: post.status,
  }
}

function editorHTML() {
  const d = journalEditing
  return `
    <div class="tp-sheet-head">
      <div><span class="tp-tab">${d.id ? 'Revision' : 'New draft'}</span><h2>${d.title ? escape(d.title) : 'Untitled dispatch'}</h2></div>
      <button type="button" class="tp-x" data-modal-x aria-label="Close"><i data-lucide="x"></i></button>
    </div>
    <form class="tp-form" id="tp-post-form">
      <label class="tp-label">Title
        <input name="title" maxlength="110" required value="${escape(d.title)}" placeholder="What the coals do to a day-boat turbot">
      </label>
      <div class="tp-form-grid thirds">
        <label class="tp-label">Strand
          <select name="strand">
            ${JOURNAL_STRANDS.map((strand) => `<option value="${escape(strand.key)}" ${d.strand === strand.key ? 'selected' : ''}>${escape(strand.label)}</option>`).join('')}
          </select>
        </label>
        <label class="tp-label">Volume<small>e.g. No. 12</small>
          <input name="volume" maxlength="24" value="${escape(d.volume || '')}">
        </label>
        <label class="tp-label">Date line
          <input name="date" maxlength="40" value="${escape(d.date || '')}">
        </label>
      </div>
      <div class="tp-form-grid">
        <label class="tp-label">Author
          <input name="author" maxlength="60" required value="${escape(d.author || '')}">
        </label>
        <label class="tp-label">Author's role
          <input name="role" maxlength="80" value="${escape(d.role || '')}">
        </label>
      </div>
      <label class="tp-label">Standfirst<small>The italic line under the title</small>
        <textarea name="dek" maxlength="400" rows="2">${escape(d.dek || '')}</textarea>
      </label>
      <div class="tp-form-grid">
        <label class="tp-label">Lead photograph<small>Required before publishing</small>
          <select name="image">
            <option value="">None yet</option>${d.image?.startsWith('data:image/') ? `<option value="${escape(d.image)}" selected>Uploaded photograph</option>` : ''}
            ${JOURNAL_IMAGE_PRESETS.map((preset) => `<option value="${escape(preset.url)}" ${d.image === preset.url ? 'selected' : ''}>${escape(preset.label)}</option>`).join('')}
          </select>
        </label>
        <label class="tp-label">Photograph caption
          <input name="caption" maxlength="220" value="${escape(d.caption || '')}">
        </label>
      </div>
      <label class="tp-label os-upload-zone">Or bring your own photograph<small>JPEG, PNG, WebP or AVIF · up to 12 MB · resized on this device</small><input id="tp-photo-upload" type="file" accept="image/jpeg,image/png,image/webp,image/avif"><span id="tp-photo-status" role="status"></span></label>
      <label class="tp-label">Opening paragraphs<small>Separate paragraphs with an empty line</small>
        <textarea name="body" rows="6" placeholder="The fire is lit at half past three…">${escape(d.body || '')}</textarea>
      </label>
      <div id="tp-chapters">
        ${(d.sections || []).map((section, index) => chapterField(section, index)).join('')}
      </div>
      <button type="button" class="tp-btn line sm" id="tp-add-chapter"><i data-lucide="plus"></i><span>Add a chapter</span></button>
      <label class="tp-label">Pull quote<small>Optional — set large between rules</small>
        <input name="pullQuote" maxlength="300" value="${escape(d.pullQuote || '')}">
      </label>
      <fieldset>
        <legend class="tp-label" style="margin-bottom:8px">Field notes<small>Term / note pairs set at the foot of the piece</small></legend>
        <div class="tp-form-grid thirds">
          ${(d.sidebar || [['', ''], ['', ''], ['', '']]).map((pair, index) => `
            <div style="display:grid;gap:8px">
              <input name="side-term-${index}" maxlength="40" placeholder="Term" value="${escape(pair[0] || '')}" aria-label="Field note ${index + 1} term" style="border:0;border-bottom:1px solid var(--ink);background:transparent;padding:6px 1px;font-size:13.5px">
              <input name="side-note-${index}" maxlength="120" placeholder="Note" value="${escape(pair[1] || '')}" aria-label="Field note ${index + 1} note" style="border:0;border-bottom:1px solid var(--ink);background:transparent;padding:6px 1px;font-size:13.5px">
            </div>
          `).join('')}
        </div>
      </fieldset>
      <label class="tp-label">Closing note<small>Optional sign-off</small>
        <textarea name="closeNote" maxlength="400" rows="2">${escape(d.closeNote || '')}</textarea>
      </label>
      <div id="tp-post-errors"></div>
      <div class="tp-form-actions">
        <button type="button" class="tp-btn line" id="tp-save-draft"><i data-lucide="download"></i><span>Save draft</span></button>
        <button type="button" class="tp-btn orange" id="tp-publish-post"><i data-lucide="printer"></i><span>${d.status === 'published' ? 'Save & keep published' : 'Publish'}</span></button>
        <button type="button" class="tp-btn line" data-modal-x><span>Discard</span></button>
      </div>
    </form>
  `
}

function chapterField(section, index) {
  return `
    <div class="tp-chapter" data-chapter="${index}">
      <div class="tp-chapter-head">
        <span>Chapter ${index + 1}</span>
        <button type="button" class="tp-btn line sm" data-chapter-remove="${index}"><i data-lucide="trash-2"></i><span>Remove</span></button>
      </div>
      <label class="tp-label">Heading
        <input data-chapter-heading="${index}" maxlength="80" value="${escape(section.heading || '')}" placeholder="Reading the smoke">
      </label>
      <label class="tp-label" style="margin-top:8px">Body<small>Separate paragraphs with an empty line</small>
        <textarea data-chapter-body="${index}" rows="4">${escape(section.body || '')}</textarea>
      </label>
    </div>
  `
}

function readEditor() {
  const sheet = root.querySelector('#tp-modal-root .tp-sheet')
  const form = sheet.querySelector('#tp-post-form')
  const get = (name) => clean(form.elements[name]?.value)
  const split = (value) => clean(value).split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
  journalEditing = {
    ...journalEditing,
    title: get('title'),
    strand: get('strand'),
    volume: get('volume'),
    date: get('date'),
    author: get('author'),
    role: get('role'),
    dek: get('dek'),
    image: form.elements.image?.value || '',
    caption: get('caption'),
    pullQuote: get('pullQuote'),
    closeNote: get('closeNote'),
    body: form.elements.body?.value || '',
    sections: [...sheet.querySelectorAll('[data-chapter]')].map((chapter) => ({
      heading: clean(chapter.querySelector('[data-chapter-heading]').value),
      body: chapter.querySelector('[data-chapter-body]').value,
    })).filter((section) => section.heading || section.body),
    sidebar: [0, 1, 2].map((index) => [get(`side-term-${index}`), get(`side-note-${index}`)]),
  }
  return journalEditing
}

function payloadFromDraft(draft) {
  return {
    id: draft.id,
    title: draft.title,
    strand: draft.strand,
    volume: draft.volume,
    date: draft.date,
    author: draft.author,
    role: draft.role,
    dek: draft.dek,
    subtitle: draft.dek,
    image: draft.image,
    caption: draft.caption,
    pullQuote: draft.pullQuote,
    paragraphs: draft.body.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean),
    sections: draft.sections.map((section) => ({ heading: section.heading, paragraphs: section.body.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean) })),
    sidebarTitle: 'Field notes',
    sidebarItems: draft.sidebar,
    closeNote: draft.closeNote,
  }
}

function showErrors(errors) {
  const holder = root.querySelector('#tp-post-errors')
  if (holder) holder.innerHTML = errors.length ? `<div class="tp-form-error">${errors.map((message) => escape(message)).join('<br>')}</div>` : ''
}

function postModal(id) {
  const post = [...getDraftPosts(), ...getPublishedPosts()].find((entry) => entry.id === id)
  if (!post) return
  openModal(`
    <div class="tp-sheet-head">
      <div><span class="tp-tab">Proof</span><h2>${escape(post.title)}</h2></div>
      <button type="button" class="tp-x" data-modal-x aria-label="Close"><i data-lucide="x"></i></button>
    </div>
    <div class="tp-preview-article">
      <h3 class="tp-pa-eyebrow">${escape(post.eyebrow || '')} · ${escape(post.date || '')}</h3>
      <h2>${escape(post.title)}</h2>
      ${post.dek ? `<p class="tp-pa-dek">${escape(post.dek)}</p>` : ''}
      ${post.image ? `<img src="${escape(post.image)}" alt="${escape(post.caption || post.title)}">` : ''}
      ${(post.paragraphs || []).map((paragraph) => `<p>${escape(paragraph)}</p>`).join('')}
      ${post.pullQuote ? `<div class="tp-pa-pull">${escape(post.pullQuote)}</div>` : ''}
      ${(post.sections || []).map((section) => `
        <h3 style="font-family:var(--serif);font-size:21px;margin:18px 0 6px">${escape(section.heading)}</h3>
        ${(section.paragraphs || []).map((paragraph) => `<p>${escape(paragraph)}</p>`).join('')}
      `).join('')}
      ${post.sidebar?.items?.length ? `
        <dl class="tp-pa-side">
          ${post.sidebar.items.map(([term, note]) => `<dt>${escape(term)}</dt><dd>${escape(note)}</dd>`).join('')}
        </dl>
      ` : ''}
      ${post.closeNote ? `<p style="color:var(--ink-3);font-style:italic;margin-top:14px">${escape(post.closeNote)}</p>` : ''}
      <p style="color:var(--ink-3);font-size:12px;margin-top:16px">${escape(post.author || '')}${post.role ? `, ${escape(post.role)}` : ''} · ${countWords(post)} words · ${readingMinutes(post)} min read</p>
    </div>
  `)
}

/* =========================================================================
   BINDINGS
   ========================================================================= */

function bind() {
  root.querySelectorAll('[data-go]').forEach((btn) => btn.addEventListener('click', () => show(btn.dataset.go)))

  root.querySelectorAll('[data-nav]').forEach((btn) => { btn.onclick = () => show(btn.dataset.nav) })
  root.querySelectorAll('[data-book-details]').forEach(btn => btn.addEventListener('click', () => { bookTab = 'bookings'; show('book') }))
  root.querySelectorAll('[data-day-view]').forEach(btn => btn.addEventListener('click', () => { bookFilters.date = btn.dataset.dayView; bookFilters.scope = 'all'; show('book') }))
  root.querySelectorAll('[data-kitchen]').forEach(btn => btn.addEventListener('click', () => { bookTab = 'kitchen'; show('book') }))

  /* ---- service quick actions ---- */
  root.querySelectorAll('[data-quick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      try {
        if (btn.dataset.quick === 'confirm') {
          setReservationStatus(btn.dataset.id, RESERVATION_STATUS.confirmed, { actor: 'admin' })
          toast('Booking confirmed. The guest sees it in their dashboard.')
        } else {
          setReservationStatus(btn.dataset.id, RESERVATION_STATUS.seated, { actor: 'admin' })
          toast('Table seated.')
        }
        show(current)
      } catch (error) { fail(error) }
    })
  })

  root.querySelector('#tp-book-clear')?.addEventListener('click', () => { Object.assign(bookFilters, {query:'',status:'all',scope:'upcoming',date:''}); show('book') })
  root.querySelector('#tp-book-csv')?.addEventListener('click', () => {
    // Prefix formula-like cells so spreadsheet apps treat guest input as text.
    const cell = value => '"' + String(value ?? '').replace(/^[=+@-]/, "'$&").replace(/"/g, '""') + '"'
    const rows = [['Reference','Guest','Email','Date','Time','Party','Table','Status','Kitchen','Payment'], ...computeBookList().map(r=>[r.reference,r.guest?.name,r.guest?.email,r.date,r.time,r.partySize,r.tableName,r.status,r.kitchenStatus,r.paymentStatus])]
    downloadFile(`flavoro-bookings-${todayISO()}.csv`, '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n'), 'text/csv;charset=utf-8')
    toast('The current booking view has been exported.')
  })
  /* ---- the book ---- */
  root.querySelectorAll('[data-book-tab]').forEach((btn) => btn.addEventListener('click', () => {
    bookTab = btn.dataset.bookTab
    show('book')
  }))

  const query = root.querySelector('#tp-book-q')
  query?.addEventListener('input', () => {
    bookFilters.query = query.value.trim()
    refreshLedgerOnly()
  })
  const statusSel = root.querySelector('#tp-book-status')
  statusSel?.addEventListener('change', () => {
    bookFilters.status = statusSel.value
    show('book')
  })
  const dateSel = root.querySelector('#tp-book-date')
  dateSel?.addEventListener('change', () => {
    bookFilters.date = dateSel.value
    show('book')
  })
  root.querySelectorAll('#tp-book-scope [data-scope]').forEach((btn) => btn.addEventListener('click', () => {
    bookFilters.scope = btn.dataset.scope
    show('book')
  }))

  root.querySelectorAll('[data-book-expand]').forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.bookExpand
    if (openDockets.has(id)) openDockets.delete(id)
    else openDockets.add(id)
    show('book')
  }))

  root.querySelectorAll('[data-book-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id
      const act = btn.dataset.bookAct
      try {
        if (act === 'confirm') {
          setReservationStatus(id, RESERVATION_STATUS.confirmed, { actor: 'admin' })
          toast('Booking confirmed. The guest sees it in their dashboard.')
        } else if (act === 'seat') {
          setReservationStatus(id, RESERVATION_STATUS.seated, { actor: 'admin' })
          toast('Table seated.')
        } else if (act === 'complete') {
          setReservationStatus(id, RESERVATION_STATUS.completed, { actor: 'admin' })
          toast('Service completed. The table is released.')
        } else if (act === 'no-show') {
          if (!confirm('Mark this guest as a no-show and release their table?')) return
          setReservationStatus(id, RESERVATION_STATUS.no_show, { actor: 'admin' })
          toast('Marked as a no-show. The table is released.')
        } else if (act === 'cancel') {
          if (!confirm('Release this table back to the book? The guest is told in their dashboard.')) return
          cancelReservation(id, { actor: 'admin', reason: 'Released by the house' })
          toast('Table released. The sitting is back on the book.')
        } else if (act === 'decline') {
          if (!confirm('Decline this request? The guest is told in their dashboard.')) return
          cancelReservation(id, { actor: 'admin', reason: 'Declined by the house' })
          toast('Request declined.')
        } else if (act === 'reinstate') {
          setReservationStatus(id, RESERVATION_STATUS.confirmed, { actor: 'admin' })
          toast('Booking reinstated as confirmed.')
        } else if (act === 'delete') {
          if (!confirm('Remove this record from the book entirely? This cannot be undone.')) return
          deleteReservation(id, { actor: 'admin' })
          openDockets.delete(id)
          toast('Record removed from the book.')
        }
        show(current === 'service' ? 'service' : 'book')
      } catch (error) { fail(error) }
    })
  })

  root.querySelectorAll('[data-book-assign]').forEach((sel) => sel.addEventListener('change', () => {
    try {
      assignTable(sel.dataset.bookAssign, sel.value || null, { actor: 'admin' })
      toast(sel.value ? 'Table assigned.' : 'Table unassigned.')
      show('book')
    } catch (error) { fail(error) }
  }))
  root.querySelectorAll('[data-book-kitchen]').forEach((sel) => sel.addEventListener('change', () => {
    try {
      setKitchenStatus(sel.dataset.bookKitchen, sel.value, { actor: 'admin' })
      toast('Kitchen status updated.')
      if (bookTab === 'kitchen') show('book')
    } catch (error) { fail(error) }
  }))
  root.querySelectorAll('[data-book-pay]').forEach((sel) => sel.addEventListener('change', () => {
    try {
      setPaymentStatus(sel.dataset.bookPay, sel.value, { actor: 'admin' })
      toast('Payment status updated.')
    } catch (error) { fail(error) }
  }))

  root.querySelectorAll('[data-guest-notes]').forEach((btn) => btn.addEventListener('click', () => guestModal(btn.dataset.guestNotes, btn.dataset.name)))

  /* ---- the floor ---- */
  const floorDateInput = root.querySelector('#tp-floor-date')
  floorDateInput?.addEventListener('change', () => {
    floorDate = floorDateInput.value || todayISO()
    show('floor')
  })
  root.querySelector('#tp-add-table')?.addEventListener('click', () => tableModal())
  root.querySelectorAll('[data-table-edit]').forEach((btn) => btn.addEventListener('click', () => tableModal(btn.dataset.tableEdit)))
  root.querySelectorAll('[data-table-toggle]').forEach((btn) => btn.addEventListener('click', () => {
    const table = getTables().find((entry) => entry.id === btn.dataset.tableToggle)
    if (!table) return
    try {
      updateTableConfig(table.id, { status: table.status === 'out_of_service' ? 'open' : 'out_of_service' })
      toast(table.status === 'out_of_service' ? `${table.name} back in service.` : `${table.name} taken out of service.`)
      show('floor')
    } catch (error) { fail(error) }
  }))
  root.querySelectorAll('[data-table-delete]').forEach((btn) => btn.addEventListener('click', () => {
    const table = getTables().find((entry) => entry.id === btn.dataset.tableDelete)
    if (!table) return
    if (!confirm(`Remove ${table.name} from the floor? Tables with active bookings are refused.`)) return
    try {
      deleteTable(table.id)
      toast(`${table.name} removed from the floor.`)
      show('floor')
    } catch (error) { fail(error) }
  }))

  root.querySelector('#tp-block-slot')?.addEventListener('click', () => {
    const time = root.querySelector('#tp-block-slot-time')?.value
    const reason = clean(root.querySelector('#tp-block-slot-reason')?.value)
    try {
      toggleBlockedSlot(floorDate, time, reason || 'Held back by the house', true)
      toast(`${formatTime12(time)} held back on ${formatDateShort(floorDate)}.`)
      show('floor')
    } catch (error) { fail(error) }
  })
  root.querySelectorAll('[data-unblock-slot]').forEach((btn) => btn.addEventListener('click', () => {
    toggleBlockedSlot(floorDate, btn.dataset.unblockSlot, '', false)
    toast(`${formatTime12(btn.dataset.unblockSlot)} released.`)
    show('floor')
  }))
  root.querySelector('#tp-block-date-btn')?.addEventListener('click', () => {
    const date = root.querySelector('#tp-block-date')?.value
    const reason = clean(root.querySelector('#tp-block-date-reason')?.value)
    if (!date) { toast('Choose a date to keep dark.'); return }
    try {
      toggleBlockedDate(date, reason || 'Closed', true)
      toast(`${formatDateLong(date)} kept dark.`)
      show('floor')
    } catch (error) { fail(error) }
  })
  root.querySelectorAll('[data-unblock-date]').forEach((btn) => btn.addEventListener('click', () => {
    toggleBlockedDate(btn.dataset.unblockDate, '', false)
    toast(`${formatDateLong(btn.dataset.unblockDate)} open again.`)
    show('floor')
  }))

  /* ---- the carte ---- */
  const filterMenu = () => {
    let visible = 0
    root.querySelectorAll('[data-menu-name]').forEach(card => {
      card.hidden = !(card.dataset.menuName.includes(menuQuery.toLowerCase()) && (menuCategory === 'all' || card.dataset.menuService === menuCategory))
      if (!card.hidden) visible++
    })
    const tally = root.querySelector('#tp-menu-tally')
    if (tally) tally.textContent = `${visible} dishes`
    const empty = root.querySelector('#tp-menu-empty')
    if (empty) empty.hidden = visible > 0
  }
  root.querySelector('#tp-menu-search')?.addEventListener('input', event => { menuQuery = event.target.value; filterMenu() })
  root.querySelectorAll('[data-menu-category]').forEach(button => button.addEventListener('click', () => {
    menuCategory = button.dataset.menuCategory
    root.querySelectorAll('[data-menu-category]').forEach(btn => { const active = btn.dataset.menuCategory === menuCategory; btn.classList.toggle('is-active',active); btn.setAttribute('aria-pressed', String(active)) })
    filterMenu()
  }))
  filterMenu()
  root.querySelector('#tp-add-dish')?.addEventListener('click', () => dishModal())
  root.querySelectorAll('[data-dish-edit]').forEach((btn) => btn.addEventListener('click', () => dishModal(btn.dataset.dishEdit)))
  root.querySelectorAll('[data-dish-delete]').forEach((btn) => btn.addEventListener('click', () => {
    const dish = getMenuItems().find((entry) => entry.id === btn.dataset.dishDelete)
    if (!dish) return
    if (!confirm(`Remove "${dish.name}" from the carte? Dishes that appear in pre-orders keep their names in the record.`)) return
    saveMenuItems(getMenuItems().filter((entry) => entry.id !== dish.id))
    toast(`"${dish.name}" removed from the carte.`)
    show('carte')
  }))

  /* ---- letters ---- */
  root.querySelectorAll('[data-letter-act]').forEach((btn) => btn.addEventListener('click', () => {
    try {
      setInquiryStatus(btn.dataset.ref, btn.dataset.letterAct)
      toast(btn.dataset.letterAct === 'answered' ? 'Marked answered. Stamp the envelope.' : btn.dataset.letterAct === 'closed' ? 'Letter closed.' : 'Letter reopened.')
      show('letters')
    } catch (error) { fail(error) }
  }))

  root.querySelectorAll('[data-letter-reply]').forEach(btn => btn.addEventListener('click', () => {
    const letter = listInquiries().find(l => l.reference === btn.dataset.letterReply)
    if (!letter) return
    openModal(`<div class="tp-sheet-head"><div><span class="tp-tab">${escape(letter.reference)}</span><h2>A note to ${escape(letter.name)}</h2></div><button class="tp-x" data-modal-x aria-label="Close"><i data-lucide="x"></i></button></div><p class="ux-muted" style="margin-bottom:20px">${escape(letter.message)}</p><form id="tp-reply-form" class="tp-form"><label class="tp-label">Your response<textarea name="reply" required minlength="2" maxlength="300" rows="4">${escape(letter.statusNote || '')}</textarea><small>Visible in this guest’s local dashboard. No email is sent.</small></label><button class="tp-btn orange" type="submit">Save reply & mark answered</button></form>`)
    root.querySelector('#tp-reply-form').addEventListener('submit', event => {
      event.preventDefault()
      try { setInquiryStatus(letter.reference, 'answered', {note:event.currentTarget.elements.reply.value}); closeModal(); show('letters'); toast('Reply saved to the guest’s requests.') } catch(error) { fail(error) }
    })
  }))
  /* ---- journal ---- */
  root.querySelector('#tp-new-post')?.addEventListener('click', () => {
    journalEditing = blankDraft()
    openModal(editorHTML())
    bindEditor()
  })
  root.querySelectorAll('[data-post-act]').forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.id
    const act = btn.dataset.postAct
    const all = [...getDraftPosts(), ...getPublishedPosts()]
    const post = all.find((entry) => entry.id === id)
    if (!post) return
    if (act === 'edit') {
      journalEditing = fromPost(post)
      openModal(editorHTML())
      bindEditor()
    } else if (act === 'preview') {
      postModal(id)
    } else if (act === 'publish') {
      const result = publishPost({ ...post, status: 'published' }, getPublishedPosts().map((entry) => entry.slug))
      if (!result.ok) { toast(result.errors[0]); return }
      toast(`"${post.title}" is live on the site.`)
      show('journal')
    } else if (act === 'unpublish') {
      unpublishPost(id)
      toast(`"${post.title}" returned to the drawer as a draft.`)
      show('journal')
    } else if (act === 'duplicate') {
      duplicatePost(id)
      toast('Duplicated into the drawer.')
      show('journal')
    } else if (act === 'delete') {
      if (!confirm(`Delete "${post.title}"? This cannot be undone.`)) return
      deletePost(id)
      toast('Piece deleted.')
      show('journal')
    }
  }))

  /* ---- notices ---- */
  const noticeForm = root.querySelector('#tp-notice-form')
  noticeForm?.addEventListener('input', () => {
    const proof = (field, key, fallback) => {
      const el = root.querySelector(`[data-proof="${key}"]`)
      if (el) el.textContent = noticeForm.elements[field]?.value || fallback
    }
    proof('eyebrow', 'eyebrow', 'A note from the house')
    proof('title', 'title', 'A little something new at the table.')
    proof('message', 'message', 'The message you type appears here as you write it.')
    proof('buttonLabel', 'button', 'See the menu')
  })
  noticeForm?.addEventListener('submit', (event) => {
    event.preventDefault()
    const form = new FormData(noticeForm)
    const url = clean(form.get('buttonUrl'))
    if (url && (!url.startsWith('/') || url.startsWith('//'))) {
      toast('The button address must be a path starting with / — like /pages/menu.html')
      return
    }
    saveUpdate({
      eyebrow: clean(form.get('eyebrow')),
      title: clean(form.get('title')),
      message: clean(form.get('message')),
      buttonLabel: clean(form.get('buttonLabel')),
      buttonUrl: url,
      enabled: form.has('enabled'),
      id: crypto.randomUUID(),
    })
    toast('The banner is saved and showing on the site.')
    show('notices')
  })
  root.querySelector('#tp-notice-clear')?.addEventListener('click', () => {
    saveUpdate(null)
    toast('The banner is down.')
    show('notices')
  })

  const copyForm = root.querySelector('#tp-copy-form')
  copyForm?.addEventListener('input', () => {
    const set = (key, value) => {
      const el = root.querySelector(`[data-proof2="${key}"]`)
      if (!el) return
      if (key === 'headline') el.innerHTML = `${escape(value || ' ')}<br><em>${escape(copyForm.elements.accent.value || ' ')}</em>`
      else el.textContent = value
    }
    set('headline', copyForm.elements.headline.value)
    set('subline', copyForm.elements.subline.value)
    set('hours', copyForm.elements.hours.value)
  })
  copyForm?.addEventListener('submit', (event) => {
    event.preventDefault()
    const form = new FormData(copyForm)
    saveSiteCopy({
      ...getSiteCopy(),
      headline: clean(form.get('headline')),
      accent: clean(form.get('accent')),
      subline: clean(form.get('subline')),
      hours: clean(form.get('hours')),
    })
    toast('The homepage invitation is saved.')
    show('notices')
  })

  /* ---- house ---- */
  const rulesForm = root.querySelector('#tp-rules-form')
  rulesForm?.addEventListener('submit', (event) => {
    event.preventDefault()
    const patch = {}
    HOUSE_RULES.forEach(([key]) => {
      patch[key] = rulesForm.elements[key]?.value
    })
    ;['autoConfirm', 'allowGuestBookings', 'notificationsEnabled'].forEach((key) => {
      patch[key] = rulesForm.elements[key]?.checked
    })
    patch.notesForGuests = clean(rulesForm.elements.notesForGuests?.value)
    try {
      saveAvailabilitySettings(patch)
      toast('The rules are saved. The book already obeys them.')
      show('house')
    } catch (error) { fail(error) }
  })
  root.querySelector('#tp-rules-revert')?.addEventListener('click', () => show('house'))

  const hoursForm = root.querySelector('#tp-hours-form')
  hoursForm?.addEventListener('change', (event) => {
    const target = event.target
    if (target.matches('[data-day-closed]')) {
      const day = target.dataset.dayClosed
      const row = hoursForm.querySelector(`[data-day-row="${day}"]`)
      row.classList.toggle('is-closed', target.checked)
      row.querySelector('[data-day-open]').disabled = target.checked
      row.querySelector('[data-day-close]').disabled = target.checked
      row.querySelector('.tp-check span').textContent = target.checked ? 'Closed' : 'Open'
    }
  })
  hoursForm?.addEventListener('submit', (event) => {
    event.preventDefault()
    const openingHours = {}
    for (let day = 0; day <= 6; day += 1) {
      const closed = hoursForm.querySelector(`[data-day-closed="${day}"]`)?.checked
      openingHours[day] = closed ? null : {
        open: hoursForm.querySelector(`[data-day-open="${day}"]`)?.value || '17:30',
        close: hoursForm.querySelector(`[data-day-close="${day}"]`)?.value || '22:00',
      }
    }
    try {
      saveAvailabilitySettings({ openingHours })
      toast('The door hours are saved.')
      show('house')
    } catch (error) { fail(error) }
  })

  root.querySelector('#tp-export')?.addEventListener('click', () => {
    const snapshot = exportSnapshot()
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `flavoro-backup-${todayISO()}.json`
    link.click()
    URL.revokeObjectURL(url)
    toast('Snapshot downloaded — every ledger in one file.')
  })
  root.querySelector('#tp-reset-floor')?.addEventListener('click', () => {
    if (!confirm('Return every table to its evening default? Bookings are not touched.')) return
    resetCollection('tables')
    toast('The floor is reset.')
    show('house')
  })
  root.querySelector('#tp-reset-all')?.addEventListener('click', () => {
    if (!confirm('Restore the demonstration ledgers? All bookings, guests and menu edits in this browser are replaced. This cannot be undone.')) return
    resetAllData()
    openDockets.clear()
    toast('The seed ledgers are back.')
    show(location.hash.slice(1) || 'service')
  })
}

/* Filter inputs keep focus: only the ledger is redrawn. */
function refreshLedgerOnly() {
  const target = root.querySelector('#tp-book-results')
  if (!target) return
  const list = computeBookList()
  target.innerHTML = list.length
    ? `<div class="tp-ledger" id="tp-book-ledger">${list.map((reservation, index) => docketRow(reservation, index)).join('')}</div>`
    : '<p class="tp-empty">No bookings match this view. Widen the scope or clear the filters.</p>'
  const tally = root.querySelector('#tp-book-tally')
  if (tally) tally.textContent = `${list.length} ${list.length === 1 ? 'entry' : 'entries'} shown`
  drawIcons()
  bindBookLedger()
}

function computeBookList() {
  const today = todayISO()
  let list = listReservations({
    status: bookFilters.status,
    date: bookFilters.date || undefined,
    query: bookFilters.query || undefined,
    sort: bookFilters.scope === 'past' ? 'recent' : 'schedule',
  })
  if (bookFilters.scope === 'upcoming') {
    list = list.filter((r) => r.date >= today && ![RESERVATION_STATUS.cancelled, RESERVATION_STATUS.completed, RESERVATION_STATUS.no_show].includes(r.status))
  } else if (bookFilters.scope === 'past') {
    list = list.filter((r) => r.date < today || [RESERVATION_STATUS.cancelled, RESERVATION_STATUS.completed, RESERVATION_STATUS.no_show].includes(r.status))
  }
  return list
}

function bindBookLedger() {
  root.querySelectorAll('[data-book-expand]').forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.bookExpand
    if (openDockets.has(id)) openDockets.delete(id)
    else openDockets.add(id)
    refreshLedgerOnly()
  }))
  root.querySelectorAll('[data-book-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id
      const act = btn.dataset.bookAct
      try {
        if (act === 'confirm') {
          setReservationStatus(id, RESERVATION_STATUS.confirmed, { actor: 'admin' })
          toast('Booking confirmed. The guest sees it in their dashboard.')
        } else if (act === 'seat') {
          setReservationStatus(id, RESERVATION_STATUS.seated, { actor: 'admin' })
          toast('Table seated.')
        } else if (act === 'complete') {
          setReservationStatus(id, RESERVATION_STATUS.completed, { actor: 'admin' })
          toast('Service completed. The table is released.')
        } else if (act === 'no-show') {
          if (!confirm('Mark this guest as a no-show and release their table?')) return
          setReservationStatus(id, RESERVATION_STATUS.no_show, { actor: 'admin' })
          toast('Marked as a no-show. The table is released.')
        } else if (act === 'cancel') {
          if (!confirm('Release this table back to the book? The guest is told in their dashboard.')) return
          cancelReservation(id, { actor: 'admin', reason: 'Released by the house' })
          toast('Table released. The sitting is back on the book.')
        } else if (act === 'decline') {
          if (!confirm('Decline this request? The guest is told in their dashboard.')) return
          cancelReservation(id, { actor: 'admin', reason: 'Declined by the house' })
          toast('Request declined.')
        } else if (act === 'reinstate') {
          setReservationStatus(id, RESERVATION_STATUS.confirmed, { actor: 'admin' })
          toast('Booking reinstated as confirmed.')
        } else if (act === 'delete') {
          if (!confirm('Remove this record from the book entirely? This cannot be undone.')) return
          deleteReservation(id, { actor: 'admin' })
          openDockets.delete(id)
          toast('Record removed from the book.')
        }
        refreshLedgerOnly()
        refreshRail()
      } catch (error) { fail(error) }
    })
  })
  root.querySelectorAll('[data-book-assign]').forEach((sel) => sel.addEventListener('change', () => {
    try {
      assignTable(sel.dataset.bookAssign, sel.value || null, { actor: 'admin' })
      toast(sel.value ? 'Table assigned.' : 'Table unassigned.')
      refreshLedgerOnly()
    } catch (error) { fail(error) }
  }))
  root.querySelectorAll('[data-book-kitchen]').forEach((sel) => sel.addEventListener('change', () => {
    try {
      setKitchenStatus(sel.dataset.bookKitchen, sel.value, { actor: 'admin' })
      toast('Kitchen status updated.')
      if (bookTab === 'kitchen') show('book')
    } catch (error) { fail(error) }
  }))
  root.querySelectorAll('[data-book-pay]').forEach((sel) => sel.addEventListener('change', () => {
    try {
      setPaymentStatus(sel.dataset.bookPay, sel.value, { actor: 'admin' })
      toast('Payment status updated.')
    } catch (error) { fail(error) }
  }))
}

function bindEditor() {
  const sheet = root.querySelector('#tp-modal-root .tp-sheet')
  sheet.querySelector('#tp-photo-upload')?.addEventListener('change', async event => {
    const file = event.target.files?.[0]
    if (!file) return
    const status = sheet.querySelector('#tp-photo-status')
    const buttons = [...sheet.querySelectorAll('#tp-save-draft, #tp-publish-post')]
    buttons.forEach(btn => btn.disabled = true)
    status.textContent = 'Preparing photograph…'
    try {
      const image = await prepareDashboardPhoto(file)
      const select = sheet.querySelector('[name="image"]')
      const option = new Option(file.name, image, true, true)
      select.add(option)
      journalEditing.image = image
      status.textContent = 'Photograph ready. Save or publish to keep it.'
    } catch(error) { status.textContent = error.message }
    finally { buttons.forEach(btn => btn.disabled = false) }
  })
  sheet.querySelector('#tp-add-chapter')?.addEventListener('click', () => {
    readEditor()
    journalEditing.sections.push({ heading: '', body: '' })
    const holder = sheet.querySelector('#tp-chapters')
    holder.insertAdjacentHTML('beforeend', chapterField(journalEditing.sections[journalEditing.sections.length - 1], journalEditing.sections.length - 1))
    drawIcons()
    bindChapterRemovals()
  })
  const bindChapterRemovals = () => {
    sheet.querySelectorAll('[data-chapter-remove]').forEach((btn) => {
      btn.onclick = () => {
        readEditor()
        journalEditing.sections.splice(Number(btn.dataset.chapterRemove), 1)
        sheet.querySelector('#tp-chapters').innerHTML = journalEditing.sections.map((section, index) => chapterField(section, index)).join('')
        drawIcons()
        bindChapterRemovals()
      }
    })
  }
  bindChapterRemovals()

  sheet.querySelector('#tp-save-draft')?.addEventListener('click', () => {
    const draft = readEditor()
    const result = saveDraft(payloadFromDraft(draft))
    if (!result.ok) { showErrors(result.errors); return }
    journalEditing = fromPost(result.post)
    closeModal()
    show('journal')
    toast('Draft saved to the drawer.')
  })
  sheet.querySelector('#tp-publish-post')?.addEventListener('click', () => {
    const draft = readEditor()
    const result = publishPost(payloadFromDraft(draft), getPublishedPosts().map((entry) => entry.slug))
    if (!result.ok) { showErrors(result.errors); return }
    journalEditing = null
    closeModal()
    show('journal')
    toast(`"${result.post.title}" is live on the site.`)
  })
}

/* -------------------------------------------------------- notifications */

function renderNotifications() {
  const list = root.querySelector('#tp-notif-list')
  const tally = root.querySelector('#tp-notif-tally')
  if (!list) return
  const items = getDashboardNotifications('admin', { limit: 30 })
  const unread = items.filter((item) => !item.read).length
  tally.textContent = items.length ? `${unread} unread of ${items.length}` : ''
  list.innerHTML = items.length
    ? items.map((item) => `
      <button type="button" class="tp-notif-item ${item.read ? 'is-read' : ''}" data-notif="${escape(item.id)}">
        <span class="tp-n-dot" aria-hidden="true"></span>
        <span><b>${escape(item.title)}</b><p>${escape(item.message)}</p></span>
        <time>${escape(when(item.createdAt))}</time>
      </button>
    `).join('')
    : '<p class="tp-notif-empty">Nothing yet. Bookings, letters and kitchen notes land here as they happen.</p>'
  list.querySelectorAll('[data-notif]').forEach((btn) => btn.addEventListener('click', () => {
    markNotificationRead(btn.dataset.notif)
    renderNotifications()
    refreshBell()
  }))
}

function openNotifications() {
  renderNotifications()
  const panel = root.querySelector('#tp-notif')
  panel.classList.add('is-open')
  panel.setAttribute('aria-hidden', 'false')
  root.querySelector('#tp-scrim').hidden = false
  root.querySelector('#tp-bell').setAttribute('aria-expanded', 'true')
  root.querySelector('#tp-notif-close').focus()
}

function closeNotifications() {
  const panel = root.querySelector('#tp-notif')
  panel.classList.remove('is-open')
  panel.setAttribute('aria-hidden', 'true')
  root.querySelector('#tp-scrim').hidden = true
  root.querySelector('#tp-bell').setAttribute('aria-expanded', 'false')
  root.querySelector('#tp-bell').focus()
}

/* -------------------------------------------------------------- boot */

const PANELS = {
  service: servicePanel,
  book: bookPanel,
  floor: floorPanel,
  carte: cartePanel,
  letters: lettersPanel,
  journal: journalPanel,
  notices: noticesPanel,
  house: housePanel,
}

if (isSignedIn('admin')) {
  shell()
  show(location.hash.slice(1) || 'service')
}
