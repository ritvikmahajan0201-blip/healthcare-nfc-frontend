import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card } from '../../components/ui/Card'
import { authApi } from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'
import { MfaChallenge } from '../../components/auth/MfaChallenge'
import { MfaSetup } from '../../components/auth/MfaSetup'
import { SocialSignIn } from '../../components/auth/SocialSignIn'
import { readGoogleReturn } from '../../lib/social'
import { safeRedirect } from '../../lib/roles'
import type { LoginResult, User } from '../../types'

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['patient', 'doctor', 'admin']),
  remember: z.boolean().optional(),
})

type LoginForm = z.infer<typeof loginSchema>

const ROLE_TABS: { value: LoginForm['role']; label: string }[] = [
  { value: 'patient', label: 'Patient' },
  { value: 'doctor', label: 'Doctor' },
  { value: 'admin', label: 'Admin' },
]

type Stage =
  | { step: 'credentials' }
  | { step: 'mfa'; mfaToken: string }
  | { step: 'setup'; mfaToken: string }

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuthStore()
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const [stage, setStage] = useState<Stage>({ step: 'credentials' })
  const from = (location.state as { from?: Location })?.from?.pathname

  const finish = useCallback((user: User, token: string) => {
    login(user, token)
    toast.success(`Welcome back, ${user.name.split(' ')[0]}!`)
    navigate(safeRedirect(user.role, from), { replace: true })
  }, [login, navigate, from])

  // Stable reference: MfaSetup re-runs enrolment if this changes
  const backToCredentials = useCallback(() => setStage({ step: 'credentials' }), [])

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { role: 'patient', remember: false },
  })

  // Password and Google sign-in end the same way: a session, or the authenticator step
  const handleResult = useCallback((result: LoginResult) => {
    if ('mfaRequired' in result) setStage({ step: 'mfa', mfaToken: result.mfaToken })
    else if ('mfaSetupRequired' in result) setStage({ step: 'setup', mfaToken: result.mfaToken })
    else finish(result.user, result.token)
  }, [finish])

  // Back from Google's sign-in page: finish signing in (once, even under React StrictMode)
  const googleChecked = useRef(false)
  useEffect(() => {
    if (googleChecked.current) return
    googleChecked.current = true
    const back = readGoogleReturn()
    if (!back) return
    if ('error' in back) {
      if (back.error) toast.error(back.error, { duration: 6000 })
      return
    }
    setValue('role', back.role)
    setIsLoading(true)
    authApi
      .socialLogin({ provider: 'google', role: back.role, remember: back.remember, accessToken: back.accessToken })
      .then((res) => res.data && handleResult(res.data))
      .catch((e: Error) => toast.error(e.message || 'Google sign-in failed', { duration: 6000 }))
      .finally(() => setIsLoading(false))
  }, [handleResult, setValue])

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true)
    try {
      // "Remember me" makes the server's HttpOnly session cookie persistent; nothing is stored client-side
      const response = await authApi.login(data.email, data.password, data.role, data.remember === true)
      if (response.success && response.data) handleResult(response.data)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Login failed. Please try again.'
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  const verifyMfa = async (code: string) => {
    if (stage.step !== 'mfa') return
    setIsLoading(true)
    try {
      const res = await authApi.mfaVerify(stage.mfaToken, code)
      if (res.data) finish(res.data.user, res.data.token)
    } catch (error) {
      const err = error as Error & { status?: number }
      toast.error(err.message || 'Verification failed')
      // Pending login burned or expired: must re-enter password
      if (err.status === 401) setStage({ step: 'credentials' })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-6" aria-label="HealthNFC Home">
            <div className="w-12 h-12 rounded-xl bg-medical-600 flex items-center justify-center">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
            </div>
            <span className="font-display font-bold text-2xl text-gray-900">HealthNFC</span>
          </Link>
          <h1 className="text-3xl font-display font-bold text-gray-900">Welcome back</h1>
          <p className="mt-2 text-gray-600">Sign in to access your healthcare data</p>
        </div>

        {stage.step === 'mfa' && (
          <Card className="space-y-6">
            <MfaChallenge onSubmit={verifyMfa} onCancel={backToCredentials} loading={isLoading} />
          </Card>
        )}

        {stage.step === 'setup' && (
          <Card className="space-y-6">
            <MfaSetup
              mfaToken={stage.mfaToken}
              onCancel={backToCredentials}
              onComplete={({ user, token }) => {
                if (token) finish(user, token)
              }}
            />
          </Card>
        )}

        {stage.step === 'credentials' && (
        <Card className="space-y-6">
          <div className="flex gap-2" role="tablist" aria-label="Select role">
            {ROLE_TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={watch('role') === t.value}
                id={`${t.value}-tab`}
                onClick={() => setValue('role', t.value)}
                className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                  watch('role') === t.value
                    ? 'bg-medical-50 text-medical-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <Input
              {...register('email')}
              type="email"
              label="Email Address"
              placeholder="you@example.com"
              error={errors.email?.message}
              autoComplete="email"
              disabled={isLoading}
            />

            <div className="relative">
              <Input
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                label="Password"
                placeholder="••••••••"
                error={errors.password?.message}
                autoComplete="current-password"
                disabled={isLoading}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-gray-400 hover:text-gray-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('remember')}
                  className="w-4 h-4 rounded border-gray-300 text-medical-600 focus:ring-medical-500"
                />
                <span className="text-sm text-gray-600">Remember me</span>
              </label>
              <Link to="/forgot-password" className="text-sm text-medical-600 hover:text-medical-700">
                Forgot password?
              </Link>
            </div>

            <Button type="submit" className="w-full" size="lg" loading={isLoading}>
              Sign In
            </Button>
          </form>

          <SocialSignIn role={watch('role')} remember={watch('remember') === true} disabled={isLoading} onResult={handleResult} />

          <p className="text-center text-sm text-gray-600">
            Don't have an account?{' '}
            <Link to="/register" className="text-medical-600 hover:text-medical-700 font-medium">
              Sign up
            </Link>
          </p>
        </Card>
        )}

        <p className="mt-6 text-center text-xs text-gray-500">
          By signing in, you agree to our{' '}
          <Link to="/terms" className="text-medical-600 hover:underline">Terms of Service</Link>{' '}
          and{' '}
          <Link to="/privacy" className="text-medical-600 hover:underline">Privacy Policy</Link>
        </p>
      </div>
    </div>
  )
}