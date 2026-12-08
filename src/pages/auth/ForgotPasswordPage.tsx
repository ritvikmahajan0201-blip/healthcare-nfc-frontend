import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { KeyRound, Eye, EyeOff } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { authApi } from '../../lib/api'
import { passwordProblem } from '../../lib/password'

export function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<'email' | 'reset'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const requestCode = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErrors({ email: 'Enter your account email' })
    setErrors({})
    setLoading(true)
    try {
      const res = await authApi.forgotPassword(email.trim())
      toast.success(res.message || 'If the account exists, a code has been sent')
      setStep('reset')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send the code')
    } finally {
      setLoading(false)
    }
  }

  const reset = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!/^\d{6}$/.test(code)) next.code = 'Enter the 6-digit code'
    const pp = passwordProblem(password)
    if (pp) next.password = pp
    if (password !== confirm) next.confirm = 'Passwords do not match'
    setErrors(next)
    if (Object.keys(next).length) return
    setLoading(true)
    try {
      await authApi.resetPassword(email.trim(), code, password)
      toast.success('Password updated. Sign in with your new password.')
      navigate('/login', { replace: true })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reset failed')
      setCode('')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12">
      <Card className="w-full max-w-md p-8 space-y-6">
        <div className="text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-medical-100 flex items-center justify-center mb-4">
            <KeyRound className="w-6 h-6 text-medical-600" />
          </div>
          <h1 className="text-2xl font-display font-bold text-gray-900">Reset your password</h1>
          <p className="mt-2 text-sm text-gray-600">
            {step === 'email'
              ? 'Enter the email on your account and we will send you a 6-digit code.'
              : `If ${email.trim()} has an account, a code is on its way. It expires in 15 minutes.`}
          </p>
        </div>

        {step === 'email' ? (
          <form onSubmit={requestCode} className="space-y-5" noValidate>
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} autoComplete="email" autoFocus />
            <Button type="submit" className="w-full" loading={loading}>Send code</Button>
          </form>
        ) : (
          <form onSubmit={reset} className="space-y-5" noValidate>
            <Input
              label="6-digit code"
              value={code}
              inputMode="numeric"
              autoComplete="one-time-code"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              error={errors.code}
              className="font-mono tracking-widest text-center"
              autoFocus
            />
            <Input
              label="New password"
              type={show ? 'text' : 'password'}
              value={password}
              maxLength={128}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              helperText="8+ characters, upper and lower case letters and a number"
              autoComplete="new-password"
              rightIcon={
                <button type="button" onClick={() => setShow(!show)} className="text-gray-400 hover:text-gray-600" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              }
            />
            <Input label="Confirm new password" type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} autoComplete="new-password" />
            <p className="text-xs text-gray-500">If you use an authenticator app, it stays on. You will still need a code to sign in.</p>
            <Button type="submit" className="w-full" loading={loading}>Set new password</Button>
            <button type="button" className="w-full text-sm text-medical-600 hover:text-medical-700" onClick={() => requestCode()} disabled={loading}>
              Send a new code
            </button>
          </form>
        )}

        <p className="text-center text-sm text-gray-600">
          <Link to="/login" className="font-medium text-medical-600 hover:text-medical-700">Back to sign in</Link>
        </p>
      </Card>
    </div>
  )
}
