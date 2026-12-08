/** Same rule as the server: 8-128 characters with upper case, lower case and a digit */
export function passwordProblem(p: string): string | null {
  if (p.length < 8) return 'At least 8 characters'
  if (p.length > 128) return 'At most 128 characters'
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/\d/.test(p)) return 'Use upper and lower case letters and a number'
  return null
}
