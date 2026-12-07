import { create } from 'zustand'
import type { MedicalFile, UploadProgress, FileCategory } from '../types'

interface FileState {
  files: MedicalFile[]
  uploadProgress: UploadProgress[]
  selectedFiles: string[]
  isUploading: boolean
  filters: {
    category: FileCategory | 'all' | string
    search: string
    dateRange: { from: Date | null; to: Date | null }
  }
  setFiles: (files: MedicalFile[]) => void
  addFile: (file: MedicalFile) => void
  updateFile: (id: string, updates: Partial<MedicalFile>) => void
  deleteFile: (id: string) => void
  setUploadProgress: (progress: UploadProgress[]) => void
  updateUploadProgress: (fileId: string, progress: Partial<UploadProgress>) => void
  setSelectedFiles: (ids: string[]) => void
  toggleFileSelection: (id: string) => void
  clearSelection: () => void
  setIsUploading: (uploading: boolean) => void
  setFilters: (filters: Partial<FileState['filters']>) => void
  getFilesByCategory: (category: FileCategory | 'all') => MedicalFile[]
  getFilteredFiles: () => MedicalFile[]
}

export const useFileStore = create<FileState>((set, get) => ({
  files: [],
  uploadProgress: [],
  selectedFiles: [],
  isUploading: false,
  filters: {
    category: 'all',
    search: '',
    dateRange: { from: null, to: null },
  },

  setFiles: (files) => set({ files }),

  addFile: (file) => set((state) => ({ files: [file, ...state.files] })),

  updateFile: (id, updates) =>
    set((state) => ({
      files: state.files.map((f) => (f.id === id ? { ...f, ...updates } : f)),
    })),

  deleteFile: (id) =>
    set((state) => ({
      files: state.files.filter((f) => f.id !== id),
      selectedFiles: state.selectedFiles.filter((s) => s !== id),
    })),

  setUploadProgress: (progress) => set({ uploadProgress: progress }),

  updateUploadProgress: (fileId, progress) =>
    set((state) => ({
      uploadProgress: state.uploadProgress.map((p) =>
        p.fileId === fileId ? { ...p, ...progress } : p
      ),
    })),

  setSelectedFiles: (ids) => set({ selectedFiles: ids }),

  toggleFileSelection: (id) =>
    set((state) => ({
      selectedFiles: state.selectedFiles.includes(id)
        ? state.selectedFiles.filter((s) => s !== id)
        : [...state.selectedFiles, id],
    })),

  clearSelection: () => set({ selectedFiles: [] }),

  setIsUploading: (uploading) => set({ isUploading: uploading }),

  setFilters: (filters) =>
    set((state) => ({
      filters: { ...state.filters, ...filters },
    })),

  getFilesByCategory: (category) => {
    const { files } = get()
    if (category === 'all') return files
    return files.filter((f) => f.category === category)
  },

  getFilteredFiles: () => {
    const { files, filters } = get()
    let result = files

    if (filters.category !== 'all') {
      result = result.filter((f) => f.category === filters.category)
    }

    if (filters.search) {
      const search = filters.search.toLowerCase()
      result = result.filter(
        (f) =>
          f.name.toLowerCase().includes(search) ||
          f.tags.some((t) => t.toLowerCase().includes(search)) ||
          f.description?.toLowerCase().includes(search)
      )
    }

    if (filters.dateRange.from) {
      result = result.filter(
        (f) => new Date(f.uploadedAt) >= filters.dateRange.from!
      )
    }

    if (filters.dateRange.to) {
      result = result.filter(
        (f) => new Date(f.uploadedAt) <= filters.dateRange.to!
      )
    }

    return result.sort(
      (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
    )
  },
}))

export const useFiles = () => useFileStore((state) => state.files)
export const useFilteredFiles = () => useFileStore((state) => state.getFilteredFiles())
export const useFileActions = () =>
  useFileStore((state) => ({
    setFiles: state.setFiles,
    addFile: state.addFile,
    updateFile: state.updateFile,
    deleteFile: state.deleteFile,
    setUploadProgress: state.setUploadProgress,
    updateUploadProgress: state.updateUploadProgress,
    setSelectedFiles: state.setSelectedFiles,
    toggleFileSelection: state.toggleFileSelection,
    clearSelection: state.clearSelection,
    setIsUploading: state.setIsUploading,
    setFilters: state.setFilters,
    getFilesByCategory: state.getFilesByCategory,
  }))
export const useUploadProgress = () => useFileStore((state) => state.uploadProgress)
export const useIsUploading = () => useFileStore((state) => state.isUploading)
export const useSelectedFiles = () => useFileStore((state) => state.selectedFiles)