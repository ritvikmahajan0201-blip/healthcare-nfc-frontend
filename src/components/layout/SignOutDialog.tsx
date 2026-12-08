import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { useAuthStore } from '../../stores/authStore'

/** Confirm, then sign out (revokes the session server-side; the route guard then shows the login page) */
export function SignOutDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const logout = useAuthStore((s) => s.logout)
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setBusy(true)
    try {
      await logout()
    } finally {
      setBusy(false)
      onClose()
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Sign out?">
      <p className="text-gray-600">You will need to sign in again to see your records.</p>
      <div className="flex justify-end gap-3 mt-6">
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="danger" onClick={confirm} loading={busy} leftIcon={<LogOut className="w-4 h-4" />}>Sign out</Button>
      </div>
    </Modal>
  )
}
