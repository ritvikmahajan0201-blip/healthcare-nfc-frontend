import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import toast from 'react-hot-toast'
import { Smartphone, Copy, Download, CheckCircle } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { authApi } from '../../lib/api'
import type { MfaSetup as MfaSetupData, User } from '../../types'

interface MfaSetupProps {
  /** pending-login token; omit when a signed-in user is opting in */
  mfaToken?: string
  /** called after the user confirms they saved their backup codes */
  onComplete: (result: { user: User; token?: string }) => void
  onCancel: () => void
}

/**
 * Authenticator enrolment: scan QR (generated locally, the secret never leaves the browser),
 * confirm a code, then save one-time backup codes.
 */
export function MfaSetup({ mfaToken, onComplete, onCancel }: MfaSetupProps) {
  const [setup, setSetup] = useState<MfaSetupData | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ user: User; token?: string; backupCodes: string[] } | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let cancelled = false
    authApi
      .mfaSetup(mfaToken)
      .then(async (res) => {
        if (cancelled || !res.data) return
        setSetup(res.data)
        setQr(await QRCode.toDataURL(res.data.otpauthUrl, { margin: 1, width: 200, errorCorrectionLevel: 'M' }))
      })
      .catch((e: Error) => {
        if (!cancelled) {
          toast.error(e.message || 'Could not start setup')
          onCancel()
        }
      })
    return () => {
      cancelled = true
    }
  }, [mfaToken, onCancel])

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return
    setLoading(true)
    try {
      const res = await authApi.mfaEnable(code, mfaToken)
      if (res.data) setResult(res.data)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Incorrect code')
      setCode('')
    } finally {
      setLoading(false)
    }
  }

  const codesText = result?.backupCodes.join('\n') ?? ''

  if (result) {
    return (
      <div className="space-y-5">
        <div className="flex items-start gap-3 p-4 rounded-xl bg-green-50">
          <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" />
          <div>
            <p className="font-medium text-gray-900">Authenticator enabled</p>
            <p className="text-sm text-gray-600 mt-0.5">
              Save these backup codes somewhere safe. Each one signs you in once if you lose your phone. They will not be shown again.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 p-4 rounded-xl bg-gray-50 font-mono text-sm text-gray-900" aria-label="Backup codes">
          {result.backupCodes.map((c) => <span key={c}>{c}</span>)}
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            leftIcon={<Copy className="w-4 h-4" />}
            onClick={() => navigator.clipboard.writeText(codesText).then(() => toast.success('Copied'), () => toast.error('Copy failed'))}
          >
            Copy
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={() => {
              const url = URL.createObjectURL(new Blob([`HealthNFC backup codes\n\n${codesText}\n`], { type: 'text/plain' }))
              const a = document.createElement('a')
              a.href = url
              a.download = 'healthnfc-backup-codes.txt'
              a.click()
              URL.revokeObjectURL(url)
            }}
          >
            Download
          </Button>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="w-4 h-4 rounded border-gray-300 text-medical-600" />
          I have saved my backup codes
        </label>
        <Button className="w-full" size="lg" disabled={!saved} onClick={() => onComplete({ user: result.user, token: result.token })}>
          Continue
        </Button>
      </div>
    )
  }

  return (
    <form className="space-y-5" onSubmit={confirm} noValidate>
      <div className="flex items-start gap-3 p-4 rounded-xl bg-medical-50">
        <Smartphone className="w-5 h-5 text-medical-600 mt-0.5" />
        <div>
          <p className="font-medium text-gray-900">Set up two-step verification</p>
          <p className="text-sm text-gray-600 mt-0.5">
            Required for your account. Install Google Authenticator (or any authenticator app), tap <strong>+</strong>, then scan this code.
          </p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3">
        {qr ? (
          <img src={qr} alt="QR code for your authenticator app" width={200} height={200} className="rounded-lg border border-gray-200" />
        ) : (
          <div className="w-[200px] h-[200px] rounded-lg bg-gray-100 animate-pulse" />
        )}
        {setup && (
          <details className="w-full text-sm">
            <summary className="cursor-pointer text-medical-600 text-center">Can't scan? Enter the key manually</summary>
            <p className="mt-2 text-gray-600 text-center">Account: {setup.account}</p>
            <p className="mt-1 font-mono text-gray-900 text-center break-all select-all bg-gray-50 rounded p-2">
              {setup.secret.match(/.{1,4}/g)?.join(' ')}
            </p>
          </details>
        )}
      </div>

      <Input
        label="Enter the 6-digit code shown in the app"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="123456"
        className="text-center text-xl tracking-[0.4em] font-mono"
        disabled={loading || !setup}
      />
      <Button type="submit" className="w-full" size="lg" loading={loading} disabled={!/^\d{6}$/.test(code) || !setup}>
        Verify and enable
      </Button>
      <button type="button" className="w-full text-sm text-gray-500 hover:text-gray-700" onClick={onCancel}>
        Cancel
      </button>
    </form>
  )
}
