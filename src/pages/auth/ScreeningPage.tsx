import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { User, IdCard, Camera, ClipboardCheck, CheckCircle, FileText, RefreshCw, ShieldCheck, Eye, EyeOff } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { VerifiedField } from '../../components/auth/VerifiedField'
import { SelfieCapture } from '../../components/auth/SelfieCapture'
import { authScreeningApi } from '../../lib/api'
import { ID_TYPES, normalizeId, validateId } from '../../lib/idValidation'
import { cn, formatFileSize } from '../../lib/utils'
import type { GovernmentIdType } from '../../types'

type Step = 'account' | 'identity' | 'selfie' | 'review' | 'done'

const STEPS: { id: Exclude<Step, 'done'>; title: string; icon: typeof User }[] = [
  { id: 'account', title: 'Account', icon: User },
  { id: 'identity', title: 'ID', icon: IdCard },
  { id: 'selfie', title: 'Selfie', icon: Camera },
  { id: 'review', title: 'Submit', icon: ClipboardCheck },
]

const MAX_MB = 10

function passwordError(p: string): string | null {
  if (p.length < 10) return 'At least 10 characters'
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/\d/.test(p)) return 'Use upper and lower case letters and a number'
  return null
}

function ageFrom(dob: string): number {
  const d = new Date(dob)
  return Number.isNaN(d.getTime()) ? -1 : (Date.now() - d.getTime()) / (365.25 * 24 * 3600e3)
}

export function ScreeningPage() {
  const [step, setStep] = useState<Step>('account')
  const [approved, setApproved] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // account
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [emailProof, setEmailProof] = useState<string | null>(null)
  const [phone, setPhone] = useState('')
  const [phoneProof, setPhoneProof] = useState<string | null>(null)
  const [dob, setDob] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // identity
  const [idType, setIdType] = useState<GovernmentIdType>('aadhaar')
  const [idNumber, setIdNumber] = useState('')
  const [idFile, setIdFile] = useState<File | null>(null)
  const idFileRef = useRef<HTMLInputElement>(null)

  // selfie
  const [selfie, setSelfie] = useState<File | null>(null)

  // review
  const [captcha, setCaptcha] = useState<{ id: string; challenge: string } | null>(null)
  const [captchaAnswer, setCaptchaAnswer] = useState('')
  const [consent, setConsent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const loadCaptcha = async () => {
    try {
      const res = await authScreeningApi.getCaptcha()
      if (res.data) setCaptcha({ id: res.data.id, challenge: res.data.challenge })
      setCaptchaAnswer('')
    } catch {
      toast.error('Could not load the check. Try again.')
    }
  }

  useEffect(() => {
    if (step === 'review' && !captcha) loadCaptcha()
  }, [step, captcha])

  const idType_ = ID_TYPES.find((t) => t.value === idType)!
  const idError = idNumber ? validateId(idType, idNumber) : null

  const validate = (s: Step): boolean => {
    const e: Record<string, string> = {}
    if (s === 'account') {
      if (name.trim().length < 2) e.name = 'Enter your full name as on your ID'
      else if (/[<>]/.test(name)) e.name = 'Name cannot contain < or >'
      if (!emailProof) e.email = 'Verify your email with the code we send'
      if (!phoneProof) e.phone = 'Verify your phone with the code we send'
      const age = ageFrom(dob)
      if (age < 0) e.dob = 'Enter your date of birth'
      else if (age < 18) e.dob = 'You must be 18 or older to register yourself'
      const pe = passwordError(password)
      if (pe) e.password = pe
    }
    if (s === 'identity') {
      const ve = validateId(idType, idNumber)
      if (ve) e.idNumber = ve
      if (!idFile) e.idFile = 'Upload a photo or PDF of your ID'
    }
    if (s === 'selfie' && !selfie) e.selfie = 'Take a selfie with your camera'
    if (s === 'review') {
      if (!captchaAnswer.trim()) e.captcha = 'Answer the question'
      if (!consent) e.consent = 'Please confirm'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const order: Step[] = ['account', 'identity', 'selfie', 'review']
  const next = () => {
    if (!validate(step)) return
    setStep(order[order.indexOf(step) + 1])
  }
  const back = () => setStep(order[Math.max(0, order.indexOf(step) - 1)])

  const pickIdFile = (f: File | undefined) => {
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024) return setErrors((e) => ({ ...e, idFile: `Larger than ${MAX_MB} MB` }))
    if (!/\.(pdf|png|jpe?g)$/i.test(f.name)) return setErrors((e) => ({ ...e, idFile: 'Use a PDF, PNG or JPEG' }))
    setErrors((e) => ({ ...e, idFile: '' }))
    setIdFile(f)
  }

  const submit = async () => {
    if (!validate('review') || !captcha || !idFile || !selfie || !emailProof || !phoneProof) return
    const form = new FormData()
    form.append('name', name.trim())
    form.append('email', email.trim())
    form.append('phone', phone.trim())
    form.append('password', password)
    form.append('dateOfBirth', dob)
    form.append('idType', idType)
    form.append('idNumber', normalizeId(idType, idNumber))
    form.append('emailVerificationId', emailProof)
    form.append('phoneVerificationId', phoneProof)
    form.append('captchaId', captcha.id)
    form.append('captchaAnswer', captchaAnswer.trim())
    form.append('idDocument', idFile)
    form.append('selfie', selfie)

    setSubmitting(true)
    try {
      const res = await authScreeningApi.submitScreening(form)
      setApproved(res.data?.status === 'approved')
      setPassword('')
      setStep('done')
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Submission failed'
      toast.error(msg)
      // Captcha is single-use: always fetch a new one after a failed attempt
      setCaptcha(null)
      if (/verify your email/i.test(msg)) { setEmailProof(null); setStep('account') }
      if (/verify your phone/i.test(msg)) { setPhoneProof(null); setStep('account') }
      // Send the user back to the step that needs fixing instead of leaving them on review
      else if (/email already registered/i.test(msg)) { setErrors({ email: 'This email already has an account. Sign in instead.' }); setStep('account') }
      else if (/selfie/i.test(msg)) { setSelfie(null); setErrors({ selfie: msg }); setStep('selfie') }
      else if (/(?:^|[^a-z])ID(?:[^a-z]|$)|aadhaar|PAN|passport|licen[cs]e/i.test(msg)) { setErrors({ idNumber: msg }); setStep('identity') }
    } finally {
      setSubmitting(false)
    }
  }

  if (step === 'done') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <Card className="max-w-md w-full p-8 text-center space-y-4">
          <CheckCircle className="mx-auto w-14 h-14 text-green-600" />
          <h1 className="text-2xl font-display font-bold text-gray-900">{approved ? 'Account approved' : 'Application submitted'}</h1>
          <p className="text-gray-600">
            {approved
              ? 'Your account is ready. You can sign in now.'
              : "Your email and phone are verified. An administrator will now check your ID document against your selfie. You can sign in once you're approved."}
          </p>
          <Link to="/login"><Button className="w-full">Go to sign in</Button></Link>
        </Card>
      </div>
    )
  }

  const current = order.indexOf(step)

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-xl mx-auto space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-display font-bold text-gray-900">Register as a patient</h1>
          <p className="mt-2 text-gray-600">We verify every patient so medical records can't be opened under a fake identity.</p>
        </div>

        <ol className="flex items-center justify-between" aria-label="Progress">
          {STEPS.map((s, i) => (
            <li key={s.id} className="flex-1 flex flex-col items-center gap-1">
              <span
                className={cn(
                  'w-10 h-10 rounded-full flex items-center justify-center',
                  i < current ? 'bg-green-100 text-green-700' : i === current ? 'bg-medical-600 text-white' : 'bg-gray-200 text-gray-500'
                )}
                aria-current={i === current ? 'step' : undefined}
              >
                {i < current ? <CheckCircle className="w-5 h-5" /> : <s.icon className="w-5 h-5" />}
              </span>
              <span className={cn('text-xs', i === current ? 'text-gray-900 font-medium' : 'text-gray-500')}>{s.title}</span>
            </li>
          ))}
        </ol>

        <Card className="p-6 space-y-5">
          {step === 'account' && (
            <>
              <Input label="Full name (as on your ID)" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="name" />
              <VerifiedField channel="email" label="Email" placeholder="you@example.com" value={email} onChange={setEmail} verified={!!emailProof} onVerified={setEmailProof} error={errors.email} />
              <VerifiedField channel="phone" label="Mobile number" placeholder="+91 98765 43210" value={phone} onChange={setPhone} verified={!!phoneProof} onVerified={setPhoneProof} error={errors.phone} />
              <Input label="Date of birth" type="date" value={dob} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDob(e.target.value)} error={errors.dob} autoComplete="bday" />
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                maxLength={128}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
                helperText="10+ characters, with upper and lower case letters and a number"
                autoComplete="new-password"
                rightIcon={
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="text-gray-400 hover:text-gray-600" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                }
              />
            </>
          )}

          {step === 'identity' && (
            <>
              <div>
                <label htmlFor="id-type" className="label">ID type</label>
                <select id="id-type" className="w-full rounded-lg border border-gray-300 px-3 py-2" value={idType} onChange={(e) => { setIdType(e.target.value as GovernmentIdType); setIdNumber('') }}>
                  {ID_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <Input
                label={`${idType_.label} number`}
                placeholder={idType_.placeholder}
                value={idNumber}
                maxLength={20}
                onChange={(e) => setIdNumber(e.target.value)}
                error={errors.idNumber || idError || undefined}
                helperText={!idError && idNumber ? 'Format looks valid' : idType_.hint}
                className="font-mono"
                autoComplete="off"
              />
              <div>
                <span className="label">Photo or scan of the ID</span>
                <input ref={idFileRef} type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" className="sr-only" aria-label="Upload ID document" onChange={(e) => pickIdFile(e.target.files?.[0])} />
                {idFile ? (
                  <div className="flex items-center gap-3 p-3 rounded-lg border border-gray-200">
                    <FileText className="w-7 h-7 text-medical-600" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">{idFile.name}</p>
                      <p className="text-xs text-gray-500">{formatFileSize(idFile.size)}</p>
                    </div>
                    <Button type="button" size="sm" variant="secondary" onClick={() => idFileRef.current?.click()}>Change</Button>
                  </div>
                ) : (
                  <Button type="button" variant="secondary" className="w-full" onClick={() => idFileRef.current?.click()} leftIcon={<IdCard className="w-4 h-4" />}>
                    Choose file
                  </Button>
                )}
                {errors.idFile && <p className="mt-1 text-sm text-red-600">{errors.idFile}</p>}
                <p className="mt-1 text-xs text-gray-500">The photo side must be clearly readable. Stored encrypted; only verification staff can open it.</p>
              </div>
            </>
          )}

          {step === 'selfie' && (
            <>
              <p className="text-sm text-gray-600">An administrator compares this photo with the one on your ID.</p>
              <SelfieCapture value={selfie} onChange={setSelfie} error={errors.selfie} />
            </>
          )}

          {step === 'review' && (
            <>
              <dl className="grid grid-cols-3 gap-y-2 text-sm">
                <dt className="text-gray-500">Name</dt><dd className="col-span-2 text-gray-900">{name}</dd>
                <dt className="text-gray-500">Email</dt><dd className="col-span-2 text-gray-900 break-all">{email} <span className="text-green-700">✓</span></dd>
                <dt className="text-gray-500">Phone</dt><dd className="col-span-2 text-gray-900">{phone} <span className="text-green-700">✓</span></dd>
                <dt className="text-gray-500">ID</dt><dd className="col-span-2 text-gray-900">{idType_.label} ending {normalizeId(idType, idNumber).slice(-4)}</dd>
                <dt className="text-gray-500">Documents</dt><dd className="col-span-2 text-gray-900">ID file and selfie attached</dd>
              </dl>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label={captcha ? `Quick check: ${captcha.challenge}` : 'Loading check...'}
                    value={captchaAnswer}
                    inputMode="numeric"
                    onChange={(e) => setCaptchaAnswer(e.target.value.replace(/\D/g, '').slice(0, 3))}
                    error={errors.captcha}
                  />
                </div>
                <Button type="button" variant="ghost" onClick={loadCaptcha} aria-label="New question" className="mb-[2px]"><RefreshCw className="w-4 h-4" /></Button>
              </div>
              <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 w-4 h-4 rounded border-gray-300 text-medical-600" />
                <span>I confirm these details are mine and true, and I agree to their use for identity verification.</span>
              </label>
              {errors.consent && <p className="text-sm text-red-600">{errors.consent}</p>}
              <div className="flex items-start gap-2 p-3 rounded-lg bg-gray-50 text-xs text-gray-600">
                <ShieldCheck className="w-4 h-4 mt-0.5 text-medical-600 flex-shrink-0" />
                Your full ID number is never shown to staff (only the last 4 digits), and the same ID cannot be registered twice.
              </div>
            </>
          )}

          <div className="flex justify-between pt-2">
            {step === 'account' ? (
              <Link to="/login" className="text-sm text-gray-500 hover:text-gray-700 self-center">Already registered? Sign in</Link>
            ) : (
              <Button type="button" variant="secondary" onClick={back} disabled={submitting}>Back</Button>
            )}
            {step === 'review' ? (
              <Button type="button" onClick={submit} loading={submitting}>Submit for verification</Button>
            ) : (
              <Button type="button" onClick={next}>Continue</Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
