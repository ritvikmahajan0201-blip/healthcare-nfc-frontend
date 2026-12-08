import { useCallback, useState } from 'react'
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
import { safeRedirect } from '../../lib/roles'
import type { User } from '../../types'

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

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true)
    try {
      // "Remember me" makes the server's HttpOnly session cookie persistent; nothing is stored client-side
      const response = await authApi.login(data.email, data.password, data.role, data.remember === true)
      const result = response.data
      if (!response.success || !result) return
      if ('mfaRequired' in result) setStage({ step: 'mfa', mfaToken: result.mfaToken })
      else if ('mfaSetupRequired' in result) setStage({ step: 'setup', mfaToken: result.mfaToken })
      else finish(result.user, result.token)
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

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500">Or continue with</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => toast('Google login not configured yet', { icon: 'ℹ️' })}
              disabled={isLoading}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Google
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => toast('Apple login not configured yet', { icon: 'ℹ️' })}
              disabled={isLoading}
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.05 20.653c-.932 1.03-2.167 1.825-3.583 2.131-1.61.346-3.42.213-5.266-.527-1.678-.674-3.077-1.733-4.203-3.026C1.5 17.097.725 15.286.725 13.305c0-2.076.858-3.938 2.348-5.321 1.58-1.457 3.527-2.448 5.821-2.917 1.145-.235 2.273-.352 3.378-.352 2.55 0 4.59 1.005 6.121 2.837l-.952 1.168c-1.043-1.075-2.474-1.808-4.18-1.808-2.24 0-3.99 1.406-4.668 3.37-.68 1.977-.41 4.084.778 5.547 1.198 1.457 2.946 2.29 5.082 2.29 1.64 0 3.177-.506 4.457-1.44.982-.717 1.794-1.733 2.432-3.043.48-1.01.68-2.156.68-3.43 0-.873-.08-1.71-.254-2.502-.812 1.293-1.886 2.46-3.22 3.50z" />
              </svg>
              Apple
            </Button>
          </div>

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