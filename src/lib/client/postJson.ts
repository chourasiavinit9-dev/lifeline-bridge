// The one browser fetch helper: POSTs JSON and validates the response with a Zod schema.
import type { z } from 'zod'

export type PostOutcome<TData> =
  | { kind: 'ok'; data: TData }
  | { kind: 'httpError'; status: number; code: string }
  | { kind: 'networkError' }
  | { kind: 'invalidResponse' }

async function readErrorCode(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json()
    const isErrorBody = typeof body === 'object' && body !== null && 'error' in body
    return isErrorBody ? String(body.error) : 'UNKNOWN'
  } catch {
    return 'UNKNOWN'
  }
}

/** Never throws: network failures and schema mismatches come back as typed outcomes. */
export async function postJson<TSchema extends z.ZodType>(
  url: string,
  body: unknown,
  schema: TSchema,
): Promise<PostOutcome<z.infer<TSchema>>> {
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    return { kind: 'networkError' }
  }
  if (!response.ok)
    return { kind: 'httpError', status: response.status, code: await readErrorCode(response) }
  try {
    const parsed = schema.safeParse(await response.json())
    return parsed.success ? { kind: 'ok', data: parsed.data } : { kind: 'invalidResponse' }
  } catch {
    return { kind: 'invalidResponse' }
  }
}
