import { createIndex, getPlatforms, searchCatalog } from './catalogIndex.js'

async function load(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error()
  const bytes = new Uint8Array(await response.arrayBuffer())
  // Some static hosts already decompress gzip on delivery.
  const text = bytes[0] === 31 && bytes[1] === 139
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
    : new TextDecoder().decode(bytes)
  return createIndex(JSON.parse(text))
}

let ready
self.onmessage = async ({ data: { id, url, kind, params } }) => {
  try {
    const db = await (ready ??= load(url))
    const { q, offset, platform, genre, year } = params
    const result = kind === 'platforms'
      ? getPlatforms(db, params.id, q, Number(year))
      : searchCatalog(db, q, Number(offset), { platform, genre, year: Number(year) })
    self.postMessage({ id, result })
  } catch {
    ready = undefined
    self.postMessage({ id, error: true })
  }
}
