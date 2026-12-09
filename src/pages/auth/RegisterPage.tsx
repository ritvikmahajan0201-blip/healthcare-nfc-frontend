import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, ShieldCheck, IdCard, Camera, Mail, Clock } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card } from '../../components/ui/Card'
import { authApi } from '../../lib/api'

const doctorSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(100).refine((v) => !/[<>]/.test(v), 'Name cannot contain < or >'),
  email: z.string().trim().email('Invalid email address'),
  phone: z.string().trim().regex(/^(\+?[0-9\s()-]{7,20})?$/, 'Invalid phone number').optional(),
  // Spaces are dropped (phone keyboards often add them); the rest must be letters, digits, / or -
  licenseNumber: z.string().transform((v) => v.replace(/\s+/g, '').toUpperCase()).pipe(z.string().regex(/^[A-Z0-9/-]{4,20}$/, 'Medical registration number (4-20 letters, digits, / or -)')),
  hospital: z.string().trim().min(2, 'Enter your hospital or clinic').max(100).refine((v) => !/[<>]/.test(v), 'Cannot contain < or >'),
  specialization: z.string().trim().max(100).refine((v) => !/[<>]/.test(v), 'Cannot contain < or >').optional(),
  password: z.string()
    .min(8, 'At least 8 characters')
    .max(128)
    .regex(/[a-z]/, 'Add a lower-case letter')
    .regex(/[A-Z]/, 'Add an upper-case letter')
    .regex(/\d/, 'Add a number'),
  confirmPassword: z.string(),
  terms: z.boolean().refine((v) => v === true, 'You must accept the terms'),
}).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })

type DoctorForm = z.infer<typeof doctorSchema>
type Role = 'patient' | 'doctor'

export function RegisterPage() {
  const [role, setRole] = useState<Role>('patient')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [pending, setPending] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<DoctorForm>({
    resolver: zodResolver(doctorSchema),
    defaultValues: { terms: false },
  })

  const navigate = useNavigate()
  const onSubmit = async (d: DoctorForm) => {
    setIsLoading(true)
    try {
      const res = await authApi.register({
        role: 'doctor',
        name: d.name,
        email: d.email,
        phone: d.phone || undefined,
        password: d.password,
        licenseNumber: d.licenseNumber.toUpperCase(),
        hospital: d.hospital,
        specialization: d.specialization || undefined,
      })
      if (res.data?.pendingVerification) {
        setPending(true)
      } else {
        // Approved straight away (API running with DEMO_AUTO_APPROVE)
        toast.success('Account created. You can sign in now.')
        navigate('/login', { replace: true })
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Registration failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  if (pending) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <Card className="max-w-md w-full p-8 text-center space-y-4">
          <Clock className="mx-auto w-14 h-14 text-medical-600" />
          <h1 className="text-2xl font-display font-bold text-gray-900">Waiting for verification</h1>
          <p className="text-gray-600">
            Your doctor account was created. An administrator will check your medical registration number.
            You can sign in once it is approved, and you will be asked to set up an authenticator app on first sign-in.
          </p>
          <Link to="/login"><Button className="w-full">Go to sign in</Button></Link>
        </Card>
      </div>
    )
  }

  const tab = (r: Role, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={role === r}
      onClick={() => setRole(r)}
      className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
        role === r ? 'bg-medical-50 text-medical-700' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
      }`}
    >
      {label}
    </button>
  )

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
          <p className="mt-2 text-gray-600">Every account is verified before it can see medical records</p>
        </div>

        <Card className="space-y-6">
          <div className="flex gap-2" role="tablist" aria-label="Select role">
            {tab('patient', 'Patient')}
            {tab('doctor', 'Doctor')}
          </div>

          {role === 'patient' ? (
            <div className="space-y-5">
              <p className="text-sm text-gray-600">
                To keep medical records safe, patients verify their identity before the account is opened. It takes about 5 minutes:
              </p>
              <ul className="space-y-3 text-sm text-gray-700">
                <li className="flex items-center gap-3"><Mail className="w-5 h-5 text-medical-600" /> Confirm your email and mobile number</li>
                <li className="flex items-center gap-3"><IdCard className="w-5 h-5 text-medical-600" /> Enter and upload a government ID (Aadhaar, PAN, passport or licence)</li>
                <li className="flex items-center gap-3"><Camera className="w-5 h-5 text-medical-600" /> Take a selfie to match against the ID</li>
                <li className="flex items-center gap-3"><ShieldCheck className="w-5 h-5 text-medical-600" /> An administrator approves your account</li>
              </ul>
              <Link to="/screening" className="block"><Button className="w-full" size="lg">Start verification</Button></Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
              <Input {...register('name')} label="Full name" placeholder="Dr. Asha Rao" error={errors.name?.message} autoComplete="name" disabled={isLoading} />
              <Input {...register('email')} type="email" label="Work email" placeholder="you@hospital.org" error={errors.email?.message} autoComplete="email" disabled={isLoading} />
              <Input {...register('phone')} type="tel" label="Phone (optional)" placeholder="+91 98765 43210" error={errors.phone?.message} autoComplete="tel" disabled={isLoading} />
              <Input {...register('licenseNumber')} label="Medical registration number" placeholder="e.g. MCI-123456" error={errors.licenseNumber?.message} helperText="Checked by an administrator before you can sign in" autoComplete="off" disabled={isLoading} className="uppercase" />
              <Input {...register('hospital')} label="Hospital or clinic" placeholder="City General Hospital" error={errors.hospital?.message} autoComplete="organization" disabled={isLoading} />
              <Input {...register('specialization')} label="Specialisation (optional)" placeholder="Cardiology" error={errors.specialization?.message} disabled={isLoading} />
              <Input
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                label="Password"
                error={errors.password?.message}
                helperText="8+ characters, upper and lower case letters and a number"
                autoComplete="new-password"
                disabled={isLoading}
                rightIcon={
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="text-gray-400 hover:text-gray-600" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                }
              />
              <Input {...register('confirmPassword')} type={showPassword ? 'text' : 'password'} label="Confirm password" error={errors.confirmPassword?.message} autoComplete="new-password" disabled={isLoading} />
              <div className="flex items-start gap-2">
                <input type="checkbox" {...register('terms')} id="terms" className="mt-1 w-4 h-4 rounded border-gray-300 text-medical-600 focus:ring-medical-500" />
                <label htmlFor="terms" className="text-sm text-gray-600">
                  I confirm I am a registered medical practitioner and agree to the Terms of Service and Privacy Policy
                </label>
              </div>
              {errors.terms && <p className="text-sm text-red-600">{errors.terms.message}</p>}
              <Button type="submit" className="w-full" size="lg" loading={isLoading}>Create doctor account</Button>
            </form>
          )}

          <p className="text-center text-sm text-gray-600">
            Already have an account? <Link to="/login" className="font-medium text-medical-600 hover:text-medical-700">Sign in</Link>
          </p>
        </Card>
      </div>
    </div>
  )
}
