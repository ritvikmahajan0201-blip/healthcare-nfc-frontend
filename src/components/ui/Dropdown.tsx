import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Check } from 'lucide-react'
import { cn } from '../../lib/utils'
import { Button } from './Button'

interface DropdownItem {
  label: string
  value: string
  icon?: React.ReactNode
  disabled?: boolean
  danger?: boolean
}

interface DropdownProps {
  trigger: React.ReactNode
  items: DropdownItem[]
  onSelect: (value: string, item: DropdownItem) => void
  placeholder?: string
  value?: string
  disabled?: boolean
  className?: string
  menuClassName?: string
  align?: 'left' | 'right'
}

export function Dropdown({
  items,
  onSelect,
  placeholder,
  value,
  disabled,
  className,
  menuClassName,
  align = 'left',
}: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleItemClick = (item: DropdownItem) => {
    if (!item.disabled) {
      onSelect(item.value, item)
      setIsOpen(false)
    }
  }

  const selectedItem = items.find((item) => item.value === value)

  const triggerContent = (
    <Button
      ref={buttonRef}
      variant="secondary"
      className={cn('w-full justify-between', className)}
      onClick={() => !disabled && setIsOpen(!isOpen)}
      disabled={disabled}
      aria-haspopup="listbox"
      aria-expanded={isOpen}
      aria-label={placeholder || 'Select an option'}
    >
      <span className={cn('truncate', value ? '' : 'text-gray-400')}>
        {value ? selectedItem?.label : placeholder}
      </span>
      <ChevronDown
        className={cn(
          'w-4 h-4 text-gray-400 flex-shrink-0 ml-2 transition-transform',
          isOpen && 'rotate-180'
        )}
      />
    </Button>
  )

  const menuContent = (
    <div
      ref={dropdownRef}
      className={cn(
        'absolute z-50 mt-1.5 min-w-[200px] bg-white rounded-lg border border-gray-200 shadow-lg py-1',
        align === 'right' ? 'right-0' : 'left-0',
        menuClassName
      )}
      role="listbox"
      aria-label={placeholder || 'Options'}
    >
      {items.map((item) => (
        <button
          key={item.value}
          role="option"
          aria-selected={item.value === value}
          aria-disabled={item.disabled}
          onClick={() => handleItemClick(item)}
          disabled={item.disabled}
          className={cn(
            'w-full px-4 py-2 text-left text-sm flex items-center gap-2',
            'hover:bg-gray-50 focus:bg-gray-50 focus:outline-none',
            item.disabled && 'opacity-50 cursor-not-allowed',
            item.danger && 'text-red-600 hover:bg-red-50',
            item.value === value && 'bg-medical-50 text-medical-600'
          )}
          tabIndex={-1}
        >
          {item.icon && <span className="w-4 h-4 flex-shrink-0">{item.icon}</span>}
          <span className="truncate flex-1">{item.label}</span>
          {item.value === value && <Check className="w-4 h-4 text-medical-600 flex-shrink-0" />}
        </button>
      ))}
    </div>
  )

  return (
    <div className="relative inline-block" tabIndex={0}>
      {triggerContent}
      {isOpen && createPortal(menuContent, document.body)}
    </div>
  )
}

interface SimpleDropdownProps {
  trigger: React.ReactNode
  children: React.ReactNode
  align?: 'left' | 'right'
  className?: string
}

export function SimpleDropdown({ trigger, children, align = 'left', className }: SimpleDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div ref={dropdownRef} className={cn('relative inline-block', className)}>
      <div onClick={() => setIsOpen(!isOpen)}>{trigger}</div>
      {isOpen && (
        <div
          className={cn(
            'absolute z-50 mt-1.5 min-w-[160px] bg-white rounded-lg border border-gray-200 shadow-lg py-1',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          {children}
        </div>
      )}
    </div>
  )
}

export function DropdownItemComponent({
  children,
  onClick,
  className,
  disabled,
  danger,
  ...props
}: {
  children: React.ReactNode
  onClick?: () => void
  className?: string
  disabled?: boolean
  danger?: boolean
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-full px-4 py-2 text-left text-sm flex items-center gap-2',
        'hover:bg-gray-50 focus:bg-gray-50 focus:outline-none',
        disabled && 'opacity-50 cursor-not-allowed',
        danger && 'text-red-600 hover:bg-red-50',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}