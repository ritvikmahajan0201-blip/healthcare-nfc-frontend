import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Upload, FileText, X } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input, Textarea } from '../ui/Input'
import { BodyPartPicker } from './BodyPartPicker'
import { patientApi } from '../../lib/api'
import { formatFileSize } from '../../lib/utils'
import type { MedicalFile } from '../../types'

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
        toast.success('Report uploaded and encrypted')
        onUploaded(res.data)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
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
