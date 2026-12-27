export function saveErrorKind(error: unknown) {
  const { name, message = '' } = (error ?? {}) as { name?: string; message?: string }
  if (name === 'QuotaExceededError') return 'quota'
  if (/writer lease|already open|stale revision/i.test(message)) return 'lock'
  if (
    name === 'InvalidStateError' ||
    name === 'AbortError' ||
    /clos(ed|ing)|connection (lost|terminated)/i.test(message)
  )
    return 'connection'
  if (
    ['SecurityError', 'NotAllowedError', 'NotSupportedError', 'UnknownError'].includes(name ?? '') ||
    /private browsing|indexeddb unavailable/i.test(message)
  )
    return 'unavailable'
  return 'unknown'
}
export type SaveErrorKind = ReturnType<typeof saveErrorKind>
