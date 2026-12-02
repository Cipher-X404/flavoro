/** Load the staff application only after its own local administrator check.
 * This is prototype UI gating, not a substitute for server authorization.
 */
import { isSignedIn } from './local-auth.js'

window.addEventListener('pageshow', () => {
  // A back/forward-cache restore must not revive a signed-out workspace.
  if (!isSignedIn('admin')) {
    document.querySelector('#dashboard')?.replaceChildren()
    location.replace('/pages/admin-login.html')
  }
})

if (!isSignedIn('admin')) {
  // Deliberately ignore `preview`, `role`, `next` and other guest-controlled params.
  location.replace('/pages/admin-login.html')
} else {
  import('./admin-dashboard.js')
}
