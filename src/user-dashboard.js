/**
 * Flavoro Guest Club — the user dashboard.
 *
 * Everything here is flat, editorial, and wired to the same data the rest of
 * the site writes: reservations, the order bag, saved dishes, taste notes,
 * concierge requests, the dispatch letter, journal dispatches, house notices
 * and the service clock from the contact page. No fake telemetry — every
 * number on screen is read from this browser's stores.
 */

import './user-dashboard.css'
import { gsap } from 'gsap'
import {
  ArrowUpRight,
  Ban,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Flame,
  Heart,
  Home,
  Info,
  MessageSquare,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  ShoppingBag,
  UserRound,
  Users,
  UtensilsCrossed,
  Wine,
  X,
  createIcons,
} from 'lucide'
import { isSignedIn, logout } from './local-auth.js'
import {
  getFavorites,
  getMenu,
  getProfile,
  getUpdate,
  getUserPreferences,
  saveFavorites,
  saveProfile,
  saveUserPreferences,
} from './dashboard-data.js'
import {
  cancelReservation,
  getReservationDetails,
  getReservationMealOrder,
  KITCHEN_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
} from './data/reservations.js'
import {
  CUSTOMER_TYPE,
  getCurrentCustomer,
  getCustomerReservations,
  getCustomerStats,
  upsertCustomer,
} from './data/customers.js'
import {
  getDashboardNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from './data/notifications.js'
import {
  INQUIRY_STATUS,
  INQUIRY_TOPICS,
  isSubscribed,
  listDispatchSubscribers,
  listInquiries,
  subscribeToDispatch,
  unsubscribeFromDispatch,
} from './data/inquiries.js'
import { getPublishedPosts } from './data/journal-store.js'
import { exportSnapshot } from './data/store.js'
import { formatDateCompact, formatDateLong, formatTime12, relativeTimeLabel, todayISO } from './data/datetime.js'
import { getServiceStatus } from './data/contact.js'
import { articles } from './data/journal.js'

/* ------------------------------------------------------------------ utils */

const icons = {
  ArrowUpRight,
  Ban,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Flame,
  Heart,
  Home,
  Info,
  MessageSquare,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  ShoppingBag,
  UserRound,
  Users,
  UtensilsCrossed,
  Wine,
  X,
}

const drawIcons = () => createIcons({ icons })
const icon = (name) => `<i data-lucide="${name}" aria-hidden="true"></i>`

const escape = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const clean = (value) => String(value ?? '').trim().replace(/[<>]/g, '')
const money = (value) => `$${Number(value || 0).toFixed(2)}`

const root = document.querySelector('#dashboard')

const isPreviewMode = new URLSearchParams(location.search).get('preview') === 'true'
if (!isSignedIn('user') && !isPreviewMode) {
  location.replace('/pages/login.html')
}

/* ------------------------------------------------------- order bag (site) */

const BAG_KEY = 'flavoro_order_bag'

function readBag() {
  try {
    const data = JSON.parse(sessionStorage.getItem(BAG_KEY) || '[]')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

function writeBag(items) {
  sessionStorage.setItem(BAG_KEY, JSON.stringify(items))
}

function bagCount() {
  return readBag().reduce((sum, item) => sum + Number(item.qty || 0), 0)
}

function bagSubtotal() {
  return readBag().reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0)
}

/** Same merge rule as the menu page: one non-customized line per dish. */
function addToBag(dish) {
  const items = readBag()
  const existing = items.find((item) => !item.isCustomized && item.dishId === dish.id)
  if (existing) existing.qty += 1
  else {
    items.push({
      id: 'item-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      dishId: dish.id,
      name: dish.name,
      basePrice: dish.price,
      price: dish.price,
      qty: 1,
      image: dish.image,
      isCustomized: false,
      excludedIngredients: [],
      selectedAddons: [],
      spice: 'medium',
    })
  }
  writeBag(items)
}

/* ------------------------------------------------------------------ state */

const NAV = [
  ['home', 'home', 'Home'],
  ['tables', 'calendar-days', 'Tables'],
  ['saved', 'heart', 'Saved'],
  ['bag', 'shopping-bag', 'Bag'],
  ['requests', 'message-square', 'Requests'],
  ['account', 'user-round', 'Account'],
]

let current = 'home'
let expandedReservation = null

function customer() {
  return getCurrentCustomer()
}

function unreadNotifications() {
  const who = customer()?.id
  return (
    getUnreadCount({ audience: 'customer', customerId: who }) +
    getUnreadCount({ audience: 'guest', customerId: who })
  )
}

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function firstName() {
  const name = getProfile().name
  return name ? name.split(' ')[0] : 'Guest'
}

function todayLabel() {
  return new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })
}

function upcomingReservations() {
  const who = customer()
  if (!who) return []
  return getCustomerReservations(who.id, { includeCancelled: false })
    .filter((r) => ['pending', 'confirmed', 'seated'].includes(r.status) && r.date >= todayISO())
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))
}

function pastReservations() {
  const who = customer()
  if (!who) return []
  const upcoming = new Set(upcomingReservations().map((r) => r.id))
  return getCustomerReservations(who.id)
    .filter((r) => !upcoming.has(r.id))
    .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`))
}

/* ------------------------------------------------------------------ toast */

function toast(text, type = 'info') {
  const host = root.querySelector('.ux-toast')
  if (!host) return
  host.innerHTML = `
    <div class="ux-toast-pill">
      ${icon(type === 'success' ? 'check-circle-2' : type === 'flame' ? 'flame' : 'info')}
      <span>${escape(text)}</span>
    </div>`
  drawIcons()
  host.classList.add('is-visible')
  gsap.fromTo(host, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power2.out' })
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => {
    gsap.to(host, { y: 10, opacity: 0, duration: 0.22, ease: 'power2.in', onComplete: () => host.classList.remove('is-visible') })
  }, 3200)
}

/* ------------------------------------------------------------------ shell */

function serviceLine() {
  const status = getServiceStatus()
  return { label: status.label, detail: status.short }
}

function shell() {
  const profile = getProfile()
  const unread = unreadNotifications()
  const service = serviceLine()
  const bag = bagCount()
  const badge = (panel) => {
    if (panel === 'bag' && bag) return bag
    if (panel === 'tables') {
      const n = upcomingReservations().length
      return n || ''
    }
    if (panel === 'requests') {
      const open = listInquiries().filter((i) => i.status === 'new').length
      return open || ''
    }
    return ''
  }

  root.innerHTML = `
  <header class="ux-topbar">
    <a class="ux-brand" href="/index.html" aria-label="Flavoro — back to the website">
      <span class="ux-brand-mark">${icon('flame')}</span>
      <span class="ux-brand-text"><b>Flavoro</b><small>Guest Club</small></span>
    </a>

    <p class="ux-service" id="ux-service">
      <span class="ux-service-dot ${service.label === 'Open now' ? 'is-open' : ''}" aria-hidden="true"></span>
      <b>${escape(service.label)}</b>
      <span class="ux-service-detail">${escape(service.detail)}</span>
    </p>

    <div class="ux-topbar-actions">
      <button type="button" class="ux-bell" id="bell-btn" aria-label="Notifications${unread ? `, ${unread} unread` : ''}" aria-haspopup="dialog" aria-expanded="false">
        ${icon('bell')}
        ${unread ? `<span class="ux-bell-count">${unread}</span>` : ''}
      </button>
      <div class="ux-identity">
        <span class="ux-avatar" aria-hidden="true">${escape((firstName()[0] || 'G').toUpperCase())}</span>
        <span class="ux-identity-name">${escape(firstName())}</span>
        <button type="button" class="ux-signout" data-signout>Sign out</button>
      </div>
    </div>
  </header>

  <main class="ux-main" id="ux-main" tabindex="-1"></main>

  <nav class="ux-dock-wrap" aria-label="Guest Club sections">
    <div class="ux-dock" id="ux-dock" role="menubar">
      ${NAV.map(
        ([id, ic, label]) => `
        <button type="button" role="menuitem" class="ux-dock-item ${current === id ? 'is-active' : ''}"
          data-nav="${id}" aria-label="${label}" ${current === id ? 'aria-current="page"' : ''}>
          <span class="ux-dock-icon">${icon(ic)}${badge(id) ? `<span class="ux-dock-badge" aria-label="${badge(id)}">${badge(id) > 9 ? '9+' : badge(id)}</span>` : ''}</span>
          <span class="ux-dock-label">${label}</span>
        </button>`,
      ).join('')}
      <span class="ux-dock-rule" aria-hidden="true"></span>
      <a class="ux-dock-item ux-dock-site" href="/index.html" aria-label="Return to the website">
        <span class="ux-dock-icon">${icon('arrow-up-right')}</span>
        <span class="ux-dock-label">Website</span>
      </a>
    </div>
  </nav>

  <aside class="ux-notif-panel" id="notif-panel" role="dialog" aria-modal="false" aria-label="Notifications" aria-hidden="true">
    <div class="ux-notif-head">
      <h2>Notifications</h2>
      <button type="button" class="ux-icon-btn" id="notif-close" aria-label="Close notifications">${icon('x')}</button>
    </div>
    <div class="ux-notif-body" id="notif-body"></div>
  </aside>
  <div class="ux-notif-scrim" id="notif-scrim" hidden></div>

  <div class="ux-toast" role="status" aria-live="polite"></div>
  `

  root.querySelector('[data-signout]').addEventListener('click', () => {
    logout('user')
    location.replace('/pages/login.html')
  })

  root.querySelector('#bell-btn').addEventListener('click', openNotifications)
  root.querySelector('#notif-close').addEventListener('click', closeNotifications)
  root.querySelector('#notif-scrim').addEventListener('click', closeNotifications)
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    if (root.querySelector('#notif-panel')?.classList.contains('is-open')) closeNotifications()
  })

  root.querySelectorAll('[data-nav]').forEach((button) => {
    button.addEventListener('click', () => show(button.dataset.nav))
  })

  bindDockKeys()
  bindDockMagnify()
  drawIcons()
}

/* Dock keyboard support: arrows move between items, Home/End jump. */
function bindDockKeys() {
  const dock = root.querySelector('#ux-dock')
  if (!dock) return
  dock.addEventListener('keydown', (event) => {
    const items = [...dock.querySelectorAll('.ux-dock-item')]
    const index = items.indexOf(document.activeElement)
    if (index < 0) return
    let next = null
    if (event.key === 'ArrowRight') next = Math.min(index + 1, items.length - 1)
    else if (event.key === 'ArrowLeft') next = Math.max(index - 1, 0)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = items.length - 1
    if (next === null) return
    event.preventDefault()
    items[next].focus()
  })
}

/* Subtle pointer-fine magnification: the icon lifts, the label stays put. */
function bindDockMagnify() {
  const dock = root.querySelector('#ux-dock')
  if (!dock || !matchMedia('(pointer: fine)').matches) return
  const icons = [...dock.querySelectorAll('.ux-dock-icon')]
  dock.addEventListener('mousemove', (event) => {
    if (matchMedia('(max-width: 719px)').matches) return
    for (const el of icons) {
      const rect = el.getBoundingClientRect()
      const distance = Math.abs(event.clientX - (rect.left + rect.width / 2))
      if (distance < 96) {
        const lift = (1 - distance / 96) * 7
        const scale = 1 + (1 - distance / 96) * 0.14
        el.style.transform = `translateY(-${lift.toFixed(1)}px) scale(${scale.toFixed(3)})`
      } else {
        el.style.transform = ''
      }
    }
  })
  dock.addEventListener('mouseleave', () => {
    icons.forEach((el) => {
      el.style.transform = ''
    })
  })
}

/* --------------------------------------------------------- notifications */

function renderNotifications() {
  const who = customer()?.id
  const list = getDashboardNotifications('user', { customerId: who, limit: 14 })
  const body = root.querySelector('#notif-body')
  if (!body) return
  if (!list.length) {
    body.innerHTML = `
      <div class="ux-notif-empty">
        ${icon('bell')}
        <p>Nothing yet. Booking a table or changing a status creates an update here.</p>
        <small>In-app only. Nothing is sent by email or SMS.</small>
      </div>`
    drawIcons()
    return
  }
  body.innerHTML = `
    <div class="ux-notif-toolbar">
      <span>${list.filter((n) => !n.read).length} unread</span>
      <button type="button" class="ux-link" id="notif-read-all">Mark all read</button>
    </div>
    <ul class="ux-notif-list">
      ${list
        .map(
          (n) => `
        <li class="${n.read ? 'is-read' : ''}">
          <span class="ux-notif-icon">${icon(n.icon || 'bell')}</span>
          <div>
            <b>${escape(n.title)}</b>
            <p>${escape(n.message)}</p>
            <small>${escape(relativeTimeLabel(new Date(n.createdAt).getTime()))} · simulated</small>
          </div>
          ${n.read ? '' : `<button type="button" class="ux-link" data-notif-read="${escape(n.id)}">Read</button>`}
        </li>`,
        )
        .join('')}
    </ul>`
  drawIcons()

  body.querySelector('#notif-read-all')?.addEventListener('click', () => {
    const id = customer()?.id
    markAllNotificationsRead({ audience: 'customer', customerId: id })
    markAllNotificationsRead({ audience: 'guest', customerId: id })
    renderNotifications()
    refreshBell()
    toast('All notifications marked read.', 'success')
  })
  body.querySelectorAll('[data-notif-read]').forEach((button) => {
    button.addEventListener('click', () => {
      markNotificationRead(button.dataset.notifRead)
      renderNotifications()
      refreshBell()
    })
  })
}

/* Update the bell count in place; never rebuild the shell while the
   notification panel is open (a rebuild would close it under the user). */
function refreshBell() {
  const unread = unreadNotifications()
  const bell = root.querySelector('#bell-btn')
  if (!bell) return
  const existing = bell.querySelector('.ux-bell-count')
  const label = unread > 9 ? '9+' : String(unread)
  if (unread && existing) existing.textContent = label
  else if (unread && !existing) bell.insertAdjacentHTML('beforeend', `<span class="ux-bell-count">${label}</span>`)
  else if (!unread && existing) existing.remove()
}

function openNotifications() {
  const panel = root.querySelector('#notif-panel')
  const scrim = root.querySelector('#notif-scrim')
  renderNotifications()
  panel.classList.add('is-open')
  panel.setAttribute('aria-hidden', 'false')
  scrim.hidden = false
  root.querySelector('#bell-btn')?.setAttribute('aria-expanded', 'true')
  root.querySelector('#notif-close').focus()
}

function closeNotifications() {
  const panel = root.querySelector('#notif-panel')
  const scrim = root.querySelector('#notif-scrim')
  panel.classList.remove('is-open')
  panel.setAttribute('aria-hidden', 'true')
  scrim.hidden = true
  root.querySelector('#bell-btn')?.setAttribute('aria-expanded', 'false')
  root.querySelector('#bell-btn')?.focus()
}

/* ------------------------------------------------------------------ views */

function show(panel) {
  current = NAV.some(([id]) => id === panel) ? panel : 'home'
  shell()
  const main = root.querySelector('#ux-main')
  main.innerHTML = panels[current]()
  drawIcons()
  bind()

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.from(main.children, { opacity: 0, y: 14, duration: 0.4, stagger: 0.05, ease: 'power2.out', clearProps: 'all' })
  }
  window.scrollTo({ top: 0, behavior: 'auto' })
  main.focus({ preventScroll: true })
}

function statusChip(status) {
  const key = String(status || '').replace('_', '-')
  return `<span class="ux-status status-${escape(key)}">${escape(RESERVATION_STATUS_LABELS[status] || status)}</span>`
}

function emptyState(ic, title, text, action) {
  return `
    <div class="ux-empty">
      ${icon(ic)}
      <h3>${escape(title)}</h3>
      <p>${escape(text)}</p>
      ${action || ''}
    </div>`
}

function pageHead(eyebrow, title, emphasis, intro, actions = '') {
  const parts = title.split(`{}`)
  return `
    <header class="ux-page-head">
      <div>
        <p class="ux-eyebrow">${escape(eyebrow)}</p>
        <h1>${parts[0]}<em>${escape(emphasis)}</em>${parts[1] || ''}</h1>
        ${intro ? `<p class="ux-intro">${intro}</p>` : ''}
      </div>
      ${actions ? `<div class="ux-page-actions">${actions}</div>` : ''}
    </header>`
}

/* ------------------------------------------------------------------- home */

function homePanel() {
  const profile = getProfile()
  const favorites = getFavorites()
  const menu = getMenu()
  const upcoming = upcomingReservations()
  const next = upcoming[0]
  const bag = bagCount()
  const inquiries = listInquiries()
  const openInquiries = inquiries.filter((i) => i.status === 'new').length
  const notice = getUpdate()
  const savedPairing = favorites.map((id) => menu.find((d) => d.id === id)).find((d) => d && d.pairing)

  /* Journal reading list: studio-published dispatches first, the static
     issue as fallback, rendered to one shape. */
  const published = getPublishedPosts().slice(0, 2).map((post) => ({
    href: `/pages/dispatch.html?slug=${encodeURIComponent(String(post.slug || '').replace(/^journal-/, ''))}`,
    image: post.image,
    meta: [post.strandLabel, post.publishedAt ? formatDateCompact(String(post.publishedAt).slice(0, 10)) : ''].filter(Boolean).join(' · '),
    title: post.title,
    by: post.author,
  }))
  const staticDispatches = Object.entries(articles).slice(0, 2).map(([slug, a]) => ({
    href: `/pages/dispatch.html?slug=${encodeURIComponent(slug.replace(/^journal-/, ''))}`,
    image: a.image,
    meta: String(a.eyebrow || '').replace(/&amp;/g, '&'),
    title: a.title,
    by: a.author,
  }))
  const posts = published.length ? published : staticDispatches

  const stats = [
    ['Upcoming tables', upcoming.length ? String(upcoming.length) : 'None', 'tables'],
    ['Saved dishes', favorites.length ? String(favorites.length) : 'None', 'saved'],
    ['Order bag', bag ? `${bag} item${bag === 1 ? '' : 's'}` : 'Empty', 'bag'],
    ['Concierge', openInquiries ? `${openInquiries} awaiting reply` : inquiries.length ? 'All answered' : 'No requests', 'requests'],
  ]

  return `
  ${pageHead('Guest Club — ' + todayLabel(), `${greeting()}, {}`, escape(firstName()) + '.', 'Your tables, saved dishes and requests — kept in this browser.')}

  <nav class="ux-facts" aria-label="Your summary">
    ${stats
      .map(
        ([label, value, target]) => `
        <button type="button" class="ux-fact" data-nav="${target}">
          <b>${escape(value)}</b>
          <span>${escape(label)}</span>
        </button>`,
      )
      .join('')}
  </nav>

  ${
    next
      ? `
  <section class="ux-next-table" aria-label="Your next table">
    <div class="ux-next-when">
      <p class="ux-eyebrow">Your next table</p>
      <p class="ux-next-date">${escape(formatDateCompact(next.date))}</p>
      <p class="ux-next-time">${escape(formatTime12(next.time))}</p>
      <p class="ux-next-meta">
        ${icon('users')} ${Number(next.partySize)} guests
        ${icon('chevron-right')} ${escape(next.zoneName)}
      </p>
      <p class="ux-ref">${escape(next.reference)}</p>
    </div>
    <div class="ux-next-info">
      ${statusChip(next.status)}
      <h2>${escape(next.experience || 'Dinner at Flavoro')}</h2>
      <p class="ux-next-table-name">${escape(next.tableName || 'Table assigned on the evening')}</p>
      ${next.notes || next.occasion || next.dietary ? `<p class="ux-next-note">${icon('info')} ${escape([next.occasion, next.dietary, next.notes].filter(Boolean).join(' · '))}</p>` : ''}
      <div class="ux-btn-row">
        <a class="ux-btn solid" href="/pages/reservations.html?manage=${encodeURIComponent(next.id)}">${icon('pencil')}<span>Modify</span></a>
        <a class="ux-btn ghost" href="/pages/reservations.html?repeat=${encodeURIComponent(next.id)}">${icon('rotate-ccw')}<span>Book again</span></a>
        <a class="ux-btn ghost" href="/pages/reservation-confirmation.html?id=${encodeURIComponent(next.id)}&code=${encodeURIComponent(next.reference)}">${icon('arrow-up-right')}<span>Confirmation</span></a>
      </div>
    </div>
  </section>`
      : `
  <section class="ux-next-table is-empty" aria-label="Your next table">
    <div>
      <p class="ux-eyebrow">Your next table</p>
      <h2>Nothing booked yet.</h2>
      <p class="ux-next-note">Evenings run Wednesday to Sunday. Pick a sitting and we will hold the table in this browser.</p>
    </div>
    <a class="ux-btn solid" href="/pages/reservations.html">${icon('calendar-days')}<span>Book a table</span></a>
  </section>`
  }

  ${
    bag
      ? `
  <section class="ux-strip-card" aria-label="Order bag">
    <div class="ux-strip-copy">
      ${icon('shopping-bag')}
      <p><b>${bag} item${bag === 1 ? '' : 's'}</b> in your bag — ${money(bagSubtotal())} so far.</p>
    </div>
    <button type="button" class="ux-btn ghost" data-nav="bag"><span>Review bag</span>${icon('chevron-right')}</button>
  </section>`
      : ''
  }

  ${
    notice && notice.enabled
      ? `
  <section class="ux-strip-card" aria-label="Notice from the house">
    <div class="ux-strip-copy">
      ${icon('flame')}
      <p><b>${escape(notice.title)}</b> ${escape(notice.message)}</p>
    </div>
    ${notice.buttonLabel && notice.buttonUrl ? `<a class="ux-btn ghost" href="${escape(notice.buttonUrl)}"><span>${escape(notice.buttonLabel)}</span>${icon('arrow-up-right')}</a>` : ''}
  </section>`
      : ''
  }

  ${
    savedPairing
      ? `
  <section class="ux-pairing">
    <div class="ux-pairing-head">
      <p class="ux-eyebrow">From the cellar</p>
      <h2>Because you saved ${escape(savedPairing.name)}.</h2>
    </div>
    <div class="ux-pairing-card">
      ${icon('wine')}
      <p>${escape(savedPairing.pairing)}</p>
    </div>
  </section>`
      : ''
  }

  ${
    posts.length
      ? `
  <section class="ux-home-journal" aria-label="Latest from the journal">
    <div class="ux-section-row">
      <p class="ux-eyebrow">The Journal</p>
      <a class="ux-link" href="/pages/blog.html">All dispatches ${icon('arrow-up-right')}</a>
    </div>
    <div class="ux-post-grid">
      ${posts
        .map(
          (post) => `
        <a class="ux-post" href="${escape(post.href)}">
          <img src="${escape(post.image)}" alt="" loading="lazy">
          <div>
            <p class="ux-post-meta">${escape(post.meta)}</p>
            <h3>${escape(post.title)}</h3>
            <span class="ux-post-by">By ${escape(post.by)}</span>
          </div>
        </a>`,
        )
        .join('')}
    </div>
  </section>`
      : ''
  }
  `
}

/* ------------------------------------------------------------ reservations */

function reservationCard(reservation) {
  const order = getReservationMealOrder(reservation.id)
  const details = expandedReservation === reservation.id ? getReservationDetails(reservation.id) : null
  const canModify = ['pending', 'confirmed'].includes(reservation.status)
  return `
  <article class="ux-res-card ${expandedReservation === reservation.id ? 'is-open' : ''}">
    <div class="ux-res-main">
      <div class="ux-res-when">
        <b>${escape(formatDateLong(reservation.date))}</b>
        <span>${escape(formatTime12(reservation.time))} · ${Number(reservation.partySize)} guests</span>
        <span>${escape(reservation.zoneName)}</span>
        <span class="ux-ref">${escape(reservation.reference)}</span>
      </div>
      <div class="ux-res-what">
        ${statusChip(reservation.status)}
        <b>${escape(reservation.experience || 'Dinner')}</b>
        <span>${escape(reservation.tableName || 'Table assigned on the evening')}</span>
        ${order?.itemCount ? `<span class="ux-chip">${icon('utensils-crossed') || ''} ${order.itemCount} pre-ordered · ${money(order.subtotal)}</span>` : ''}
        <span class="ux-chip kitchen">${icon('flame')} ${escape(KITCHEN_STATUS_LABELS[reservation.kitchenStatus] || 'Queued')}</span>
      </div>
      <div class="ux-res-actions">
        ${canModify ? `<a class="ux-btn ghost sm" href="/pages/reservations.html?manage=${encodeURIComponent(reservation.id)}">${icon('pencil')}<span>Modify</span></a>` : ''}
        <a class="ux-btn ghost sm" href="/pages/reservations.html?repeat=${encodeURIComponent(reservation.id)}">${icon('rotate-ccw')}<span>Book again</span></a>
        <button type="button" class="ux-btn ghost sm" data-res-expand="${escape(reservation.id)}" aria-expanded="${expandedReservation === reservation.id}">${icon('chevron-down')}<span>Details</span></button>
        ${canModify ? `<button type="button" class="ux-btn danger sm" data-res-cancel="${escape(reservation.id)}">${icon('ban')}<span>Cancel</span></button>` : ''}
      </div>
    </div>
    ${
      details
        ? `
    <div class="ux-res-details">
      <section>
        <h4>Pre-order</h4>
        ${
          details.mealOrder?.items?.length
            ? `<ul class="ux-mini-menu">${details.mealOrder.items
                .map((item) => `<li><span>${escape(item.name)} <small>×${item.qty}</small></span><b>${money(item.price * item.qty)}</b></li>`)
                .join('')}</ul><p class="ux-mini-total"><span>Subtotal</span><b>${money(details.mealOrder.subtotal)}</b></p>`
            : '<p class="ux-muted">No pre-order — ordering at the table.</p>'
        }
        ${reservation.occasion || reservation.dietary || reservation.notes ? `<p class="ux-res-note">${escape([reservation.occasion, reservation.dietary, reservation.notes].filter(Boolean).join(' · '))}</p>` : ''}
      </section>
      <section>
        <h4>History</h4>
        <ol class="ux-timeline">
          ${(details.history || []).slice(0, 6).map((entry) => `<li><b>${escape(entry.summary || entry.action)}</b><small>${escape(relativeTimeLabel(new Date(entry.createdAt).getTime()))} · ${escape(entry.actor)}</small></li>`).join('') || '<li class="ux-muted">No history yet.</li>'}
        </ol>
      </section>
    </div>`
        : ''
    }
  </article>`
}

function tablesPanel() {
  const upcoming = upcomingReservations()
  const past = pastReservations()
  const stats = customer() ? getCustomerStats(customer().id) : { completed: 0, cancelled: 0, covers: 0 }

  return `
  ${pageHead(
    'Reservations',
    'Evenings at {}',
    'Flavoro.',
    'Every table kept in this browser. Modify a sitting, book a past evening again, or release a table you no longer need.',
    `<a class="ux-btn solid" href="/pages/reservations.html">${icon('plus')}<span>Book a table</span></a>`,
  )}

  <nav class="ux-facts" aria-label="Booking summary">
    <div class="ux-fact is-static"><b>${upcoming.length || 'None'}</b><span>Upcoming</span></div>
    <div class="ux-fact is-static"><b>${stats.completed || 0}</b><span>Visits enjoyed</span></div>
    <div class="ux-fact is-static"><b>${stats.covers || 0}</b><span>Covers served</span></div>
    <div class="ux-fact is-static"><b>${stats.cancelled || 0}</b><span>Cancelled</span></div>
  </nav>

  <section class="ux-block">
    <div class="ux-section-row"><h2>Upcoming</h2></div>
    ${
      upcoming.length
        ? upcoming.map(reservationCard).join('')
        : emptyState('calendar-days', 'No table booked', 'Choose an evening and we will hold the table here.', `<a class="ux-btn solid" href="/pages/reservations.html"><span>Book a table</span></a>`)
    }
  </section>

  <section class="ux-block">
    <div class="ux-section-row"><h2>Past &amp; cancelled</h2><p class="ux-section-note">Booking again never overwrites a past record.</p></div>
    ${
      past.length
        ? `<div class="ux-history">${past
            .map(
              (r) => `
          <div class="ux-history-row">
            ${statusChip(r.status)}
            <div><b>${escape(formatDateCompact(r.date))} · ${escape(formatTime12(r.time))}</b><span>${Number(r.partySize)} guests · ${escape(r.zoneName)} · ${escape(r.reference)}</span></div>
            <a class="ux-link" href="/pages/reservations.html?repeat=${encodeURIComponent(r.id)}">${icon('rotate-ccw')} Book again</a>
          </div>`,
            )
            .join('')}</div>`
        : '<p class="ux-muted">Your first evening will appear here.</p>'
    }
  </section>
  `
}

/* ------------------------------------------------------------------ saved */

function savedPanel() {
  const saved = getFavorites()
  const menu = getMenu()
  const favoriteItems = saved.map((id) => menu.find((item) => item.id === id)).filter(Boolean)

  return `
  ${pageHead('Saved dishes', 'Your own {}', 'shortlist.', 'Dishes you have marked for the next visit. Send one straight to the order bag, or clear it out.')}

  <div class="ux-add-bar">
    <label for="fav-select">Add a dish</label>
    <div class="ux-add-controls">
      <select id="fav-select" class="ux-select">
        ${menu.map((item) => `<option value="${escape(item.id)}">${escape(item.name)} — ${money(item.price)}</option>`).join('')}
      </select>
      <button type="button" class="ux-btn solid" id="fav-add">${icon('plus')}<span>Save dish</span></button>
    </div>
  </div>

  ${
    favoriteItems.length
      ? `<div class="ux-card-grid">
    ${favoriteItems
      .map(
        (item) => `
      <article class="ux-dish-card">
        <img src="${escape(item.image)}" alt="${escape(item.name)}" loading="lazy">
        <div class="ux-dish-body">
          <div class="ux-dish-top"><h3>${escape(item.name)}</h3><b>${money(item.price)}</b></div>
          <p>${escape(item.description || '')}</p>
          <div class="ux-dish-actions">
            <button type="button" class="ux-btn solid sm" data-fav-bag="${escape(item.id)}">${icon('shopping-bag')}<span>To bag</span></button>
            <button type="button" class="ux-btn ghost sm" data-fav-remove="${escape(item.id)}">${icon('x')}<span>Remove</span></button>
          </div>
        </div>
      </article>`,
      )
      .join('')}
  </div>`
      : emptyState('heart', 'Nothing saved yet', 'Save a dish below or from the menu page, and it will wait here.', `<a class="ux-btn solid" href="/pages/menu.html"><span>Browse the menu</span>${icon('arrow-up-right')}</a>`)
  }
  `
}

/* -------------------------------------------------------------------- bag */

function bagPanel() {
  const items = readBag()
  if (!items.length) {
    return `
    ${pageHead('Order bag', 'Your {}', 'bag.', 'Dishes gathered from the menu, ready for the checkout.')}
    ${emptyState('shopping-bag', 'The bag is empty', 'Add dishes from the menu or from your saved list.', `<a class="ux-btn solid" href="/pages/menu.html"><span>Browse the menu</span>${icon('arrow-up-right')}</a>`)}
    `
  }

  return `
  ${pageHead('Order bag', 'Your {}', 'bag.', 'Quantities and customisations carry straight into the checkout.')}

  <div class="ux-bag-grid">
    <div class="ux-bag-list">
      ${items
        .map(
          (item, index) => `
        <article class="ux-bag-row">
          <img src="${escape(item.image)}" alt="" loading="lazy">
          <div class="ux-bag-copy">
            <b>${escape(item.name)}</b>
            <span>${money(item.price)} each</span>
            ${
              item.isCustomized
                ? `<small>${[
                    item.excludedIngredients?.length ? 'Without: ' + escape(item.excludedIngredients.join(', ')) : '',
                    item.selectedAddons?.length ? 'Added: ' + escape(item.selectedAddons.map((a) => a.name).join(', ')) : '',
                    item.notes ? escape(item.notes) : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Customised'}</small>`
                : ''
            }
          </div>
          <div class="ux-bag-stepper" aria-label="Quantity of ${escape(item.name)}">
            <button type="button" data-bag-qty="${index}" data-delta="-1" aria-label="One less ${escape(item.name)}">${icon('minus')}</button>
            <b>${Number(item.qty)}</b>
            <button type="button" data-bag-qty="${index}" data-delta="1" aria-label="One more ${escape(item.name)}">${icon('plus')}</button>
          </div>
          <b class="ux-bag-line">${money(Number(item.price) * Number(item.qty))}</b>
          <button type="button" class="ux-link danger" data-bag-remove="${index}">Remove</button>
        </article>`,
        )
        .join('')}
    </div>

    <aside class="ux-bag-summary">
      <h2>Summary</h2>
      <p class="ux-bag-total-row"><span>${items.reduce((n, i) => n + Number(i.qty), 0)} items</span><b>${money(bagSubtotal())}</b></p>
      <p class="ux-muted">This preview bag lives in this browser tab. Payment is not connected.</p>
      <a class="ux-btn solid wide" href="/pages/checkout.html">${icon('arrow-up-right')}<span>Continue to checkout</span></a>
      <a class="ux-link" href="/pages/menu.html">Add more from the menu ${icon('arrow-up-right')}</a>
    </aside>
  </div>
  `
}

/* --------------------------------------------------------------- requests */

function requestsPanel() {
  const inquiries = listInquiries()
  const profileEmail = getProfile().email
  const subscribed = isSubscribed(profileEmail)
  const subscription = listDispatchSubscribers().find((item) => item.email === String(profileEmail).toLowerCase())

  return `
  ${pageHead('Requests & letter', 'Words to {}', 'the house.', 'Everything you have asked the concierge, and whether the journal letter finds you.')}

  <section class="ux-block">
    <div class="ux-section-row"><h2>Concierge requests</h2><p class="ux-section-note">Placed from the contact page in this browser.</p></div>
    ${
      inquiries.length
        ? `<div class="ux-inquiry-list">${inquiries
            .map(
              (inquiry) => `
          <article class="ux-inquiry">
            <div class="ux-inquiry-top">
              <span class="ux-ref">${escape(inquiry.reference)}</span>
              <span class="ux-chip">${escape(inquiry.topicLabel || INQUIRY_TOPICS[inquiry.topic] || 'Concierge')}</span>
              <span class="ux-status status-${escape(inquiry.status === 'new' ? 'pending' : inquiry.status === 'answered' ? 'confirmed' : 'completed')}">${escape(INQUIRY_STATUS[inquiry.status] || inquiry.status)}</span>
            </div>
            <p class="ux-inquiry-msg">${escape(inquiry.message)}</p>
            <p class="ux-inquiry-meta">
              ${inquiry.date ? `For ${escape(inquiry.date)}` : ''}
              ${inquiry.partySize ? ` · ${escape(inquiry.partySize)} guests` : ''}
              · ${escape(relativeTimeLabel(new Date(inquiry.createdAt).getTime()))}
            </p>
          </article>`,
            )
            .join('')}</div>`
        : emptyState('message-square', 'No requests yet', 'The concierge answers table questions, private salon enquiries and cellar tastings.', `<a class="ux-btn solid" href="/pages/contact.html"><span>Write to the concierge</span>${icon('arrow-up-right')}</a>`)
    }
  </section>

  <section class="ux-block">
    <div class="ux-section-row"><h2>The dispatch letter</h2><p class="ux-section-note">One letter when a new dispatch goes up. In-browser demo.</p></div>
    <div class="ux-dispatch-card">
      ${
        subscribed
          ? `
        <p><b>You are on the list.</b> ${escape(profileEmail)} ${subscription?.createdAt ? `— joined ${escape(formatDateCompact(String(subscription.createdAt).slice(0, 10)))}` : ''}.</p>
        <button type="button" class="ux-btn ghost" id="dispatch-unsub">${icon('x')}<span>Unsubscribe</span></button>`
          : `
        <p><b>Not subscribed yet.</b> Get a short note when a new dispatch is published. No marketing, nothing else.</p>
        <form id="dispatch-form" class="ux-dispatch-form">
          <label class="ux-visually-hidden" for="dispatch-email">Email address</label>
          <input type="email" id="dispatch-email" required value="${escape(profileEmail)}" placeholder="you@example.com" autocomplete="email">
          <button type="submit" class="ux-btn solid">${icon('check')}<span>Subscribe</span></button>
        </form>`
      }
    </div>
  </section>
  `
}

/* ---------------------------------------------------------------- account */

function accountPanel() {
  const profile = getProfile()
  const tastes = getUserPreferences()
  const who = customer()

  return `
  ${pageHead('Account', 'Your {}', 'details.', 'Who the kitchen expects, where you like to sit, and how this preview stores your data.')}

  ${
    isPreviewMode && !isSignedIn('user')
      ? `<div class="ux-demo-banner">${icon('info')}<p>You are browsing as a guest. <a href="/pages/signup.html">Create a local account</a> to keep this data between visits; <a href="/pages/login.html">sign in</a> if you already have one here.</p></div>`
      : ''
  }

  <div class="ux-account-grid">
    <form id="account-form" class="ux-form-card">
      <h2>Personal details</h2>
      <div class="ux-form-row">
        <label>Full name<input name="name" maxlength="60" required value="${escape(profile.name)}" autocomplete="name"></label>
        <label>Email address<input name="email" type="email" maxlength="120" required value="${escape(profile.email)}" autocomplete="email"></label>
      </div>
      <div class="ux-form-row">
        <label>Phone<input name="phone" type="tel" maxlength="30" value="${escape(profile.phone || '')}" autocomplete="tel"></label>
        <label>Preferred seating
          <select name="seating" class="ux-select">
            ${[
              ['Hearth Counter', 'Fire hearth counter'],
              ['Main Dining Salon', 'Main dining salon'],
              ['Garden Terrace', 'Garden terrace'],
              ['Private Alcove', 'Private alcove'],
            ]
              .map(([v, l]) => `<option value="${v}" ${profile.seating === v ? 'selected' : ''}>${l}</option>`)
              .join('')}
          </select>
        </label>
      </div>
      <label>Notes for the kitchen &amp; floor
        <textarea name="preferences" maxlength="300" rows="3" placeholder="Allergies, occasions, the table you keep coming back to…">${escape(profile.preferences || '')}</textarea>
      </label>
      <div class="ux-btn-row">
        <button type="submit" class="ux-btn solid">${icon('check')}<span>Save details</span></button>
      </div>
      <p class="ux-form-note">Saved details are used when you book, so the ledger knows who is coming.</p>
    </form>

    <div class="ux-side-stack">
      <section class="ux-form-card">
        <h2>Taste notes</h2>
        <p class="ux-muted">The kitchen and sommelier read these before every service.</p>
        <div class="ux-taste-pills">
          ${tastes.map((tag, index) => `<span class="ux-taste-pill">${escape(tag)}<button type="button" data-taste-remove="${index}" aria-label="Remove ${escape(tag)}">${icon('x')}</button></span>`).join('') || '<p class="ux-muted">No notes yet.</p>'}
        </div>
        <form id="taste-form" class="ux-add-controls">
          <label class="ux-visually-hidden" for="taste-input">New taste note</label>
          <input type="text" id="taste-input" maxlength="48" placeholder="Add a note — e.g. Oloroso sherry">
          <button type="submit" class="ux-btn ghost sm">${icon('plus')}<span>Add</span></button>
        </form>
      </section>

      <section class="ux-form-card">
        <h2>This browser</h2>
        <p class="ux-muted">
          ${who ? `The ledger links your bookings to ${escape(who.name)} (${escape(who.email)}).` : 'No guest record yet — one is created when you book.'}
          Everything is stored locally: nothing is sent anywhere.
        </p>
        <div class="ux-btn-row">
          <button type="button" class="ux-btn ghost sm" id="export-data">${icon('download')}<span>Export my data</span></button>
          <button type="button" class="ux-btn ghost sm" data-signout>${icon('x')}<span>Sign out</span></button>
        </div>
      </section>
    </div>
  </div>
  `
}

const panels = { home: homePanel, tables: tablesPanel, saved: savedPanel, bag: bagPanel, requests: requestsPanel, account: accountPanel }

/* ---------------------------------------------------------------- binding */

function bind() {
  /* panel shortcuts (fact bar, strip cards) */
  root.querySelectorAll('[data-nav]').forEach((button) => {
    button.addEventListener('click', () => show(button.dataset.nav))
  })

  /* reservations */
  root.querySelectorAll('[data-res-expand]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.resExpand
      expandedReservation = expandedReservation === id ? null : id
      show('tables')
    })
  })
  root.querySelectorAll('[data-res-cancel]').forEach((button) => {
    button.addEventListener('click', () => {
      if (!window.confirm('Cancel this reservation and release the table?')) return
      try {
        cancelReservation(button.dataset.resCancel, { actor: 'customer', reason: 'Cancelled from the Guest Club' })
        toast('Reservation cancelled. The table is available again.', 'success')
        show('tables')
      } catch (error) {
        toast(error?.message || 'Could not cancel this booking.', 'info')
      }
    })
  })

  /* saved dishes */
  root.querySelector('#fav-add')?.addEventListener('click', () => {
    const select = root.querySelector('#fav-select')
    if (!select) return
    const favorites = getFavorites()
    if (favorites.includes(select.value)) {
      toast('That dish is already saved.', 'info')
      return
    }
    favorites.unshift(select.value)
    saveFavorites(favorites)
    show('saved')
    toast('Dish saved to your shortlist.', 'flame')
  })
  root.querySelectorAll('[data-fav-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      saveFavorites(getFavorites().filter((id) => id !== button.dataset.favRemove))
      show('saved')
      toast('Removed from your shortlist.', 'info')
    })
  })
  root.querySelectorAll('[data-fav-bag]').forEach((button) => {
    button.addEventListener('click', () => {
      const dish = getMenu().find((item) => item.id === button.dataset.favBag)
      if (!dish) return
      addToBag(dish)
      show('bag')
      toast(`${dish.name} added to your bag.`, 'flame')
    })
  })

  /* order bag */
  root.querySelectorAll('[data-bag-qty]').forEach((button) => {
    button.addEventListener('click', () => {
      const items = readBag()
      const index = Number(button.dataset.bagQty)
      if (!items[index]) return
      items[index].qty = Number(items[index].qty) + Number(button.dataset.delta)
      if (items[index].qty <= 0) items.splice(index, 1)
      writeBag(items)
      show('bag')
    })
  })
  root.querySelectorAll('[data-bag-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      const items = readBag()
      items.splice(Number(button.dataset.bagRemove), 1)
      writeBag(items)
      show('bag')
    })
  })

  /* dispatch letter */
  root.querySelector('#dispatch-form')?.addEventListener('submit', (event) => {
    event.preventDefault()
    const email = clean(root.querySelector('#dispatch-email')?.value)
    if (!email) return
    try {
      const result = subscribeToDispatch(email)
      show('requests')
      toast(result.already ? 'That address is already on the list.' : 'You are on the list for the next letter.', 'success')
    } catch (error) {
      toast(error?.fields?.email || error?.message || 'That address does not look complete.', 'info')
    }
  })
  root.querySelector('#dispatch-unsub')?.addEventListener('click', () => {
    const email = getProfile().email
    const removed = unsubscribeFromDispatch(email)
    show('requests')
    toast(removed ? 'You are off the letter list.' : 'That address was not on the list.', removed ? 'info' : 'info')
  })

  /* account */
  root.querySelectorAll('[data-signout]').forEach((button) => {
    button.addEventListener('click', () => {
      logout('user')
      location.replace('/pages/login.html')
    })
  })
  root.querySelector('#account-form')?.addEventListener('submit', (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const next = {
      ...getProfile(),
      name: clean(form.elements.name.value),
      email: clean(form.elements.email.value),
      phone: clean(form.elements.phone.value),
      seating: clean(form.elements.seating.value),
      preferences: clean(form.elements.preferences.value),
    }
    saveProfile(next)
    try {
      upsertCustomer({ name: next.name, email: next.email, phone: next.phone, notes: next.preferences })
    } catch {
      /* the ledger update is best-effort; the profile itself is saved */
    }
    show('account')
    toast('Details saved. The ledger knows who is coming.', 'success')
  })
  root.querySelectorAll('[data-taste-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      const list = getUserPreferences()
      list.splice(Number(button.dataset.tasteRemove), 1)
      saveUserPreferences(list)
      show('account')
    })
  })
  root.querySelector('#taste-form')?.addEventListener('submit', (event) => {
    event.preventDefault()
    const input = root.querySelector('#taste-input')
    const value = clean(input?.value)
    if (!value) return
    const list = getUserPreferences()
    if (list.includes(value)) {
      toast('That note is already in the list.', 'info')
      return
    }
    list.push(value)
    saveUserPreferences(list)
    show('account')
    toast('Taste note added.', 'success')
  })
  root.querySelector('#export-data')?.addEventListener('click', () => {
    const snapshot = exportSnapshot()
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `flavoro-data-${todayISO()}.json`
    link.click()
    URL.revokeObjectURL(url)
    toast('Snapshot downloaded.', 'success')
  })
}

/* ------------------------------------------------------------------- boot */

/* The reservation ledger joins on the stored profile email. The demo profile
   only exists as a fallback until the guest saves something, so materialise
   it once and link (never duplicate) the ledger record — the same thing a
   real booking does through upsertCustomer. */
function linkLedger() {
  const profile = getProfile()
  saveProfile(profile)
  try {
    upsertCustomer({
      name: profile.name,
      email: profile.email,
      phone: profile.phone || '',
      type: isSignedIn('user') ? CUSTOMER_TYPE.registered : CUSTOMER_TYPE.guest,
    })
  } catch {
    /* linking is best-effort; the dashboard still renders without it */
  }
}

linkLedger()
show('home')
