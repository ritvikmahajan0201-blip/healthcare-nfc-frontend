import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
  phone: z.string().optional(),
  role: z.enum(['patient', 'doctor']),
  terms: z.boolean().refine((val) => val === true, 'You must accept the terms'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

type RegisterForm = z.infer<typeof registerSchema>

export function RegisterPage() {
  const navigate = useNavigate()
  const { login } = useAuthStore()
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'patient', terms: false },
  })

  const onSubmit = async (data: RegisterForm) => {
    setIsLoading(true)
    try {
      const response = await authApi.register({
        name: data.name,
        email: data.email,
        password: data.password,
        phone: data.phone,
        role: data.role,
      })
      if (response.success && response.data) {
        const { user, token } = response.data
        localStorage.setItem('auth_token', token)
        login(user)
        toast.success('Account created successfully!')
        navigate(data.role === 'doctor' ? '/doctor/dashboard' : '/dashboard', { replace: true })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Registration failed. Please try again.'
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12">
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
          <h1 className="text-3xl font-display font-bold text-gray-900">Create an account</h1>
          <p className="mt-2 text-gray-600">Join HealthNFC to securely manage your healthcare data</p>
        </div>

        <Card className="space-y-6">
          <div className="flex gap-2" role="tablist" aria-label="Select role">
            <button
              type="button"
              role="tab"
              aria-selected={watch('role') === 'patient'}
              aria-controls="patient-panel"
              id="patient-tab-reg"
              onClick={() => setValue('role', 'patient')}
              className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                watch('role') === 'patient'
                  ? 'bg-medical-50 text-medical-700'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              Patient
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={watch('role') === 'doctor'}
              aria-controls="doctor-panel"
              id="doctor-tab-reg"
              onClick={() => setValue('role', 'doctor')}
              className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                watch('role') === 'doctor'
                  ? 'bg-medical-50 text-medical-700'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              Doctor
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <Input
              {...register('name')}
              type="text"
              label="Full Name"
              placeholder="John Doe"
              error={errors.name?.message}
              autoComplete="name"
              disabled={isLoading}
            />

            <Input
              {...register('email')}
              type="email"
              label="Email Address"
              placeholder="you@example.com"
              error={errors.email?.message}
              autoComplete="email"
              disabled={isLoading}
            />

            <Input
              {...register('phone')}
              type="tel"
              label="Phone Number (optional)"
              placeholder="+1 (555) 000-0000"
              error={errors.phone?.message}
              autoComplete="tel"
              disabled={isLoading}
            />

            <div className="relative">
              <Input
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                label="Password"
                placeholder="••••••••"
                error={errors.password?.message}
                autoComplete="new-password"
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

            <div className="relative">
              <Input
                {...register('confirmPassword')}
                type={showPassword ? 'text' : 'password'}
                label="Confirm Password"
                placeholder="••••••••"
                error={errors.confirmPassword?.message}
                autoComplete="new-password"
                disabled={isLoading}
              />
            </div>

            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                {...register('terms')}
                id="terms"
                className="mt-1 w-4 h-4 rounded border-gray-300 text-medical-600 focus:ring-medical-500"
              />
              <label htmlFor="terms" className="text-sm text-gray-600">
                I agree to the{' '}
                <Link to="/terms" className="text-medical-600 hover:underline">Terms of Service</Link>{' '}
                and{' '}
                <Link to="/privacy" className="text-medical-600 hover:underline">Privacy Policy</Link>
              </label>
            </div>

            {errors.terms && (
              <p className="text-sm text-red-600" role="alert">{errors.terms.message}</p>
            )}

            <Button type="submit" className="w-full" size="lg" loading={isLoading}>
              Create Account
            </Button>
          </form>

          <p className="text-center text-sm text-gray-600">
            Already have an account?{' '}
            <Link to="/login" className="text-medical-600 hover:text-medical-700 font-medium">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  )
}