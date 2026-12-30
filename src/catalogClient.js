let worker
let sequence = 0

export async function catalogRequest(kind, params, signal) {
  if (import.meta.env.MODE !== 'vercel') {
    const response = await fetch('/api/' + kind + '?' + new URLSearchParams(params), { signal })
    if (!response.ok) throw new Error()
    return response.json()
  }
  const url = new URL('../server/catalog.json.gz', import.meta.url).href
  worker ??= new Worker(new URL('./catalog.worker.js', import.meta.url), { type: 'module' })
  const id = ++sequence
  return new Promise((resolve, reject) => {
    const listeners = new AbortController()
    const options = { signal: listeners.signal }
    function fail() {
      listeners.abort()
      reject(new Error())
    }
    worker.addEventListener('message', ({ data }) => {
      if (data.id !== id) return
      listeners.abort()
      if (data.error) reject(new Error())
      else resolve(data.result)
    }, options)
    worker.addEventListener('error', fail, options)
    signal.addEventListener('abort', fail, options)
    worker.postMessage({ id, url, kind, params })
  })
}
