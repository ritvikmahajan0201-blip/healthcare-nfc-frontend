import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Download, FileText, Clock, AlertTriangle } from 'lucide-react'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { doctorApi } from '../../lib/api'
import { downloadMedicalFile } from '../../lib/files'
import { formatDateTime, formatFileSize, getFileCategoryLabel } from '../../lib/utils'
import type { FileCategory, ScopedReport } from '../../types'

/** Report for one approved request: approved body parts (diagnostic) or every body part (emergency) */
export function ScopedReportView({ requestId }: { requestId: string }) {
  const [report, setReport] = useState<ScopedReport | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    doctorApi.getReport(requestId)
      .then((r) => !cancelled && setReport(r.data ?? null))
      .catch((e: Error) => {
        if (!cancelled) {
          setError(e.message)
          toast.error(e.message)
        }
      })
    return () => {
      cancelled = true
    }
  }, [requestId])

  if (error) return <p className="text-sm text-red-600">{error}</p>
  if (!report) return <div className="h-32 rounded-lg bg-gray-100 animate-pulse" />

  const emergency = report.purpose === 'emergency'
  const withFiles = report.sections.filter((s) => s.files.length > 0)
  const empty = report.sections.filter((s) => s.files.length === 0)

  return (
    <div className="space-y-5">
      <div className={emergency ? 'p-4 rounded-xl bg-red-50 flex items-start gap-3' : 'p-4 rounded-xl bg-medical-50 flex items-start gap-3'}>
        {emergency ? <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5" /> : <FileText className="w-5 h-5 text-medical-600 mt-0.5" />}
        <div className="text-sm">
          <p className="font-semibold text-gray-900">
            {emergency ? 'Full-body report' : 'Diagnostic report'}: {report.patientName}
          </p>
          <p className="text-gray-600 flex items-center gap-1.5 mt-0.5">
            <Clock className="w-3.5 h-3.5" /> {report.totalFiles} file(s) • access ends {formatDateTime(report.accessExpiresAt)}
          </p>
        </div>
      </div>

      {withFiles.length === 0 && (
        <p className="text-center text-gray-500 py-6">The patient has no reports for the approved body parts yet.</p>
      )}

      {withFiles.map(({ bodyPart, files }) => (
        <section key={bodyPart.id} aria-labelledby={`bp-${bodyPart.id}`}>
          <h3 id={`bp-${bodyPart.id}`} className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
            {bodyPart.name} <Badge variant="gray" size="sm">{files.length}</Badge>
          </h3>
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
            {files.map((f) => (
              <li key={f.id} className="flex items-center gap-3 p-3">
                <FileText className="w-5 h-5 text-gray-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 truncate">{f.name}</p>
                  <p className="text-xs text-gray-500">
                    {getFileCategoryLabel(f.category as FileCategory)} • {formatFileSize(f.size)} • {formatDateTime(f.uploadedAt)}
                  </p>
                  {f.description && <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">{f.description}</p>}
                </div>
                <Button size="sm" variant="secondary" leftIcon={<Download className="w-4 h-4" />} onClick={() => downloadMedicalFile(f, requestId)}>
                  Download
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {emergency && empty.length > 0 && (
        <p className="text-xs text-gray-500">No reports on file for: {empty.map((s) => s.bodyPart.name).join(', ')}.</p>
      )}
    </div>
  )
}
