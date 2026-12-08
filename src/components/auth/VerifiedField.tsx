import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { CheckCircle } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { authScreeningApi } from '../../lib/api'

interface VerifiedFieldProps {
  channel: 'email' | 'phone'
  label: string
  value: string
  onChange: (value: string) => void
  /** verificationId once the code is confirmed; null when the value changes */
  onVerified: (verificationId: string | null) => void
  verified: boolean
  error?: string
  placeholder?: string
}

/** Input that proves ownership: send a one-time code, enter it, and the value is locked as verified */
export function VerifiedField({ channel, label, value, onChange, onVerified, verified, error, placeholder }: VerifiedFieldProps) {
  const [verificationId, setVerificationId] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [sending, setSending] = useState(false)
  const [checking, setChecking] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown(cooldown - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const send = async () => {
    setSending(true)
    try {
      const res = await authScreeningApi.sendCode(channel, value)
      if (res.data) {
        setVerificationId(res.data.verificationId)
        setCode('')
        setCooldown(30)
        // Development only: no email/SMS provider, so the API returns the code for testing
        if (res.data.devCode) toast(`Dev mode: your ${channel} code is ${res.data.devCode}`, { icon: '🔑', duration: 15000 })
        else toast.success(`Code sent to your ${channel}`)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not send code')
    } finally {
      setSending(false)
    }
  }

  const check = async () => {
    if (!verificationId || !/^\d{6}$/.test(code)) return
    setChecking(true)
    try {
      await authScreeningApi.verifyCode(verificationId, code)
      onVerified(verificationId)
      toast.success(`${channel === 'email' ? 'Email' : 'Phone'} verified`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Incorrect code')
      setCode('')
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2 items-end">
        <div className="flex-1">
          <Input
            label={label}
            type={channel === 'email' ? 'email' : 'tel'}
            value={value}
            placeholder={placeholder}
            autoComplete={channel === 'email' ? 'email' : 'tel'}
            onChange={(e) => {
              onChange(e.target.value)
              // Changing the value invalidates any earlier proof
              if (verified || verificationId) {
                onVerified(null)
                setVerificationId(null)
              }
            }}
            error={error}
            rightIcon={verified ? <CheckCircle className="w-5 h-5 text-green-600" aria-label="Verified" /> : undefined}
          />
        </div>
        {!verified && (
          <Button type="button" variant="secondary" onClick={send} loading={sending} disabled={!value || cooldown > 0} className="mb-[2px]">
            {cooldown > 0 ? `Resend ${cooldown}s` : verificationId ? 'Resend' : 'Send code'}
          </Button>
        )}
      </div>
      {verificationId && !verified && (
        <div className="flex gap-2 items-end">
          <div className="flex-1">
            <Input
              label={`Code sent to your ${channel}`}
              value={code}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="font-mono tracking-widest"
            />
          </div>
          <Button type="button" onClick={check} loading={checking} disabled={!/^\d{6}$/.test(code)} className="mb-[2px]">
            Verify
          </Button>
        </div>
      )}
    </div>
  )
}
