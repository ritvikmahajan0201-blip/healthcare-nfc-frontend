import { create } from 'zustand'
import type { AccessRequest, Notification, NFCScanEvent } from '../types'

interface AccessState {
  accessRequests: AccessRequest[]
  incomingRequests: AccessRequest[] // for patients
  outgoingRequests: AccessRequest[] // for doctors
  notifications: Notification[]
  nfcScanEvents: NFCScanEvent[]
  unreadCount: number
  setAccessRequests: (requests: AccessRequest[]) => void
  addAccessRequest: (request: AccessRequest) => void
  updateAccessRequest: (id: string, updates: Partial<AccessRequest>) => void
  setIncomingRequests: (requests: AccessRequest[]) => void
  setOutgoingRequests: (requests: AccessRequest[]) => void
  setNotifications: (notifications: Notification[]) => void
  addNotification: (notification: Notification) => void
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  setNFCScanEvents: (events: NFCScanEvent[]) => void
  addNFCScanEvent: (event: NFCScanEvent) => void
  computeUnreadCount: () => void
}

export const useAccessStore = create<AccessState>((set, get) => ({
  accessRequests: [],
  incomingRequests: [],
  outgoingRequests: [],
  notifications: [],
  nfcScanEvents: [],
  unreadCount: 0,

  setAccessRequests: (requests) => set({ accessRequests: requests }),

  addAccessRequest: (request) =>
    set((state) => ({
      accessRequests: [request, ...state.accessRequests],
    })),

  updateAccessRequest: (id, updates) =>
    set((state) => ({
      accessRequests: state.accessRequests.map((r) =>
        r.id === id ? { ...r, ...updates } : r
      ),
      incomingRequests: state.incomingRequests.map((r) =>
        r.id === id ? { ...r, ...updates } : r
      ),
      outgoingRequests: state.outgoingRequests.map((r) =>
        r.id === id ? { ...r, ...updates } : r
      ),
    })),

  setIncomingRequests: (requests) => set({ incomingRequests: requests }),

  setOutgoingRequests: (requests) => set({ outgoingRequests: requests }),

  setNotifications: (notifications) => {
    set({ notifications })
    get().computeUnreadCount()
  },

  addNotification: (notification) =>
    set((state) => {
      const newNotifications = [notification, ...state.notifications]
      return {
        notifications: newNotifications,
        unreadCount: newNotifications.filter((n) => !n.read).length,
      }
    }),

  markNotificationRead: (id) =>
    set((state) => {
      const newNotifications = state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      )
      return {
        notifications: newNotifications,
        unreadCount: newNotifications.filter((n) => !n.read).length,
      }
    }),

  markAllNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    })),

  setNFCScanEvents: (events) => set({ nfcScanEvents: events }),

  addNFCScanEvent: (event) =>
    set((state) => ({
      nfcScanEvents: [event, ...state.nfcScanEvents],
    })),

  computeUnreadCount: () =>
    set((state) => ({
      unreadCount: state.notifications.filter((n) => !n.read).length,
    })),
}))

export const useAccessRequests = () => useAccessStore((state) => state.accessRequests)
export const useIncomingRequests = () => useAccessStore((state) => state.incomingRequests)
export const useOutgoingRequests = () => useAccessStore((state) => state.outgoingRequests)
export const useNotifications = () => useAccessStore((state) => state.notifications)
export const useUnreadCount = () => useAccessStore((state) => state.unreadCount)
export const useNFCScanEvents = () => useAccessStore((state) => state.nfcScanEvents)
export const useAccessActions = () =>
  useAccessStore((state) => ({
    setAccessRequests: state.setAccessRequests,
    addAccessRequest: state.addAccessRequest,
    updateAccessRequest: state.updateAccessRequest,
    setIncomingRequests: state.setIncomingRequests,
    setOutgoingRequests: state.setOutgoingRequests,
    setNotifications: state.setNotifications,
    addNotification: state.addNotification,
    markNotificationRead: state.markNotificationRead,
    markAllNotificationsRead: state.markAllNotificationsRead,
    setNFCScanEvents: state.setNFCScanEvents,
    addNFCScanEvent: state.addNFCScanEvent,
  }))