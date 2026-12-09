import { useEffect, useState } from 'react'
import { FlaskConical } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Modal } from '../ui/Modal'
import { authApi } from '../../lib/api'
import { GOOGLE_CLIENT_ID, googleSignIn, loadGoogle } from '../../lib/social'
import type { LoginResult } from '../../types'

interface SocialSignInProps {
  role: 'patient' | 'doctor' | 'admin'
  remember: boolean
  disabled?: boolean
  onResult: (result: LoginResult) => void
}

type Mode = 'real' | 'demo' | 'off'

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

/**
 * "Continue with Google". Real when VITE_GOOGLE_CLIENT_ID is configured, a labelled demo
 * stand-in when the API allows it (development only), and hidden otherwise.
 * A first Google sign-in on the Patient tab creates the patient account.
 */
export function SocialSignIn({ role, remember, disabled, onResult }: SocialSignInProps) {
  const [mode, setMode] = useState<Mode>(GOOGLE_CLIENT_ID ? 'real' : 'off')
  const [busy, setBusy] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
  const [demoEmail, setDemoEmail] = useState('')

  // Ask the API whether it accepts Google sign-in
  useEffect(() => {
    authApi.socialConfig().then((res) => {
      const g = res.data?.google
      if (!g) return
      setMode(GOOGLE_CLIENT_ID && g.enabled ? 'real' : g.demo ? 'demo' : 'off')
    }, () => setMode('off'))
  }, [])

  const send = async (body: { accessToken?: string; demoEmail?: string }) => {
    setBusy(true)
    try {
      const res = await authApi.socialLogin({ provider: 'google', role, remember, ...body })
      if (res.data) {
        setDemoOpen(false)
        onResult(res.data)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Sign-in failed', { duration: 6000 })
    } finally {
      setBusy(false)
    }
  }

  // Load Google's script early so the popup can open straight from the click
  useEffect(() => {
    if (mode === 'real') loadGoogle().catch((e: Error) => toast.error(e.message))
  }, [mode])

  const startGoogle = async () => {
    try {
      const accessToken = await googleSignIn()
      await send({ accessToken })
    } catch (e) {
      const msg = (e as Error).message
      if (msg) toast.error(msg, { duration: 6000 }) // empty message: the user closed the popup
    }
  }

  if (mode === 'off') return null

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

      <Button
        type="button"
        variant="secondary"
        className="w-full"
        disabled={disabled || busy}
        loading={busy}
        onClick={() => (mode === 'real' ? startGoogle() : setDemoOpen(true))}
        leftIcon={<GoogleIcon />}
      >
        Continue with Google
      </Button>

      <Modal isOpen={demoOpen} onClose={() => setDemoOpen(false)} title="Demo Google sign-in">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            send({ demoEmail })
          }}
        >
          <p className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
            <FlaskConical className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>
              This is a stand-in for demos: Google is not contacted. Enter an email and you are signed in as if Google
              had confirmed it (a new patient account is created on the Patient tab). Add a client ID to use the real thing.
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
            <Button type="button" variant="secondary" onClick={() => setDemoOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Continue</Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
