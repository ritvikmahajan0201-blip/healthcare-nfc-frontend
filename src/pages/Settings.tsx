import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { ShieldCheck, ShieldOff, KeyRound, User as UserIcon, History, AlertTriangle, Eye, EyeOff } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { MfaSetup } from '../components/auth/MfaSetup'
import { useAuthStore } from '../stores/authStore'
import { authApi, patientApi } from '../lib/api'
import { passwordProblem } from '../lib/password'
import { formatDateTime } from '../lib/utils'
import type { AccessLogEntry, MfaStatus } from '../types'

export function SettingsPage() {
  const { user, updateUser } = useAuthStore()
  const isPatient = user?.role === 'patient'

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-display font-bold text-gray-900">Security &amp; settings</h1>
        <p className="text-gray-600 mt-1">Your account, sign-in protection{isPatient ? ' and who has looked at your record' : ''}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><UserIcon className="w-5 h-5 text-medical-600" /> Account</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-3 gap-y-2 text-sm">
            <dt className="text-gray-500">Name</dt><dd className="col-span-2 text-gray-900">{user?.name}</dd>
            <dt className="text-gray-500">Email</dt><dd className="col-span-2 text-gray-900 break-all">{user?.email}</dd>
            <dt className="text-gray-500">Role</dt><dd className="col-span-2 text-gray-900 capitalize">{user?.role}</dd>
            {user?.role === 'doctor' && (
              <>
                <dt className="text-gray-500">Registration no.</dt><dd className="col-span-2 text-gray-900 font-mono">{user.licenseNumber ?? '—'}</dd>
                <dt className="text-gray-500">Hospital</dt><dd className="col-span-2 text-gray-900">{user.hospital ?? '—'}</dd>
              </>
            )}
          </dl>
        </CardContent>
      </Card>

      <TwoFactorCard onChange={(enabled) => updateUser({ mfaEnabled: enabled })} />
      <ChangePasswordCard />
      {isPatient && <AccessLogCard />}
    </div>
  )
}

function TwoFactorCard({ onChange }: { onChange: (enabled: boolean) => void }) {
  const [status, setStatus] = useState<MfaStatus | null>(null)
  const [setupOpen, setSetupOpen] = useState(false)
  const [disableOpen, setDisableOpen] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    authApi.mfaStatus().then((r) => setStatus(r.data ?? null), () => toast.error('Could not load 2FA status'))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const closeSetup = useCallback(() => setSetupOpen(false), [])

  const disable = async () => {
    setBusy(true)
    try {
      await authApi.mfaDisable(code)
      toast.success('Authenticator turned off')
      onChange(false)
      setDisableOpen(false)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Incorrect code')
    } finally {
      setBusy(false)
      setCode('')
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-medical-600" /> Two-factor authentication</CardTitle>
        <CardDescription>A code from Google Authenticator (or any authenticator app) is needed every time you sign in.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!status ? (
          <div className="h-10 bg-gray-100 rounded animate-pulse" />
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Badge variant={status.enabled ? 'success' : 'gray'} dot>{status.enabled ? 'On' : 'Off'}</Badge>
              {status.enabled && <span className="text-sm text-gray-500">{status.backupCodesRemaining} backup code(s) left</span>}
              {status.required && <span className="text-sm text-gray-500">• required for your role</span>}
            </div>
            {!status.enabled && <Button onClick={() => setSetupOpen(true)} leftIcon={<ShieldCheck className="w-4 h-4" />}>Turn on</Button>}
            {status.enabled && !status.required && (
              <Button variant="secondary" onClick={() => setDisableOpen(true)} leftIcon={<ShieldOff className="w-4 h-4" />}>Turn off</Button>
            )}
          </div>
        )}
        {status?.enabled && status.backupCodesRemaining <= 2 && (
          <p className="flex items-center gap-1.5 text-sm text-alert-700"><AlertTriangle className="w-4 h-4" /> Few backup codes left. Keep your authenticator phone safe.</p>
        )}
      </CardContent>

      <Modal isOpen={setupOpen} onClose={closeSetup} title="Set up your authenticator" size="lg">
        {setupOpen && (
          <MfaSetup
            onCancel={closeSetup}
            onComplete={() => {
              setSetupOpen(false)
              onChange(true)
              toast.success('Two-factor authentication is on')
              load()
            }}
          />
        )}
      </Modal>

      <Modal isOpen={disableOpen} onClose={() => setDisableOpen(false)} title="Turn off two-factor authentication?">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); disable() }}>
          <p className="text-sm text-gray-600">Your account will be protected by your password only. Enter a current code from your authenticator app to confirm.</p>
          <Input label="6-digit code" value={code} inputMode="numeric" autoComplete="one-time-code" onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} className="font-mono tracking-widest text-center" autoFocus />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDisableOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={busy} disabled={code.length !== 6}>Turn off</Button>
          </div>
        </form>
      </Modal>
    </Card>
  )
}

function ChangePasswordCard() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const err: Record<string, string> = {}
    if (!current) err.current = 'Enter your current password'
    const p = passwordProblem(next)
    if (p) err.next = p
    if (next !== confirm) err.confirm = 'Passwords do not match'
    setErrors(err)
    if (Object.keys(err).length) return
    setBusy(true)
    try {
      const res = await authApi.changePassword(current, next)
      toast.success(res.message || 'Password changed')
      setCurrent(''); setNext(''); setConfirm('')
    } catch (e2) {
      toast.error(e2 instanceof Error ? e2.message : 'Could not change password')
    } finally {
      setBusy(false)
    }
  }

  const eye = (
    <button type="button" onClick={() => setShow(!show)} className="text-gray-400 hover:text-gray-600" aria-label={show ? 'Hide passwords' : 'Show passwords'}>
      {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
    </button>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><KeyRound className="w-5 h-5 text-medical-600" /> Change password</CardTitle>
        <CardDescription>Other devices are signed out when you change it.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Input label="Current password" type={show ? 'text' : 'password'} value={current} onChange={(e) => setCurrent(e.target.value)} error={errors.current} autoComplete="current-password" rightIcon={eye} />
          <Input label="New password" type={show ? 'text' : 'password'} value={next} maxLength={128} onChange={(e) => setNext(e.target.value)} error={errors.next} helperText="8+ characters, upper and lower case letters and a number" autoComplete="new-password" />
          <Input label="Confirm new password" type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} autoComplete="new-password" />
          <div className="flex justify-end"><Button type="submit" loading={busy}>Change password</Button></div>
        </form>
      </CardContent>
    </Card>
  )
}

function AccessLogCard() {
  const [log, setLog] = useState<AccessLogEntry[] | null>(null)

  useEffect(() => {
    patientApi.getAccessLog().then((r) => setLog(r.data ?? []), () => {
      setLog([])
      toast.error('Could not load the access log')
    })
  }, [])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><History className="w-5 h-5 text-medical-600" /> Who accessed my record</CardTitle>
        <CardDescription>Every request, report view and download by a doctor, newest first.</CardDescription>
      </CardHeader>
      <CardContent>
        {log === null ? (
          <div className="h-16 bg-gray-100 rounded animate-pulse" />
        ) : log.length === 0 ? (
          <p className="text-center text-gray-500 py-6">No doctor has accessed your record yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {log.map((e) => (
              <li key={e.id} className="py-3 flex items-start gap-3">
                <div className={e.critical ? 'w-2 h-2 rounded-full bg-red-500 mt-2' : 'w-2 h-2 rounded-full bg-medical-500 mt-2'} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-900">
                    <span className="font-medium">{e.doctorName}</span>{e.hospital ? ` (${e.hospital})` : ''}: {e.label}
                    {e.fileName && <span className="text-gray-600">: “{e.fileName}”</span>}
                  </p>
                  <p className="text-xs text-gray-500">{formatDateTime(e.at)}</p>
                </div>
                {e.critical && <Badge variant="danger" size="sm">Emergency</Badge>}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
