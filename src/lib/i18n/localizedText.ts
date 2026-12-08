// Picks the right language from curated bilingual text and fills {placeholders}.
import type { Language, LocalizedText } from '@/lib/types/bridgeTypes'

/** Replaces {name} placeholders; unknown placeholders stay visible so a missing value is easy to spot. */
export function fillPlaceholders(
  text: string,
  values: Record<string, string | number> = {},
): string {
  return text.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  )
}

/** Returns the text in the requested language with its placeholders filled. */
export function pickText(
  text: LocalizedText,
  language: Language,
  values: Record<string, string | number> = {},
): string {
  return fillPlaceholders(text[language], values)
}
