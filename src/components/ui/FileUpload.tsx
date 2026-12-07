import { useCallback, useRef, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import {
  Upload,
  X,
  CheckCircle,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { formatFileSize, getFileTypeIcon, validateFileType, validateFileSize, generateId } from '../../lib/utils'
import { Button } from './Button'
import { Progress } from './Progress'
import { Badge } from './Badge'

interface FileUploadProps {
  onUpload: (files: File[]) => Promise<void>
  accept?: Record<string, string[]>
  maxSizeMB?: number
  maxFiles?: number
  multiple?: boolean
  disabled?: boolean
  className?: string
}

const DEFAULT_ACCEPT = {
  'application/pdf': ['.pdf'],
  'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.ms-excel': ['.xls'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'text/plain': ['.txt'],
}

interface UploadFile {
  id: string
  file: File
  preview?: string
  progress: number
  status: 'pending' | 'uploading' | 'completed' | 'error'
  error?: string
}

export function FileUpload({
  onUpload,
  accept = DEFAULT_ACCEPT,
  maxSizeMB = 50,
  maxFiles = 10,
  multiple = true,
  disabled = false,
  className,
}: FileUploadProps) {
  const [uploadFiles, setUploadFiles] = useState<UploadFile[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  const onDrop = useCallback(
    (accepted: File[]) => {
      if (disabled) return

      const newFiles: UploadFile[] = accepted
        .filter((file) => {
          if (!validateFileType(file, Object.keys(accept))) {
            return false
          }
          if (!validateFileSize(file, maxSizeMB)) {
            return false
          }
          return true
        })
        .slice(0, maxFiles - uploadFiles.length)
        .map((file) => ({
          id: generateId(),
          file,
          preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
          progress: 0,
          status: 'pending' as const,
        }))

      setUploadFiles((prev) => [...prev, ...newFiles])
    },
    [accept, disabled, maxFiles, maxSizeMB, uploadFiles.length]
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    maxSize: maxSizeMB * 1024 * 1024,
    maxFiles: maxFiles - uploadFiles.length,
    multiple,
    disabled,
    noClick: false,
    noKeyboard: false,
  })

  const removeFile = (id: string) => {
    setUploadFiles((prev) => {
      const file = prev.find((f) => f.id === id)
      if (file?.preview) URL.revokeObjectURL(file.preview)
      return prev.filter((f) => f.id !== id)
    })
  }

  const retryUpload = async (id: string) => {
    setUploadFiles((prev) =>
      prev.map((f) =>
        f.id === id ? { ...f, status: 'pending' as const, progress: 0, error: undefined } : f
      )
    )
    const file = uploadFiles.find((f) => f.id === id)
    if (file) await uploadSingleFile(file)
  }

  const uploadSingleFile = async (uploadFile: UploadFile) => {
    setUploadFiles((prev) =>
      prev.map((f) =>
        f.id === uploadFile.id ? { ...f, status: 'uploading' as const } : f
      )
    )

    try {
      // Simulate progress
      for (let i = 0; i <= 100; i += 10) {
        await new Promise((resolve) => setTimeout(resolve, 50))
        setUploadFiles((prev) =>
          prev.map((f) =>
            f.id === uploadFile.id ? { ...f, progress: i } : f
          )
        )
      }

      await onUpload([uploadFile.file])

      setUploadFiles((prev) =>
        prev.map((f) =>
          f.id === uploadFile.id
            ? { ...f, status: 'completed' as const, progress: 100 }
            : f
        )
      )

      // Remove completed file after delay
      setTimeout(() => {
        setUploadFiles((prev) => {
          const f = prev.find((f) => f.id === uploadFile.id)
          if (f?.preview) URL.revokeObjectURL(f.preview)
          return prev.filter((f) => f.id !== uploadFile.id)
        })
      }, 1000)
    } catch (error) {
      setUploadFiles((prev) =>
        prev.map((f) =>
          f.id === uploadFile.id
            ? {
                ...f,
                status: 'error' as const,
                error: error instanceof Error ? error.message : 'Upload failed',
              }
            : f
        )
      )
    }
  }

  const handleUploadAll = async () => {
    const pendingFiles = uploadFiles.filter((f) => f.status === 'pending')
    for (const file of pendingFiles) {
      await uploadSingleFile(file)
    }
  }

  const hasPending = uploadFiles.some((f) => f.status === 'pending')
  const isUploading = uploadFiles.some((f) => f.status === 'uploading')

  return (
    <div className={cn('space-y-4', className)}>
      <div
        {...getRootProps()}
        className={cn(
          'relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200',
          'hover:border-medical-400 hover:bg-medical-50',
          isDragActive && 'border-medical-500 bg-medical-50',
          disabled && 'opacity-50 cursor-not-allowed',
          uploadFiles.length > 0 && 'border-gray-200 bg-white'
        )}
        role="button"
        tabIndex={0}
        aria-label="File upload dropzone"
      >
        <input {...getInputProps()} ref={fileInputRef} />
        <Upload className="mx-auto w-12 h-12 text-gray-300 mb-4" />
        {uploadFiles.length === 0 ? (
          <>
            <p className="text-lg font-medium text-gray-900 mb-1">
              Drag & drop files here, or click to browse
            </p>
            <p className="text-sm text-gray-500 mb-4">
              Supports: PDF, Images, Documents, Spreadsheets (Max {maxSizeMB}MB each)
            </p>
            <Button variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={disabled}>
              Choose Files
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm font-medium text-gray-700 mb-3">
              {uploadFiles.length} file{uploadFiles.length !== 1 ? 's' : ''} ready to upload
            </p>
            <div className="flex justify-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()} disabled={disabled || uploadFiles.length >= maxFiles}>
                Add More
              </Button>
              {hasPending && (
                <Button variant="primary" size="sm" onClick={handleUploadAll} disabled={isUploading}>
                  Upload All
                </Button>
              )}
            </div>
          </>
        )}
      </div>

      {uploadFiles.length > 0 && (
        <div className="space-y-3" role="list" aria-label="Files to upload">
          {uploadFiles.map((uploadFile) => (
            <div
              key={uploadFile.id}
              className={cn(
                'flex items-center gap-4 p-4 bg-white rounded-lg border',
                uploadFile.status === 'error' && 'border-red-200 bg-red-50',
                uploadFile.status === 'completed' && 'border-primary-200 bg-primary-50',
                'border-gray-200'
              )}
              role="listitem"
            >
              <div className="relative w-12 h-12 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100">
                {uploadFile.preview ? (
                  <img src={uploadFile.preview} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-2xl">
                    {getFileTypeIcon(uploadFile.file.type)}
                  </div>
                )}
                {uploadFile.status === 'completed' && (
                  <div className="absolute inset-0 bg-primary-600/80 flex items-center justify-center">
                    <CheckCircle className="w-6 h-6 text-white" />
                  </div>
                )}
                {uploadFile.status === 'error' && (
                  <div className="absolute inset-0 bg-red-600/80 flex items-center justify-center">
                    <AlertCircle className="w-6 h-6 text-white" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {uploadFile.file.name}
                  </p>
                  <Badge
                    variant={
                      uploadFile.status === 'completed'
                        ? 'success'
                        : uploadFile.status === 'error'
                        ? 'danger'
                        : uploadFile.status === 'uploading'
                        ? 'medical'
                        : 'gray'
                    }
                    size="sm"
                  >
                    {uploadFile.status === 'pending' && 'Pending'}
                    {uploadFile.status === 'uploading' && 'Uploading...'}
                    {uploadFile.status === 'completed' && 'Completed'}
                    {uploadFile.status === 'error' && 'Failed'}
                  </Badge>
                </div>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-xs text-gray-500">
                    {formatFileSize(uploadFile.file.size)}
                  </span>
                  {uploadFile.status === 'uploading' && (
                    <Progress value={uploadFile.progress} className="flex-1 max-w-xs" size="sm" />
                  )}
                  {uploadFile.status === 'error' && (
                    <span className="text-xs text-red-600">{uploadFile.error}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {uploadFile.status === 'pending' && !isUploading && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => uploadSingleFile(uploadFile)}
                    aria-label={`Upload ${uploadFile.file.name}`}
                  >
                    <Upload className="w-4 h-4" />
                  </Button>
                )}
                {uploadFile.status === 'error' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => retryUpload(uploadFile.id)}
                    aria-label={`Retry upload for ${uploadFile.file.name}`}
                  >
                    <Loader2 className="w-4 h-4" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeFile(uploadFile.id)}
                  aria-label={`Remove ${uploadFile.file.name}`}
                  className="text-gray-400 hover:text-red-600"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}