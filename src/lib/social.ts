// Google sign-in through Google's popup (OAuth token client). Our own button opens it, so nothing
// depends on Google's embedded button iframe, which tracking protection in some browsers blocks.
// The API checks the access token with Google before trusting it.

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || ''

interface TokenResponse { access_token?: string; error?: string; error_description?: string }
interface TokenClient { requestAccessToken: (o?: { prompt?: string }) => void }
interface GoogleOAuth2 {
  initTokenClient: (o: {
    client_id: string
    scope: string
    callback: (r: TokenResponse) => void
    error_callback?: (e: { type?: string; message?: string }) => void
  }) => TokenClient
}
declare global {
  interface Window {
    google?: { accounts: { oauth2: GoogleOAuth2 } }
  }
}

let scriptPromise: Promise<void> | null = null

/** Loads Google's script ahead of the click, so the popup opens directly from the user's tap */
export function loadGoogle(): Promise<void> {
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const el = document.createElement('script')
      el.src = 'https://accounts.google.com/gsi/client'
      el.async = true
      el.onload = () => (window.google?.accounts?.oauth2 ? resolve() : reject(new Error('Google sign-in did not load')))
      el.onerror = () => {
        scriptPromise = null
        reject(new Error('Could not reach Google. Check your connection or turn off blockers for this site.'))
      }
      document.head.appendChild(el)
    })
  }
  return scriptPromise
}

/**
 * Opens Google's account picker. Call loadGoogle() first and call this straight from a click,
 * or the browser blocks the popup.
 */
export function googleSignIn(): Promise<string> {
  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2
    if (!oauth2) return reject(new Error('Google sign-in is still loading. Try again in a moment.'))
    const client = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'openid email profile',
      callback: (r) => (r.access_token ? resolve(r.access_token) : reject(new Error(r.error_description || r.error || 'Google sign-in failed'))),
      error_callback: (e) =>
        reject(new Error(e.type === 'popup_closed' ? '' : e.type === 'popup_failed_to_open' ? 'Allow pop-ups for this site to sign in with Google' : e.message || 'Google sign-in failed')),
    })
    client.requestAccessToken({ prompt: 'select_account' })
  })
}
