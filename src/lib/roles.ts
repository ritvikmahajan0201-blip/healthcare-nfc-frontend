import type { User } from '../types'

export type Role = User['role']

const HOME: Record<Role, string> = {
  patient: '/dashboard',
  doctor: '/doctor/dashboard',
  admin: '/admin/dashboard',
}

export const roleHome = (role: Role): string => HOME[role]

/** Only follow a post-login redirect if it belongs to the signed-in role's area */
export function safeRedirect(role: Role, from: string | undefined): string {
  if (!from || !from.startsWith('/') || from.startsWith('//')) return roleHome(role)
  const isAdminPath = from.startsWith('/admin')
  const isDoctorPath = from.startsWith('/doctor')
  if (role === 'admin') return isAdminPath ? from : roleHome(role)
  if (role === 'doctor') return isDoctorPath ? from : roleHome(role)
  return isAdminPath || isDoctorPath ? roleHome(role) : from
}
