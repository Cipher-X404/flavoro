# Flavoro dashboard workspaces

## Design

Both active dashboard entrypoints now use `dashboard-os.css` and the shared
`dashboard-os.js` interaction helpers. The existing restaurant data modules remain
the source of truth; no external UI framework or parallel mock dataset was added.

- Porcelain, olive, restrained peach/lilac, locally served Manrope and Instrument
  Serif, photographic editorial areas, rounded grouped controls and sheets.
- No sidebar, sticky header, or top navigation. The translucent bottom dock is
  the only persistent navigation. It supports touch scrolling, keyboard focus,
  visible labels, current-section state, and real notification counts.
- Separate compositions: the admin's operational service desk versus the guest's
  invitation, reservation counterfoil, and personal shortlist.
- Breakpoints verified at 1440, 768, 390 and 320 CSS pixels. Safe-area spacing,
  reduced-motion support, zoomable viewports, focus-contained dialogs, Escape
  dismissal, and closed-sheet focus isolation are included.

## Admin capabilities

| Area | What is available |
| --- | --- |
| Today | Actual covers/bookings, confirmation backlog, kitchen queue, next arrivals, room schematic, seven-day covers outlook, inbox/draft shortcuts |
| Bookings | Live name/email/reference search without focus loss; scope/status/date filters; clear filters; filtered CSV export; reservation details, pre-orders, dietary needs and history |
| Service lifecycle | Confirm, seat, complete, release, decline, mark no-show, reinstate, hard-delete; table reassignment; kitchen and simulated payment status |
| Guest ledger | Customer summaries and editable hospitality notes |
| Kitchen | Dedicated queue tab; dish quantities and dietary warnings; persisted preparation status updates |
| Floor | Date-specific bookings by zone; table creation/editing/removal; capacity and online-bookability controls; out-of-service state; date and sitting closures |
| Menu | Searchable, service-filtered photographic catalogue; create/edit/remove dishes, prices, descriptions and dietary tags; preset or uploaded photographs |
| Inbox | Guest inquiries and dispatch subscribers; status controls; local in-app responses shown to the matching guest |
| Journal | Draft/publish/edit/duplicate/unpublish/delete, chapter editing, bounded photo upload, public article preview and publication |
| Notices | Site announcement and homepage-copy editing with existing preview controls |
| Settings | Booking rules, opening hours, local data export and guarded seed/floor resets |

The New reservation action opens the site's existing booking wizard rather than
introducing a second implementation with different availability rules.

## Guest capabilities

| Area | What is available |
| --- | --- |
| Home | Personal greeting, next reservation pass or genuine empty invitation, menu discovery, shortlist, journal story, house notice, concierge/account shortcuts |
| My tables | Upcoming and past/cancelled/no-show bookings; modification/rebooking links; pre-orders/history; cancellation; downloadable calendar events |
| Saved | Add/remove dishes, including a genuinely empty shortlist; send a dish to the shared order bag |
| Bag | Quantity adjustment, removal, real subtotal, customization details, checkout hand-off |
| Concierge | Local message composition and status tracking; house responses; subscription/unsubscription |
| Account | Name/email/phone/seating/notes, taste-note editing, guest-scoped JSON download, sign-out |
| Updates | Guest-scoped notifications, read/unread handling, mark all read |

## Correctness fixes

- An empty favorites array no longer regenerates the starter favorites; the
  seeded tasting-menu ID now matches the catalogue.
- Guest inquiry lists and JSON export are scoped to the profile, not the entire
  restaurant. This is **UI/data minimisation**, not server-side authorization.
- Admin pre-order details read the actual `items`/`qty` schema instead of the
  nonexistent `lines`/`quantity` schema.
- Booking search updates only its results and tally, retaining focus even when
  there are zero results.
- Persistent dock handlers are replaced rather than accumulated on every admin
  panel render. Guest Escape handling is registered once.
- Closed notification sheets neither expand the mobile document nor expose
  off-screen controls to keyboard users.
- House clock uses the timezone shown beside it.
- Uploaded photographs are decoded and re-encoded to JPEG, capped at 1600 px,
  with input/output size validation and a disabled submit button while processing.
- CSV text is quoted, escaped and guarded against leading spreadsheet formulas.

## Verification

Start the application:

```sh
npm ci
npm run dev -- --host 0.0.0.0
```

Open `/pages/admin-login.html` for staff or
`/pages/user-dashboard.html?preview=true` for the guest preview. The admin dashboard
requires its own local administrator session; `?preview=true` no longer bypasses
staff sign-in. On a fresh device, expand the staff sign-in help to explicitly
initialize a local demonstration administrator. This setup is not linked from
any public page. A section hash (e.g. `#journal`, `#account`) restores that section
on reload. Guest preview mode is an existing front-end demo facility, not a security
boundary.

Run:

```sh
npx playwright install chromium
npm run verify:admin-access
npm run verify:dashboards
npm run verify:reservations
npm run verify:contact
npm run build
# In another terminal: npm run preview -- --host 0.0.0.0 --port 5174
npm run verify:dashboards:production
```

`verify:dashboards` accepts `DASHBOARD_BASE_URL` (defaults to
`http://localhost:5173`) and optional `CHROMIUM_PATH` for CI browser installations.
It runs in an isolated, disposable browser context and never alters a visitor's
stored data.

Verified: **165 dashboard assertions**, including the 14 default views at four
viewport sizes, automated WCAG A/AA scans of all 14 default views, search focus,
menu filters, kitchen updates, creation/publishing/upload, calendar/CSV/JSON
files, guest data scoping, subscription lifecycle, in-app replies, no-show and
seat/complete flows, and reload persistence. Also **34 reservation checks**, the
existing contact verification suite, and a clean production build. The built site also passed a separate **28-view production smoke/accessibility sweep** (all 14 panels at desktop and phone sizes), including a check that the shared theme survives CSS extraction order. Automated
accessibility scans do not substitute for manual assistive-technology testing.

## Existing application limits

This repository is a **browser-local prototype**. Authentication and records are
local; there is no server authorization, cross-device synchronization, live
payment gateway, email/SMS delivery or push service. Calendar times deliberately
match the reservation engine's browser-local date/time model. In-app replies and
subscriptions remain local. No production integrations have been implied or
fabricated by the redesign.
