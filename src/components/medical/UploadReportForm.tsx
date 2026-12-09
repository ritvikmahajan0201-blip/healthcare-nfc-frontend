import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Upload, FileText, X, Activity } from 'lucide-react'
import { format } from 'date-fns'
import { Button } from '../ui/Button'
import { Input, Textarea } from '../ui/Input'
import { BodyPartPicker } from './BodyPartPicker'
import { patientApi } from '../../lib/api'
import { formatFileSize } from '../../lib/utils'
import { VITAL_INFO } from '../../lib/vitals'
import type { ExtractedVital, MedicalFile } from '../../types'

const CATEGORIES = [
  { value: 'lab_results', label: 'Lab results' },
  { value: 'imaging', label: 'Imaging (X-ray, MRI, CT, scan)' },
  { value: 'prescriptions', label: 'Prescription' },
  { value: 'discharge_summary', label: 'Discharge summary' },
  { value: 'vaccination', label: 'Vaccination record' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'other', label: 'Other' },
]

// Must match what the server accepts (it re-checks the real file content)
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.dcm,application/pdf,image/png,image/jpeg,application/dicom'
const MAX_MB = 10

interface UploadReportFormProps {
  /** 'nfc_tap' when started from the virtual card */
  source?: 'upload' | 'nfc_tap'
  onUploaded: (file: MedicalFile) => void
  onCancel?: () => void
}

export function UploadReportForm({ source = 'upload', onUploaded, onCancel }: UploadReportFormProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('lab_results')
  const [bodyParts, setBodyParts] = useState<string[]>([])
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [uploading, setUploading] = useState(false)
  // After upload: readings found in the report, waiting for the patient to check them
  const [review, setReview] = useState<{ file: MedicalFile; rows: (ExtractedVital & { keep: boolean })[] } | null>(null)
  const [reportDate, setReportDate] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [saving, setSaving] = useState(false)

  const pick = (f: File | undefined) => {
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024) {
      setErrors((e) => ({ ...e, file: `File is larger than ${MAX_MB} MB` }))
      return
    }
    if (!/\.(pdf|png|jpe?g|dcm)$/i.test(f.name)) {
      setErrors((e) => ({ ...e, file: 'Use a PDF, PNG, JPEG or DICOM file' }))
      return
    }
    setErrors((e) => ({ ...e, file: '' }))
    setFile(f)
    if (!name) setName(f.name.replace(/\.[^.]+$/, '').slice(0, 120))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!file) next.file = 'Choose a file'
    if (bodyParts.length === 0) next.bodyParts = 'Pick at least one body part so doctors only see what they need'
    setErrors(next)
    if (Object.keys(next).length || !file) return

    const form = new FormData()
    form.append('file', file)
    form.append('name', name.trim() || file.name)
    form.append('category', category)
    form.append('bodyParts', bodyParts.join(','))
    form.append('description', description.trim())
    form.append('source', source)

    setUploading(true)
    try {
      const res = await patientApi.uploadFile(form)
      if (res.data) {
        const { analysis, ...uploaded } = res.data
        toast.success('Report uploaded and encrypted')
        if (analysis?.vitals.length) {
          setReview({ file: uploaded, rows: analysis.vitals.map((v) => ({ ...v, keep: true })) })
          return
        }
        if (uploaded.type === 'pdf' && analysis && !analysis.readable) {
          toast('No text could be read from this PDF (it may be a scan), so your vitals were not updated.', { icon: 'ℹ️' })
        } else if (uploaded.type === 'pdf') {
          toast('No vitals were found in this report.', { icon: 'ℹ️' })
        }
        onUploaded(uploaded)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const saveVitals = async () => {
    if (!review) return
    const picked = review.rows.filter((r) => r.keep)
    setSaving(true)
    try {
      await patientApi.saveVitals(
        review.file.id,
        reportDate,
        picked.map(({ type, value, value2, unit }) => ({ type, value, value2, unit }))
      )
      toast.success(picked.length ? 'Your vitals were updated' : 'No readings saved')
      onUploaded(review.file)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the readings')
    } finally {
      setSaving(false)
    }
  }

  const setRow = (i: number, patch: Partial<ExtractedVital & { keep: boolean }>) =>
    setReview((r) => r && { ...r, rows: r.rows.map((row, j) => (j === i ? { ...row, ...patch } : row)) })

  if (review) {
    const numberInput = (i: number, key: 'value' | 'value2', label: string) => (
      <input
        type="number"
        inputMode="decimal"
        step={VITAL_INFO[review.rows[i].type].step}
        aria-label={label}
        value={Number.isFinite(review.rows[i][key]) ? review.rows[i][key] : ''}
        disabled={!review.rows[i].keep}
        onChange={(e) => setRow(i, { [key]: e.target.value === '' ? Number.NaN : Number(e.target.value) })}
        className="w-20 rounded-lg border border-gray-300 px-2 py-1.5 text-right disabled:bg-gray-50 disabled:text-gray-400"
      />
    )
    return (
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-lg bg-medical-50 p-3 text-sm text-gray-700">
          <Activity className="w-5 h-5 text-medical-600 flex-shrink-0 mt-0.5" />
          <p>
            We found these readings in <strong>{review.file.name}</strong>. Check them against the report, fix any that are wrong and untick
            any you do not want on your dashboard. Your doctors see them only for reports you share.
          </p>
        </div>

        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
          {review.rows.map((row, i) => {
            const info = VITAL_INFO[row.type]
            return (
              <li key={row.type} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <label className="flex flex-1 min-w-[150px] items-center gap-2 text-sm font-medium text-gray-900">
                  <input type="checkbox" checked={row.keep} onChange={(e) => setRow(i, { keep: e.target.checked })} className="h-4 w-4 rounded border-gray-300" />
                  {info.label}
                </label>
                <span className="flex items-center gap-1 text-sm text-gray-500">
                  {numberInput(i, 'value', row.type === 'bloodPressure' ? 'Systolic' : info.label)}
                  {row.type === 'bloodPressure' && <>/{numberInput(i, 'value2', 'Diastolic')}</>}
                  <span className="w-12">{info.unit}</span>
                </span>
              </li>
            )
          })}
        </ul>

        <div>
          <label htmlFor="report-date" className="label">Date of the report</label>
          <input
            id="report-date"
            type="date"
            value={reportDate}
            max={format(new Date(), 'yyyy-MM-dd')}
            onChange={(e) => setReportDate(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2"
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => onUploaded(review.file)} disabled={saving}>Skip</Button>
          <Button type="button" onClick={saveVitals} loading={saving} disabled={!reportDate}>Save to my vitals</Button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          onChange={(e) => pick(e.target.files?.[0])}
          aria-label="Choose report file"
        />
        {file ? (
          <div className="flex items-center gap-3 p-3 rounded-lg border border-gray-200">
            <FileText className="w-8 h-8 text-medical-600 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 truncate">{file.name}</p>
              <p className="text-sm text-gray-500">{formatFileSize(file.size)}</p>
            </div>
            <button type="button" className="p-1 rounded hover:bg-gray-100" aria-label="Remove file" onClick={() => setFile(null)}>
              <X className="w-4 h-4 text-gray-500" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              pick(e.dataTransfer.files?.[0])
            }}
            className="w-full flex flex-col items-center gap-2 p-6 rounded-xl border-2 border-dashed border-gray-300 hover:border-medical-400 hover:bg-medical-50/40 transition-colors"
          >
            <Upload className="w-8 h-8 text-gray-400" />
            <span className="font-medium text-gray-700">Choose a report or drop it here</span>
            <span className="text-sm text-gray-500">PDF, PNG, JPEG or DICOM, up to {MAX_MB} MB</span>
          </button>
        )}
        {errors.file && <p className="mt-1 text-sm text-red-600">{errors.file}</p>}
      </div>

      <Input label="Report name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="e.g. Blood test, March 2026" />

      <div>
        <label htmlFor="report-category" className="label">Type of report</label>
        <select
          id="report-category"
          className="w-full rounded-lg border border-gray-300 px-3 py-2"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>

      <BodyPartPicker
        value={bodyParts}
        onChange={setBodyParts}
        label="Which body parts is this report about?"
        helperText="A doctor asking about one body part only sees reports tagged with it."
        error={errors.bodyParts}
      />

      <Textarea label="Notes (optional)" value={description} maxLength={500} rows={2} onChange={(e) => setDescription(e.target.value)} />

      <div className="flex justify-end gap-2">
        {onCancel && <Button type="button" variant="secondary" onClick={onCancel} disabled={uploading}>Cancel</Button>}
        <Button type="submit" loading={uploading} leftIcon={<Upload className="w-4 h-4" />}>Upload securely</Button>
      </div>
    </form>
  )
}
