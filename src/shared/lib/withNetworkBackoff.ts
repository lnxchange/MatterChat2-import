export type BackoffOptions = { retries?: number; baseMs?: number; jitter?: number }

function sleep(ms: number) {
  return new Promise((res) => setTimeout(res, ms))
}

export async function withNetworkBackoff<T>(fn: () => Promise<T>, opts: BackoffOptions = {}): Promise<T> {
  const retries = opts.retries ?? 2
  const baseMs = opts.baseMs ?? 300
  const jitter = opts.jitter ?? 150

  let attempt = 0
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      return await fn()
    } catch (e: any) {
      const msg = e?.message || String(e)
      const looksNetwork = /Failed to fetch|NetworkError|TypeError/.test(msg)
      if (!looksNetwork || attempt >= retries) throw e
      const delay = baseMs * Math.pow(2, attempt) + Math.random() * jitter
      await sleep(delay)
      attempt += 1
    }
  }
}
