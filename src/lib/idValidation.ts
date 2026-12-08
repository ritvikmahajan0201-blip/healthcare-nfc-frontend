// Client-side mirror of the server's ID checks, for instant feedback only.
// The server re-validates everything; never rely on this for security.
import type { GovernmentIdType } from '../types'

const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]

/** Verhoeff checksum, used by Aadhaar's last digit */
export function verhoeffValid(num: string): boolean {
  let c = 0
  const digits = num.split('').reverse().map(Number)
  for (let i = 0; i < digits.length; i++) c = D[c][P[i % 8][digits[i]]]
  return c === 0
}

export const ID_TYPES: { value: GovernmentIdType; label: string; placeholder: string; hint: string }[] = [
  { value: 'aadhaar', label: 'Aadhaar', placeholder: '1234 5678 9012', hint: '12 digits' },
  { value: 'national_id', label: 'PAN card', placeholder: 'ABCPE1234F', hint: '5 letters, 4 digits, 1 letter' },
  { value: 'passport', label: 'Passport (India)', placeholder: 'A1234567', hint: '1 letter + 7 digits' },
  { value: 'drivers_license', label: 'Driving licence', placeholder: 'MH1420110012345', hint: 'State code, RTO, year, number' },
]

export function normalizeId(type: GovernmentIdType, value: string): string {
  return type === 'aadhaar' || type === 'drivers_license'
    ? value.replace(/[\s-]/g, '').toUpperCase()
    : value.replace(/\s/g, '').toUpperCase()
}

/** Returns an error message, or null when the number is structurally valid */
export function validateId(type: GovernmentIdType, raw: string): string | null {
  const n = normalizeId(type, raw)
  if (!n) return 'Enter your ID number'
  switch (type) {
    case 'aadhaar':
      if (!/^\d{12}$/.test(n)) return 'Aadhaar has 12 digits'
      if (!/^[2-9]/.test(n)) return 'Aadhaar numbers do not start with 0 or 1'
      return verhoeffValid(n) ? null : 'This Aadhaar number is not valid (check digit does not match). Check for typos.'
    case 'national_id':
      return /^[A-Z]{3}[PCHFATBLJG][A-Z]\d{4}[A-Z]$/.test(n) ? null : 'PAN format is ABCPE1234F'
    case 'passport':
      return /^[A-PR-WY][1-9]\d{5}[1-9]$/.test(n) ? null : 'Indian passport numbers look like A1234567'
    case 'drivers_license':
      return /^[A-Z]{2}\d{2}(19|20)\d{2}\d{7}$/.test(n) ? null : 'Licence numbers look like MH1420110012345'
  }
}
