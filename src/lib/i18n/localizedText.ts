// Picks the right language from curated bilingual text and fills {placeholders}.
import type { Language, LocalizedText } from '@/lib/types/bridgeTypes'

/** Returns the text in the requested language, replacing {name} placeholders with the given values. */
export function pickText(
  text: LocalizedText,
  language: Language,
  values: Record<string, string | number> = {},
): string {
  return text[language].replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  )
}
