import { HTMLAttributes, forwardRef } from 'react'
import { cn } from '../../lib/utils'

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'medical' | 'alert' | 'success' | 'danger' | 'gray'
  size?: 'sm' | 'md'
  dot?: boolean
  dotColor?: string
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', size = 'md', dot, dotColor, children, ...props }, ref) => {
    const variants = {
      default: 'bg-gray-100 text-gray-800',
      primary: 'bg-primary-100 text-primary-800',
      medical: 'bg-medical-100 text-medical-800',
      alert: 'bg-alert-100 text-alert-800',
      success: 'bg-green-100 text-green-800',
      danger: 'bg-red-100 text-red-800',
      gray: 'bg-gray-100 text-gray-800',
    }

    const sizes = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-2.5 py-0.5 text-xs',
    }

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full font-medium',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {dot && (
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: dotColor || 'currentColor' }}
          />
        )}
        {children}
      </span>
    )
  }
)

Badge.displayName = 'Badge'

interface StatusBadgeProps {
  status: string
}

const statusColors: Record<string, { bg: string; text: string; dot: string }> = {
  pending: { bg: 'bg-alert-100', text: 'text-alert-800', dot: '#f59e0b' },
  otp_sent: { bg: 'bg-medical-100', text: 'text-medical-800', dot: '#0ea5e9' },
  approved: { bg: 'bg-primary-100', text: 'text-primary-800', dot: '#16a34a' },
  rejected: { bg: 'bg-red-100', text: 'text-red-800', dot: '#ef4444' },
  expired: { bg: 'bg-gray-100', text: 'text-gray-800', dot: '#9ca3af' },
  revoked: { bg: 'bg-red-100', text: 'text-red-800', dot: '#ef4444' },
  uploaded: { bg: 'bg-primary-100', text: 'text-primary-800', dot: '#16a34a' },
  processing: { bg: 'bg-medical-100', text: 'text-medical-800', dot: '#0ea5e9' },
  error: { bg: 'bg-red-100', text: 'text-red-800', dot: '#ef4444' },
  active: { bg: 'bg-primary-100', text: 'text-primary-800', dot: '#16a34a' },
  inactive: { bg: 'bg-gray-100', text: 'text-gray-800', dot: '#9ca3af' },
  verified: { bg: 'bg-primary-100', text: 'text-primary-800', dot: '#16a34a' },
  unverified: { bg: 'bg-alert-100', text: 'text-alert-800', dot: '#f59e0b' },
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const colors = statusColors[status.toLowerCase()] || statusColors.pending
  const label = status
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

  return (
    <Badge variant="default" dot dotColor={colors.dot} className={cn(colors.bg, colors.text)}>
      {label}
    </Badge>
  )
}