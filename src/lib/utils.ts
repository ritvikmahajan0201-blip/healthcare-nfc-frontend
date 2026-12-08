import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNow, parseISO } from 'date-fns'
import type { FileCategory, AccessRequestStatus } from '../types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

export function formatDate(dateString: string): string {
  try {
    return format(parseISO(dateString), 'MMM d, yyyy')
  } catch {
    return dateString
  }
}

export function formatDateTime(dateString: string): string {
  try {
    return format(parseISO(dateString), 'MMM d, yyyy h:mm a')
  } catch {
    return dateString
  }
}

export function formatRelativeTime(dateString: string): string {
  try {
    return formatDistanceToNow(parseISO(dateString), { addSuffix: true })
  } catch {
    return dateString
  }
}

export function getFileTypeIcon(mimeType: string): string {
  if (mimeType.startsWith('image/')) return '🖼️'
  if (mimeType === 'application/pdf') return '📄'
  if (mimeType.includes('word') || mimeType.includes('document')) return '📝'
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return '📊'
  if (mimeType.includes('powerpoint') || mimeType.includes('presentation')) return '📈'
  if (mimeType.startsWith('video/')) return '🎥'
  if (mimeType.startsWith('audio/')) return '🎵'
  if (mimeType === 'text/plain') return '📄'
  return '📎'
}

export function getFileCategoryLabel(category: FileCategory): string {
  const labels: Record<FileCategory, string> = {
    lab_results: 'Lab Results',
    imaging: 'Imaging',
    prescriptions: 'Prescriptions',
    discharge_summary: 'Discharge Summary',
    insurance: 'Insurance',
    vaccination: 'Vaccination',
    other: 'Other',
  }
  return labels[category] || category
}

export function getFileCategoryColor(category: FileCategory): string {
  const colors: Record<FileCategory, string> = {
    lab_results: 'bg-blue-100 text-blue-800',
    imaging: 'bg-purple-100 text-purple-800',
    prescriptions: 'bg-green-100 text-green-800',
    discharge_summary: 'bg-orange-100 text-orange-800',
    insurance: 'bg-indigo-100 text-indigo-800',
    vaccination: 'bg-pink-100 text-pink-800',
    other: 'bg-gray-100 text-gray-800',
  }
  return colors[category] || 'bg-gray-100 text-gray-800'
}

export function getAccessRequestStatusLabel(status: AccessRequestStatus): string {
  const labels: Record<AccessRequestStatus, string> = {
    pending: 'Pending',
    otp_sent: 'OTP Sent',
    approved: 'Approved',
    rejected: 'Rejected',
    expired: 'Expired',
    revoked: 'Revoked',
  }
  return labels[status] || status
}

export function getAccessRequestStatusColor(status: AccessRequestStatus): string {
  const colors: Record<AccessRequestStatus, string> = {
    pending: 'bg-alert-100 text-alert-800',
    otp_sent: 'bg-medical-100 text-medical-800',
    approved: 'bg-primary-100 text-primary-800',
    rejected: 'bg-red-100 text-red-800',
    expired: 'bg-gray-100 text-gray-800',
    revoked: 'bg-red-100 text-red-800',
  }
  return colors[status] || 'bg-gray-100 text-gray-800'
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

export function throttle<T extends (...args: unknown[]) => unknown>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args)
      inThrottle = true
      setTimeout(() => (inThrottle = false), limit)
    }
  }
}

export function validateFileType(file: File, allowedTypes: string[]): boolean {
  return allowedTypes.some((type) => file.type.match(type))
}

export function validateFileSize(file: File, maxSizeMB: number): boolean {
  return file.size <= maxSizeMB * 1024 * 1024
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export function maskPhone(phone: string): string {
  if (phone.length <= 4) return phone
  return phone.slice(0, -4).replace(/\d/g, '*') + phone.slice(-4)
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (local.length <= 2) return email
  return local[0] + '*'.repeat(local.length - 2) + local[local.length - 1] + '@' + domain
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str
  return str.slice(0, length) + '...'
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function copyToClipboard(text: string): Promise<void> {
  return navigator.clipboard.writeText(text)
}

export function downloadFile(url: string, filename: string): void {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

export function parseJwt(token: string): Record<string, unknown> | null {
  try {
    const base64Url = token.split('.')[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )
    return JSON.parse(jsonPayload)
  } catch {
    return null
  }
}
/**
 * Open a URL in a new tab only if it is http(s) or same-origin, with no opener/referrer.
 * Blocks javascript:/data: URLs and reverse-tabnabbing.
 */
export function openSafeUrl(url: string | undefined | null): void {
  if (!url) return
  try {
    const parsed = new URL(url, window.location.origin)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return
    window.open(parsed.href, '_blank', 'noopener,noreferrer')
  } catch {
    // malformed URL - ignore
  }
}
