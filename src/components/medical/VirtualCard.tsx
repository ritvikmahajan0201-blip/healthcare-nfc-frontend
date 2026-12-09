import { useState } from 'react'
import { Wifi, Smartphone } from 'lucide-react'
import { cn } from '../../lib/utils'

interface VirtualCardProps {
  cardId: string
  holderName: string
  isActive: boolean
  /** called once the tap animation finishes */
  onTap: () => void
  revealId?: boolean
}

/** On-screen NFC card. It stands in for the physical wristband: tapping it (click, touch or Enter) shows it to a doctor. */
export function VirtualCard({ cardId, holderName, isActive, onTap, revealId = false }: VirtualCardProps) {
  const [tapping, setTapping] = useState(false)
  // e.g. NFC-AB12-••••-EF56: enough to recognise, not enough to copy from a glance at the screen
  const shownId = revealId || cardId.length <= 12
    ? cardId
    : `${cardId.slice(0, 8)}${cardId.slice(8, -4).replace(/[A-Z0-9]/g, '•')}${cardId.slice(-4)}`

  const tap = () => {
    if (!isActive || tapping) return
    setTapping(true)
    if ('vibrate' in navigator) navigator.vibrate?.(40)
    setTimeout(() => {
      setTapping(false)
      onTap()
    }, 650)
  }

  return (
    <button
      type="button"
      onClick={tap}
      disabled={!isActive}
      aria-label={isActive ? 'Tap your card to show it to a doctor' : 'Card is deactivated'}
      className={cn(
        'relative w-full max-w-sm aspect-[1.586/1] rounded-2xl p-5 text-left text-white overflow-hidden shadow-medical-lg',
        'transition-transform duration-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-medical-300',
        isActive ? 'bg-gradient-to-br from-medical-600 via-medical-700 to-primary-800 hover:-translate-y-1 cursor-pointer' : 'bg-gradient-to-br from-gray-400 to-gray-600 cursor-not-allowed',
        tapping && 'scale-95'
      )}
    >
      {/* tap ripple */}
      {tapping && (
        <span className="absolute right-6 top-6 w-10 h-10 rounded-full bg-white/40 animate-ping" aria-hidden="true" />
      )}
      <div className="flex items-start justify-between">
        <span className="font-display font-bold text-lg tracking-wide">HealthNFC</span>
        <Wifi className="w-7 h-7 rotate-90 opacity-90" aria-hidden="true" />
      </div>
      <div className="mt-6 w-11 h-8 rounded-md bg-gradient-to-br from-yellow-200 to-yellow-400 opacity-90" aria-hidden="true" />
      <p className="mt-4 font-mono text-lg tracking-widest">{shownId}</p>
      <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-wider opacity-70">Card holder</p>
          <p className="font-medium truncate max-w-[12rem]">{holderName}</p>
        </div>
        <span className="flex items-center gap-1 text-xs bg-white/20 rounded-full px-2.5 py-1">
          {isActive ? (<><Smartphone className="w-3 h-3" /> Tap to show</>) : 'Deactivated'}
        </span>
      </div>
    </button>
  )
}
