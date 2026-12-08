'use client'
// The language a plan was written in: its text is marked, read aloud and shared in it even after the toggle changes.
import { createContext, useContext } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import type { Language } from '@/lib/types/bridgeTypes'

export const PlanLanguageContext = createContext<Language | null>(null)

/** Falls back to the interface language outside a plan. */
export function usePlanLanguage(): Language {
  const planLanguage = useContext(PlanLanguageContext)
  const { language } = useLanguage()
  return planLanguage ?? language
}
