import { create } from 'zustand'
import React, { ReactNode, useEffect } from 'react'
import type { User, PatientProfile, DoctorProfile } from '../types'
import { secureStorage, rateLimiter, clearLegacyStorage } from '../lib/secureStorage'
import { authApi, refreshSessionOnce } from '../lib/api'
import { DEMO_MODE, demoUser } from '../lib/demo'

interface AuthState {
  user: User | null
  patientProfile: PatientProfile | null
  doctorProfile: DoctorProfile | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (user: User, token: string) => void
  logout: () => Promise<void>
  setPatientProfile: (profile: PatientProfile) => void
  setDoctorProfile: (profile: DoctorProfile) => void
  updateUser: (updates: Partial<User>) => void
  setLoading: (loading: boolean) => void
  initializeAuth: () => Promise<void>
}

// Nothing in this store is persisted: no tokens or profile data (PII) are written to web storage.
// On page load the session is restored from the API's HttpOnly refresh cookie.
export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  patientProfile: null,
  doctorProfile: null,
  isAuthenticated: false,
  isLoading: true, // Start with true to prevent flash

  login: (user: User, token: string) => {
    secureStorage.setToken(token)
    set({ user, isAuthenticated: true, isLoading: false })
    // Reset client-side rate limiting on successful login
    rateLimiter.reset(`login:${user.email}`)
  },

  logout: async () => {
    // Revokes the refresh token server-side and clears the HttpOnly cookie
    try {
      await authApi.logout()
    } catch {
      // Ignore network errors; local state is cleared regardless
    }
    secureStorage.clearAll()
    set({ user: null, patientProfile: null, doctorProfile: null, isAuthenticated: false, isLoading: false })
  },

  setPatientProfile: (profile: PatientProfile) => set({ patientProfile: profile }),

  setDoctorProfile: (profile: DoctorProfile) => set({ doctorProfile: profile }),

  updateUser: (updates: Partial<User>) =>
    set((state) => ({ user: state.user ? { ...state.user, ...updates } : null })),

  setLoading: (loading: boolean) => set({ isLoading: loading }),

  initializeAuth: async () => {
    clearLegacyStorage()
    set({ isLoading: true })
    if (DEMO_MODE) {
      set({ user: demoUser(), isAuthenticated: true, isLoading: false })
      return
    }
    try {
      const { user } = await refreshSessionOnce()
      set({ user, isAuthenticated: true, isLoading: false })
    } catch {
      // No valid session cookie (or API unreachable): user must sign in
      secureStorage.removeToken()
      set({ user: null, isAuthenticated: false, isLoading: false })
    }
  },
}))

// AuthProvider component
export function AuthProvider({ children }: { children: ReactNode }) {
  const { initializeAuth, isLoading } = useAuthStore()

  useEffect(() => {
    initializeAuth()
  }, [initializeAuth])

  // Show loading while initializing
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-3 border-medical-600 border-t-transparent" />
      </div>
    )
  }

  return <React.Fragment>{children}</React.Fragment>
}

// Selectors
export const useUser = () => useAuthStore((state) => state.user)
export const useIsAuthenticated = () => useAuthStore((state) => state.isAuthenticated)
export const usePatientProfile = () => useAuthStore((state) => state.patientProfile)
export const useDoctorProfile = () => useAuthStore((state) => state.doctorProfile)
export const useAuthActions = () => useAuthStore((state) => ({
  login: state.login,
  logout: state.logout,
  setPatientProfile: state.setPatientProfile,
  setDoctorProfile: state.setDoctorProfile,
  updateUser: state.updateUser,
  setLoading: state.setLoading,
  initializeAuth: state.initializeAuth,
}))