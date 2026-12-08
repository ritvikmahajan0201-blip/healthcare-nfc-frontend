import { useState } from 'react'
import { ShieldCheck, KeyRound } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'

interface MfaChallengeProps {
  onSubmit: (code: string) => Promise<void>
  onCancel: () => void
  loading: boolean
}

/** Second login step: 6-digit authenticator code, or a one-time backup code */
export function MfaChallenge({ onSubmit, onCancel, loading }: MfaChallengeProps) {
  const [useBackup, setUseBackup] = useState(false)
  const [code, setCode] = useState('')

  const valid = useBackup ? /^[0-9A-Fa-f]{5}-?[0-9A-Fa-f]{5}$/.test(code.trim()) : /^\d{6}$/.test(code)

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSubmit(code.trim())
      }}
      noValidate
    >
      <div className="flex items-start gap-3 p-4 rounded-xl bg-medical-50">
        {useBackup ? <KeyRound className="w-5 h-5 text-medical-600 mt-0.5" /> : <ShieldCheck className="w-5 h-5 text-medical-600 mt-0.5" />}
        <div>
          <p className="font-medium text-gray-900">{useBackup ? 'Use a backup code' : 'Two-step verification'}</p>
          <p className="text-sm text-gray-600 mt-0.5">
            {useBackup
              ? 'Enter one of the backup codes you saved when you set up your authenticator. Each code works once.'
              : 'Open Google Authenticator (or your authenticator app) and enter the 6-digit code for HealthNFC.'}
          </p>
        </div>
      </div>

      <Input
        label={useBackup ? 'Backup code' : 'Authentication code'}
        value={code}
        onChange={(e) => setCode(useBackup ? e.target.value.toUpperCase().slice(0, 11) : e.target.value.replace(/\D/g, '').slice(0, 6))}
        inputMode={useBackup ? 'text' : 'numeric'}
        autoComplete="one-time-code"
        placeholder={useBackup ? 'XXXXX-XXXXX' : '123456'}
        className="text-center text-xl tracking-[0.4em] font-mono"
        autoFocus
        disabled={loading}
      />

      <Button type="submit" className="w-full" size="lg" loading={loading} disabled={!valid}>
        Verify
      </Button>

      <div className="flex justify-between text-sm">
        <button type="button" className="text-medical-600 hover:text-medical-700" onClick={() => { setUseBackup(!useBackup); setCode('') }}>
          {useBackup ? 'Use authenticator code' : 'Lost your phone? Use a backup code'}
        </button>
        <button type="button" className="text-gray-500 hover:text-gray-700" onClick={onCancel}>
          Back
        </button>
      </div>
    </form>
  )
}
