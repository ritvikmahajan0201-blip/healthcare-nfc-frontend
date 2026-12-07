import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import React, { ReactNode, useEffect } from 'react'
import type { User, PatientProfile, DoctorProfile } from '../types'

interface AuthState {
  user: User | null
  patientProfile: PatientProfile | null
  doctorProfile: DoctorProfile | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (user: User) => void
  logout: () => void
  setPatientProfile: (profile: PatientProfile) => void
  setDoctorProfile: (profile: DoctorProfile) => void
  updateUser: (updates: Partial<User>) => void
  setLoading: (loading: boolean) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      patientProfile: null,
      doctorProfile: null,
      isAuthenticated: false,
      isLoading: false,

      login: (user: User) => {
        set({
          user,
          isAuthenticated: true,
          isLoading: false,
        })
        if (user.role === 'patient') {
          // Fetch patient profile
        } else if (user.role === 'doctor') {
          // Fetch doctor profile
        }
      },

      logout: () => {
        set({
          user: null,
          patientProfile: null,
          doctorProfile: null,
          isAuthenticated: false,
        })
      },

      setPatientProfile: (profile: PatientProfile) => {
        set({ patientProfile: profile })
      },

      setDoctorProfile: (profile: DoctorProfile) => {
        set({ doctorProfile: profile })
      },

      updateUser: (updates: Partial<User>) => {
        set((state) => ({
          user: state.user ? { ...state.user, ...updates } : null,
        }))
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading })
      },
    }),
    {
      name: 'healthcare-nfc-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)

// AuthProvider component
export function AuthProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, setLoading } = useAuthStore()

  useEffect(() => {
    const token = localStorage.getItem('auth_token')
    if (token && !isAuthenticated) {
      setLoading(true)
      // In a real app, you would validate the token here
      // For now, we'll just set loading to false
      setLoading(false)
    }
  }, [isAuthenticated, setLoading])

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
}))