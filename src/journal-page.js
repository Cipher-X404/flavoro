/**
 * Journal behaviour.
 *
 * Two pages share this module.
 *
 * The index is an issue: a cover that belongs to the newest dispatch, a
 * contents page of every dispatch, a shelf of four strands, and a letter.
 * Filtering, the strand accordion and the newsletter all work without GSAP.
 *
 * A dispatch page is a feature: a sticky table of contents that tracks the
 * reader's position, a copy-link button, and a gentle drift on the cover
 * photograph. Everything degrades to a plain, readable article.
 */

import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { getServiceStatus } from './data/contact.js'
import { isSubscribed, subscribeToDispatch } from './data/inquiries.js'

const readIssue = () => {
  const node = document.querySelector('.jr-issue-data')
  if (!node) return []
  try {
    const parsed = JSON.parse(node.textContent || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* -------------------------------------------------------------------------
   the letter — shared by the index and, historically, the reading room
   ------------------------------------------------------------------------- */
function initLetter(cleanups) {
  const form = document.getElementById('journal-newsletter-form')
  if (!form) return

  const input = form.querySelector('input[type="email"]')
  const note = document.querySelector('[data-jr-note]')
  const button = form.querySelector('.jrn-form-submit, .jr-submit')
  const noteDefault = note ? note.textContent : ''
  const listen = (target, type, handler) => {
    if (!target) return
    target.addEventListener(type, handler)
    cleanups.push(() => target.removeEventListener(type, handler))
  }

  listen(form, 'submit', (event) => {
    event.preventDefault()
    const email = input ? input.value.trim() : ''
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      if (note) {
        note.dataset.state = 'error'
        note.textContent = 'That address does not look complete — check it and try again.'
      }
      input?.focus()
      return
    }
    try {
      const { already } = subscribeToDispatch(email)
      if (note) {
        note.dataset.state = 'ok'
        note.textContent = already
          ? 'You are already on the list — the next letter is yours.'
          : `Done. The next letter goes to ${email}.`
      }
      if (button) {
        const label = button.querySelector('span')
        if (label) label.textContent = 'On the list'
        button.disabled = true
      }
      input?.setAttribute('disabled', 'disabled')
    } catch {
      if (note) {
        note.dataset.state = 'error'
        note.textContent = 'We could not save that just now. Try again in a moment.'
      }
    }
  })

  listen(input, 'input', () => {
    if (note && note.dataset.state === 'error') {
      note.dataset.state = ''
      note.textContent = noteDefault
    }
  })

  if (input && isSubscribed(input.value) && note) {
    note.dataset.state = 'ok'
    note.textContent = 'You are already on the list — the next letter is yours.'
  }
}

/* -------------------------------------------------------------------------
   the index
   ------------------------------------------------------------------------- */
function initIndex(cleanups) {
  const listen = (target, type, handler) => {
    if (!target) return
    target.addEventListener(type, handler)
    cleanups.push(() => target.removeEventListener(type, handler))
  }

  /* 01 · filtering by strand. Rows keep their printed order; the empty state
     only appears if a strand has no dispatches at all. */
  const filters = [...document.querySelectorAll('[data-jrn-filter]')]
  const rows = [...document.querySelectorAll('[data-jrn-row]')]
  const empty = document.querySelector('[data-jrn-empty]')

  if (filters.length && rows.length) {
    const rowSection = (row) => {
      const cat = row.querySelector('.jrn-row-cat')?.textContent.trim().toLowerCase() || ''
      return cat.split(' ')[0]
    }

    const applyFilter = (value) => {
      filters.forEach((button) => {
        const active = button.dataset.jrnFilter === value
        button.classList.toggle('is-active', active)
        button.setAttribute('aria-pressed', String(active))
      })
      let shown = 0
      rows.forEach((row) => {
        const visible = value === 'all' || rowSection(row) === value
        row.hidden = !visible
        if (visible) shown += 1
      })
      if (empty) empty.hidden = shown > 0
      // Rows animate in as a short stagger so filtering reads as a movement,
      // not a page replacement.
      if (!prefersReducedMotion() && shown) {
        gsap.fromTo(
          rows.filter((row) => !row.hidden),
          { y: 10, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.42, stagger: 0.035, ease: 'power2.out', overwrite: true },
        )
      }
    }

    filters.forEach((button) => {
      listen(button, 'click', () => applyFilter(button.dataset.jrnFilter || 'all'))
    })
  }

  /* 02 · the strands open one at a time, like turning to a section of a book */
  const strands = [...document.querySelectorAll('[data-jrn-strand]')]
  strands.forEach((strand) => {
    const toggle = strand.querySelector('[data-jrn-strand-toggle]')
    if (!toggle) return
    listen(toggle, 'click', () => {
      const open = strand.dataset.jrnOpen === 'true'
      strands.forEach((other) => {
        const otherToggle = other.querySelector('[data-jrn-strand-toggle]')
        if (other === strand) {
          other.dataset.jrnOpen = String(!open)
          otherToggle?.setAttribute('aria-expanded', String(!open))
        } else {
          other.dataset.jrnOpen = 'false'
          otherToggle?.setAttribute('aria-expanded', 'false')
        }
      })
    })
  })

  /* the front page — a broadsheet masthead with a working issue rail. The
     rail is the index: hovering a headline previews the dispatch on the front
     page, clicking or focusing pins it, and the arrow keys walk the list. */
  initFront(cleanups)
  initFrontLive(cleanups)

  /* the lead photograph drifts a little as the front page scrolls away */
  const cover = document.querySelector('[data-jrn-drift]')
  if (cover && !prefersReducedMotion()) {
    gsap.to(cover, {
      yPercent: 8,
      ease: 'none',
      scrollTrigger: { trigger: '.jrn-front', start: 'top top', end: 'bottom top', scrub: true },
    })
  }
}

/* The issue rail drives the front page. Post data comes from the printed
   JSON manifest the page ships with (`.jr-issue-data`), so the markup and the
   behaviour can never disagree about titles, photographs or links. */
function initFront(cleanups) {
  const story = document.querySelector('[data-jrn-front-story]')
  const buttons = [...document.querySelectorAll('[data-jrn-front]')]
  if (!story || !buttons.length) return

  const posts = new Map(readIssue().map((post) => [Number(post.index), post]))
  const figure = story.querySelector('[data-jrn-front-figure]')
  const image = story.querySelector('.jrn-front-frame img')
  const caption = story.querySelector('[data-jrn-front-caption]')
  const copy = story.querySelector('[data-jrn-front-copy]')
  const flag = story.querySelector('[data-jrn-front-flag]')
  const kickerMeta = story.querySelector('[data-jrn-front-kicker-meta]')
  const headline = story.querySelector('[data-jrn-front-headline]')
  const dek = story.querySelector('[data-jrn-front-dek]')
  const cta = story.querySelector('[data-jrn-front-cta]')
  const byline = story.querySelector('[data-jrn-front-byline]')
  const status = story.querySelector('[data-jrn-front-status]')

  let activeIndex = Number(story.dataset.jrnFrontActive || 0)
  let copyAnim = null
  let figAnim = null
  let swapTimer = 0

  const bylineHTML = (post) => [
    post.author || 'The Flavoro Journal',
    post.role,
    post.date,
    post.readTime,
  ].filter(Boolean).map((part) => `<span>${part}</span>`).join('')

  const paint = (post) => {
    if (image && image.getAttribute('src') !== post.image) image.setAttribute('src', post.image)
    if (caption) {
      caption.textContent = post.caption || ''
      caption.hidden = !post.caption
    }
    if (headline) headline.textContent = post.title
    if (dek) {
      const text = post.dek || post.subtitle || ''
      dek.textContent = text
      dek.hidden = !text
    }
    if (kickerMeta) kickerMeta.textContent = [post.category, post.volume ? `Volume ${post.volume}` : ''].filter(Boolean).join(' · ')
    if (flag) flag.hidden = Number(post.index) !== 0
    if (cta) cta.setAttribute('href', post.url)
    if (byline) byline.innerHTML = bylineHTML(post)
    if (status) status.textContent = `Front page: ${post.title}`
  }

  const setActive = (index) => {
    activeIndex = index
    story.dataset.jrnFrontActive = String(index)
    buttons.forEach((button) => {
      const on = Number(button.dataset.jrnFront) === index
      button.classList.toggle('is-active', on)
      button.setAttribute('aria-pressed', String(on))
    })
  }

  const swap = (index) => {
    const post = posts.get(Number(index))
    if (!post || Number(index) === activeIndex) {
      if (post) setActive(index)
      return
    }
    setActive(index)
    if (prefersReducedMotion()) {
      paint(post)
      return
    }
    // Out for a beat, swap the copy, then settle back in. Re-hovering a
    // different headline mid-flight simply restarts the exchange.
    copyAnim?.cancel()
    figAnim?.cancel()
    window.clearTimeout(swapTimer)
    copyAnim = copy?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-in', fill: 'forwards' }) ?? null
    figAnim = figure?.animate([{ opacity: 1 }, { opacity: 0.3 }], { duration: 150, easing: 'ease-in', fill: 'forwards' }) ?? null
    swapTimer = window.setTimeout(() => {
      paint(post)
      copyAnim = copy?.animate(
        [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' },
      ) ?? null
      figAnim = figure?.animate(
        [{ opacity: 0.3 }, { opacity: 1 }],
        { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' },
      ) ?? null
    }, 150)
  }

  const listen = (target, type, handler, options) => {
    if (!target) return
    target.addEventListener(type, handler, options)
    cleanups.push(() => target.removeEventListener(type, handler, options))
  }

  buttons.forEach((button) => {
    const index = Number(button.dataset.jrnFront)
    listen(button, 'click', () => swap(index))
    listen(button, 'focus', () => swap(index))
    listen(button, 'pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return
      swap(index)
    })
  })

  /* Arrow keys walk the rail the way a reader walks a contents list. The rail
     sits beside the story, so it is looked up from the document, not the
     story article. */
  listen(document.querySelector('[data-jrn-front-list]'), 'keydown', (event) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    const order = buttons.map((button) => Number(button.dataset.jrnFront))
    if (!order.length) return
    event.preventDefault()
    const at = Math.max(0, order.indexOf(activeIndex))
    const next = event.key === 'Home'
      ? order[0]
      : event.key === 'End'
        ? order[order.length - 1]
        : order[(at + (event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length]
    swap(next)
    buttons.find((button) => Number(button.dataset.jrnFront) === next)?.focus()
  })

  cleanups.push(() => {
    window.clearTimeout(swapTimer)
    copyAnim?.cancel()
    figAnim?.cancel()
  })
}

/* The masthead carries the same live service signal the contact page runs —
   the journal is written by a working restaurant, so the paper says so. */
function initFrontLive(cleanups) {
  const chip = document.querySelector('[data-jrn-live]')
  const text = document.querySelector('[data-jrn-live-text]')
  if (!chip || !text) return

  const paint = () => {
    const service = getServiceStatus()
    chip.dataset.state = service.open ? 'open' : 'closed'
    text.textContent = `${service.label} · ${service.short}`
  }

  paint()
  const timer = window.setInterval(paint, 30_000)
  const onVisible = () => {
    if (!document.hidden) paint()
  }
  document.addEventListener('visibilitychange', onVisible)
  cleanups.push(() => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisible)
  })
}

/* -------------------------------------------------------------------------
   a dispatch
   ------------------------------------------------------------------------- */
function initDispatch(cleanups) {
  const listen = (target, type, handler) => {
    if (!target) return
    target.addEventListener(type, handler)
    cleanups.push(() => target.removeEventListener(type, handler))
  }

  const cover = document.querySelector('[data-art-drift]')
  if (cover && !prefersReducedMotion()) {
    gsap.to(cover, {
      yPercent: 7,
      ease: 'none',
      scrollTrigger: { trigger: '.art-hero', start: 'top top', end: 'bottom top', scrub: true },
    })
  }

  /* the table of contents marks where the reader actually is */
  const links = [...document.querySelectorAll('.art-toc a')]
  const targets = links
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean)

  if (targets.length && 'IntersectionObserver' in window) {
    const mark = (id) => {
      links.forEach((link) => {
        const active = link.getAttribute('href') === `#${id}`
        link.classList.toggle('is-current', active)
        if (active) link.setAttribute('aria-current', 'true')
        else link.removeAttribute('aria-current')
      })
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (visible?.target?.id) mark(visible.target.id)
      },
      { rootMargin: '-110px 0px -55% 0px', threshold: 0 },
    )
    targets.forEach((target) => observer.observe(target))
    cleanups.push(() => observer.disconnect())
  }

  /* copy link — the one piece of sharing that needs no third party */
  const copy = document.querySelector('[data-art-copy]')
  if (copy) {
    const label = copy.textContent
    listen(copy, 'click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href)
        copy.textContent = 'Link copied'
      } catch {
        copy.textContent = 'Copy failed'
      }
      window.setTimeout(() => { copy.textContent = label }, 2200)
    })
  }
}

export function initJournalPage() {
  const cleanups = []
  const page = document.body.dataset.page || ''
  const isDispatch = page.startsWith('journal-')

  if (isDispatch) initDispatch(cleanups)
  else initIndex(cleanups)

  initLetter(cleanups)

  cleanups.push(() => {
    ScrollTrigger.getAll().forEach((trigger) => {
      const node = trigger.trigger
      if (node && (node.closest?.('.jrn') || node.closest?.('.art'))) trigger.kill()
    })
  })

  return () => cleanups.forEach((fn) => fn())
}
