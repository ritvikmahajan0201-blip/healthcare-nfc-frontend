import { cn } from '../../lib/utils'

interface TabItem {
  id: string
  label: string
  icon?: React.ReactNode
  count?: number
  disabled?: boolean
}

interface TabsProps {
  tabs: TabItem[]
  activeTab: string
  onChange: (tabId: string) => void
  className?: string
  variant?: 'default' | 'pills' | 'underline'
  fullWidth?: boolean
}

export function Tabs({
  tabs,
  activeTab,
  onChange,
  className,
  variant = 'underline',
  fullWidth = false,
}: TabsProps) {
  const variants = {
    default: 'border-b border-gray-200',
    pills: 'gap-1 bg-gray-100 p-1 rounded-lg',
    underline: 'border-b border-gray-200',
  }

  const tabVariants = {
    default: 'border-b-2 border-transparent',
    pills: 'rounded-md',
    underline: 'border-b-2 border-transparent',
  }

  const activeVariants = {
    default: 'border-medical-600 text-medical-600',
    pills: 'bg-white text-medical-600 shadow-sm',
    underline: 'border-medical-600 text-medical-600',
  }

  return (
    <div
      role="tablist"
      className={cn('flex', variants[variant], className)}
      aria-orientation="horizontal"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={activeTab === tab.id}
          aria-controls={`${tab.id}-panel`}
          id={`${tab.id}-tab`}
          onClick={() => !tab.disabled && onChange(tab.id)}
          disabled={tab.disabled}
          className={cn(
            'flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium transition-all duration-200',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-medical-500 focus-visible:ring-offset-2',
            tabVariants[variant],
            activeTab === tab.id ? activeVariants[variant] : 'text-gray-600 hover:text-gray-900',
            tab.disabled && 'opacity-50 cursor-not-allowed',
            fullWidth && 'flex-1'
          )}
        >
          {tab.icon && <span className="w-4 h-4">{tab.icon}</span>}
          {tab.label}
          {tab.count !== undefined && tab.count > 0 && (
            <span
              className={cn(
                'px-1.5 py-0.5 text-xs font-medium rounded-full',
                activeTab === tab.id
                  ? 'bg-medical-600 text-white'
                  : 'bg-gray-100 text-gray-600'
              )}
            >
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

interface TabPanelsProps {
  children: React.ReactNode
}

export function TabPanels({ children }: TabPanelsProps) {
  return <div>{children}</div>
}

interface TabPanelProps {
  id: string
  activeTab: string
  children: React.ReactNode
  className?: string
}

export function TabPanel({ id, activeTab, children, className }: TabPanelProps) {
  if (activeTab !== id) return null

  return (
    <div
      role="tabpanel"
      id={`${id}-panel`}
      aria-labelledby={`${id}-tab`}
      className={cn('animate-fade-in', className)}
    >
      {children}
    </div>
  )
}