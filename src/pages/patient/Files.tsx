import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Upload,
  Search,
  Filter,
  ChevronDown,
  MoreVertical,
  Download,
  Eye,
  Trash2,
  FileText,
} from 'lucide-react'
import { Card, CardHeader, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Dropdown } from '../../components/ui/Dropdown'
import { Modal } from '../../components/ui/Modal'
import { UploadReportForm } from '../../components/medical/UploadReportForm'
import { downloadMedicalFile } from '../../lib/files'
import { commonApi } from '../../lib/api'
import { useBodyParts } from '../../hooks/useBodyParts'
import { Tabs, TabPanel } from '../../components/ui/Tabs'
import { useFileStore } from '../../stores/fileStore'
import { patientApi } from '../../lib/api'
import { formatFileSize, formatDate, getFileCategoryLabel, getFileCategoryColor, getFileTypeIcon } from '../../lib/utils'
import { cn } from '../../lib/utils'
import type { FileCategory, MedicalFile } from '../../types'
import toast from 'react-hot-toast'

const categories = [
  { value: 'all', label: 'All Files' },
  { value: 'lab_results', label: 'Lab Results' },
  { value: 'imaging', label: 'Imaging' },
  { value: 'prescriptions', label: 'Prescriptions' },
  { value: 'discharge_summary', label: 'Discharge Summary' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'vaccination', label: 'Vaccination' },
  { value: 'other', label: 'Other' },
] as const

type CategoryValue = typeof categories[number]['value']

export function PatientFiles() {
  const { files, filters, setFilters, getFilteredFiles, setFiles, addFile, deleteFile } = useFileStore()
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<MedicalFile | null>(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [viewModalOpen, setViewModalOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const navigate = useNavigate()


  const loadFiles = useCallback(async () => {
    try {
      const response = await patientApi.getFiles()
      if (response.success && response.data) {
        setFiles(response.data.data)
      }
    } catch (error) {
      toast.error('Failed to load files')
    } finally {
      setIsLoading(false)
    }
  }, [setFiles, setIsLoading])

  useEffect(() => {
    loadFiles()
  }, [loadFiles])

  const [isDeleting, setIsDeleting] = useState(false)
  const handleDelete = async (id: string) => {
    setIsDeleting(true)
    try {
      await patientApi.deleteFile(id)
      deleteFile(id)
      if (selectedFile?.id === id) {
        setViewModalOpen(false)
        setSelectedFile(null)
      }
      toast.success('File deleted')
      setDeleteConfirmId(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete file')
    } finally {
      setIsDeleting(false)
    }
  }
  const fileToDelete = files.find((f) => f.id === deleteConfirmId)

  const filteredFiles = getFilteredFiles()

  const tabs = [
    { id: 'grid', label: 'Grid', icon: <div className="w-4 h-4 grid grid-cols-2 gap-1"><div className="bg-gray-300 rounded" /><div className="bg-gray-300 rounded" /><div className="bg-gray-300 rounded" /><div className="bg-gray-300 rounded" /></div> },
    { id: 'list', label: 'List', icon: <FileText className="w-4 h-4" /> },
  ]

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">My Files</h1>
          <p className="text-gray-600 mt-1">Manage and organize your medical documents</p>
        </div>
        <Button onClick={() => setIsUploadModalOpen(true)} leftIcon={<Upload className="w-4 h-4" />}>
          Upload Files
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-0">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search files..."
                value={filters.search}
                onChange={(e) => setFilters({ search: e.target.value })}
                className="input pl-10"
              />
            </div>
            <Dropdown
              trigger={
                <Button variant="secondary" leftIcon={<Filter className="w-4 h-4" />}>
                  {filters.category === 'all' ? 'All Categories' : categories.find(c => c.value === filters.category)?.label}
                  <ChevronDown className="w-4 h-4" />
                </Button>
              }
              items={categories.map(c => ({ label: c.label, value: c.value }))}
              onSelect={(value) => setFilters({ category: value as CategoryValue })}
              value={filters.category}
            />
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-4 p-4 animate-pulse">
                  <div className="w-12 h-12 rounded-lg bg-gray-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-3/4 bg-gray-200 rounded" />
                    <div className="h-3 w-1/2 bg-gray-200 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
                <FileText className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900">No files found</h3>
              <p className="text-gray-500 mt-1">Upload your first medical document to get started</p>
              <Button className="mt-4" leftIcon={<Upload className="w-4 h-4" />} onClick={() => setIsUploadModalOpen(true)}>
                Upload Files
              </Button>
            </div>
          ) : (
            <>
              <Tabs tabs={tabs} activeTab={view} onChange={(id) => setView(id as 'grid' | 'list')} className="mb-4" />
              <TabPanel id="grid" activeTab={view}>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredFiles.map((file) => (
                    <FileCard
                      key={file.id}
                      file={file}
                      onView={() => { setSelectedFile(file); setViewModalOpen(true); }}
                      onDownload={() => downloadMedicalFile(file)}
                      onDelete={() => setDeleteConfirmId(file.id)}
                      onShare={() => navigate('/nfc')}
                    />
                  ))}
                </div>
              </TabPanel>
              <TabPanel id="list" activeTab={view}>
                <div className="space-y-2">
                  {filteredFiles.map((file) => (
                    <FileRow
                      key={file.id}
                      file={file}
                      onView={() => { setSelectedFile(file); setViewModalOpen(true); }}
                      onDownload={() => downloadMedicalFile(file)}
                      onDelete={() => setDeleteConfirmId(file.id)}
                    />
                  ))}
                </div>
              </TabPanel>
            </>
          )}
        </CardContent>
      </Card>

      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUploaded={(f) => { addFile(f); setIsUploadModalOpen(false) }}
      />

      <ViewFileModal
        isOpen={viewModalOpen}
        onClose={() => { setViewModalOpen(false); setSelectedFile(null); }}
        file={selectedFile}
        onDelete={(id) => setDeleteConfirmId(id)}
      />

      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        onConfirm={() => deleteConfirmId && handleDelete(deleteConfirmId)}
        title="Delete file?"
        message={`"${fileToDelete?.name ?? 'This file'}" will be permanently deleted from your record. Doctors with current access will no longer see it. This cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        loading={isDeleting}
      />
    </div>
  )
}

interface FileCardProps {
  file: {
    id: string
    name: string
    category: string
    size: number
    mimeType: string
    uploadedAt: string
    status?: string
    thumbnailUrl?: string
  }
  onView: () => void
  onDownload: () => void
  onDelete: () => void
  onShare: () => void
}

function FileCard({ file, onView, onDownload, onDelete, onShare }: FileCardProps) {
  return (
    <div className="card-hover p-4 group">
      <div className="relative aspect-video rounded-lg overflow-hidden bg-gray-100 mb-3">
        {file.thumbnailUrl ? (
          <img src={file.thumbnailUrl} alt="" className="w-full h-full object-cover" />
        ) : file.mimeType.startsWith('image/') ? (
          <div className="w-full h-full flex items-center justify-center text-4xl">
            {getFileTypeIcon(file.mimeType)}
          </div>
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className={cn('w-16 h-16 rounded-lg flex items-center justify-center text-2xl', getFileCategoryColor(file.category as FileCategory))}>
              {getFileTypeIcon(file.mimeType)}
            </div>
          </div>
        )}
        <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={onView} className="p-2 rounded-full bg-white/90 hover:bg-white shadow-lg" aria-label="View">
            <Eye className="w-4 h-4 text-gray-600" />
          </button>
          <button onClick={onDownload} className="p-2 rounded-full bg-white/90 hover:bg-white shadow-lg" aria-label="Download">
            <Download className="w-4 h-4 text-gray-600" />
          </button>
        </div>
      </div>
      <div className="space-y-2">
        <h3 className="font-medium text-gray-900 truncate" title={file.name}>{file.name}</h3>
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Badge variant="default" className={getFileCategoryColor(file.category as FileCategory)} size="sm">
            {getFileCategoryLabel(file.category as FileCategory)}
          </Badge>
          <span>{formatFileSize(file.size)}</span>
          <span className="text-gray-300">•</span>
          <span>{formatDate(file.uploadedAt)}</span>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <StatusBadge status={file.status || 'uploaded'} />
          <div className="flex items-center gap-1">
          <button onClick={onDelete} className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-600" aria-label={`Delete ${file.name}`} title="Delete">
            <Trash2 className="w-4 h-4" />
          </button>
          <Dropdown
            trigger={
              <button className="p-1 rounded hover:bg-gray-100" aria-label="More options">
                <MoreVertical className="w-4 h-4 text-gray-400" />
              </button>
            }
            items={[
              { label: 'View', value: 'view', icon: <Eye className="w-4 h-4" /> },
              { label: 'Download', value: 'download', icon: <Download className="w-4 h-4" /> },
              { label: 'Share', value: 'share', icon: <FileText className="w-4 h-4" /> },
              { label: 'Delete', value: 'delete', icon: <Trash2 className="w-4 h-4" />, danger: true },
            ]}
            onSelect={(value) => {
              if (value === 'view') onView()
              else if (value === 'download') onDownload()
              else if (value === 'share') onShare()
              else if (value === 'delete') onDelete()
            }}
            align="right"
          />
          </div>
        </div>
      </div>
    </div>
  )
}

interface FileRowProps {
  file: {
    id: string
    name: string
    category: string
    size: number
    mimeType: string
    uploadedAt: string
    status?: string
  }
  onView: () => void
  onDownload: () => void
  onDelete: () => void
}

function FileRow({ file, onView, onDownload, onDelete }: FileRowProps) {
  return (
    <div className="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-50 transition-colors">
      <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', getFileCategoryColor(file.category as FileCategory))}>
        {getFileTypeIcon(file.mimeType)}
      </div>
      <div className="flex-1 min-w-0">
        <button onClick={onView} className="font-medium text-gray-900 hover:text-medical-600 text-left truncate">
          {file.name}
        </button>
        <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5">
          <Badge variant="default" className={getFileCategoryColor(file.category as FileCategory)} size="sm">
            {getFileCategoryLabel(file.category as FileCategory)}
          </Badge>
          <span>{formatFileSize(file.size)}</span>
          <span className="text-gray-300">•</span>
          <span>{formatDate(file.uploadedAt)}</span>
        </div>
      </div>
      <StatusBadge status={file.status || 'uploaded'} />
      <div className="flex items-center gap-2">
        <button onClick={onDownload} className="p-2 rounded hover:bg-gray-100" aria-label="Download">
          <Download className="w-4 h-4 text-gray-500" />
        </button>
        <button onClick={onView} className="p-2 rounded hover:bg-gray-100" aria-label="View">
          <Eye className="w-4 h-4 text-gray-500" />
        </button>
        <button onClick={onDelete} className="p-2 rounded hover:bg-red-50 text-gray-500 hover:text-red-600" aria-label={`Delete ${file.name}`} title="Delete">
          <Trash2 className="w-4 h-4" />
        </button>
        <Dropdown
          trigger={
            <button className="p-2 rounded hover:bg-gray-100" aria-label="More options">
              <MoreVertical className="w-4 h-4 text-gray-500" />
            </button>
          }
          items={[
            { label: 'Download', value: 'download', icon: <Download className="w-4 h-4" /> },
            { label: 'Share', value: 'share', icon: <FileText className="w-4 h-4" /> },
            { label: 'Delete', value: 'delete', icon: <Trash2 className="w-4 h-4" />, danger: true },
          ]}
          onSelect={(value) => {
            if (value === 'download') onDownload()
            else if (value === 'delete') onDelete()
          }}
          align="right"
        />
      </div>
    </div>
  )
}

interface UploadModalProps {
  isOpen: boolean
  onClose: () => void
  onUploaded: (file: MedicalFile) => void
}

function UploadModal({ isOpen, onClose, onUploaded }: UploadModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Upload a medical report"
      description="Files are checked and encrypted before they are stored."
      size="lg"
    >
      <UploadReportForm onUploaded={onUploaded} onCancel={onClose} />
    </Modal>
  )
}

interface ViewFileModalProps {
  isOpen: boolean
  onClose: () => void
  file: MedicalFile | null
  onDelete: (id: string) => void
}

function ViewFileModal({ isOpen, onClose, file, onDelete }: ViewFileModalProps) {
  const { nameOf } = useBodyParts()
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const isImage = !!file && (file.mimeType === 'image/png' || file.mimeType === 'image/jpeg')

  // Images are previewed from an authenticated, in-memory blob (never a public URL)
  useEffect(() => {
    if (!isOpen || !file || !isImage) return
    let url: string | null = null
    let cancelled = false
    commonApi.downloadFile(file.id)
      .then((blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setPreviewUrl(url)
      })
      .catch(() => !cancelled && setPreviewUrl(null))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
      setPreviewUrl(null)
    }
  }, [isOpen, file, isImage])

  if (!file) return null

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={file.name} size="xl">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={cn('w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0', getFileCategoryColor(file.category as FileCategory))}>
              {getFileTypeIcon(file.mimeType)}
            </div>
            <div className="min-w-0">
              <p className="font-medium text-gray-900 truncate">{file.name}</p>
              <p className="text-sm text-gray-500">
                {getFileCategoryLabel(file.category as FileCategory)} • {formatFileSize(file.size)} • {formatDate(file.uploadedAt)}
              </p>
            </div>
          </div>
          <StatusBadge status={file.status || 'uploaded'} />
        </div>

        {file.bodyParts && file.bodyParts.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {file.bodyParts.map((b) => <Badge key={b} variant="medical" size="sm">{nameOf(b)}</Badge>)}
            {file.source === 'nfc_tap' && <Badge variant="gray" size="sm">Added by card tap</Badge>}
          </div>
        )}

        <div className="aspect-video rounded-lg bg-gray-100 overflow-hidden flex items-center justify-center">
          {isImage && previewUrl ? (
            <img src={previewUrl} alt={file.name} className="w-full h-full object-contain" />
          ) : (
            <div className="flex flex-col items-center justify-center text-gray-500 p-6 text-center">
              <FileText className="w-16 h-16 mb-4" />
              <p>{isImage ? 'Loading preview...' : 'Download the file to open it'}</p>
            </div>
          )}
        </div>

        {file.description && (
          <div className="p-4 bg-gray-50 rounded-lg">
            <h4 className="font-medium text-gray-900 mb-2">Notes</h4>
            <p className="text-gray-600">{file.description}</p>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
          <Button variant="danger" leftIcon={<Trash2 className="w-4 h-4" />} onClick={() => onDelete(file.id)} className="mr-auto">
            Delete
          </Button>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button leftIcon={<Download className="w-4 h-4" />} onClick={() => downloadMedicalFile(file)}>
            Download
          </Button>
        </div>
      </div>
    </Modal>
  )
}

interface ConfirmDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmText?: string
  variant?: 'danger' | 'primary'
  loading?: boolean
}

function ConfirmDialog({ isOpen, onClose, onConfirm, title, message, confirmText = 'Confirm', variant = 'primary', loading = false }: ConfirmDialogProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-medical-lg animate-scale-in" onClick={(e) => e.stopPropagation()}>
        <div className="p-6">
          <h3 id="confirm-title" className="text-lg font-semibold text-gray-900">{title}</h3>
          <p className="mt-2 text-gray-600">{message}</p>
        </div>
        <div className="p-6 border-t border-gray-100 flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button variant={variant} onClick={onConfirm} loading={loading}>{confirmText}</Button>
        </div>
      </div>
    </div>
  )
}