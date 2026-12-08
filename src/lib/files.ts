import toast from 'react-hot-toast'
import { commonApi } from './api'

/** Save a Blob to disk via a temporary object URL */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'file'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Fetch a medical file with the user's session (and grant, for doctors) and save it */
export async function downloadMedicalFile(file: { id: string; originalName?: string; name: string }, requestId?: string) {
  try {
    const blob = await commonApi.downloadFile(file.id, requestId)
    saveBlob(blob, file.originalName || file.name)
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'Download failed')
  }
}
