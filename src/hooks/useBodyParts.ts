import { useEffect, useState } from 'react'
import { commonApi } from '../lib/api'
import type { BodyPart } from '../types'

// The list rarely changes: fetch once per page load and share it
let cache: BodyPart[] | null = null
let inflight: Promise<BodyPart[]> | null = null

function load(): Promise<BodyPart[]> {
  if (cache) return Promise.resolve(cache)
  if (!inflight) {
    inflight = commonApi
      .getBodyParts()
      .then((res) => {
        cache = res.data ?? []
        return cache
      })
      .finally(() => {
        inflight = null
      })
  }
  return inflight
}

export function useBodyParts() {
  const [bodyParts, setBodyParts] = useState<BodyPart[]>(cache ?? [])
  const [isLoading, setIsLoading] = useState(!cache)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (cache) return
    let cancelled = false
    load()
      .then((list) => !cancelled && setBodyParts(list))
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setIsLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  const nameOf = (id: string) => (id === 'full_body' ? 'Full body' : bodyParts.find((b) => b.id === id)?.name ?? id)

  return { bodyParts, isLoading, error, nameOf }
}
