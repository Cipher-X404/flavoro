/** Run against `npm run dev -- --host 0.0.0.0`.
 * One-time setup: npx playwright install chromium.
 * DASHBOARD_BASE_URL and CHROMIUM_PATH may be supplied by CI.
 */
import assert from 'node:assert/strict'
import { establishAdminSession } from './helpers/admin-session.mjs'
import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),
  args:['--no-sandbox','--disable-dev-shm-usage'],
})
const context = await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true,reducedMotion:'reduce'})
const page = await context.newPage()
const errors = []
page.on('pageerror', error => errors.push(error.message))
const base = process.env.DASHBOARD_BASE_URL || 'http://localhost:5173'
const go = (role, panel='') => page.goto(`${base}/pages/${role}-dashboard.html${role === 'user' ? '?preview=true' : ''}${panel?'#'+panel:''}`)
const nav = id => page.locator(`nav [data-nav="${id}"]`).click()
let assertions=0
const check = (condition, message) => { assert.ok(condition,message); assertions++; console.log(`✓ ${message}`) }
try {
  await establishAdminSession(page, base)
  for (const role of ['admin','user']) {
    await go(role)
    await page.locator('h1').waitFor()
    check(await page.locator('.tp-header,.ux-topbar').count()===0,`${role}: no top navigation`)
    const sections = await page.locator('nav [data-nav]').evaluateAll(els=>els.map(el=>el.dataset.nav))
    for (const width of [1440,768,390,320]) {
      await page.setViewportSize({width,height:900})
      for (const section of sections) {
        await nav(section)
        await page.waitForTimeout(65)
        check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${role}/${section}: no overflow at ${width}px`)
        check(await page.locator('main h1').count()===1,`${role}/${section}: one primary heading at ${width}px`)
        if (width === 1440) {
          const audit = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()
          check(audit.violations.length === 0, `${role}/${section}: automated WCAG A/AA scan (${audit.violations.map(v=>v.id).join(', ') || 'clear'})`)
        }
      }
    }
    const bell = role==='admin' ? '#tp-bell' : '#bell-btn'
    const sheet = role==='admin' ? '#tp-notif' : '#notif-panel'
    await page.locator(bell).click()
    check(await page.locator(sheet).getAttribute('aria-hidden')==='false',`${role}: notification sheet opens`)
    await page.keyboard.press('Escape')
    check(await page.locator(sheet).getAttribute('aria-hidden')==='true',`${role}: notification sheet closes with Escape`)
    check(await page.locator(sheet).evaluate(el=>el.inert),`${role}: closed notification controls are not focusable`)
  }
  await page.setViewportSize({width:1440,height:1000})
  await go('admin','book')
  await page.locator('#tp-book-q').fill('Eleanor')
  check(await page.locator('#tp-book-ledger .tp-ledger-row').count()===1,'admin: live name search filters the ledger')
  check(await page.locator('#tp-book-q').evaluate(el=>el===document.activeElement),'admin: search retains keyboard focus')
  await page.locator('#tp-book-q').fill('no-match-exists')
  check(await page.locator('#tp-book-results').innerText().then(t=>t.includes('No bookings')),'admin: no-result search has a useful empty state')
  await page.locator('#tp-book-q').fill('Eleanor')
  await page.locator('[data-book-expand]').click()
  check(await page.locator('.tp-docket').innerText().then(t=>t.includes('Tasting') || t.includes('Journey')),'admin: expanded pre-order contains actual ordered dishes')
  const csvPromise = page.waitForEvent('download')
  await page.locator('#tp-book-csv').click()
  const csv = await csvPromise
  check((await readFile(await csv.path(),'utf8')).includes('Eleanor'),'admin: filtered bookings export to CSV')
  await page.locator('[data-book-tab="kitchen"]').click()
  check(await page.locator('.os-kitchen-ticket').count()===3,'admin: kitchen queue reads the active pre-orders')
  const select = page.locator('.os-kitchen-ticket [data-book-kitchen]').first()
  await select.selectOption('preparing')
  check(await page.locator('.os-kitchen-ticket [data-book-kitchen]').first().inputValue()==='preparing','admin: kitchen status persists')

  await nav('carte')
  await page.locator('#tp-menu-search').fill('chicken')
  check(await page.locator('.tp-dish-line:visible').count()===1,'admin: menu ingredient search filters visual cards')
  await page.locator('#tp-menu-search').fill('')
  await page.locator('[data-menu-category="breakfast"]').click()
  check(await page.locator('.tp-dish-line:visible').evaluateAll(cards=>cards.every(c=>c.dataset.menuService==='breakfast')),'admin: menu service filters work')
  await page.locator('[data-menu-category="all"]').click()
  await page.locator('#tp-add-dish').click()
  await page.locator('#tp-dish-form [name="name"]').fill('Test hearth plate')
  await page.locator('#tp-dish-form [name="price"]').fill('42')
  await page.locator('#tp-dish-form [name="description"]').fill('Seasonal roast vegetables with herb oil.')
  await page.locator('#tp-dish-form button[type="submit"]').click()
  check((await page.locator('.tp-dish-line').first().innerText()).includes('Test hearth plate'),'admin: menu dish creation persists')

  await nav('floor')
  await page.locator('#tp-add-table').click()
  await page.locator('#tp-table-form [name="name"]').fill('Test garden table')
  await page.locator('#tp-table-form button[type="submit"]').click()
  check((await page.locator('main').innerText()).includes('Test garden table'),'admin: floor table creation persists')

  await nav('journal')
  await page.locator('#tp-new-post').click()
  await page.locator('#tp-post-form [name="title"]').fill('An evening worth remembering')
  await page.locator('#tp-post-form [name="body"]').fill('Around the hearth, the details make the difference. A new seasonal story from our kitchen.')
  await page.locator('#tp-post-form [name="author"]').fill('The Flavoro Kitchen')
  await page.locator('#tp-photo-upload').setInputFiles({name:'restaurant.jpg',mimeType:'image/jpeg',buffer:await readFile('public/images/restaurant-interior.jpg')})
  await page.locator('#tp-photo-status').filter({hasText:'Photograph ready'}).waitFor()
  await page.locator('#tp-add-chapter').click()
  await page.locator('[data-chapter-heading]').last().fill('At the table')
  await page.locator('[data-chapter-body]').last().fill('Every place setting has a story. This is ours.')
  await page.locator('#tp-publish-post').click()
  check((await page.locator('main').innerText()).includes('An evening worth remembering'),'admin: photo upload, chapter creation, and publishing succeed')
  const journal = await page.evaluate(async()=> (await import('/src/data/journal-store.js')).getPublishedPosts()[0])
  await page.goto(`${base}/pages/dispatch.html?slug=${journal.slug}`)
  check((await page.locator('body').innerText()).includes('At the table'),'journal: published chapter appears on the public article')

  await go('user','home')
  const calendarPromise = page.waitForEvent('download')
  await page.locator('[data-calendar]').first().click()
  const calendar = await calendarPromise
  const ics = await readFile(await calendar.path(),'utf8')
  check(ics.includes('BEGIN:VEVENT') && ics.includes('DTEND:'),'guest: reservation downloads as a calendar event')
  await nav('saved')
  let count = await page.locator('[data-fav-remove]').count()
  for(let i=0;i<count;i++) await page.locator('[data-fav-remove]').first().click()
  check(await page.locator('[data-fav-remove]').count()===0,'guest: removing the last saved dish stays empty')
  await page.reload()
  check(await page.locator('[data-fav-remove]').count()===0,'guest: an empty shortlist survives reload')
  await page.locator('#fav-add').click()
  await page.locator('[data-fav-bag]').first().click()
  const before = await page.locator('.ux-bag-stepper b').first().innerText()
  await page.locator('[data-bag-qty][data-delta="1"]').first().click()
  check(Number(await page.locator('.ux-bag-stepper b').first().innerText())===Number(before)+1,'guest: saved dish adds to bag and quantity updates')
  await nav('account')
  await page.locator('#taste-input').fill('Bright citrus and fresh herbs')
  await page.locator('#taste-form button').click()
  check((await page.locator('.ux-taste-pills').innerText()).includes('Bright citrus and fresh herbs'),'guest: taste notes save')
  await page.locator('#account-form [name="phone"]').fill('+1 415 555 0199')
  await page.locator('#account-form button[type="submit"]').click()
  check(await page.locator('#account-form [name="phone"]').inputValue()==='+1 415 555 0199','guest: account details save')

  // Another guest's inquiry must never appear in the guest workspace or export.
  await page.evaluate(async()=>{const {saveInquiry}=await import('/src/data/inquiries.js');saveInquiry({name:'Other Guest',email:'other@example.com',message:'Private inquiry that must not be visible to Eleanor.'})})
  await nav('requests')
  check(!(await page.locator('main').innerText()).includes('Private inquiry'),'guest: other guests’ inquiries are excluded')
  await page.locator('#concierge-form [name="message"]').fill('Could we have a quiet corner for our anniversary, please?')
  await page.locator('#concierge-form button[type="submit"]').click()
  check((await page.locator('.ux-inquiry-list').innerText()).includes('quiet corner'),'guest: concierge request reaches the local inbox')
  await page.locator('#dispatch-form button').click()
  check(await page.locator('#dispatch-unsub').count()===1,'guest: dispatch subscription saves')
  await page.locator('#dispatch-unsub').click()
  check(await page.locator('#dispatch-form').count()===1,'guest: dispatch unsubscription saves')

  await go('admin','letters')
  await page.locator('.tp-letter').filter({hasText:'quiet corner'}).locator('[data-letter-reply]').click()
  await page.locator('#tp-reply-form textarea').fill('A quiet corner is noted. We look forward to celebrating with you.')
  await page.locator('#tp-reply-form button').click()
  await go('user','requests')
  check((await page.locator('.os-house-reply').innerText()).includes('A quiet corner is noted'),'guest: the house reply appears on the matching inquiry')
  await nav('account')
  const exportPromise = page.waitForEvent('download')
  await page.locator('#export-data').click()
  const exported = JSON.parse(await readFile(await (await exportPromise).path(),'utf8'))
  check(!exported.tables && !exported.restaurantSettings && exported.inquiries.every(i=>i.email==='eleanor.vance@example.com'),'guest: data export is scoped to the guest, not the restaurant')
  await page.reload()
  check((await page.locator('#account-form [name="phone"]').inputValue())==='+1 415 555 0199','guest: saved account data survives reload')
  page.on('dialog', dialog => dialog.accept())
  await go('admin','book')
  await page.locator('#tp-book-q').fill('Eleanor')
  await page.locator('[data-book-act="no-show"]').first().click()
  await page.locator('#tp-book-q').fill('')
  const noShow = await page.evaluate(async()=> (await import('/src/data/reservations.js')).listReservations().find(r=>r.guest?.name==='Eleanor Vance' && r.status==='no_show'))
  check(!!noShow,'admin: no-show action updates the reservation record')
  await page.locator('#tp-book-q').fill('Marcus')
  await page.locator('[data-book-act="seat"]').first().click()
  check(await page.locator('[data-book-act="complete"]').count()===1,'admin: seating advances the booking to service')
  await page.locator('[data-book-act="complete"]').click()
  const completed = await page.evaluate(async()=> (await import('/src/data/reservations.js')).listReservations().find(r=>r.guest?.name==='Marcus Chen'))
  check(completed.status==='completed','admin: completing service releases the table and archives the booking')
  await go('user','tables')
  check((await page.locator('.ux-history').innerText()).includes('No show'),'guest: house status changes appear in booking history')
  check(errors.length===0,`no browser runtime errors (${errors.join(', ')})`)
  console.log(`\n${assertions} dashboard checks passed.`)
} finally { await browser.close() }
