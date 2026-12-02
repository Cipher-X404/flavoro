# Staff entry: The Pass

The administrator sign-in is a standalone page at
`/pages/admin-login.html`. It does not share the public Guest Club login,
registration UI, navigation, or dashboard entrypoint.

## Experience

- Porcelain/olive styling consistent with the rebuilt dashboards, locally served
  typefaces, and a photographic dining-room panel.
- Mobile-first form ordering: sign-in is above the photograph on small screens.
- Work-email/password autofill, password visibility controls, Caps Lock feedback,
  inline errors with focus management, and a disabled/busy submit state.
- Local first-use setup is an **explicit action** inside the staff page's help
  disclosure, not the default screen and not a link on the public site.
- No fabricated password-reset service, seeded administrator credentials, or
  public administrator-registration page has been added.

## Separation changes

1. Removed the staff page's “preview without sign-in” link.
2. Removed the admin dashboard's `?preview=true` exception. An authenticated guest
   is not an authenticated administrator.
3. The admin HTML now loads a small `admin-entry.js` guard first. Its dashboard
   application/data modules are dynamically imported only after the local admin
   check passes. The dashboard itself also checks its local session before boot.
4. A back/forward-cache `pageshow` restore rechecks the staff session and clears a
   signed-out dashboard before returning to sign-in.
5. Closed the equivalent admin-preview exception in the unused legacy shared
   dashboard entrypoint, while retaining its guest preview behavior.
6. The destination after sign-in is fixed. Untrusted `next`, `redirect`, `role`,
   and `preview` URL parameters are never used to promote roles or select an
   external destination.
7. Public navigation, guest sign-in/sign-up, Guest Club, manifest shortcuts, and
   public pages expose no staff-login or staff-dashboard entry links. The staff
   pages use `noindex,nofollow,noarchive` metadata.
8. Admin sign-out clears only the admin session; a guest session is separate.

Existing local administrator accounts continue to work. On a fresh browser,
open the dedicated staff URL, expand “Need a little help getting in?”, and choose
“Set up a local administrator”. Use test credentials only.

## Important boundary

This is still the repository's **browser-local demonstration authentication**,
not production authorization. The local setup action is not an invitation system
or owner verification. Client storage and JavaScript can be manipulated; a direct
URL is not a secret or an access-control boundary. Guest/admin UI separation and
removing navigation links do not make local restaurant records secure.

For a real deployment, remove browser-local provisioning and enforce staff
identity, role checks, sessions and data authorization on a server or managed
authentication service. Server routes must reject non-staff requests regardless
of what the client renders. No such backend has been invented or claimed here.

## Verification

```sh
npm run dev -- --host 0.0.0.0
# Once, if the browser is not installed:
npx playwright install chromium
npm run verify:admin-access
npm run verify:dashboards
npm run build
# Serve the output in another terminal:
npm run preview -- --host 0.0.0.0 --port 5174
DASHBOARD_BASE_URL=http://localhost:5174 npm run verify:admin-access
npm run verify:dashboards:production
```

The browser scripts accept `CHROMIUM_PATH` for CI installations. They use
throwaway browser contexts and dummy credentials, not a visitor's storage.

- 52 administrator-access assertions: anonymous and preview bypass attempts;
  guest/admin role separation; explicit setup and mismatched confirmation;
  password toggles; incorrect/correct sign-in; session reload, restore and
  sign-out behavior; separate contexts; and public-page entry-link checks.
- Automated WCAG A/AA scans of sign-in at 1440/768/390/320 px, plus setup and
  error states; no horizontal overflow at those sizes.
- The existing 165 dashboard assertions now authenticate through the staff UI
  instead of relying on the removed admin preview bypass.
- A 28-view production dashboard smoke/accessibility sweep verifies the built
  application after signing in through the actual staff flow.

Automated checks do not replace a manual assistive-technology audit or a
production security review.
