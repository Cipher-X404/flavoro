/** Smoke and accessibility checks against the built site (npm run preview -- --port 5174). */
import assert from 'node:assert/strict'
import { establishAdminSession } from './helpers/admin-session.mjs'
import {chromium} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
const b=await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),args:['--no-sandbox']})
const c=await b.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'})
const base=process.env.DASHBOARD_BASE_URL || 'http://localhost:5174'
const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message))
await establishAdminSession(p, base)
for(const role of ['admin','user']) {
 await p.goto(`${base}/pages/${role}-dashboard.html${role === 'user' ? '?preview=true' : ''}`)
 await p.locator('h1').waitFor()
 assert.equal(await p.locator('#dashboard').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(246, 245, 240)')
 const ids=await p.locator('nav [data-nav]').evaluateAll(els=>els.map(el=>el.dataset.nav))
 for(const width of [1440,390]) {
  await p.setViewportSize({width,height:1000})
  for(const id of ids) {
   await p.locator(`nav [data-nav="${id}"]`).click()
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   const audit=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa']).analyze()
   assert.deepEqual(audit.violations.map(v=>v.id),[],`${role}/${id}@${width}`)
   console.log('✓ Production',role,id,width)
  }
 }
}
assert.deepEqual(errors,[]);await b.close();console.log('Production smoke: 28 views clear; porcelain theme, no horizontal overflow, no WCAG A/AA findings, no runtime errors.')
