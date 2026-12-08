import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Card, CardHeader, CardContent } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { FileText, Search, Eye, Download, Shield, User, Database, Key } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { adminApi } from '../../lib/api'
import { formatRelativeTime } from '../../lib/utils'
import type { AuditLogEntry } from '../../types'

const SEVERITIES = ['all', 'info', 'warning', 'critical'] as const

const getActionIcon = (action: string) => {
  if (action.includes('LOGIN')) return Key
  if (action.includes('FILE')) return FileText
  if (action.includes('USER')) return User
  if (action.includes('ACCESS')) return Shield
  return Database
}

const getSeverityBadge = (severity: string) => {
  switch (severity) {
    case 'critical': return 'danger'
    case 'warning': return 'alert'
    default: return 'primary'
  }
}

// Quote CSV cells and neutralise spreadsheet formulas (=, +, -, @) to prevent CSV injection
function csvCell(value: unknown): string {
  let s = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

function exportCsv(logs: AuditLogEntry[]) {
  const header = ['id', 'createdAt', 'userId', 'userRole', 'action', 'resource', 'resourceId', 'severity', 'ipAddress', 'details']
  const rows = logs.map((l) =>
    [l.id, l.createdAt, l.userId, l.userRole, l.action, l.resource, l.resourceId, l.severity, l.ipAddress, l.details]
      .map(csvCell)
      .join(',')
  )
  const blob = new Blob([[header.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function AdminAuditLogs() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [severity, setSeverity] = useState<(typeof SEVERITIES)[number]>('all')
  const [selected, setSelected] = useState<AuditLogEntry | null>(null)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    adminApi
      .getAuditLogs({ limit: 100, severity: severity === 'all' ? undefined : severity })
      .then((res) => {
        if (!cancelled && res.success && res.data) setLogs(res.data.data)
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load audit logs')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [severity])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().slice(0, 100)
    if (!q) return logs
    return logs.filter((l) =>
      [l.userId, l.action, l.resource, l.resourceId, l.ipAddress].some((v) => String(v ?? '').toLowerCase().includes(q))
    )
  }, [logs, search])

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900">Audit Logs</h1>
          <p className="text-gray-600 mt-1">System audit trail for security and compliance</p>
        </div>
        <Button
          variant="secondary"
          leftIcon={<Download className="w-4 h-4" />}
          disabled={filtered.length === 0}
          onClick={() => exportCsv(filtered)}
        >
          Export CSV
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-0">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search user, action, resource, IP..."
                className="pl-10"
                value={search}
                maxLength={100}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as (typeof SEVERITIES)[number])}
              aria-label="Filter by severity"
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s === 'all' ? 'All severities' : s.charAt(0).toUpperCase() + s.slice(1)}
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
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Time</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">User</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Action</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Resource</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Severity</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">IP Address</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-500">Details</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr><td colSpan={7} className="py-8 text-center text-gray-500">Loading audit logs...</td></tr>
                )}
                {!isLoading && filtered.length === 0 && (
                  <tr><td colSpan={7} className="py-8 text-center text-gray-500">No log entries found</td></tr>
                )}
                {!isLoading && filtered.map((log) => {
                  const ActionIcon = getActionIcon(log.action)
                  return (
                    <tr key={log.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-4 px-4 text-sm text-gray-500">{formatRelativeTime(log.createdAt)}</td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm text-gray-900">{log.userId}</span>
                          <Badge variant="gray" size="sm">{log.userRole}</Badge>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <ActionIcon className="w-4 h-4 text-gray-400" />
                          <span className="font-mono text-sm text-gray-900">{log.action}</span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-sm text-gray-600">{log.resource}:{log.resourceId}</td>
                      <td className="py-4 px-4">
                        <Badge variant={getSeverityBadge(log.severity)} dot>
                          {log.severity.charAt(0).toUpperCase() + log.severity.slice(1)}
                        </Badge>
                      </td>
                      <td className="py-4 px-4 text-sm text-gray-500 font-mono">{log.ipAddress}</td>
                      <td className="py-4 px-4 text-right">
                        <button
                          className="p-2 rounded hover:bg-gray-100"
                          aria-label={`View details for log ${log.id}`}
                          onClick={() => setSelected(log)}
                        >
                          <Eye className="w-4 h-4 text-gray-400" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Modal isOpen={selected !== null} onClose={() => setSelected(null)} title="Audit log entry" size="lg">
        {selected && (
          // Rendered as text (React escapes it), never as HTML
          <pre className="text-xs bg-gray-50 rounded-lg p-4 overflow-auto max-h-96 whitespace-pre-wrap break-all">
            {JSON.stringify(selected, null, 2)}
          </pre>
        )}
      </Modal>
    </div>
  )
}
