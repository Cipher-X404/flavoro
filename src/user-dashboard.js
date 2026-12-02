/**
 * Flavoro Guest Club — the user dashboard.
 *
 * The floating-dock workspace is wired to the same data the rest of
 * the site writes: reservations, the order bag, saved dishes, taste notes,
 * concierge requests, the dispatch letter, journal dispatches, house notices
 * and the service clock from the contact page. No fake telemetry — every
 * number on screen is read from this browser's stores.
 */

import './user-dashboard.css'
import './dashboard-os.css'
import { initDashboardOS, downloadFile, reservationCalendar } from './dashboard-os.js'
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
  saveInquiry,
  unsubscribeFromDispatch,
} from './data/inquiries.js'
import { getPublishedPosts } from './data/journal-store.js'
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
  ['tables', 'calendar-days', 'My tables'],
  ['saved', 'heart', 'Saved'],
  ['bag', 'shopping-bag', 'Bag'],
  ['requests', 'message-square', 'Concierge'],
  ['account', 'user-round', 'Account'],
]

let current = 'home'
let expandedReservation = null

function myInquiries() {
  const email = String(getProfile().email || '').trim().toLowerCase()
  return listInquiries().filter(i => String(i.email || '').trim().toLowerCase() === email)
}

function customer() {
  return getCurrentCustomer()
}

function unreadNotifications() {
  const who = customer()?.id
  if (!who) return 0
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
      const open = myInquiries().filter((i) => i.status === 'new').length
      return open || ''
    }
    return ''
  }

  root.innerHTML = `
  <a class="os-skip" href="#ux-main">Skip to content</a><main class="ux-main" id="ux-main" tabindex="-1"></main>

  <nav class="ux-rail-wrap" aria-label="Guest Club sections">
    <div class="ux-rail" id="ux-dock">
      ${NAV.map(
        ([id, ic, label]) => {
          const count = badge(id)
          return `
        <button type="button" class="ux-rail-item ${current === id ? 'is-active' : ''}"
          data-nav="${id}" aria-label="${label}${count ? `, ${count}` : ''}" ${current === id ? 'aria-current="page"' : ''}>
          ${icon(ic)}
          <span class="ux-rail-label">${label}${count ? `<b class="ux-rail-count">${count > 9 ? '9+' : count}</b>` : ''}</span>
        </button>`
        },
      ).join('')}
      <span class="ux-rail-gap" aria-hidden="true"></span>
      <button type="button" class="ux-rail-item os-dock-utility" id="bell-btn" aria-label="Notifications${unread ? `, ${unread} unread` : ''}" aria-haspopup="dialog" aria-expanded="false">${icon('bell')}${unread ? `<span class="ux-bell-count">${unread}</span>` : ''}<span>Updates</span></button>
      <a class="ux-rail-item os-dock-utility" href="/index.html" aria-label="Return to website">${icon('arrow-up-right')}<span>Website</span></a>
    </div>
  </nav>

  <aside class="ux-notif-panel" id="notif-panel" role="dialog" aria-modal="true" aria-label="Notifications" aria-hidden="true">
    <div class="ux-notif-head">
      <h2>Notifications</h2>
      <button type="button" class="ux-icon-btn" id="notif-close" aria-label="Close notifications">${icon('x')}</button>
    </div>
    <div class="ux-notif-body" id="notif-body"></div>
  </aside>
  <div class="ux-notif-scrim" id="notif-scrim" hidden></div>

  <div class="ux-toast" role="status" aria-live="polite"></div>
  `

  root.querySelector('#bell-btn').addEventListener('click', openNotifications)
  root.querySelector('#notif-close').addEventListener('click', closeNotifications)
  root.querySelector('#notif-scrim').addEventListener('click', closeNotifications)


  bindDockKeys()
  drawIcons()
  initDashboardOS(root)
}

/* Rail keyboard support: arrows move between items, Home/End jump. */
function bindDockKeys() {
  const rail = root.querySelector('#ux-dock')
  if (!rail) return
  rail.addEventListener('keydown', (event) => {
    const items = [...rail.querySelectorAll('.ux-rail-item')]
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

/* --------------------------------------------------------- notifications */

function renderNotifications() {
  const who = customer()?.id
  const list = getDashboardNotifications('user', { customerId: who, limit: 14 })
  const body = root.querySelector('#notif-body')
  if (!body) return
  if (!list.length) {
    body.innerHTML = `
      <div class="ux-notif-empty">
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
          <span class="ux-n-dot" aria-hidden="true"></span>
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
  bell.setAttribute('aria-label', `Notifications${unread ? `, ${unread} unread` : ''}`)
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
  history.replaceState(null, '', `${location.pathname}${location.search}#${current}`)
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
  return `<span class="ux-stamp stamp-${escape(key)}">${escape(RESERVATION_STATUS_LABELS[status] || status)}</span>`
}

function emptyState(_icon, title, text, action) {
  return `<p class="ux-empty"><b>${escape(title)}</b> ${escape(text)} ${action || ''}</p>`
}

function pageHead(eyebrow, title, emphasis, intro, actions = '') {
  const parts = title.split(`{}`)
  return `
    <header class="ux-page-head">
      <div>
        <p class="ux-tab">${escape(eyebrow)}</p>
        <h1>${parts[0]}<em>${escape(emphasis)}</em>${parts[1] || ''}</h1>
        ${intro ? `<p class="ux-intro">${intro}</p>` : ''}
      </div>
      ${actions ? `<div class="ux-page-actions">${actions}</div>` : ''}
    </header>`
}

/* ------------------------------------------------------------------- home */

function homePanel() {
  const next = upcomingReservations()[0]
  const menu = getMenu()
  const saved = getFavorites().map(id=>menu.find(d=>d.id===id)).filter(Boolean)
  const dishes = [...saved, ...menu.filter(d => !saved.some(s=>s.id===d.id))].slice(0,3)
  const published = getPublishedPosts()[0]
  const [slug, article] = Object.entries(articles)[0]
  const story = published ? {title:published.title, image:published.image, href:`/pages/dispatch.html?slug=${encodeURIComponent(published.slug)}`} : {title:article.title, image:article.image, href:`/pages/dispatch.html?slug=${encodeURIComponent(slug.replace(/^journal-/,''))}`}
  const notice = getUpdate()
  const service = serviceLine()
  return `
  <div class="os-mast"><span class="os-wordmark">${icon('flame')} flavoro<span class="os-mast-divider"></span><small>YOUR PLACE AT THE TABLE</small></span><span class="os-date">${escape(todayLabel())}<span class="os-local">The Guest Club</span></span></div>
  <section class="os-guest-intro"><div><div class="os-eyebrow"><span class="os-live-dot"></span> GOOD FOOD. BETTER COMPANY.</div><h1>Make yourself<br><em>at home, ${escape(firstName())}.</em></h1><p>A familiar seat. Something new on the menu.<br>A little time, very well spent.</p></div><a class="os-button dark" href="/pages/reservations.html">Find your next evening ${icon('arrow-up-right')}</a></section>
  <div class="os-guest-hero">
    <div class="os-guest-photo"><img src="/images/hero-pasta.jpg" alt="Fire-grilled herb chicken with fresh pasta, finished in the Flavoro kitchen"><div class="os-photo-caption"><span>FROM OUR KITCHEN, WITH LOVE</span><span>SEASONAL / SLOW / SOULFUL</span></div><div class="os-guest-photo-copy"><span class="os-eyebrow">A SEAT. A PLATE. A FEELING.</span><h2>Some things are<br>better <em>shared.</em></h2><a href="/pages/menu.html" class="os-photo-link">Discover what’s cooking ${icon('arrow-up-right')}</a></div></div>
    <section class="os-reservation-pass"><div class="os-pass-head"><span class="os-eyebrow">${next ? 'YOUR NEXT EVENING' : 'AN OPEN INVITATION'}</span>${icon('calendar-days')}</div><span class="os-pass-number">${next ? escape(formatDateCompact(next.date)) : 'A table for you.'}</span><h2>${next ? escape(formatTime12(next.time)) : 'We’ve saved<br>the feeling.'}</h2><p>${next ? escape(next.experience || 'An evening at Flavoro') : 'All that’s missing is you. Gather your people; we’ll take care of the rest.'}</p><div class="os-pass-details"><div><span>${next ? 'THE COMPANY' : 'THE SETTING'}</span><b>${next ? `${next.partySize} guests` : 'Fire, warmth & good company'}</b></div><div><span>${next ? 'YOUR SEAT' : 'YOUR PREFERRED SEAT'}</span><b>${escape(next ? next.zoneName || next.tableName || 'Dining room' : getProfile().seating || 'A place by the hearth')}</b></div></div><div class="os-pass-tear"><span></span><i></i><span></span></div><div class="os-pass-bottom">${next ? `${statusChip(next.status)}<span class="os-ref">${escape(next.reference)}</span>` : `<span class="os-live-dot"></span><span>${escape(service.label)}</span><span class="os-ref">FLAVORO</span>`}</div><div class="os-pass-actions">${next ? `<button class="os-button dark" data-nav="tables">Your reservation ${icon('arrow-up-right')}</button><button class="os-calendar-button" data-calendar="${escape(next.id)}" aria-label="Add reservation to calendar">${icon('calendar-days')}</button>` : '<a class="os-button dark" href="/pages/reservations.html">Make it a date <i data-lucide="arrow-up-right"></i></a>'}</div></section>
  </div>
  <div class="os-guest-shortcuts"><button data-nav="tables"><span class="os-shortcut-icon">${icon('calendar-days')}</span><span><b>Your evenings</b><small>${upcomingReservations().length} upcoming ${upcomingReservations().length===1?'reservation':'reservations'}</small></span>${icon('chevron-right')}</button><button data-nav="saved"><span class="os-shortcut-icon peach">${icon('heart')}</span><span><b>A little shortlist</b><small>${saved.length} dishes worth returning for</small></span>${icon('chevron-right')}</button><button data-nav="requests"><span class="os-shortcut-icon lavender">${icon('message-square')}</span><span><b>Consider it taken care of</b><small>Your concierge, a note away</small></span>${icon('chevron-right')}</button></div>
  ${notice?.enabled ? `<div class="os-notice"><span class="os-eyebrow">A NOTE FROM THE HOUSE</span><p>${escape(notice.title || '')} ${escape(notice.message || '')}</p></div>`:''}
  <section class="os-saved-section"><div class="os-card-head"><div><span class="os-eyebrow">${saved.length ? 'YOU HAVE EXCELLENT TASTE' : 'A FEW HOUSE FAVOURITES'}</span><h2>${saved.length ? 'Still thinking about these?' : 'Something to look forward to.'}</h2></div><button class="os-text-link" data-nav="saved">Your shortlist ${icon('arrow-up-right')}</button></div><div class="os-dish-grid">${dishes.map((d,i)=>`<article class="os-dish-card"><div class="os-dish-image"><img src="${escape(d.image)}" alt="${escape(d.name)}" loading="lazy"><span class="os-dish-tag">${i===0?'THE ONE TO COME BACK FOR':i===1?'A HOUSE SIGNATURE':'MADE TO BE SAVOURED'}</span><button class="os-save-button ${getFavorites().includes(d.id)?'saved':''}" data-home-save="${escape(d.id)}" aria-label="${getFavorites().includes(d.id)?'Unsave':'Save'} ${escape(d.name)}" aria-pressed="${getFavorites().includes(d.id)}">${icon('heart')}</button></div><div class="os-dish-body"><h3>${escape(d.name)}</h3><span>${money(d.price)}</span><p>${escape(d.description || 'Seasonal ingredients. A little fire. The Flavoro way.')}</p><button class="os-text-link" data-fav-bag="${escape(d.id)}">Add to your evening ${icon('plus')}</button></div></article>`).join('')}</div></section>
  <div class="os-guest-bottom"><a class="os-story-card" href="${story.href}"><img src="${escape(story.image)}" alt="" loading="lazy"><div><span class="os-eyebrow">NOTES FROM THE HEARTH</span><h2>${escape(story.title)}</h2><span class="os-text-link">A little something to read ${icon('arrow-up-right')}</span></div></a><section class="os-taste-card"><span class="os-eyebrow">THE LITTLE DETAILS, REMEMBERED</span>${icon('wine')}<h2>Just the way<br><em>you like it.</em></h2><p>Favourite corners, a wine you love, things the kitchen should know. Tell us what makes it yours.</p><button class="os-text-link" data-nav="account">Make yourself known ${icon('arrow-up-right')}</button></section></div>
  <footer class="os-footnote"><span>Your table is only the beginning.</span><span>FLAVORO · GUEST CLUB</span><span>Local preview · Your details stay in this browser</span></footer>`
}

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
        ${order?.itemCount ? `<span class="ux-stamp">${order.itemCount} pre-ordered · ${money(order.subtotal)}</span>` : ''}
        <span class="ux-stamp stamp-dim">${icon('flame')} ${escape(KITCHEN_STATUS_LABELS[reservation.kitchenStatus] || 'Queued')}</span>
      </div>
      <div class="ux-res-actions">
        ${canModify ? `<button type="button" class="ux-btn ghost sm" data-calendar="${escape(reservation.id)}">${icon('calendar-days')}<span>Calendar</span></button>` : ''}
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

  <p class="ux-runline is-static" aria-label="Booking summary">
    <b>${upcoming.length || 'No'} ${upcoming.length === 1 ? 'table' : 'tables'} coming</b>
    <span class="ux-run-gap" aria-hidden="true">·</span>
    <b>${stats.completed || 0} ${stats.completed === 1 ? 'visit' : 'visits'} enjoyed</b>
    <span class="ux-run-gap" aria-hidden="true">·</span>
    <b>${stats.covers || 0} covers served</b>
    <span class="ux-run-gap" aria-hidden="true">·</span>
    <b>${stats.cancelled || 0} cancelled</b>
  </p>

  <section class="ux-block">
    <div class="ux-section-row"><h2>Upcoming</h2></div>
    ${
      upcoming.length
        ? upcoming.map(reservationCard).join('')
        : emptyState('calendar-days', 'No table booked', 'Choose an evening and we will hold the table here.', `<a class="ux-link" href="/pages/reservations.html">book a table</a>`)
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
      ? `<div class="ux-ledger">
    ${favoriteItems
      .map(
        (item) => `
      <article class="ux-dish-line">
        <img src="${escape(item.image)}" alt="" loading="lazy">
        <span class="ux-dish-what"><b>${escape(item.name)}</b><small>${escape(item.description || '')}</small></span>
        <b class="ux-dish-price">${money(item.price)}</b>
        <span class="ux-row-actions">
          <button type="button" class="ux-btn ghost sm" data-fav-bag="${escape(item.id)}">${icon('shopping-bag')}<span>To bag</span></button>
          <button type="button" class="ux-btn ghost sm" data-fav-remove="${escape(item.id)}">${icon('x')}<span>Remove</span></button>
        </span>
      </article>`,
      )
      .join('')}
  </div>`
      : emptyState('heart', 'Nothing saved yet', 'Save a dish below or from the menu page, and it will wait here.', `<a class="ux-link" href="/pages/menu.html">browse the menu</a>`)
  }
  `
}

/* -------------------------------------------------------------------- bag */

function bagPanel() {
  const items = readBag()
  if (!items.length) {
    return `
    ${pageHead('Order bag', 'Your {}', 'bag.', 'Dishes gathered from the menu, ready for the checkout.')}
    ${emptyState('shopping-bag', 'The bag is empty', 'Add dishes from the menu or from your saved list.', `<a class="ux-link" href="/pages/menu.html">add dishes from the menu</a>`)}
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
  const inquiries = myInquiries()
  const profileEmail = getProfile().email
  const subscribed = isSubscribed(profileEmail)
  const subscription = listDispatchSubscribers().find((item) => item.email === String(profileEmail).toLowerCase())

  return `
  ${pageHead('Requests & letter', 'Words to {}', 'the house.', 'Everything you have asked the concierge, and whether the journal letter finds you.')}

  <form id="concierge-form" class="ux-form-card os-concierge-compose">
    <div><span class="os-eyebrow">A NOTE IS ALL IT TAKES</span><h2>Leave the details to us.</h2><p class="ux-muted">A quiet corner, a special bottle, a celebration in the making. Tell the house what you have in mind. Requests are saved locally, not sent by email.</p></div>
    <div><label>What can we help with?<select name="topic">${Object.entries(INQUIRY_TOPICS).map(([key,label])=>`<option value="${key}">${escape(label)}</option>`).join('')}</select></label>
    <label>Your note<textarea name="message" minlength="12" maxlength="1200" rows="3" required placeholder="A few details make all the difference…"></textarea></label>
    <p id="concierge-error" class="os-form-error" role="alert" hidden></p><button class="ux-btn solid" type="submit">${icon('plus')}<span>Send to the house</span></button></div>
  </form>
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
              <span class="ux-stamp stamp-dim">${escape(inquiry.topicLabel || INQUIRY_TOPICS[inquiry.topic] || 'Concierge')}</span>
              <span class="ux-stamp stamp-${escape(inquiry.status === 'new' ? 'pending' : inquiry.status === 'answered' ? 'confirmed' : 'completed')}">${escape(INQUIRY_STATUS[inquiry.status] || inquiry.status)}</span>
            </div>
            <p class="ux-inquiry-msg">${escape(inquiry.message)}</p>${inquiry.statusNote ? `<div class="os-house-reply"><span class="os-eyebrow">FROM THE HOUSE</span><p>${escape(inquiry.statusNote)}</p></div>` : ''}
            <p class="ux-inquiry-meta">
              ${inquiry.date ? `For ${escape(inquiry.date)}` : ''}
              ${inquiry.partySize ? ` · ${escape(inquiry.partySize)} guests` : ''}
              · ${escape(relativeTimeLabel(new Date(inquiry.createdAt).getTime()))}
            </p>
          </article>`,
            )
            .join('')}</div>`
        : emptyState('message-square', 'No requests yet', 'The concierge answers table questions, private salon enquiries and cellar tastings.', `<a class="ux-link" href="/pages/contact.html">write to the concierge</a>`)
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
          <input type="email" id="dispatch-email" readonly required value="${escape(profileEmail)}" placeholder="you@example.com" autocomplete="email">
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
      ? `<div class="ux-demo-banner">${icon('info')}<p>You are browsing as a guest. <a href="/pages/signup.html">Create a local account</a> for local sign-in; <a href="/pages/login.html">sign in</a> if you already have one here.</p></div>`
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
  root.querySelector('#concierge-form')?.addEventListener('submit', event => {
    event.preventDefault()
    const form = event.currentTarget
    const profile = getProfile()
    try {
      saveInquiry({ name:profile.name, email:profile.email, phone:profile.phone, topic:form.elements.topic.value, message:form.elements.message.value })
      show('requests')
      toast('Your note is in the house inbox. Saved in this browser.', 'success')
    } catch(error) {
      const el = form.querySelector('#concierge-error')
      el.hidden = false
      el.textContent = Object.values(error.fields || {}).join(' ') || error.message
    }
  })
  /* panel shortcuts (fact bar, strip cards) */
  root.querySelectorAll('[data-nav]').forEach((button) => {
    button.onclick = () => show(button.dataset.nav)
  })

  root.querySelectorAll('[data-home-save]').forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.homeSave
    const list = getFavorites()
    const removing = list.includes(id)
    saveFavorites(removing ? list.filter(item=>item!==id) : [...list,id])
    show('home')
    toast(removing ? 'Taken off your shortlist.' : 'Saved for your next evening.', 'success')
  }))
  root.querySelectorAll('[data-calendar]').forEach(button => button.addEventListener('click', () => {
    const booking = upcomingReservations().find(r => r.id === button.dataset.calendar)
    if (!booking) return
    downloadFile(`flavoro-${booking.reference}.ics`, reservationCalendar(booking), 'text/calendar;charset=utf-8')
    toast('Your calendar invitation is ready.', 'success')
  }))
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
    const email = getProfile().email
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
    const who = customer()
    const snapshot = {
      exportedAt: new Date().toISOString(),
      profile: getProfile(),
      tasteNotes: getUserPreferences(),
      favorites: getFavorites(),
      reservations: who ? getCustomerReservations(who.id) : [],
      inquiries: myInquiries(),
      subscription: listDispatchSubscribers().find(i => i.email === String(getProfile().email).toLowerCase()) || null,
    }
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

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && root.querySelector('#notif-panel')?.classList.contains('is-open')) closeNotifications()
})
linkLedger()
show(location.hash.slice(1) || 'home')
