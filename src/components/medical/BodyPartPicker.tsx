import { Check } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useBodyParts } from '../../hooks/useBodyParts'

interface BodyPartPickerProps {
  value: string[]
  onChange: (ids: string[]) => void
  label?: string
  helperText?: string
  error?: string
  disabled?: boolean
}

/** Multi-select of body parts; used to tag uploads and to scope a doctor's diagnostic request */
export function BodyPartPicker({ value, onChange, label = 'Body parts', helperText, error, disabled }: BodyPartPickerProps) {
  const { bodyParts, isLoading, error: loadError } = useBodyParts()

  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])

  return (
    <fieldset disabled={disabled}>
      <legend className="label">{label}</legend>
      {helperText && <p className="text-sm text-gray-500 -mt-1 mb-2">{helperText}</p>}
      {isLoading && <p className="text-sm text-gray-500">Loading body parts...</p>}
      {loadError && <p className="text-sm text-red-600">Could not load body parts</p>}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="group" aria-label={label}>
        {bodyParts.map((bp) => {
          const selected = value.includes(bp.id)
          return (
            <button
              key={bp.id}
              type="button"
              aria-pressed={selected}
              title={bp.description}
              onClick={() => toggle(bp.id)}
              className={cn(
                'flex items-center gap-2 px-3 py-2 rounded-lg border text-sm text-left transition-colors',
                selected ? 'border-medical-500 bg-medical-50 text-medical-800' : 'border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50'
              )}
            >
              <span className={cn('w-4 h-4 rounded border flex items-center justify-center flex-shrink-0', selected ? 'bg-medical-600 border-medical-600' : 'border-gray-300')}>
                {selected && <Check className="w-3 h-3 text-white" />}
              </span>
              <span className="truncate">{bp.name}</span>
            </button>
          )
        })}
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </fieldset>
  )
}
