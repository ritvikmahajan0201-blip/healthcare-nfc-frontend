import { useCallback, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import toast from 'react-hot-toast'
import {
  Wifi, Lock, Unlock, RefreshCw, QrCode, Copy, Eye, EyeOff, Nfc, ShieldCheck, FileText, Info,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Modal, ConfirmDialog } from '../../components/ui/Modal'
import { VirtualCard } from '../../components/medical/VirtualCard'
import { UploadReportForm } from '../../components/medical/UploadReportForm'
import { patientApi } from '../../lib/api'
import { isWebNfcSupported, writeCardToTag } from '../../lib/nfc'
import { copyToClipboard, formatDateTime, formatFileSize } from '../../lib/utils'
import { useBodyParts } from '../../hooks/useBodyParts'
import type { MedicalFile, NFCCardInfo } from '../../types'

export function PatientNFC() {
  const [card, setCard] = useState<NFCCardInfo | null>(null)
  const [tapUploads, setTapUploads] = useState<MedicalFile[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [revealId, setRevealId] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)
  const [writing, setWriting] = useState(false)
  const writeAbort = useRef<AbortController | null>(null)
  const { nameOf } = useBodyParts()
  const nfcSupported = isWebNfcSupported()

  const load = useCallback(async () => {
    try {
      const [cardRes, filesRes] = await Promise.all([patientApi.getNFCInfo(), patientApi.getFiles()])
      if (cardRes.data) setCard(cardRes.data)
      if (filesRes.data) setTapUploads(filesRes.data.data.filter((f) => f.source === 'nfc_tap').slice(0, 5))
    } catch {
      toast.error('Failed to load your card')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    return () => writeAbort.current?.abort()
  }, [load])

  // QR is generated locally; the card ID is never sent to a third-party service
  useEffect(() => {
    if (!qrOpen || !card) return
    QRCode.toDataURL(card.nfcCardId, { margin: 1, width: 240 }).then(setQrUrl, () => setQrUrl(null))
  }, [qrOpen, card])

  const setActive = async (active: boolean) => {
    setBusy(true)
    try {
      const res = active ? await patientApi.activateNFC() : await patientApi.deactivateNFC()
      if (res.data) setCard(res.data)
      toast.success(active ? 'Card activated' : 'Card deactivated. Doctors can no longer scan it.')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not update card')
    } finally {
      setBusy(false)
    }
  }

  const regenerate = async () => {
    setBusy(true)
    try {
      const res = await patientApi.regenerateNFC()
      if (res.data) setCard(res.data)
      toast.success('New card issued. Re-write it to your wristband.')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not issue a new card')
    } finally {
      setBusy(false)
      setConfirmRegenerate(false)
    }
  }

  const writeToWristband = async () => {
    if (!card) return
    writeAbort.current?.abort()
    const ctrl = new AbortController()
    writeAbort.current = ctrl
    setWriting(true)
    toast('Hold your NFC wristband or tag against the back of your phone', { icon: '📶', duration: 6000 })
    try {
      await writeCardToTag(card.nfcCardId, ctrl.signal)
      toast.success('Card written to your wristband')
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast.error((e as Error).message || 'Could not write to the tag')
    } finally {
      setWriting(false)
    }
  }

  if (isLoading || !card) {
    return (
      <div className="space-y-6 animate-in">
        <Card className="p-6 animate-pulse"><div className="h-48 bg-gray-200 rounded-2xl max-w-sm" /></Card>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">My NFC Card</h1>
          <p className="text-gray-600 mt-1">Tap your card to add reports. Doctors scan it to ask for access, and nothing is shared until you approve.</p>
        </div>
        <Button variant="secondary" leftIcon={<QrCode className="w-4 h-4" />} onClick={() => setQrOpen(true)} disabled={!card.isActive}>
          Show QR code
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <Card className="lg:col-span-3 p-6">
          <div className="flex flex-col items-center gap-5">
            <VirtualCard
              cardId={card.nfcCardId}
              holderName={card.holderName}
              isActive={card.isActive}
              revealId={revealId}
              onTap={() => setUploadOpen(true)}
            />
            <p className="text-sm text-gray-500 text-center">
              {card.isActive ? 'Tap the card to upload a medical report to your secure record.' : 'Activate your card to use it.'}
            </p>

            <div className="w-full flex flex-wrap justify-center gap-2">
              <Button variant="secondary" size="sm" leftIcon={revealId ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />} onClick={() => setRevealId(!revealId)}>
                {revealId ? 'Hide ID' : 'Show full ID'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Copy className="w-4 h-4" />}
                onClick={async () => {
                  await copyToClipboard(card.nfcCardId)
                  toast.success('Card ID copied')
                }}
              >
                Copy ID
              </Button>
              {nfcSupported && (
                <Button variant="secondary" size="sm" leftIcon={<Nfc className="w-4 h-4" />} onClick={writeToWristband} loading={writing} disabled={!card.isActive}>
                  Write to wristband
                </Button>
              )}
            </div>
            {!nfcSupported && (
              <p className="flex items-center gap-1.5 text-xs text-gray-500">
                <Info className="w-3.5 h-3.5" /> Writing to a physical wristband needs Chrome on an Android phone with NFC.
              </p>
            )}
          </div>
        </Card>

        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={card.isActive ? 'w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center' : 'w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center'}>
                  {card.isActive ? <Unlock className="w-5 h-5 text-green-600" /> : <Lock className="w-5 h-5 text-gray-500" />}
                </div>
                <div>
                  <p className="font-medium text-gray-900">Card status</p>
                  <p className="text-sm text-gray-500">{card.lastTappedAt ? `Last tapped ${formatDateTime(card.lastTappedAt)}` : 'Not tapped yet'}</p>
                </div>
              </div>
              <Badge variant={card.isActive ? 'success' : 'gray'} dot>{card.isActive ? 'Active' : 'Deactivated'}</Badge>
            </div>
            <div className="mt-4 flex flex-col gap-2">
              {card.isActive ? (
                <Button variant="secondary" onClick={() => setActive(false)} loading={busy} leftIcon={<Lock className="w-4 h-4" />}>
                  Deactivate (lost wristband)
                </Button>
              ) : (
                <Button onClick={() => setActive(true)} loading={busy} leftIcon={<Unlock className="w-4 h-4" />}>Activate card</Button>
              )}
              <Button variant="ghost" onClick={() => setConfirmRegenerate(true)} disabled={busy} leftIcon={<RefreshCw className="w-4 h-4" />}>
                Issue a new card ID
              </Button>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-medical-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-gray-600 space-y-1.5">
                <p className="font-medium text-gray-900">How sharing works</p>
                <p>1. A doctor scans your card and asks for specific body parts, or for your full record in an emergency.</p>
                <p>2. You get a request and approve it with a one-time code, or decline it.</p>
                <p>3. The doctor sees only what you approved, for a limited time. You can revoke it at any time.</p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Added by card tap</CardTitle>
          <CardDescription>Your most recent reports uploaded by tapping the card</CardDescription>
        </CardHeader>
        <CardContent>
          {tapUploads.length === 0 ? (
            <div className="text-center py-8">
              <Wifi className="mx-auto w-10 h-10 text-gray-300 mb-3" />
              <p className="text-gray-500">Nothing yet. Tap your card above to add a report.</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {tapUploads.map((f) => (
                <li key={f.id} className="flex items-center gap-3 py-3">
                  <FileText className="w-5 h-5 text-gray-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 truncate">{f.name}</p>
                    <p className="text-xs text-gray-500">{formatFileSize(f.size)} • {formatDateTime(f.uploadedAt)}</p>
                  </div>
                  <div className="hidden sm:flex flex-wrap gap-1 justify-end">
                    {(f.bodyParts ?? []).map((b) => <Badge key={b} variant="medical" size="sm">{nameOf(b)}</Badge>)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Modal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} title="Card tapped: upload a report" size="lg">
        <UploadReportForm
          source="nfc_tap"
          onCancel={() => setUploadOpen(false)}
          onUploaded={(f) => {
            setUploadOpen(false)
            setTapUploads((prev) => [f, ...prev].slice(0, 5))
            setCard((c) => (c ? { ...c, lastTappedAt: f.uploadedAt } : c))
          }}
        />
      </Modal>

      <Modal isOpen={qrOpen} onClose={() => setQrOpen(false)} title="Card QR code" description="For doctors without an NFC reader">
        <div className="flex flex-col items-center gap-3">
          {qrUrl ? <img src={qrUrl} alt="QR code of your card ID" width={240} height={240} className="rounded-lg border border-gray-200" /> : <div className="w-60 h-60 bg-gray-100 rounded-lg animate-pulse" />}
          <p className="text-sm text-gray-500 text-center">Showing this code lets a doctor send you an access request. They still cannot see anything until you approve.</p>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmRegenerate}
        onClose={() => setConfirmRegenerate(false)}
        onConfirm={regenerate}
        title="Issue a new card ID?"
        message="Your current wristband and QR code will stop working immediately. You will need to write the new ID to your wristband."
        confirmText="Issue new card"
        variant="danger"
        loading={busy}
      />

    </div>
  )
}
