/** Shared, dependency-light interactions for the two dashboard workspaces. */
export function downloadFile(filename, contents, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const icsText = value => String(value || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')

/** Floating local times deliberately match the booking prototype's browser-local clock. */
export function reservationCalendar(booking) {
  const start = new Date(`${booking.date}T${booking.time}:00`)
  const end = new Date(start.getTime() + Number(booking.durationMinutes || 90) * 60000)
  const stamp = date => `${date.getFullYear()}${String(date.getMonth()+1).padStart(2,'0')}${String(date.getDate()).padStart(2,'0')}T${String(date.getHours()).padStart(2,'0')}${String(date.getMinutes()).padStart(2,'0')}00`
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Flavoro//Guest Club//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',`UID:${icsText(booking.id)}@flavoro.local`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z')}`,`DTSTART:${stamp(start)}`,`DTEND:${stamp(end)}`,'SUMMARY:Dinner at Flavoro',`DESCRIPTION:${icsText(`${booking.partySize} guests · ${booking.reference} · ${booking.zoneName || 'Dining room'} · Times match your reservation in this browser.`)}`,`LOCATION:${icsText('Flavoro · ' + (booking.zoneName || 'Dining room'))}`,'END:VEVENT','END:VCALENDAR',''].join('\r\n')
}

const initialized = new WeakSet()
export function initDashboardOS(root) {
  // A rebuilt shell still needs its closed notification sheet made unfocusable.
  root.querySelectorAll('[role="dialog"][aria-hidden]').forEach(el => { el.inert = el.getAttribute('aria-hidden') === 'true' })
  if (initialized.has(root)) return
  initialized.add(root)
  new MutationObserver(records => {
    records.forEach(({target}) => {
      if (target.matches?.('[role="dialog"][aria-hidden]')) target.inert = target.getAttribute('aria-hidden') === 'true'
    })
  }).observe(root, {subtree: true, attributes: true, attributeFilter:['aria-hidden']})
  document.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return
    const dialog = root.querySelector('[role="dialog"][aria-hidden="false"], .tp-modal[role="dialog"]')
    if (!dialog) return
    const items = [...dialog.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')].filter(el => el.getClientRects().length && !el.closest('[inert]'))
    if (!items.length) return
    const first = items[0], last = items.at(-1)
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus() }
  })
}

/** Re-encode uploads as inert, bounded JPEGs before putting them in localStorage. */
export async function prepareDashboardPhoto(file) {
  if (!file || !['image/jpeg','image/png','image/webp','image/avif'].includes(file.type)) throw new Error('Choose a JPEG, PNG, WebP or AVIF photograph.')
  if (file.size > 12 * 1024 * 1024) throw new Error('Please choose a photograph smaller than 12 MB.')
  let bitmap
  try { bitmap = await createImageBitmap(file) } catch { throw new Error('That photograph could not be opened. Try another image.') }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f6f5f0'; ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
  bitmap.close()
  const result = canvas.toDataURL('image/jpeg', .82)
  if (result.length > 3_400_000) throw new Error('This photograph is still too large. Try a smaller image.')
  return result
}
