import { Link } from 'react-router-dom'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { ScopedReportView } from '../../medical/ScopedReportView'
import { useBodyParts } from '../../../hooks/useBodyParts'
import type { BodyMetric } from '../../../lib/mockVitals'
import type { AccessRequest } from '../../../types'

interface ReportsDialogProps {
  metric: BodyMetric | null
  patientName: string | null
  /** approved requests for the selected patient */
  approved: AccessRequest[]
  onClose: () => void
}

/** Scoped reports for the clicked body part, through an approved request that covers it */
export function ReportsDialog({ metric, patientName, approved, onClose }: ReportsDialogProps) {
  const { nameOf } = useBodyParts()
  const covering = metric
    ? approved.find((r) => r.purpose === 'emergency' || (r.bodyParts ?? []).some((b) => b === metric.bodyPart || b === 'full_body'))
    : undefined

  return (
    <Modal isOpen={metric != null} onClose={onClose} title={metric ? `${nameOf(metric.bodyPart)} reports${patientName ? ` · ${patientName}` : ''}` : ''} size="lg">
      {covering ? (
        <ScopedReportView requestId={covering.id} />
      ) : (
        <div className="text-center py-6 space-y-4">
          <p className="text-gray-600">
            You don't have approved access to {metric ? nameOf(metric.bodyPart).toLowerCase() : 'these'} records
            {patientName ? ` for ${patientName}` : ''}. Scan the patient's card to request it.
          </p>
          <Link to="/doctor/scan" onClick={onClose}><Button>Scan a card</Button></Link>
        </div>
      )}
    </Modal>
  )
}
