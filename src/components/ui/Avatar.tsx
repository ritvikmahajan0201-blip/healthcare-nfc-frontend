import { cn } from '../../lib/utils'
import { getInitials } from '../../lib/utils'

interface AvatarProps {
  src?: string | null
  alt?: string
  name?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
  shape?: 'circle' | 'square'
  status?: 'online' | 'offline' | 'busy' | 'away'
  className?: string
}

export function Avatar({
  src,
  alt,
  name,
  size = 'md',
  shape = 'circle',
  status,
  className,
}: AvatarProps) {
  const sizes = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-base',
    lg: 'w-12 h-12 text-lg',
    xl: 'w-16 h-16 text-xl',
    '2xl': 'w-24 h-24 text-2xl',
  }

  const statusSizes = {
    xs: 'w-1.5 h-1.5',
    sm: 'w-2 h-2',
    md: 'w-2.5 h-2.5',
    lg: 'w-3 h-3',
    xl: 'w-4 h-4',
    '2xl': 'w-5 h-5',
  }

  const statusColors = {
    online: 'bg-primary-500',
    offline: 'bg-gray-400',
    busy: 'bg-red-500',
    away: 'bg-alert-500',
  }

  const initials = name ? getInitials(name) : '?'

  return (
    <div className={cn('relative inline-flex shrink-0', className)}>
      {src ? (
        <img
          src={src}
          alt={alt || name || 'Avatar'}
          className={cn(
            sizes[size],
            shape === 'circle' ? 'rounded-full' : 'rounded-lg',
            'object-cover'
          )}
        />
      ) : (
        <div
          className={cn(
            sizes[size],
            shape === 'circle' ? 'rounded-full' : 'rounded-lg',
            'bg-medical-100 text-medical-700 flex items-center justify-center font-medium',
            'select-none'
          )}
          aria-label={name || 'User avatar'}
        >
          {initials}
        </div>
      )}
      {status && (
        <span
          className={cn(
            'absolute bottom-0 right-0 border-2 border-white',
            shape === 'circle' ? 'rounded-full' : 'rounded',
            statusSizes[size],
            statusColors[status]
          )}
          aria-label={`${status} status`}
        />
      )}
    </div>
  )
}

interface AvatarGroupProps {
  avatars: Array<{ src?: string; name?: string; alt?: string }>
  max?: number
  size?: AvatarProps['size']
  className?: string
}

export function AvatarGroup({ avatars, max = 5, size = 'md', className }: AvatarGroupProps) {
  const visibleAvatars = avatars.slice(0, max)
  const remainingCount = avatars.length - max

  const overlaps = {
    xs: '-space-x-1',
    sm: '-space-x-1.5',
    md: '-space-x-2',
    lg: '-space-x-2.5',
    xl: '-space-x-3',
    '2xl': '-space-x-4',
  }

  return (
    <div className={cn('flex', overlaps[size], className)} aria-label={`${avatars.length} users`}>
      {visibleAvatars.map((avatar, index) => (
        <Avatar
          key={index}
          src={avatar.src}
          name={avatar.name}
          alt={avatar.alt}
          size={size}
          className="ring-2 ring-white"
        />
      ))}
      {remainingCount > 0 && (
        <div
          className={cn(
            'flex items-center justify-center font-medium text-gray-600 bg-gray-100 border-2 border-white',
            size === 'xs' ? 'w-6 h-6 text-xs' : '',
            size === 'sm' ? 'w-8 h-8 text-sm' : '',
            size === 'md' ? 'w-10 h-10 text-base' : '',
            size === 'lg' ? 'w-12 h-12 text-lg' : '',
            size === 'xl' ? 'w-16 h-16 text-xl' : '',
            size === '2xl' ? 'w-24 h-24 text-2xl' : '',
            'rounded-full'
          )}
        >
          +{remainingCount}
        </div>
      )}
    </div>
  )
}