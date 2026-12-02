import './admin-login.css'
import { createIcons, Flame, ArrowUpRight, LockKeyhole, Mail, Eye, EyeOff, ArrowLeft, ChevronDown, Info } from 'lucide'
import { hasAccount, login, register, isSignedIn } from './local-auth.js'

const root = document.querySelector('#admin-auth')
const icons = { Flame, ArrowUpRight, LockKeyhole, Mail, Eye, EyeOff, ArrowLeft, ChevronDown, Info }
const drawIcons = () => createIcons({ icons, attrs: { 'aria-hidden': 'true' } })
const dashboardURL = '/pages/admin-dashboard.html'
let setup = false
let submitting = false

// A guest session is intentionally never consulted or promoted here.
if (isSignedIn('admin')) {
  location.replace(dashboardURL)
} else {
  render()
}

function passwordField(name, label, placeholder) {
  return `<div class="access-field">
    <label for="admin-${name}">${label}</label>
    <div class="access-input-wrap">
      <i data-lucide="lock-keyhole"></i>
      <input id="admin-${name}" name="${name}" type="password" autocomplete="${setup ? 'new-password' : 'current-password'}" minlength="8" required placeholder="${placeholder}" aria-describedby="access-status access-caps">
      <button class="access-reveal" type="button" data-reveal="admin-${name}" aria-label="Show ${label.toLowerCase()}" aria-pressed="false"><i data-lucide="eye"></i></button>
    </div>
  </div>`
}

function render() {
  const canSetUp = !hasAccount('admin')
  if (!canSetUp) setup = false
  root.innerHTML = `
    <main class="access-layout">
      <section class="access-scene" aria-label="Behind the scenes at Flavoro">
        <img class="access-scene-photo" src="/images/restaurant-interior.jpg" alt="The Flavoro dining room, softly lit and ready for the evening" fetchpriority="high">
        <div class="access-scene-shade"></div>
        <div class="access-scene-top"><span class="access-scene-label"><span></span> THE ART OF A GOOD EVENING</span><span class="access-edition">THE STAFF WORKSPACE</span></div>
        <div class="access-scene-copy"><span class="access-eyebrow">FOR THE PEOPLE BEHIND IT ALL</span><h2>Before the<br>first <em>welcome.</em></h2><p>The room. The menu. The smallest detail.<br>This is where a good evening begins.</p></div>
        <div class="access-scene-bottom"><span>A LITTLE ORDER. A LOT OF SOUL.</span><span>THE PASS <i data-lucide="arrow-up-right"></i></span></div>
        <div class="access-scene-grain" aria-hidden="true"></div>
      </section>

      <section class="access-workspace" aria-labelledby="access-title">
        <div class="access-identity"><span class="access-brand"><i data-lucide="flame"></i> flavoro<span class="access-brand-divider"></span><small>THE PASS</small></span><span class="access-staff-tag"><i data-lucide="lock-keyhole"></i> Staff access</span></div>
        <div class="access-form-shell">
          ${setup ? '<button class="access-back" id="access-back" type="button"><i data-lucide="arrow-left"></i> Back to sign in</button>' : '<span class="access-eyebrow access-form-eyebrow"><span class="access-small-dot"></span> BACK OF HOUSE. RIGHT AT HOME.</span>'}
          <h1 id="access-title">${setup ? 'A fresh start.<br><em>For this device.</em>' : 'Good to have<br><em>you back.</em>'}</h1>
          <p class="access-intro">${setup ? 'Create the local administrator for this browser. This is separate from any guest account.' : 'A little care behind the scenes.<br>Sign in to prepare something exceptional.'}</p>

          ${setup ? '<div class="access-setup-note"><i data-lucide="info"></i><p>Local demonstration only. Choose a test password, not a real one. This does not create a production staff account.</p></div>' : ''}
          <form id="admin-auth-form" aria-label="${setup ? 'Local administrator setup' : 'Administrator sign in'}">
            <div class="access-field"><label for="admin-email">Work email</label><div class="access-input-wrap"><i data-lucide="mail"></i><input id="admin-email" type="email" name="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" required maxlength="254" placeholder="you@flavoro.com" aria-describedby="access-status"></div></div>
            ${passwordField('password', 'Password', setup ? 'At least 8 characters' : 'Your password')}
            ${setup ? passwordField('confirm', 'Confirm password', 'One more time') : ''}
            <p id="access-caps" class="access-caps" hidden>Caps Lock is on.</p>
            <div id="access-status" class="access-status" role="alert" aria-live="polite" tabindex="-1" hidden></div>
            <button type="submit" class="access-submit"><span>${setup ? 'Create local administrator' : 'Step into the pass'}</span><i data-lucide="arrow-up-right"></i></button>
            <p class="access-session-note"><i data-lucide="lock-keyhole"></i> ${setup ? 'One local administrator. This browser only.' : 'Administrator session · This tab only'}</p>
          </form>

          <details class="access-help"><summary>${setup ? 'About this local workspace' : 'Need a little help getting in?'}<i data-lucide="chevron-down"></i></summary><div><p>${setup ? 'Account details stay on this device. Clearing browser storage removes the local account. For a live restaurant, staff access needs server-side authentication and owner-controlled provisioning.' : 'Use your administrator credentials—not your Guest Club login. There is no email password reset in this local preview. If an administrator already set up this browser, ask the workspace owner for access.'}</p>${canSetUp && !setup ? '<button type="button" id="access-setup">First use on this device? Set up a local administrator <i data-lucide="arrow-up-right"></i></button>' : ''}</div></details>
        </div>
        <footer class="access-footer"><span>Made for the way we host.</span><p>Private staff entry · Browser-local prototype<br>Not production authentication. Use test credentials only.</p></footer>
      </section>
    </main>`
  drawIcons()
  bind()
}

function setStatus(message, fields = []) {
  const el = root.querySelector('#access-status')
  el.textContent = message
  el.hidden = !message
  root.querySelectorAll('input').forEach(input => input.removeAttribute('aria-invalid'))
  fields.forEach(name => root.querySelector(`[name="${name}"]`)?.setAttribute('aria-invalid', 'true'))
}

function bind() {
  root.querySelector('#access-setup')?.addEventListener('click', () => {
    if (submitting) return
    if (hasAccount('admin')) {
      render()
      setStatus('An administrator already exists in this browser. Please sign in.')
      return
    }
    setup = true
    render()
    root.querySelector('#admin-email').focus()
  })
  root.querySelector('#access-back')?.addEventListener('click', () => {
    if (submitting) return
    setup = false
    render()
    root.querySelector('#admin-email').focus()
  })
  root.querySelectorAll('[data-reveal]').forEach(button => button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.reveal)
    const visible = input.type === 'password'
    input.type = visible ? 'text' : 'password'
    button.setAttribute('aria-pressed', String(visible))
    button.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} ${input.name === 'confirm' ? 'confirm password' : 'password'}`)
    button.innerHTML = `<i data-lucide="${visible ? 'eye-off' : 'eye'}"></i>`
    drawIcons()
  }))
  root.querySelectorAll('input').forEach(input => input.addEventListener('input', () => {
    if (!submitting) setStatus('')
  }))
  root.querySelectorAll('input[autocomplete$="password"]').forEach(input => {
    const caps = event => { root.querySelector('#access-caps').hidden = !event.getModifierState?.('CapsLock') }
    input.addEventListener('keyup', caps)
    input.addEventListener('keydown', caps)
    input.addEventListener('blur', () => { root.querySelector('#access-caps').hidden = true })
  })
  root.querySelector('form').addEventListener('submit', submit)
}

async function submit(event) {
  event.preventDefault()
  if (submitting) return
  const form = event.currentTarget
  const data = new FormData(form)
  const email = String(data.get('email') || '').trim()
  const password = String(data.get('password') || '')
  if (setup && password !== data.get('confirm')) {
    setStatus('The passwords don’t match. Please try that last field again.', ['confirm'])
    form.elements.confirm.focus()
    return
  }
  const button = form.querySelector('[type="submit"]')
  submitting = true
  form.setAttribute('aria-busy', 'true')
  button.disabled = true
  button.innerHTML = '<span class="access-spinner" aria-hidden="true"></span><span>Preparing your workspace…</span>'
  setStatus('')
  try {
    await (setup ? register('admin', email, password) : login('admin', email, password))
    // Fixed destination: no guest-provided `next` or `redirect` can send credentials elsewhere.
    location.replace(dashboardURL)
  } catch (error) {
    setStatus(error?.message || 'We couldn’t sign you in. Please try again.', ['email', 'password'])
    root.querySelector('#access-status').focus()
    submitting = false
    form.removeAttribute('aria-busy')
    button.disabled = false
    button.innerHTML = `<span>${setup ? 'Create local administrator' : 'Step into the pass'}</span><i data-lucide="arrow-up-right"></i>`
    drawIcons()
  }
}
