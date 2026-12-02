import { initializeIcons } from './icons.js'
const KEY = 'flavoro_order_bag'
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const money = value => `$${Number(value).toFixed(2)}`
function readBag() {
 try {
  const data = JSON.parse(sessionStorage.getItem(KEY) || '[]')
  if (!Array.isArray(data)) return []
  return data.filter(item => item && typeof item.name === 'string' &&
   Number.isFinite(Number(item.price)) && Number(item.price) >= 0 &&
   Number.isSafeInteger(Number(item.qty)) && Number(item.qty) > 0 &&
   Number.isFinite(Number(item.price) * Number(item.qty)))
   .map(item => ({ ...item,
    excludedIngredients: Array.isArray(item.excludedIngredients) ? item.excludedIngredients.filter(value => typeof value === 'string') : [],
    selectedAddons: Array.isArray(item.selectedAddons) ? item.selectedAddons.filter(value => value && typeof value.name === 'string') : [],
   }))
 } catch { return [] }
}
function writeBag(items) { sessionStorage.setItem(KEY, JSON.stringify(items)) }
export function initCheckout() {
 const root = document.querySelector('#checkout-root'); if (!root) return
 let step = 'details'
 // Capture edits before a quantity/remove redraw so the guest never loses a draft.
 const captureDraft = () => {
  const form = root.querySelector('#checkout-form')
  if (!form) return
  const data = new FormData(form)
  draft = Object.fromEntries(['name', 'email', 'notes', 'service'].map(key => [key, String(data.get(key) ?? '')]))
 }
 const draw = () => {
  const items = readBag(), subtotal = items.reduce((sum, i) => sum + Number(i.price) * Number(i.qty), 0)
  if (!items.length) { root.innerHTML = `<div class="checkout-empty"><span class="checkout-empty-icon"><i data-lucide="shopping-bag"></i></span><span class="eyebrow">A LITTLE ROOM FOR SOMETHING GOOD</span><h2>Your bag is empty.</h2><p>Discover the menu and save something to your preview bag.</p><a class="button button-dark" href="/pages/menu.html#order">Explore the menu <i data-lucide="arrow-up-right"></i></a></div>`; initializeIcons(); return }
  root.innerHTML = `<div class="checkout-progress" aria-label="Checkout progress"><span class="active"><b>01</b> YOUR DETAILS</span><i></i><span class="${step === 'review' ? 'active' : ''}"><b>02</b> REVIEW</span></div><div class="checkout-grid"><section class="checkout-details"><div id="checkout-step"></div></section><aside class="checkout-summary"><div class="checkout-summary-head"><div><span class="eyebrow">YOUR SELECTION</span><h2>The little<br><em>things.</em></h2></div><span>${items.reduce((n,i)=>n+Number(i.qty),0)} ITEMS</span></div><div class="checkout-items">${items.map((item,index)=>`<article class="checkout-item"><div class="checkout-item-main"><strong>${escape(item.name)}</strong><span>${money(Number(item.price)*Number(item.qty))}</span></div>${item.isCustomized ? `<p>${item.excludedIngredients?.length ? 'Without: '+escape(item.excludedIngredients.join(', ')) : 'Customized'}${item.selectedAddons?.length ? ' · Added: '+escape(item.selectedAddons.map(a=>a.name).join(', ')) : ''}</p>` : ''}<div class="checkout-item-controls"><div><button type="button" data-qty="${index}" data-delta="-1" aria-label="Decrease quantity of ${escape(item.name)}">−</button><span>${item.qty}</span><button type="button" data-qty="${index}" data-delta="1" aria-label="Increase quantity of ${escape(item.name)}">+</button></div><button type="button" class="checkout-remove" data-remove="${index}">Remove</button></div></article>`).join('')}</div><div class="checkout-total"><div><span>Sample subtotal</span><strong>${money(subtotal)}</strong></div><p>Taxes, service fees, payment and availability are not calculated in this preview.</p></div><a class="checkout-edit" href="/pages/menu.html#order">Add more from the menu ↗</a></aside></div>`
  const container = root.querySelector('#checkout-step')
  if (step === 'details') {
   container.innerHTML = `<span class="eyebrow">01 / THE DETAILS</span><h2>Make it <em>yours.</em></h2><p>Choose how you would like to enjoy your meal. These details are for this preview only.</p><form id="checkout-form"><fieldset><legend>How would you like your order?</legend><div class="checkout-modes"><label><input type="radio" name="service" value="Dine in" checked><span><i data-lucide="utensils"></i><b>Dine in</b><small>Enjoy at the table</small></span></label><label><input type="radio" name="service" value="Pickup"><span><i data-lucide="shopping-bag"></i><b>Pickup</b><small>Take it with you</small></span></label></div></fieldset><div class="checkout-form-row"><label>Name<input name="name" required maxlength="80" autocomplete="name" placeholder="Your name"></label><label>Email<input name="email" required type="email" maxlength="120" autocomplete="email" placeholder="you@example.com"></label></div><label>Notes <small>Optional · do not include sensitive information</small><textarea name="notes" maxlength="300" rows="3" placeholder="Anything you would like to remember?"></textarea></label><button class="button button-dark checkout-next" type="submit">Review selections <i data-lucide="arrow-right"></i></button></form>`
   const form=container.querySelector('form'); if (draft) { form.elements.name.value=draft.name; form.elements.email.value=draft.email; form.elements.notes.value=draft.notes; form.elements.service.value=draft.service }
   form.addEventListener('submit',e=>{e.preventDefault(); const f=new FormData(form); draft={name:String(f.get('name')).trim(),email:String(f.get('email')).trim(),notes:String(f.get('notes')).trim(),service:String(f.get('service'))};step='review';draw();root.querySelector('#checkout-step h2')?.focus()})
  } else {
   container.innerHTML = `<span class="eyebrow">02 / REVIEW</span><h2 tabindex="-1">A moment to <em>check.</em></h2><p>Your preview is ready. Nothing has been submitted.</p><div class="checkout-review"><div><span>Guest</span><strong>${escape(draft.name)}</strong></div><div><span>Email</span><strong>${escape(draft.email)}</strong></div><div><span>Service</span><strong>${escape(draft.service)}</strong></div>${draft.notes ? `<div><span>Notes</span><strong>${escape(draft.notes)}</strong></div>` : ''}</div><div class="checkout-unavailable"><i data-lucide="info"></i><div><strong>Ordering is not connected yet</strong><p>There is no payment step and no order can be placed. Your bag remains available in this browser tab.</p></div></div><button type="button" class="button button-dark checkout-next" id="checkout-edit-details">Edit details <i data-lucide="arrow-left"></i></button><a class="checkout-edit" href="/pages/menu.html#order">Continue exploring the menu ↗</a>`
   container.querySelector('#checkout-edit-details').onclick=()=>{step='details';draw();root.querySelector('#checkout-form input')?.focus()}
  }
  root.querySelectorAll('[data-qty]').forEach(button => button.onclick=()=>{captureDraft();const list=readBag(), index=Number(button.dataset.qty);if(!list[index])return;list[index].qty=Number(list[index].qty)+Number(button.dataset.delta);if(list[index].qty<=0)list.splice(index,1);writeBag(list);draw()})
  root.querySelectorAll('[data-remove]').forEach(button => button.onclick=()=>{captureDraft();const list=readBag();list.splice(Number(button.dataset.remove),1);writeBag(list);draw()})
  initializeIcons()
 }
 let draft = null
 draw()
}
