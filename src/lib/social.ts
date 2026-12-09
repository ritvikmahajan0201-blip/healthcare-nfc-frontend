// Loads Google Identity Services and Sign in with Apple only when their client IDs are configured.
// Both return an ID token that the API verifies against the provider's public keys.

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || ''
export const APPLE_CLIENT_ID = import.meta.env.VITE_APPLE_CLIENT_ID?.trim() || ''

interface GoogleId {
  initialize: (o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: 'popup' }) => void
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void
}
interface AppleAuth {
  init: (o: { clientId: string; scope: string; redirectURI: string; usePopup: boolean }) => void
  signIn: () => Promise<{ authorization: { id_token: string } }>
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
    AppleID?: { auth: AppleAuth }
  }
}

const loaded = new Map<string, Promise<void>>()

function loadScript(src: string): Promise<void> {
  let p = loaded.get(src)
  if (!p) {
    p = new Promise<void>((resolve, reject) => {
      const el = document.createElement('script')
      el.src = src
      el.async = true
      el.onload = () => resolve()
      el.onerror = () => {
        loaded.delete(src)
        reject(new Error('Could not load the sign-in service. Check your connection.'))
      }
      document.head.appendChild(el)
    })
    loaded.set(src, p)
  }
  return p
}

/** Renders Google's own button into `el`; `onToken` receives the ID token after the user picks an account */
export async function renderGoogleButton(el: HTMLElement, width: number, onToken: (idToken: string) => void) {
  await loadScript('https://accounts.google.com/gsi/client')
  const id = window.google?.accounts.id
  if (!id) throw new Error('Google sign-in did not load')
  id.initialize({ client_id: GOOGLE_CLIENT_ID, ux_mode: 'popup', callback: (r) => r.credential && onToken(r.credential) })
  id.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width: Math.min(400, Math.max(200, Math.round(width))) })
}

/** Opens Apple's sign-in popup and resolves with the ID token */
export async function appleSignIn(): Promise<string> {
  await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js')
  const auth = window.AppleID?.auth
  if (!auth) throw new Error('Apple sign-in did not load')
  auth.init({
    clientId: APPLE_CLIENT_ID,
    scope: 'email',
    redirectURI: import.meta.env.VITE_APPLE_REDIRECT_URI || window.location.origin,
    usePopup: true,
  })
  const res = await auth.signIn()
  return res.authorization.id_token
}
