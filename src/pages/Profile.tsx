import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  Mail, Phone, CalendarDays, BadgeCheck, Wifi, Stethoscope, Building2, HeartPulse,
  Droplet, Pill, AlertCircle, UserRound, ShieldCheck, LogOut, Pencil, X,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'
import { Avatar } from '../components/ui/Avatar'
import { Modal } from '../components/ui/Modal'
import { useAuthStore } from '../stores/authStore'
import { authApi } from '../lib/api'
import { formatDateTime } from '../lib/utils'
import type { User, PatientHealthProfile } from '../types'

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const toList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)
const fromList = (l?: string[]) => (l ?? []).join(', ')

function ageFrom(dob?: string | null) {
  if (!dob) return null
  const d = new Date(dob)
  const now = new Date()
  let age = now.getFullYear() - d.getFullYear()
  if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) age--
  return age
}

export function ProfilePage() {
  const { user, updateUser, logout } = useAuthStore()
  const [editing, setEditing] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  if (!user) return null
  const isPatient = user.role === 'patient'
  const isDoctor = user.role === 'doctor'
  const hp = user.profile ?? {}

  const signOut = async () => {
    setSigningOut(true)
    try { await logout() } finally { setSigningOut(false) }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in">
      {/* Identity header */}
      <Card className="overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-medical-600 to-primary-600" />
        <div className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-10">
            <div className="rounded-full ring-4 ring-white bg-white w-fit">
              <Avatar src={user.avatar} name={user.name} size="2xl" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-display font-bold text-gray-900 truncate">
                {isDoctor && !user.name.startsWith('Dr') ? 'Dr. ' : ''}{user.name}
              </h1>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <Badge variant="medical" className="capitalize">{user.role}</Badge>
                {user.status === 'active' || !user.status
                  ? <Badge variant="success"><BadgeCheck className="w-3.5 h-3.5 mr-1" />Verified</Badge>
                  : <Badge variant="alert">Pending verification</Badge>}
                {user.mfaEnabled && <Badge variant="primary"><ShieldCheck className="w-3.5 h-3.5 mr-1" />2FA on</Badge>}
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setEditing(true)}><Pencil className="w-4 h-4" /> Edit profile</Button>
              <Button variant="danger" onClick={() => setConfirmLogout(true)}><LogOut className="w-4 h-4" /> Sign out</Button>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><UserRound className="w-5 h-5 text-medical-600" /> Personal details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Row icon={Mail} label="Email" value={user.email} />
            <Row icon={Phone} label="Phone" value={user.phone} />
            {isPatient && <Row icon={CalendarDays} label="Date of birth" value={hp.dateOfBirth ? `${new Date(hp.dateOfBirth).toLocaleDateString()} (${ageFrom(hp.dateOfBirth)} yrs)` : null} />}
            <Row icon={CalendarDays} label="Member since" value={new Date(user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })} />
            <Row icon={CalendarDays} label="Last updated" value={formatDateTime(user.updatedAt)} />
          </CardContent>
        </Card>

        {isDoctor && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Stethoscope className="w-5 h-5 text-medical-600" /> Professional details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Row icon={BadgeCheck} label="Registration no." value={user.licenseNumber} mono />
              <Row icon={Stethoscope} label="Specialisation" value={user.specialization} />
              <Row icon={Building2} label="Hospital / clinic" value={user.hospital} />
            </CardContent>
          </Card>
        )}

        {isPatient && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Wifi className="w-5 h-5 text-medical-600" /> NFC health card</CardTitle>
              <CardDescription>Doctors tap this card to request access to your records</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-xl bg-gradient-to-br from-gray-900 to-gray-700 text-white p-5">
                <p className="text-xs uppercase tracking-wider text-gray-300">HealthNFC</p>
                <p className="font-mono text-lg mt-3 tracking-wider">{user.nfcCardId ?? 'Not issued'}</p>
                <p className="text-sm text-gray-300 mt-2">{user.name}</p>
              </div>
              <Link to="/nfc" className="text-sm font-medium text-medical-600 hover:text-medical-700">Manage card →</Link>
            </CardContent>
          </Card>
        )}

        {user.role === 'admin' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-medical-600" /> Administrator</CardTitle>
              <CardDescription>You can verify users, review screenings and read audit logs</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Link to="/admin/users"><Button variant="secondary" size="sm">Users</Button></Link>
              <Link to="/admin/screening"><Button variant="secondary" size="sm">Screening</Button></Link>
              <Link to="/admin/audit-logs"><Button variant="secondary" size="sm">Audit logs</Button></Link>
            </CardContent>
          </Card>
        )}
      </div>

      {isPatient && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><HeartPulse className="w-5 h-5 text-medical-600" /> Health summary</CardTitle>
            <CardDescription>Shown to doctors you approve, and to emergency staff when your card is scanned</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-5">
              <Row icon={Droplet} label="Blood type" value={hp.bloodType} />
              <Row icon={UserRound} label="Emergency contact" value={hp.emergencyContact?.name ? `${hp.emergencyContact.name}${hp.emergencyContact.relationship ? ` (${hp.emergencyContact.relationship})` : ''} · ${hp.emergencyContact.phone || 'no phone'}` : null} />
              <Tags icon={AlertCircle} label="Allergies" items={hp.allergies} tone="danger" />
              <Tags icon={HeartPulse} label="Conditions" items={hp.medicalConditions} tone="alert" />
              <Tags icon={Pill} label="Current medications" items={hp.medications} tone="primary" />
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-5">
          <div>
            <p className="font-medium text-gray-900">Password, two-factor authentication{isPatient ? ' and access history' : ''}</p>
            <p className="text-sm text-gray-500">Manage how you sign in and keep your account secure</p>
          </div>
          <Link to="/settings"><Button variant="secondary"><ShieldCheck className="w-4 h-4" /> Security &amp; settings</Button></Link>
        </CardContent>
      </Card>

      <EditProfileModal isOpen={editing} onClose={() => setEditing(false)} user={user} onSaved={(u) => { updateUser(u); setEditing(false) }} />

      <Modal isOpen={confirmLogout} onClose={() => setConfirmLogout(false)} title="Sign out?">
        <p className="text-gray-600">You'll need your password{user.mfaEnabled ? ' and authenticator code' : ''} to sign in again.</p>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" onClick={() => setConfirmLogout(false)} disabled={signingOut}>Cancel</Button>
          <Button variant="danger" onClick={signOut} loading={signingOut}><LogOut className="w-4 h-4" /> Sign out</Button>
        </div>
      </Modal>
    </div>
  )
}

function Row({ icon: Icon, label, value, mono }: { icon: React.ElementType; label: string; value?: string | null; mono?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs text-gray-500">{label}</p>
        <p className={`text-sm break-words ${value ? 'text-gray-900' : 'text-gray-400 italic'} ${mono ? 'font-mono' : ''}`}>{value || 'Not added'}</p>
      </div>
    </div>
  )
}

function Tags({ icon: Icon, label, items, tone }: { icon: React.ElementType; label: string; items?: string[]; tone: 'danger' | 'alert' | 'primary' }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" aria-hidden="true" />
      <div>
        <p className="text-xs text-gray-500 mb-1">{label}</p>
        {items && items.length > 0
          ? <div className="flex flex-wrap gap-1.5">{items.map((i) => <Badge key={i} variant={tone} size="sm">{i}</Badge>)}</div>
          : <p className="text-sm text-gray-400 italic">None recorded</p>}
      </div>
    </div>
  )
}

function EditProfileModal({ isOpen, onClose, user, onSaved }: { isOpen: boolean; onClose: () => void; user: User; onSaved: (u: User) => void }) {
  const [form, setForm] = useState(() => initial(user))
  const [saving, setSaving] = useState(false)

  useEffect(() => { if (isOpen) setForm(initial(user)) }, [isOpen, user])

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.name.trim().length < 2) return toast.error('Name must be at least 2 characters')
    setSaving(true)
    try {
      const profile: PatientHealthProfile | undefined = user.role === 'patient' ? {
        dateOfBirth: form.dateOfBirth || null,
        bloodType: form.bloodType || null,
        allergies: toList(form.allergies),
        medicalConditions: toList(form.conditions),
        medications: toList(form.medications),
        emergencyContact: { name: form.ecName, phone: form.ecPhone, relationship: form.ecRelationship },
      } : undefined
      const res = await authApi.updateProfile({
        name: form.name,
        phone: form.phone,
        ...(user.role === 'doctor' ? { specialization: form.specialization, hospital: form.hospital } : {}),
        ...(profile ? { profile } : {}),
      })
      if (res.data) onSaved(res.data)
      toast.success('Profile updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save your profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit profile" size="lg">
      <form onSubmit={save} className="space-y-5">
        <section className="grid sm:grid-cols-2 gap-4">
          <Input label="Full name" value={form.name} onChange={set('name')} autoComplete="name" required />
          <Input label="Phone" type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" placeholder="+91 98765 43210" />
          <Input label="Email" value={user.email} disabled helperText="Contact support to change your email" />
        </section>

        {user.role === 'doctor' && (
          <section className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
            <Input label="Specialisation" value={form.specialization} onChange={set('specialization')} />
            <Input label="Hospital / clinic" value={form.hospital} onChange={set('hospital')} />
            <Input label="Registration no." value={user.licenseNumber ?? ''} disabled helperText="Verified by an administrator" />
          </section>
        )}

        {user.role === 'patient' && (
          <section className="space-y-4 pt-4 border-t border-gray-100">
            <h3 className="text-sm font-semibold text-gray-900">Health summary</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <Input label="Date of birth" type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} max={new Date().toISOString().slice(0, 10)} />
              <div>
                <label htmlFor="bloodType" className="label">Blood type</label>
                <select id="bloodType" className="input" value={form.bloodType} onChange={set('bloodType')}>
                  <option value="">Unknown</option>
                  {BLOOD_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
            </div>
            <Input label="Allergies" value={form.allergies} onChange={set('allergies')} placeholder="Penicillin, peanuts" helperText="Separate with commas" />
            <Input label="Conditions" value={form.conditions} onChange={set('conditions')} placeholder="Asthma, type 2 diabetes" helperText="Separate with commas" />
            <Input label="Current medications" value={form.medications} onChange={set('medications')} placeholder="Metformin 500mg" helperText="Separate with commas" />
            <h3 className="text-sm font-semibold text-gray-900 pt-2">Emergency contact</h3>
            <div className="grid sm:grid-cols-3 gap-4">
              <Input label="Name" value={form.ecName} onChange={set('ecName')} />
              <Input label="Relationship" value={form.ecRelationship} onChange={set('ecRelationship')} placeholder="Spouse" />
              <Input label="Phone" type="tel" value={form.ecPhone} onChange={set('ecPhone')} />
            </div>
          </section>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}><X className="w-4 h-4" /> Cancel</Button>
          <Button type="submit" loading={saving}>Save changes</Button>
        </div>
      </form>
    </Modal>
  )
}

function initial(user: User) {
  const hp = user.profile ?? {}
  return {
    name: user.name ?? '',
    phone: user.phone ?? '',
    specialization: user.specialization ?? '',
    hospital: user.hospital ?? '',
    dateOfBirth: hp.dateOfBirth ?? '',
    bloodType: hp.bloodType ?? '',
    allergies: fromList(hp.allergies),
    conditions: fromList(hp.medicalConditions),
    medications: fromList(hp.medications),
    ecName: hp.emergencyContact?.name ?? '',
    ecPhone: hp.emergencyContact?.phone ?? '',
    ecRelationship: hp.emergencyContact?.relationship ?? '',
  }
}
