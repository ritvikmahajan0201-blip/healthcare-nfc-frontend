import { useEffect, type ReactNode } from 'react'
import { useAuthStore } from '../../stores/authStore'

/** Restores the session from the refresh cookie on page load, showing a spinner until it is known */
export function AuthProvider({ children }: { children: ReactNode }) {
  const initializeAuth = useAuthStore((s) => s.initializeAuth)
  const isLoading = useAuthStore((s) => s.isLoading)

  useEffect(() => {
    initializeAuth()
  }, [initializeAuth])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-3 border-medical-600 border-t-transparent" />
      </div>
    )
  }

  return <>{children}</>
}
