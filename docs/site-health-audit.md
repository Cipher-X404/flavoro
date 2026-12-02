# Site health and responsive audit

Audited 2026-12-02. This pass prioritizes readable, usable small-screen layouts, then local interactions and regressions. It complements `admin-access.md`, `dashboard-rebuild.md` and `reservations.md`.

## Fixes

- Bundle Manrope, Cormorant Garamond and Caveat locally instead of depending on Google Fonts requests. Bundle Barlow Condensed for the oversized footer rather than depending on device-specific Impact/fallback metrics. Removed remote-font tags from HTML entry points.
- Remove the blanket single-line-button rule. Action labels can wrap instead of clipping on narrow screens.
- Constrain/wrap the gallery corridor caption. Preserve intentionally scrollable reservation steps/dates and decorative image rails.
- Replace four externally hosted team-rail image URLs with existing local editorial images. These remain illustrative concept-site photographs, not verified portraits of staff.
- Remove the empty image `src` from the inactive gallery viewer.
- Correct low-contrast paper-surface labels, menu prices, selected controls, reservation text and gallery controls. Keep dark-surface ember colors separate from paper-surface ink.
- Make the reservation progress rail keyboard-focusable.
- Correct journal contents links to match the zero-based chapter IDs. Build scene/chapter/takeaway entries explicitly instead of calculating ambiguous offsets.
- Supply a name for the icon-only narrow-screen reservation link.
- Fix focus movement when mobile navigation/gallery visibility transitions begin, keep Escape support, and restore focus after closing the viewer.
- Preserve the unfinished checkout name, email, service and notes when quantity/removal redraws the form. Normalize malformed optional customization arrays; malformed JSON falls back to an empty bag.
- Do not send guests to fabricated social destinations. Unconnected profiles are visibly identified and are not interactive links.
- Make contact confirmation honest about local-only storage: no actual message is sent and no staff response is scheduled.
- Compact the fixed optional sound control on phones to avoid covering full lines of content; expose its on/off state using `aria-pressed`.

## Repeatable checks

Start the development server:

```sh
npm ci
npx playwright install chromium
npm run dev -- --host 0.0.0.0
```

In another terminal:

```sh
npm run verify:site
npm run verify:public-flows
npm run verify:dashboards
npm run verify:admin-access
npm run verify:reservations
npm run verify:contact
npm run build
npm audit
```

For a built-site check, start `npm run preview -- --host 0.0.0.0 --port 5174`, then:

```sh
SITE_BASE_URL=http://localhost:5174 npm run verify:site
SITE_BASE_URL=http://localhost:5174 npm run verify:public-flows
npm run verify:dashboards:production
```

The browser scripts accept `CHROMIUM_PATH` for an existing Chromium installation. Dashboard suites accept `DASHBOARD_BASE_URL`; the two public suites accept `SITE_BASE_URL`. Detailed site findings are written to ignored `.arena/site-audit.json`; generated reports/builds are not checked in.

### Results

| Coverage | Result |
| --- | --- |
| 30 routes × 9 widths: 320, 360, 390, 414, 600, 768, 1024, 1440, 1920px | Pass in development and production |
| Visible heading/body/control overflow, local link paths, same-page anchors, image failures, local HTTP failures and uncaught runtime errors | No detected regressions in the sweep |
| Automated WCAG A/AA scan of 12 representative public pages at 390px | No violations detected in scanned initial states |
| Public interactions | 55 checks, development and production |
| Dashboard interactions and responsive panels | 165 checks |
| Staff login and access separation | 52 checks |
| Production dashboard layout/theme/accessibility | 28 views |
| Reservation/contact data models | 34 / 26 checks |
| Production build, dependency audit, whitespace checks | Pass; no reported dependency vulnerabilities |

The public interaction suite covers phone navigation/focus/Escape, menu search/diet filters/add-to-bag, checkout draft preservation/review/edit, populated checkout at three widths, contact switchboard/inquiry, gallery image/keyboard/focus restoration, full booking/pre-order/review/confirmation/cancellation, guest signup mismatch/success, guest-to-staff access denial, malformed stored bag data, and six primary routes with animations enabled in 320×740 portrait and 844×390 landscape.

## Scope and remaining production requirements

This is a tested prototype, not a guarantee of bug-free behavior on every device. Browser execution used Chromium; physical iOS Safari/Android testing and manual assistive-technology evaluation remain advisable. The automated accessibility scans do not certify WCAG compliance or cover every interaction state. Decorative moving rails are excluded from offscreen-position failures, but measured control/text clipping still fails the sweep. Dashboard access and panels are covered by dedicated suites rather than anonymously opening protected content.

Authentication, bookings, inquiries, notifications and dashboard data are browser-local. There is no server authorization, cross-device availability coordination, real order submission, payment capture or outbound email/SMS. Deploying as a live restaurant service requires a backend, server-enforced role authorization, validated restaurant/contact/social details, transactional availability and real messaging/payment integrations. The concept address and restaurant identity/contact information were not externally verified in this audit. No genuine social handles or phone numbers were invented.
