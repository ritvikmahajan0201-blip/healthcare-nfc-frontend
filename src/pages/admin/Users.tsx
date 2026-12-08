import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Card, CardHeader, CardContent } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Users, Search, MoreVertical, Trash2, Ban, CheckCircle } from 'lucide-react'
import { Input } from '../../components/ui/Input'
import { Dropdown } from '../../components/ui/Dropdown'
import { ConfirmDialog } from '../../components/ui/Modal'
import { adminApi } from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'
import type { User } from '../../types'

const ROLE_FILTERS = ['all', 'patient', 'doctor', 'admin'] as const

export function AdminUsers() {
  const currentUser = useAuthStore((s) => s.user)
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<(typeof ROLE_FILTERS)[number]>('all')
  const [pendingDelete, setPendingDelete] = useState<User | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    adminApi
      .getUsers({ limit: 100, role: roleFilter === 'all' ? undefined : roleFilter })
      .then((res) => {
        if (!cancelled && res.success && res.data) setUsers(res.data.data)
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load users')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [roleFilter])

  // Client-side filter only; the query never leaves the browser or touches the DOM as HTML
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().slice(0, 100)
    if (!q) return users
    return users.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
  }, [users, search])

  const setStatus = async (user: User, status: 'active' | 'suspended') => {
    try {
      const res = await adminApi.updateUser(user.id, { status })
      if (res.success && res.data) {
        setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, ...res.data } : u)))
        toast.success(status === 'suspended' ? 'User suspended' : user.status === 'pending_verification' ? 'Doctor verified. They can now sign in.' : 'User reactivated')
      }
    } catch {
      toast.error('Failed to update user')
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setIsDeleting(true)
    try {
      await adminApi.deleteUser(pendingDelete.id)
      setUsers((prev) => prev.filter((u) => u.id !== pendingDelete.id))
      toast.success('User deleted')
      setPendingDelete(null)
    } catch {
      toast.error('Failed to delete user')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-display font-bold text-gray-900">User Management</h1>
        <p className="text-gray-600 mt-1">Manage system users and their roles</p>
      </div>

      <Card>
        <CardHeader className="pb-0">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by name or email..."
                className="pl-10"
                value={search}
                maxLength={100}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as (typeof ROLE_FILTERS)[number])}
              aria-label="Filter by role"
            >
              {ROLE_FILTERS.map((r) => (
                <option key={r} value={r}>
                  {r === 'all' ? 'All roles' : r.charAt(0).toUpperCase() + r.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-500">User</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Role</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Joined</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-gray-500">Loading users...</td>
                  </tr>
                )}
                {!isLoading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-gray-500">No users found</td>
                  </tr>
                )}
                {!isLoading &&
                  filtered.map((user) => {
                    const status = user.status ?? 'active'
                    const isSelf = user.id === currentUser?.id
                    return (
                      <tr key={user.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-medical-100 flex items-center justify-center">
                              <Users className="w-5 h-5 text-medical-600" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">
                                {user.name}
                                {isSelf && <span className="ml-2 text-xs text-gray-400">(you)</span>}
                              </p>
                              <p className="text-sm text-gray-500">{user.email}</p>
                              {user.role === 'doctor' && user.licenseNumber && (
                                <p className="text-xs text-gray-500 mt-0.5">
                                  Reg. no. <span className="font-mono">{user.licenseNumber}</span>{user.hospital ? ` • ${user.hospital}` : ''}{user.specialization ? ` • ${user.specialization}` : ''}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <Badge variant={user.role === 'admin' ? 'danger' : user.role === 'doctor' ? 'medical' : 'primary'}>
                            {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                          </Badge>
                        </td>
                        <td className="py-4 px-4">
                          <Badge variant={status === 'active' ? 'success' : status === 'pending_verification' ? 'alert' : 'danger'} dot>
                            {status === 'pending_verification' ? 'Awaiting verification' : status.charAt(0).toUpperCase() + status.slice(1)}
                          </Badge>
                        </td>
                        <td className="py-4 px-4 text-sm text-gray-500">
                          {new Date(user.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-4 px-4 text-right">
                          {!isSelf && status === 'pending_verification' && (
                            <Button size="sm" variant="success" className="mr-2" leftIcon={<CheckCircle className="w-4 h-4" />} onClick={() => setStatus(user, 'active')}>
                              Verify
                            </Button>
                          )}
                          {!isSelf && (
                            <Dropdown
                              trigger={
                                <button className="p-2 rounded hover:bg-gray-100" aria-label={`Actions for ${user.name}`}>
                                  <MoreVertical className="w-4 h-4 text-gray-400" />
                                </button>
                              }
                              items={[
                                status === 'active'
                                  ? { label: 'Suspend', value: 'suspend', icon: <Ban className="w-4 h-4" /> }
                                  : { label: status === 'pending_verification' ? 'Verify doctor' : 'Reactivate', value: 'activate', icon: <CheckCircle className="w-4 h-4" /> },
                                { label: 'Delete', value: 'delete', icon: <Trash2 className="w-4 h-4" />, danger: true },
                              ]}
                              onSelect={(value) => {
                                if (value === 'suspend') setStatus(user, 'suspended')
                                else if (value === 'activate') setStatus(user, 'active')
                                else if (value === 'delete') setPendingDelete(user)
                              }}
                              align="right"
                            />
                          )}
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        isOpen={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        title="Delete user"
        message={`Permanently delete ${pendingDelete?.name ?? 'this user'}? This cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        loading={isDeleting}
      />
    </div>
  )
}
