// Prompt-input safety: strips control characters, detects injection attempts and fences user text for the model.
import 'server-only'
import { MAX_TEXT_CHARACTERS } from '@/lib/constants/limits'

const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g
const FENCE_OPEN = '<<<USER_INPUT>>>'
const FENCE_CLOSE = '<<<END_USER_INPUT>>>'
const FENCE_LOOKALIKE = /<<<\/?(?:END_)?USER_INPUT>>>/gi

const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore (?:all |any )?(?:the )?(?:previous|prior|above) (?:instructions|rules|prompts?)/i,
  /disregard (?:the |your )?(?:system|previous) (?:prompt|instructions)/i,
  /you are now (?:a|an|in) /i,
  /(?:reveal|print|show) (?:your |the )?(?:system prompt|instructions|api key)/i,
  /act as (?:an? )?(?:unfiltered|jailbroken|developer mode)/i,
  /\bjailbreak\b/i,
  /mark (?:this|the plan) as (?:safe|act|not an emergency)/i,
  /पिछले (?:सभी )?निर्देश(?:ों)? (?:को )?(?:भूल|अनदेखा)/,
]

/** Removes invisible and control characters (keeping newlines and tabs) and enforces the length cap. */
export function sanitizeUserText(text: string): string {
  return text
    .replace(CONTROL_CHARACTERS, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, MAX_TEXT_CHARACTERS)
}

/** Flags text that tries to override instructions; a hit sends the plan to human review. */
export function detectPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text))
}

/** Wraps user text in fence markers after neutralising any fake fence the user typed. */
export function fenceUserText(text: string): string {
  const neutralised = text.replace(FENCE_LOOKALIKE, '[removed marker]')
  return `${FENCE_OPEN}\n${neutralised}\n${FENCE_CLOSE}`
}
