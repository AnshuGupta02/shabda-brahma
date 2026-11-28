import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabaseClient'
import { isAdminUser } from '../data/adminUsers'

interface AdminAccess {
  session: Session | null
  isAdmin: boolean
  isLoading: boolean
  error: string
}

export function useAdminAccess(): AdminAccess {
  const [session, setSession] = useState<Session | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    let requestId = 0
    let verifiedUserId: string | null | undefined

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const nextUserId = nextSession?.user.id ?? null

      if (verifiedUserId === nextUserId) {
        return
      }

      const currentRequestId = ++requestId
      verifiedUserId = nextUserId
      setSession(nextSession)
      setError('')

      if (!nextSession) {
        setIsAdmin(false)
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      void isAdminUser(nextSession.user.id)
        .then((authorized) => {
          if (active && currentRequestId === requestId) {
            setIsAdmin(authorized)
          }
        })
        .catch((cause: unknown) => {
          if (active && currentRequestId === requestId) {
            setIsAdmin(false)
            setError(
              cause instanceof Error
                ? cause.message
                : 'Unable to verify administrator access.',
            )
          }
        })
        .finally(() => {
          if (active && currentRequestId === requestId) {
            setIsLoading(false)
          }
        })
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  return { session, isAdmin, isLoading, error }
}
