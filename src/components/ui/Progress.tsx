import { cn } from '../../lib/utils'

interface ProgressProps {
  value: number
  max?: number
  className?: string
  showLabel?: boolean
  label?: string
  variant?: 'default' | 'success' | 'warning' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  animated?: boolean
}

export function Progress({
  value,
  max = 100,
  className,
  showLabel = false,
  label,
  variant = 'default',
  size = 'md',
  animated = false,
}: ProgressProps) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100)

  const variants = {
    default: 'bg-medical-600',
    success: 'bg-primary-600',
    warning: 'bg-alert-600',
    danger: 'bg-red-600',
  }

  const sizes = {
    sm: 'h-1.5',
    md: 'h-2.5',
    lg: 'h-4',
  }

  return (
    <div className={cn('w-full', className)}>
      {(showLabel || label) && (
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-sm font-medium text-gray-700">{label || 'Progress'}</span>
          {showLabel && <span className="text-sm text-gray-500">{Math.round(percentage)}%</span>}
        </div>
      )}
      <div
        className={cn(
          'relative overflow-hidden rounded-full bg-gray-200',
          sizes[size]
        )}
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label || 'Progress'}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500 ease-out',
            variants[variant],
            animated && 'animate-pulse'
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

interface CircularProgressProps {
  value: number
  max?: number
  size?: number
  strokeWidth?: number
  className?: string
  showValue?: boolean
  variant?: 'default' | 'success' | 'warning' | 'danger'
  label?: string
}

export function CircularProgress({
  value,
  max = 100,
  size = 64,
  strokeWidth = 6,
  className,
  showValue = true,
  variant = 'default',
  label,
}: CircularProgressProps) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100)
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (percentage / 100) * circumference

  const variants = {
    default: 'text-medical-600',
    success: 'text-primary-600',
    warning: 'text-alert-600',
    danger: 'text-red-600',
  }

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)}>
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          className="text-gray-200"
          strokeWidth={strokeWidth}
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        <circle
          className={cn(
            'transition-all duration-500 ease-out',
            variants[variant]
          )}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
      </svg>
      {(showValue || label) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {showValue && (
            <span className="font-semibold text-gray-900">
              {Math.round(percentage)}%
            </span>
          )}
          {label && <span className="text-xs text-gray-500">{label}</span>}
        </div>
      )}
    </div>
  )
}

interface StepProgressProps {
  steps: Array<{ label: string; completed?: boolean; current?: boolean }>
  className?: string
  orientation?: 'horizontal' | 'vertical'
}

export function StepProgress({
  steps,
  className,
  orientation = 'horizontal',
}: StepProgressProps) {
  return (
    <div className={cn('flex', orientation === 'vertical' ? 'flex-col' : '', className)}>
      {steps.map((step, index) => (
        <div
          key={step.label}
          className={cn(
            'flex items-center',
            orientation === 'horizontal' ? 'flex-1' : 'w-full'
          )}
        >
          <div className="relative flex items-center">
            {orientation === 'horizontal' && index < steps.length - 1 && (
              <div
                className={cn(
                  'absolute top-1/2 left-1/2 h-0.5 w-full -translate-y-1/2 z-0',
                  step.completed ? 'bg-primary-500' : 'bg-gray-200'
                )}
              />
            )}
            {orientation === 'vertical' && index < steps.length - 1 && (
              <div
                className={cn(
                  'absolute top-1/2 left-1/2 w-0.5 h-full -translate-x-1/2 z-0',
                  step.completed ? 'bg-primary-500' : 'bg-gray-200'
                )}
              />
            )}
            <div
              className={cn(
                'relative z-10 w-6 h-6 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-300',
                step.completed
                  ? 'bg-primary-500 text-white'
                  : step.current
                  ? 'bg-medical-500 text-white ring-4 ring-medical-500/20'
                  : 'bg-gray-100 text-gray-400'
              )}
            >
              {step.completed && (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              )}
              {!step.completed && !step.current && index + 1}
            </div>
          </div>
          <div
            className={cn(
              'ml-3 text-sm font-medium',
              orientation === 'vertical' ? 'ml-4 mt-1' : '',
              step.completed ? 'text-gray-900' : step.current ? 'text-medical-600' : 'text-gray-500'
            )}
          >
            {step.label}
          </div>
        </div>
      ))}
    </div>
  )
}