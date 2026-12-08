'use client'
// SOS sharing state: copy to clipboard and the native share sheet; nothing is ever sent automatically.
import { useCallback, useEffect, useState } from 'react'
import { useBrowserFeature } from '@/hooks/useBrowserFeature'

const COPIED_FEEDBACK_MS = 2000
const detectNativeShare = () => typeof navigator.share === 'function'

/** The person closing the share sheet rejects the promise; that is not an error worth showing. */
async function openShareSheet(message: string): Promise<void> {
  try {
    await navigator.share({ text: message })
  } catch {
    // Share sheet dismissed.
  }
}

/** "Copied" feedback that clears itself after two seconds. */
function useCopiedFeedback() {
  const [isCopied, setIsCopied] = useState(false)
  useEffect(() => {
    if (!isCopied) return
    const timer = window.setTimeout(() => setIsCopied(false), COPIED_FEEDBACK_MS)
    return () => window.clearTimeout(timer)
  }, [isCopied])
  return { isCopied, setIsCopied }
}

/** canShareNatively is detected after hydration so server and client render the same markup first. */
export function useShareActions(message: string) {
  const { isCopied, setIsCopied } = useCopiedFeedback()
  const canShareNatively = useBrowserFeature(detectNativeShare)
  const copyMessage = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(message)
      setIsCopied(true)
    } catch {
      setIsCopied(false)
    }
  }, [message, setIsCopied])
  const shareNatively = useCallback(() => openShareSheet(message), [message])
  return { isCopied, canShareNatively, copyMessage, shareNatively }
}
