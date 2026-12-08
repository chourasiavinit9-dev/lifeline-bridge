'use client'
// SOS sharing state: copy to clipboard and the native share sheet; nothing is ever sent automatically.
import { useCallback, useEffect, useState } from 'react'
import { useBrowserFeature } from '@/hooks/useBrowserFeature'

const COPIED_FEEDBACK_MS = 2000
const detectNativeShare = () => typeof navigator.share === 'function'

/** canShareNatively is detected after hydration so server and client render the same markup first. */
export function useShareActions(message: string) {
  const [isCopied, setIsCopied] = useState(false)
  const canShareNatively = useBrowserFeature(detectNativeShare)

  useEffect(() => {
    if (!isCopied) return
    const timer = window.setTimeout(() => setIsCopied(false), COPIED_FEEDBACK_MS)
    return () => window.clearTimeout(timer)
  }, [isCopied])

  const copyMessage = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(message)
      setIsCopied(true)
    } catch {
      setIsCopied(false)
    }
  }, [message])

  const shareNatively = useCallback(async () => {
    try {
      await navigator.share({ text: message })
    } catch {
      // The person closed the share sheet; nothing to do.
    }
  }, [message])

  return { isCopied, canShareNatively, copyMessage, shareNatively }
}
