import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Nfc, Stethoscope, AlertTriangle, CheckCircle, Send, MapPin, Clock } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input, Textarea } from '../../components/ui/Input'
import { Badge } from '../../components/ui/Badge'
import { BodyPartPicker } from '../../components/medical/BodyPartPicker'
import { doctorApi, type ScanRequest } from '../../lib/api'
import { NFC_CARD_RE, isWebNfcSupported, readCardFromTag } from '../../lib/nfc'
import { useBodyParts } from '../../hooks/useBodyParts'
import { cn } from '../../lib/utils'
import type { AccessPurpose, AccessRequest, EmergencyReason } from '../../types'

export function DoctorScan() {
  const [params] = useSearchParams()
  const [purpose, setPurpose] = useState<AccessPurpose>(params.get('purpose') === 'emergency' ? 'emergency' : 'diagnostic')
  const [cardId, setCardId] = useState('')
  const [bodyParts, setBodyParts] = useState<string[]>([])
  const [emergencyReason, setEmergencyReason] = useState<EmergencyReason | ''>('')
  const [reasons, setReasons] = useState<{ value: EmergencyReason; label: string }[]>([])
  const [reason, setReason] = useState('')
  const [location, setLocation] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [reading, setReading] = useState(false)
  const [sent, setSent] = useState<{ request: AccessRequest; patientName: string } | null>(null)
  const readAbort = useRef<AbortController | null>(null)
  const { nameOf } = useBodyParts()
  const nfcSupported = isWebNfcSupported()

  useEffect(() => {
    doctorApi.getEmergencyReasons().then((r) => setReasons(r.data ?? []), () => setReasons([]))
    return () => readAbort.current?.abort()
  }, [])

  const readTag = async () => {
    readAbort.current?.abort()
    const ctrl = new AbortController()
    readAbort.current = ctrl
    setReading(true)
    try {
      const id = await readCardFromTag(ctrl.signal)
      setCardId(id)
      setErrors((e) => ({ ...e, cardId: '' }))
      toast.success('Card read')
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast.error((e as Error).message)
    } finally {
      ctrl.abort()
      setReading(false)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const id = cardId.trim().toUpperCase()
    const next: Record<string, string> = {}
    if (!NFC_CARD_RE.test(id)) next.cardId = 'Enter a valid card ID (NFC-XXXX-XXXX-XXXX)'
    if (purpose === 'diagnostic' && bodyParts.length === 0) next.bodyParts = 'Choose the body parts you need data for'
    if (purpose === 'emergency' && !emergencyReason) next.emergencyReason = 'Choose the emergency'
    if (reason.trim().length < 10) next.reason = 'Describe the clinical reason (at least 10 characters)'
    setErrors(next)
    if (Object.keys(next).length) return

    const payload: ScanRequest = purpose === 'diagnostic'
      ? { purpose, nfcCardId: id, bodyParts, reason: reason.trim(), location: location.trim() || undefined }
      : { purpose, nfcCardId: id, emergencyReason: emergencyReason as EmergencyReason, reason: reason.trim(), location: location.trim() || undefined }

    setSubmitting(true)
    try {
      const res = await doctorApi.scanNFC(payload)
      if (res.data) setSent({ request: res.data.accessRequest, patientName: res.data.patient.name })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send the request')
    } finally {
      setSubmitting(false)
    }
  }

  const reset = () => {
    setSent(null)
    setCardId('')
    setBodyParts([])
    setEmergencyReason('')
    setReason('')
  }

  if (sent) {
    const emergency = sent.request.purpose === 'emergency'
    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-in">
        <Card className="p-8 text-center space-y-4">
          <CheckCircle className="mx-auto w-14 h-14 text-green-600" />
          <h1 className="text-2xl font-display font-bold text-gray-900">Request sent to {sent.patientName}</h1>
          <p className="text-gray-600">
            The patient must approve it with a one-time code before you can see anything.
            {emergency ? ' Emergency requests are shown to the patient first and expire after 2 hours.' : ' The request expires after 24 hours.'}
          </p>
          <div className="flex flex-wrap justify-center gap-1.5">
            {(sent.request.bodyParts ?? []).map((b) => <Badge key={b} variant={b === 'full_body' ? 'danger' : 'medical'}>{nameOf(b)}</Badge>)}
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-2 pt-2">
            <Link to={emergency ? '/doctor/emergency' : '/doctor/diagnostic'}>
              <Button className="w-full">Track this request</Button>
            </Link>
            <Button variant="secondary" onClick={reset}>Scan another card</Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-display font-bold text-gray-900">Scan patient card</h1>
        <p className="text-gray-600 mt-1">Read the patient's card, say what you need, and the patient approves it on their phone.</p>
      </div>

      <form onSubmit={submit} className="space-y-6" noValidate>
        <Card>
          <CardHeader>
            <CardTitle>1. Patient card</CardTitle>
            <CardDescription>{nfcSupported ? 'Tap the wristband on this phone, or type the ID.' : 'Type the ID from the wristband or the patient’s app.'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {nfcSupported && (
              <Button type="button" variant="secondary" className="w-full" leftIcon={<Nfc className="w-4 h-4" />} onClick={readTag} loading={reading}>
                {reading ? 'Hold the wristband to the back of the phone...' : 'Tap wristband to read'}
              </Button>
            )}
            <Input
              label="Card ID"
              placeholder="NFC-XXXX-XXXX-XXXX"
              value={cardId}
              maxLength={30}
              onChange={(e) => setCardId(e.target.value.toUpperCase())}
              error={errors.cardId}
              className="font-mono"
              autoComplete="off"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. What do you need?</CardTitle>
            <CardDescription>Ask only for what the treatment needs. The patient sees exactly this.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Request type">
              {([
                { id: 'diagnostic', title: 'Diagnostic', text: 'Reports for specific body parts', icon: Stethoscope },
                { id: 'emergency', title: 'Emergency', text: 'Full-body report, life-threatening only', icon: AlertTriangle },
              ] as const).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={purpose === o.id}
                  onClick={() => setPurpose(o.id)}
                  className={cn(
                    'flex items-start gap-3 p-4 rounded-xl border-2 text-left transition-colors',
                    purpose === o.id
                      ? o.id === 'emergency' ? 'border-red-500 bg-red-50' : 'border-medical-500 bg-medical-50'
                      : 'border-gray-200 hover:border-gray-300'
                  )}
                >
                  <o.icon className={cn('w-6 h-6 flex-shrink-0', o.id === 'emergency' ? 'text-red-600' : 'text-medical-600')} />
                  <span>
                    <span className="block font-semibold text-gray-900">{o.title}</span>
                    <span className="block text-sm text-gray-600">{o.text}</span>
                  </span>
                </button>
              ))}
            </div>

            {purpose === 'diagnostic' ? (
              <BodyPartPicker value={bodyParts} onChange={setBodyParts} label="Body parts you need data for" error={errors.bodyParts} />
            ) : (
              <div className="space-y-3">
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 text-sm text-red-800">
                  <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  Emergency requests ask for the patient's full record. They are flagged as critical in the audit log and reviewed.
                </div>
                <div>
                  <label htmlFor="emergency-reason" className="label">Emergency</label>
                  <select
                    id="emergency-reason"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                    value={emergencyReason}
                    onChange={(e) => setEmergencyReason(e.target.value as EmergencyReason)}
                  >
                    <option value="">Choose...</option>
                    {reasons.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                  {errors.emergencyReason && <p className="mt-1 text-sm text-red-600">{errors.emergencyReason}</p>}
                </div>
              </div>
            )}

            <Textarea
              label="Clinical reason"
              placeholder={purpose === 'emergency' ? 'e.g. Unconscious after road accident, need allergies and history' : 'e.g. Chest pain, reviewing previous ECG and echo reports'}
              value={reason}
              maxLength={500}
              rows={3}
              onChange={(e) => setReason(e.target.value)}
              error={errors.reason}
            />
            <Input
              label="Location (optional)"
              placeholder="e.g. City Hospital, ER bay 3"
              value={location}
              maxLength={120}
              onChange={(e) => setLocation(e.target.value)}
              leftIcon={<MapPin className="w-4 h-4" />}
            />
          </CardContent>
        </Card>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="flex items-center gap-1.5 text-sm text-gray-500">
            <Clock className="w-4 h-4" /> Approved access lasts {purpose === 'emergency' ? '4 hours' : '24 hours'}.
          </p>
          <Button type="submit" size="lg" variant={purpose === 'emergency' ? 'danger' : 'primary'} loading={submitting} leftIcon={<Send className="w-4 h-4" />}>
            Send request to patient
          </Button>
        </div>
      </form>
    </div>
  )
}
