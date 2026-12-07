import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Shield,
  UserCheck,
  FileText,
  Camera,
  Mail,
  Phone,
  Lock,
  AlertCircle,
  CheckCircle,
  XCircle,
  Loader2,
  RefreshCw,
  Eye,
  EyeOff,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Badge } from '../../components/ui/Badge'
import { Tabs, TabList, TabTrigger, TabPanels, TabPanel } from '../../components/ui/Tabs'
import { Modal } from '../../components/ui/Modal'
import { useAuthStore } from '../../stores/authStore'
import { authScreeningApi } from '../../lib/api'
import { cn } from '../../lib/utils'
import toast from 'react-hot-toast'

type ScreeningStep = 'captcha' | 'personal' | 'documents' | 'selfie' | 'review' | 'complete'

interface ScreeningData {
  name: string
  email: string
  password: string
  confirmPassword: string
  phone: string
  dateOfBirth: string
  governmentId: {
    type: 'aadhaar' | 'passport' | 'drivers_license' | 'national_id'
    number: string
    documentUrl: string
  }
  selfieUrl: string
  captchaId: string
  captchaAnswer: string
}

const ID_TYPES = [
  { value: 'aadhaar', label: 'Aadhaar Card' },
  { value: 'passport', label: 'Passport' },
  { value: 'drivers_license', label: "Driver's License" },
  { value: 'national_id', label: 'National ID' },
]

const STEPS: { id: ScreeningStep; title: string; icon: React.ComponentType<{ className?: string }>; description: string }[] = [
  { id: 'captcha', title: 'Verification', icon: Shield, description: 'Complete CAPTCHA to prove you are human' },
  { id: 'personal', title: 'Personal Info', icon: UserCheck, description: 'Enter your personal details' },
  { id: 'documents', title: 'ID Document', icon: FileText, description: 'Upload government-issued ID' },
  { id: 'selfie', title: 'Selfie', icon: Camera, description: 'Take a selfie for liveness check' },
  { id: 'review', title: 'Review', icon: CheckCircle, description: 'Review and submit your application' },
  { id: 'complete', title: 'Complete', icon: Shield, description: 'Application submitted successfully' },
]

export function ScreeningPage() {
  const navigate = useNavigate()
  const { setUser, setToken, setRefreshToken } = useAuthStore()

  const [currentStep, setCurrentStep] = useState<ScreeningStep>('captcha')
  const [stepIndex, setStepIndex] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [captcha, setCaptcha] = useState<{ id: string; challenge: string; expiresAt: string } | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [idDocumentPreview, setIdDocumentPreview] = useState<string | null>(null)
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  const screeningData: ScreeningData = {
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    dateOfBirth: '',
    governmentId: { type: 'aadhaar', number: '', documentUrl: '' },
    selfieUrl: '',
    captchaId: '',
    captchaAnswer: '',
  }

  // Load CAPTCHA on mount
  useEffect(() => {
    loadCaptcha()
  }, [])

  const loadCaptcha = async () => {
    try {
      const response = await authScreeningApi.getCaptcha()
      if (response.success && response.data) {
        setCaptcha({ id: response.data.id, challenge: response.data.challenge, expiresAt: response.data.expiresAt })
        screeningData.captchaId = response.data.id
      }
    } catch (error) {
      toast.error('Failed to load CAPTCHA')
    }
  }

  const validateStep = (step: ScreeningStep): boolean => {
    const newErrors: Record<string, string> = {}

    switch (step) {
      case 'captcha':
        if (!screeningData.captchaAnswer) {
          newErrors.captchaAnswer = 'Please enter the CAPTCHA answer'
        }
        break
      case 'personal':
        if (!screeningData.name.trim()) newErrors.name = 'Full name is required'
        if (!screeningData.email.trim()) newErrors.email = 'Email is required'
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(screeningData.email)) newErrors.email = 'Invalid email format'
        if (!screeningData.password) newErrors.password = 'Password is required'
        else if (screeningData.password.length < 8) newErrors.password = 'Password must be at least 8 characters'
        if (screeningData.password !== screeningData.confirmPassword) newErrors.confirmPassword = 'Passwords do not match'
        if (!screeningData.phone.trim()) newErrors.phone = 'Phone number is required'
        else if (!/^\+?[1-9]\d{9,14}$/.test(screeningData.phone)) newErrors.phone = 'Invalid phone format (include country code)'
        if (!screeningData.dateOfBirth) newErrors.dateOfBirth = 'Date of birth is required'
        else {
          const dob = new Date(screeningData.dateOfBirth)
          const today = new Date()
          const age = today.getFullYear() - dob.getFullYear()
          if (age < 18) newErrors.dateOfBirth = 'Must be at least 18 years old'
        }
        break
      case 'documents':
        if (!screeningData.governmentId.number.trim()) newErrors.govIdNumber = 'ID number is required'
        if (!idDocumentPreview) newErrors.govIdDocument = 'Please upload your ID document'
        break
      case 'selfie':
        if (!selfiePreview) newErrors.selfie = 'Please take a selfie for liveness verification'
        break
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleNext = () => {
    if (validateStep(currentStep)) {
      if (stepIndex < STEPS.length - 1) {
        setStepIndex(stepIndex + 1)
        setCurrentStep(STEPS[stepIndex + 1].id)
      }
    }
  }

  const handleBack = () => {
    if (stepIndex > 0) {
      setStepIndex(stepIndex - 1)
      setCurrentStep(STEPS[stepIndex - 1].id)
    }
  }

  const handleSubmit = async () => {
    if (!validateStep('review')) return

    setIsLoading(true)
    try {
      // Convert base64 images to mock URLs (in real app, upload to storage)
      const documentUrl = idDocumentPreview || 'mock://id-document'
      const selfieUrl = selfiePreview || 'mock://selfie'

      const response = await authScreeningApi.submitScreening({
        name: screeningData.name,
        email: screeningData.email,
        password: screeningData.password,
        phone: screeningData.phone,
        dateOfBirth: screeningData.dateOfBirth,
        governmentId: {
          type: screeningData.governmentId.type,
          number: screeningData.governmentId.number,
          documentUrl,
        },
        selfieUrl,
        captchaId: screeningData.captchaId,
        captchaAnswer: screeningData.captchaAnswer,
      })

      if (response.success && response.data) {
        setCurrentStep('complete')

        if (response.data.status === 'approved') {
          // Auto-login if approved
          // In real app, would need to call login API
          toast.success('Registration approved! Redirecting to login...')
          setTimeout(() => navigate('/login'), 2000)
        } else {
          toast.success(response.data.message || 'Application submitted for review')
        }
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } } }
      toast.error(err.response?.data?.error || 'Submission failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'document' | 'selfie') => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be less than 10MB')
      return
    }
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      toast.error('Please upload an image or PDF')
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const result = event.target?.result as string
      if (type === 'document') {
        setIdDocumentPreview(result)
        screeningData.governmentId.documentUrl = result
      } else {
        setSelfiePreview(result)
        screeningData.selfieUrl = result
      }
    }
    reader.readAsDataURL(file)
  }

  const handleCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileUpload(e, 'selfie')
  }

  const renderStepContent = () => {
    switch (currentStep) {
      case 'captcha':
        return (
          <div className="space-y-6 text-center">
            <div className="mx-auto w-20 h-20 rounded-2xl bg-medical-100 flex items-center justify-center">
              <Shield className="w-10 h-10 text-medical-600" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900">Human Verification</h3>
            <p className="text-gray-600">Please solve the CAPTCHA to continue</p>

            {captcha && (
              <Card className="p-6 bg-medical-50 border-medical-200">
                <div className="text-4xl font-mono font-bold text-medical-700 letter-spacing-wider mb-4">
                  {captcha.challenge}
                </div>
                <Input
                  placeholder="Enter answer"
                  value={screeningData.captchaAnswer}
                  onChange={(e) => { screeningData.captchaAnswer = e.target.value; setErrors({}) }}
                  error={errors.captchaAnswer}
                  autoComplete="off"
                  className="max-w-xs mx-auto text-center text-2xl font-mono tracking-widest"
                />
                <p className="text-xs text-gray-500 mt-2">Answer the math question above</p>
              </Card>
            )}

            <Button onClick={handleNext} disabled={isLoading} className="w-full md:w-auto">
              Continue
            </Button>
          </div>
        )

      case 'personal':
        return (
          <div className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                placeholder="John Doe"
                value={screeningData.name}
                onChange={(e) => { screeningData.name = e.target.value; setErrors({}) }}
                error={errors.name}
                autoComplete="name"
              />
              <Input
                label="Email"
                type="email"
                placeholder="john@example.com"
                value={screeningData.email}
                onChange={(e) => { screeningData.email = e.target.value; setErrors({}) }}
                error={errors.email}
                autoComplete="email"
              />
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <Input
                label="Phone Number"
                placeholder="+1 555 123 4567"
                value={screeningData.phone}
                onChange={(e) => { screeningData.phone = e.target.value; setErrors({}) }}
                error={errors.phone}
                autoComplete="tel"
                leftIcon={<Phone className="w-4 h-4" />}
              />
              <Input
                label="Date of Birth"
                type="date"
                value={screeningData.dateOfBirth}
                onChange={(e) => { screeningData.dateOfBirth = e.target.value; setErrors({}) }}
                error={errors.dateOfBirth}
                max={new Date().toISOString().split('T')[0]}
              />
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={screeningData.password}
                onChange={(e) => { screeningData.password = e.target.value; setErrors({}) }}
                error={errors.password}
                autoComplete="new-password"
                rightIcon={
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="text-gray-400 hover:text-gray-600">
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                }
              />
              <Input
                label="Confirm Password"
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={screeningData.confirmPassword}
                onChange={(e) => { screeningData.confirmPassword = e.target.value; setErrors({}) }}
                error={errors.confirmPassword}
                autoComplete="new-password"
                rightIcon={
                  <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="text-gray-400 hover:text-gray-600">
                    {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                }
              />
            </div>
            <div className="flex justify-end">
              <Button onClick={handleNext} disabled={isLoading}>
                Continue
              </Button>
            </div>
          </div>
        )

      case 'documents':
        return (
          <div className="space-y-6">
            <div className="text-center">
              <FileText className="mx-auto w-12 h-12 text-medical-600 mb-3" />
              <h3 className="text-lg font-semibold text-gray-900">Government ID Document</h3>
              <p className="text-gray-600">Upload a clear photo/scan of your government-issued ID</p>
            </div>

            <div className="space-y-4">
              <select
                value={screeningData.governmentId.type}
                onChange={(e) => { screeningData.governmentId.type = e.target.value as ScreeningData['governmentId']['type']; }}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              >
                {ID_TYPES.map(type => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>

              <Input
                label="ID Number"
                placeholder="Enter ID number"
                value={screeningData.governmentId.number}
                onChange={(e) => { screeningData.governmentId.number = e.target.value; setErrors({}) }}
                error={errors.govIdNumber}
              />

              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-primary-400 transition-colors">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => handleFileUpload(e, 'document')}
                  className="hidden"
                  id="id-document-upload"
                />
                {idDocumentPreview ? (
                  <div className="space-y-2">
                    {idDocumentPreview.startsWith('data:image') ? (
                      <img src={idDocumentPreview} alt="ID Document" className="max-h-48 mx-auto rounded-lg border" />
                    ) : (
                      <div className="flex items-center justify-center gap-2 text-gray-600">
                        <FileText className="w-8 h-8" />
                        <span>PDF Document Uploaded</span>
                      </div>
                    )}
                    <Button variant="secondary" size="sm" onClick={() => { setIdDocumentPreview(null); fileInputRef.current!.value = '' }}>
                      Remove
                    </Button>
                  </div>
                ) : (
                  <>
                    <FileText className="mx-auto w-10 h-10 text-gray-400 mb-2" />
                    <p className="text-gray-600">Click or drag to upload ID document</p>
                    <p className="text-sm text-gray-400">JPG, PNG, or PDF • Max 10MB</p>
                    <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
                      Choose File
                    </Button>
                  </>
                )}
              </div>
              {errors.govIdDocument && <p className="text-sm text-red-600">{errors.govIdDocument}</p>}
            </div>

            <div className="flex justify-between">
              <Button variant="secondary" onClick={handleBack}>Back</Button>
              <Button onClick={handleNext} disabled={isLoading}>Continue</Button>
            </div>
          </div>
        )

      case 'selfie':
        return (
          <div className="space-y-6">
            <div className="text-center">
              <Camera className="mx-auto w-12 h-12 text-medical-600 mb-3" />
              <h3 className="text-lg font-semibold text-gray-900">Liveness Verification</h3>
              <p className="text-gray-600">Take a clear selfie for facial verification</p>
            </div>

            <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-primary-400 transition-colors">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleCameraCapture}
                className="hidden"
                id="selfie-upload"
              />
              {selfiePreview ? (
                <div className="space-y-2">
                  <img src={selfiePreview} alt="Selfie" className="max-h-64 mx-auto rounded-lg border" />
                  <Button variant="secondary" size="sm" onClick={() => { setSelfiePreview(null); cameraInputRef.current!.value = '' }}>
                    Retake
                  </Button>
                </div>
              ) : (
                <>
                  <Camera className="mx-auto w-10 h-10 text-gray-400 mb-2" />
                  <p className="text-gray-600">Click to take a selfie</p>
                  <p className="text-sm text-gray-400">JPG or PNG • Max 10MB</p>
                  <Button variant="secondary" onClick={() => cameraInputRef.current?.click()}>
                    Take Photo
                  </Button>
                </>
              )}
            </div>
            {errors.selfie && <p className="text-sm text-red-600 text-center">{errors.selfie}</p>}

            <div className="flex justify-between">
              <Button variant="secondary" onClick={handleBack}>Back</Button>
              <Button onClick={handleNext} disabled={isLoading}>Continue</Button>
            </div>
          </div>
        )

      case 'review':
        return (
          <div className="space-y-6">
            <div className="text-center">
              <CheckCircle className="mx-auto w-12 h-12 text-green-600 mb-3" />
              <h3 className="text-lg font-semibold text-gray-900">Review Your Application</h3>
              <p className="text-gray-600">Please verify all information before submitting</p>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Personal Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <ReviewItem label="Full Name" value={screeningData.name} />
                <ReviewItem label="Email" value={screeningData.email} />
                <ReviewItem label="Phone" value={screeningData.phone} />
                <ReviewItem label="Date of Birth" value={new Date(screeningData.dateOfBirth).toLocaleDateString()} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>ID Document</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <ReviewItem label="ID Type" value={ID_TYPES.find(t => t.value === screeningData.governmentId.type)?.label || ''} />
                <ReviewItem label="ID Number" value={screeningData.governmentId.number.replace(/\d(?=\d{4})/g, '*')} />
                {idDocumentPreview && (
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-500 w-24">Document:</span>
                    {idDocumentPreview.startsWith('data:image') ? (
                      <img src={idDocumentPreview} alt="ID" className="w-20 h-14 object-cover rounded border" />
                    ) : (
                      <span className="text-sm text-gray-600">PDF Document</span>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Selfie Verification</CardTitle>
              </CardHeader>
              <CardContent>
                {selfiePreview && (
                  <img src={selfiePreview} alt="Selfie" className="w-24 h-24 object-cover rounded-lg border mx-auto" />
                )}
              </CardContent>
            </Card>

            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-amber-900">Important</p>
                  <p className="text-sm text-amber-700 mt-1">
                    Your application will be reviewed by our team. If approved, you'll receive an email with login credentials.
                    If additional information is needed, we'll contact you.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="secondary" onClick={handleBack}>Back</Button>
              <Button onClick={handleSubmit} disabled={isLoading} loading={isLoading}>
                Submit Application
              </Button>
            </div>
          </div>
        )

      case 'complete':
        return (
          <div className="text-center space-y-6">
            <div className="mx-auto w-20 h-20 rounded-full bg-green-100 flex items-center justify-center">
              <CheckCircle className="w-10 h-10 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900">Application Submitted!</h3>
            <p className="text-gray-600 max-w-md mx-auto">
              Your registration has been submitted for review. Our team will verify your documents and contact you within 24-48 hours.
            </p>

            <Card className="p-6 bg-green-50 border-green-200">
              <div className="space-y-2">
                <p className="font-medium text-green-900">What happens next?</p>
                <ul className="text-sm text-green-700 space-y-1 text-left">
                  <li className="flex items-center gap-2">• Document verification by admin team</li>
                  <li className="flex items-center gap-2">• Liveness check confirmation</li>
                  <li className="flex items-center gap-2">• Email notification of decision</li>
                  <li className="flex items-center gap-2">• Account activation if approved</li>
                </ul>
              </div>
            </Card>

            <div className="flex justify-center gap-4">
              <Button variant="secondary" onClick={() => navigate('/login')}>
                Go to Login
              </Button>
              <Button onClick={() => { setCurrentStep('captcha'); setStepIndex(0); loadCaptcha(); }}>
                Submit Another
              </Button>
            </div>
          </div>
        )
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-2xl">
        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {STEPS.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <div className={cn(
                  'w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-all',
                  index < stepIndex ? 'bg-primary-600 text-white' :
                  index === stepIndex ? 'bg-primary-600 text-white ring-4 ring-primary-100' :
                  'bg-gray-200 text-gray-500'
                )}>
                  {index < stepIndex ? <CheckCircle className="w-5 h-5" /> : <step.icon className="w-5 h-5" />}
                </div>
                {index < STEPS.length - 1 && (
                  <div className={cn(
                    'w-16 h-1 mx-2',
                    index < stepIndex ? 'bg-primary-600' : 'bg-gray-200'
                  )} />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-4 text-xs text-gray-500">
            {STEPS.map(step => (
              <span key={step.id} className="text-center w-20">{step.title}</span>
            ))}
          </div>
        </div>

        {/* Main Card */}
        <Card className="bg-white shadow-xl">
          <CardHeader className="pb-0">
            <CardTitle className="text-center">
              {currentStep !== 'complete' && (
                <>
                  <STEPS.find(s => s.id === currentStep)?.icon className="w-6 h-6 inline-block mr-2 text-medical-600" />
                </>
              )}
              {STEPS.find(s => s.id === currentStep)?.title}
            </CardTitle>
            <CardDescription className="text-center">
              {STEPS.find(s => s.id === currentStep)?.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {renderStepContent()}
          </CardContent>
        </Card>

        {/* Login Link */}
        <div className="text-center mt-6">
          <p className="text-gray-600">
            Already have an account?{' '}
            <Link to="/login" className="text-primary-600 hover:underline font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 py-2 border-b border-gray-100 last:border-0">
      <span className="text-sm text-gray-500 w-32 sm:w-auto font-medium">{label}</span>
      <span className="text-sm text-gray-900 font-mono">{value}</span>
    </div>
  )
}