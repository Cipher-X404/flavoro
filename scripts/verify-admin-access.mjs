/** Isolated UI/role-separation checks; start Vite before running.
 * Works against dev or a built preview via DASHBOARD_BASE_URL.
 */
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { testAdmin } from './helpers/admin-session.mjs'

const base = process.env.DASHBOARD_BASE_URL || 'http://localhost:5173'
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
const page = await context.newPage()
const errors = []
page.on('pageerror', error => errors.push(error.message))
let count = 0
const check = (condition, message) => { assert.ok(condition, message); count++; console.log(`✓ ${message}`) }
const loginURL = `${base}/pages/admin-login.html`

try {
  // Check the guard before any authenticated application has ever loaded.
  const requests = []
  page.on('request', request => requests.push(request.url()))
  for (const query of ['', '?preview=true', '?role=admin&preview=true', '?next=https://example.com']) {
    requests.length = 0
    await page.goto(`${base}/pages/admin-dashboard.html${query}`)
    await page.waitForURL('**/pages/admin-login.html')
    await page.locator('#admin-auth-form').waitFor()
    check(!await page.locator('#dashboard nav').count(), `Anonymous admin route is blocked (${query || 'plain URL'})`)
    check(!requests.some(url => /\/src\/(admin-dashboard|dashboard-data|dashboard-os)\.js|\/assets\/(dashboard-data|dashboard-os)-.*\.js/.test(url)), 'Protected dashboard module is not fetched before sign-in')
  }
  check(await page.locator('a[href*="dashboard"], a[href*="preview=true"]').count() === 0, 'Staff login contains no preview or sign-in bypass')
  check(await page.locator('#admin-auth-form input').count() === 2, 'Staff entry opens as sign-in, not automatic registration')
  check(await page.locator('#admin-email').getAttribute('autocomplete') === 'username', 'Work email supports password managers')
  check(await page.locator('#admin-password').getAttribute('autocomplete') === 'current-password', 'Password uses the sign-in autocomplete purpose')
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    check(audit.violations.length === 0, `Sign-in WCAG A/AA scan at ${width}px: ${audit.violations.map(v => v.id).join(', ') || 'clear'}`)
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Sign-in has no horizontal overflow at ${width}px`)
  }
  await page.setViewportSize({ width: 1440, height: 1000 })

  // Exercise actual Guest Club registration without importing dev-only modules.
  await page.goto(`${base}/pages/signup.html`)
  await page.locator('[data-account-form] [name="name"]').fill('Guest Test')
  await page.locator('[data-account-form] [name="email"]').fill('guest-test@example.com')
  await page.locator('[data-account-form] [name="password"]').fill('guest-test-password-42')
  await page.locator('[data-account-form] [name="confirm"]').fill('guest-test-password-42')
  await page.locator('[data-account-form] button[type="submit"]').click()
  await page.waitForURL('**/pages/user-dashboard.html')
  check(await page.locator('nav a[href*="admin"], nav button[data-nav="admin"]').count() === 0, 'Guest dashboard exposes no staff navigation')
  await page.goto(`${base}/pages/admin-dashboard.html?preview=true`)
  await page.waitForURL('**/pages/admin-login.html')
  await page.locator('#admin-email').fill('guest-test@example.com')
  await page.locator('#admin-password').fill('guest-test-password-42')
  await page.locator('.access-submit').click()
  await page.locator('#access-status:not([hidden])').waitFor()
  check(page.url() === loginURL, 'Guest credentials cannot sign in as an administrator')
  check(await page.evaluate(() => sessionStorage.getItem('flavoro.demo.session.admin.v1') === null), 'A guest session never creates an administrator session')

  await page.locator('.access-help summary').click()
  await page.locator('#access-setup').click()
  await page.locator('#admin-email').fill(testAdmin.email)
  await page.locator('#admin-password').fill(testAdmin.password)
  await page.locator('#admin-confirm').fill('different-test-password')
  await page.locator('.access-submit').click()
  check((await page.locator('#access-status').innerText()).includes('don’t match'), 'Setup reports mismatched passwords inline')
  check(await page.locator('#admin-confirm').getAttribute('aria-invalid') === 'true', 'The mismatched confirmation is identified accessibly')
  check(await page.evaluate(() => !localStorage.getItem('flavoro.demo.auth.admin.v1')), 'Invalid setup does not create an administrator')

  await page.locator('#admin-confirm').fill(testAdmin.password)
  await page.locator('[data-reveal="admin-password"]').click()
  check(await page.locator('#admin-password').getAttribute('type') === 'text', 'Password visibility can be enabled without losing its value')
  await page.locator('[data-reveal="admin-password"]').click()
  check(await page.locator('#admin-password').getAttribute('type') === 'password', 'Password visibility can be disabled')
  check(await page.locator('#admin-password').inputValue() === testAdmin.password, 'Password remains intact after toggling visibility')
  const setupAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  check(setupAudit.violations.length === 0, 'Local setup form passes automated WCAG A/AA checks')
  await page.locator('.access-submit').click()
  await page.waitForURL('**/pages/admin-dashboard.html')
  await page.locator('nav').waitFor()
  check(await page.locator('h1').innerText().then(text => text.includes('A little order')), 'Explicit local setup opens the staff dashboard')
  const account = await page.evaluate(() => JSON.parse(localStorage.getItem('flavoro.demo.auth.admin.v1')))
  check(account.email === testAdmin.email && !account.password && Array.isArray(account.hash), 'Only the local salted password derivation is stored, not plaintext')

  await page.goto(loginURL)
  await page.waitForURL('**/pages/admin-dashboard.html')
  await page.locator('nav').waitFor()
  check(await page.locator('nav').isVisible(), 'An existing administrator session returns to the dashboard')
  await page.locator('[data-signout]').click()
  await page.waitForURL('**/pages/admin-login.html')
  check(await page.evaluate(() => sessionStorage.getItem('flavoro.demo.session.admin.v1') === null), 'Administrator sign-out clears its own session')
  check(await page.evaluate(() => sessionStorage.getItem('flavoro.demo.session.user.v1') === 'active'), 'Administrator sign-out leaves the independent guest session alone')
  await page.locator('.access-help summary').click()
  check(await page.locator('#access-setup').count() === 0, 'Existing administrator accounts cannot be overwritten through setup')

  await page.locator('#admin-email').fill(testAdmin.email)
  await page.locator('#admin-password').fill('incorrect-test-password')
  await page.locator('.access-submit').click()
  await page.locator('#access-status:not([hidden])').waitFor()
  check((await page.locator('#access-status').innerText()).includes('incorrect'), 'Incorrect sign-in has an explicit, non-sensitive error')
  check(await page.locator('.access-submit').isEnabled(), 'Failed sign-in restores the submit control')
  check(await page.locator('#access-status').evaluate(el => el === document.activeElement), 'Failed sign-in moves focus to the error message')
  const errorAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  check(errorAudit.violations.length === 0, 'Sign-in error state passes automated WCAG A/AA checks')
  await page.locator('#admin-password').fill(testAdmin.password)
  await page.locator('.access-submit').click()
  await page.waitForURL('**/pages/admin-dashboard.html')
  await page.locator('nav').waitFor()
  check(await page.locator('nav').isVisible(), 'Correct staff credentials sign in successfully')
  await page.reload()
  await page.locator('nav').waitFor()
  check(await page.locator('nav').isVisible(), 'An administrator session survives reload in its own tab')

  await page.evaluate(() => {
    sessionStorage.removeItem('flavoro.demo.session.admin.v1')
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
  })
  await page.waitForURL('**/pages/admin-login.html')
  check(await page.locator('#admin-auth-form').isVisible(), 'A restored page rechecks administrator access after sign-out')

  // In an independent browser context there is no admin session to reuse.
  const separate = await browser.newContext()
  const outsider = await separate.newPage()
  await outsider.goto(`${base}/pages/admin-dashboard.html?preview=true`)
  await outsider.waitForURL('**/pages/admin-login.html')
  check(await outsider.locator('#admin-auth-form').isVisible(), 'A separate browser context cannot inherit staff access')
  await separate.close()

  const publicPaths = ['/index.html','/pages/menu.html','/pages/reservations.html','/pages/contact.html','/pages/login.html','/pages/signup.html','/pages/user-dashboard.html']
  for (const path of publicPaths) {
    await page.goto(`${base}${path}`)
    await page.locator('main').waitFor()
    check(await page.locator('a[href*="admin-login"],a[href*="admin-dashboard"],form[action*="admin"]').count() === 0, `No admin entry on the user-facing page: ${path}`)
  }
  check(errors.length === 0, `No browser runtime errors: ${errors.join(', ') || 'clear'}`)
  console.log(`\n${count} administrator access checks passed.`)
} finally {
  await browser.close()
}
