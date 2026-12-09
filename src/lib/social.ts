// Google sign-in by redirect: the page goes to Google's sign-in and Google sends the user back to
// /google-callback with an access token. No Google script runs on our pages, so ad blockers and
// tracking protection cannot break it. The API checks the token with Google before trusting it.

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || ''
export const GOOGLE_CALLBACK_PATH = '/google-callback'

type Role = 'patient' | 'doctor' | 'admin'
const KEY = 'hnfc_google_oauth'

export const googleRedirectUri = () => `${window.location.origin}${GOOGLE_CALLBACK_PATH}`

/** Leaves the app for Google's account picker; `state` guards against forged returns */
export function startGoogleSignIn(role: Role, remember: boolean) {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const state = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  sessionStorage.setItem(KEY, JSON.stringify({ state, role, remember, at: Date.now() }))
  const q = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: googleRedirectUri(),
    response_type: 'token',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
    include_granted_scopes: 'true',
  })
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${q}`)
}

export type GoogleReturn =
  | { accessToken: string; role: Role; remember: boolean }
  | { error: string }

/**
 * Reads Google's answer from the URL once (then removes it from the address bar and history).
 * Returns null when this page load is not a return from Google.
 */
export function readGoogleReturn(): GoogleReturn | null {
  if (window.location.pathname !== GOOGLE_CALLBACK_PATH) return null
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1))
  window.history.replaceState(null, '', '/login')
  const saved = sessionStorage.getItem(KEY)
  sessionStorage.removeItem(KEY)
  if (!saved) return null

  let s: { state: string; role: Role; remember: boolean; at: number }
  try {
    s = JSON.parse(saved)
  } catch {
    return { error: 'Google sign-in failed. Please try again.' }
  }
  const err = params.get('error')
  if (err) return { error: err === 'access_denied' ? '' : `Google sign-in failed (${err}). Please try again.` }
  if (params.get('state') !== s.state || Date.now() - s.at > 10 * 60_000) {
    return { error: 'Google sign-in expired or did not match. Please try again.' }
  }
  const accessToken = params.get('access_token')
  if (!accessToken) return { error: 'Google did not return a sign-in token. Please try again.' }
  return { accessToken, role: s.role, remember: s.remember }
}
