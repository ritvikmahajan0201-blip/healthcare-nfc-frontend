import { create } from 'zustand'
import type { User, PatientProfile, DoctorProfile } from '../types'
import { secureStorage, rateLimiter, clearLegacyStorage } from '../lib/secureStorage'
import { authApi, refreshSessionOnce } from '../lib/api'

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
