import { useEffect, useRef, useState } from 'react'
import { FlaskConical } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Modal } from '../ui/Modal'
import { authApi, type SocialProvider } from '../../lib/api'
import { APPLE_CLIENT_ID, GOOGLE_CLIENT_ID, appleSignIn, renderGoogleButton } from '../../lib/social'
import type { LoginResult } from '../../types'

interface SocialSignInProps {
  role: 'patient' | 'doctor' | 'admin'
  remember: boolean
  disabled?: boolean
  onResult: (result: LoginResult) => void
}

type Mode = 'real' | 'demo' | 'off'
const LABEL: Record<SocialProvider, string> = { google: 'Google', apple: 'Apple' }

function GoogleIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  )
}

function AppleIcon() {
  return (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M16.37 12.73c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.47.83-.72 0-1.82-.81-2.99-.79-1.54.02-2.96.9-3.75 2.27-1.6 2.78-.41 6.89 1.15 9.14.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.39-.92-2.4-3.66zM14.1 5.98c.63-.77 1.06-1.83.94-2.9-.91.04-2.02.61-2.67 1.37-.58.67-1.1 1.76-.96 2.8 1.02.08 2.06-.52 2.69-1.27z" />
    </svg>
  )
}

/**
 * "Continue with Google / Apple". Each provider is real when its client ID is configured,
 * a labelled demo stand-in when the API allows it (development only), and hidden otherwise.
 */
export function SocialSignIn({ role, remember, disabled, onResult }: SocialSignInProps) {
  const [modes, setModes] = useState<Record<SocialProvider, Mode>>({
    google: GOOGLE_CLIENT_ID ? 'real' : 'off',
    apple: APPLE_CLIENT_ID ? 'real' : 'off',
  })
  const [busy, setBusy] = useState<SocialProvider | null>(null)
  const [demo, setDemo] = useState<SocialProvider | null>(null)
  const [demoEmail, setDemoEmail] = useState('')
  const googleRef = useRef<HTMLDivElement>(null)

  // Ask the API which providers it accepts
  useEffect(() => {
    authApi.socialConfig().then((res) => {
      const c = res.data
      if (!c) return
      const pick = (p: SocialProvider): Mode => {
        const configuredHere = p === 'google' ? !!GOOGLE_CLIENT_ID : !!APPLE_CLIENT_ID
        if (configuredHere && c[p].enabled) return 'real'
        return c[p].demo ? 'demo' : 'off'
      }
      setModes({ google: pick('google'), apple: pick('apple') })
    }, () => setModes({ google: 'off', apple: 'off' }))
  }, [])

  const send = async (provider: SocialProvider, body: { idToken?: string; demoEmail?: string }) => {
    setBusy(provider)
    try {
      const res = await authApi.socialLogin({ provider, role, remember, ...body })
      if (res.data) {
        setDemo(null)
        onResult(res.data)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Sign-in failed', { duration: 6000 })
    } finally {
      setBusy(null)
    }
  }

  // The real Google button is Google's own, rendered into this box
  const sendRef = useRef(send)
  sendRef.current = send
  useEffect(() => {
    const el = googleRef.current
    if (modes.google !== 'real' || !el) return
    el.innerHTML = ''
    renderGoogleButton(el, el.offsetWidth, (token) => sendRef.current('google', { idToken: token })).catch((e: Error) => toast.error(e.message))
  }, [modes.google])

  const startApple = async () => {
    try {
      const token = await appleSignIn()
      await send('apple', { idToken: token })
    } catch (e) {
      // Closing Apple's popup is not an error worth showing
      const msg = (e as { error?: string })?.error ?? (e as Error)?.message
      if (msg && msg !== 'popup_closed_by_user') toast.error(msg)
    }
  }

  const providers = (['google', 'apple'] as const).filter((p) => modes[p] !== 'off')
  if (providers.length === 0) return null

  return (
    <>
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-200" />
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="px-4 bg-white text-gray-500">Or continue with</span>
        </div>
      </div>

      <div className={providers.length === 2 ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1'}>
        {providers.map((p) =>
          p === 'google' && modes.google === 'real' ? (
            <div key={p} ref={googleRef} className="min-h-[44px] flex justify-center" aria-label="Continue with Google" />
          ) : (
            <Button
              key={p}
              type="button"
              variant="secondary"
              disabled={disabled || busy !== null}
              loading={busy === p}
              onClick={() => (modes[p] === 'real' ? startApple() : setDemo(p))}
              leftIcon={p === 'google' ? <GoogleIcon /> : <AppleIcon />}
            >
              {LABEL[p]}
            </Button>
          ),
        )}
      </div>

      <Modal isOpen={demo !== null} onClose={() => setDemo(null)} title={`Demo ${demo ? LABEL[demo] : ''} sign-in`}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (demo) send(demo, { demoEmail })
          }}
        >
          <p className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
            <FlaskConical className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>
              This is a stand-in for demos: {demo ? LABEL[demo] : ''} is not contacted. Enter the email of an account you have already
              created and you are signed in as if {demo ? LABEL[demo] : ''} had confirmed it. Add a client ID to use the real thing.
            </span>
          </p>
          <Input
            label="Email on your account"
            type="email"
            autoComplete="email"
            value={demoEmail}
            onChange={(e) => setDemoEmail(e.target.value)}
            placeholder="you@example.com"
            required
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDemo(null)}>Cancel</Button>
            <Button type="submit" loading={busy !== null}>Continue</Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
