/** Public-site health sweep. Run against Vite dev or preview.
 * SITE_BASE_URL and CHROMIUM_PATH are optional. Detailed report: .arena/site-audit.json.
 * Reduced motion makes layout assertions deterministic; decorative moving rails
 * are excluded, but visible text/control scrollWidth is still checked.
 * Dashboard panels and authenticated flows have their own dedicated suites.
 */
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import AxeBuilder from '@axe-core/playwright'
import {readdir,writeFile,mkdir,access} from 'node:fs/promises'
const base=process.env.SITE_BASE_URL || 'http://localhost:5173'
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']})
const routes=['/index.html',...(await readdir('pages')).filter(f=>f.endsWith('.html')&&f!=='admin-dashboard.html').map(f=>'/pages/'+f+(f==='user-dashboard.html'?'?preview=true':''))]
const results=[];let ix=0
await Promise.all(Array.from({length:3},async()=>{
 const c=await b.newContext({reducedMotion:'reduce',viewport:{width:1440,height:900}})
 await c.addInitScript(()=>sessionStorage.setItem('flavoro_preloader_seen','1'))
 const p=await c.newPage();await p.route(/https:\/\/(fonts\.googleapis|fonts\.gstatic)\.com\//,r=>r.abort())
 while(ix<routes.length){const route=routes[ix++];const errors=[],bad=[];const onerror=e=>errors.push(e.message);const onresponse=r=>{if(r.status()>=400&&r.url().startsWith(base))bad.push({url:r.url(),status:r.status()})};p.on('pageerror',onerror);p.on('response',onresponse)
 try{
  await p.goto(base+route,{waitUntil:'domcontentloaded'});await p.waitForTimeout(300)
  await p.evaluate(async()=>{document.querySelectorAll('img[loading=lazy]').forEach(img=>img.loading='eager');await document.fonts.ready})
  const views=[]
  for(const width of [320,360,390,414,600,768,1024,1440,1920]){
   await p.setViewportSize({width,height:900});await p.waitForTimeout(400)
   views.push(await p.evaluate(()=>{
    const visible=el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!el.closest('[aria-hidden="true"],[inert]')
    const els=[...document.querySelectorAll('h1,h2,h3,h4,p,label,button,a,dt,dd,summary,input,select,blockquote')].filter(visible)
    const items=[]
    for(const el of els){const r=el.getBoundingClientRect(),s=getComputedStyle(el);if(!r.width||!r.height)continue
     const clip=el.scrollWidth>el.clientWidth+3&&el.clientWidth>0&&s.display!=='inline'
     const outside=(r.left< -3||r.right>innerWidth+3)&&!el.closest('.marquee,.marquee-track,[data-marquee],.endless-corridor,.corridor-scene,.gallery-sections,.gallery-rail,.gsap-marker-start,.team-lanyard-rail,.tp-rail,.ux-rail,.carte-course-nav,.blog-filter-rail,.lanyard-rail,.lanyard-stage,.flg-reel-track,.rsv-date-strip,.rsv-progress')
     if(clip||outside)items.push({selector:el.tagName.toLowerCase()+'.'+[...el.classList].slice(0,3).join('.'),text:el.textContent.trim().replace(/\s+/g,' ').slice(0,90),clip,outside,w:Math.round(r.width),scroll:el.scrollWidth,l:Math.round(r.left),r:Math.round(r.right)})
    }
    return {width:innerWidth,doc:document.documentElement.scrollWidth,items:items.slice(0,45)}
   }))
  }
  const extra=await p.evaluate(()=>({images:[...document.images].filter(img=>img.getAttribute('src')&&img.complete&&!img.naturalWidth).map(i=>i.getAttribute('src')),missingAnchors:[...document.querySelectorAll('a[href^="#"]')].map(a=>a.getAttribute('href')).filter(h=>h.length>1&&!document.getElementById(decodeURIComponent(h.slice(1))))}))
  const links=await p.locator('a[href]').evaluateAll(els=>els.map(el=>el.getAttribute('href')).filter(h=>h.startsWith('/')&&!h.startsWith('//')))
  const missingLinks=[]
  for(const href of new Set(links)){const file=href.split(/[?#]/)[0];try{await access(file==='/'?'index.html':file.slice(1))}catch{try{await access('public'+file)}catch{missingLinks.push(href)}}}
  const a11yRoutes=['/index.html','/pages/about.html','/pages/menu.html','/pages/contact.html','/pages/gallery.html','/pages/reservations.html','/pages/checkout.html','/pages/login.html','/pages/signup.html','/pages/blog.html','/pages/private-dining.html','/pages/visit.html']
  let accessibility=[]
  if(a11yRoutes.includes(route)){await p.setViewportSize({width:390,height:900});await p.waitForTimeout(400);accessibility=(await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa']).analyze()).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))}
  results.push({route,errors,bad,...extra,missingLinks,accessibility,views});console.log(route,'errors',errors.length,'bad',bad.length,'imgs',extra.images.length,'views with issues',views.filter(v=>v.items.length||v.doc>v.width).map(v=>v.width).join(','))
 }catch(e){results.push({route,error:e.message});console.log('FAIL',route,e.message)}finally{p.off('pageerror',onerror);p.off('response',onresponse)}}await c.close()
}))
await mkdir('.arena',{recursive:true})
await writeFile('.arena/site-audit.json',JSON.stringify(results,null,2));await b.close()
const failures=results.filter(r=>r.error||r.errors.length||r.bad.length||r.images.length||r.missingAnchors.length||r.missingLinks.length||r.accessibility.length||r.views.some(v=>v.items.length||v.doc>v.width+1))
for(const failure of failures)console.error(JSON.stringify(failure,null,2))
assert.equal(failures.length,0,'Site health regressions — see .arena/site-audit.json')
console.log(`PASS: ${results.length} routes × 9 viewport widths, local links/assets, runtime checks and 12 mobile WCAG A/AA scans.`)
