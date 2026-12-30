import { getPlatforms, searchCatalog } from './catalog.js'

// Steam orders tags by relevance. Keep the first one matching a library genre.
const genres = {
  9: 'Estrategia', 19: 'Acción', 21: 'Aventura', 122: 'RPG', 599: 'Simulación',
  699: 'Carreras', 701: 'Deportes', 1625: 'Plataformas', 1628: 'Metroidvania',
  1662: 'Supervivencia', 1663: 'Disparos', 1664: 'Puzles', 1667: 'Terror',
  1716: 'Roguelike', 1721: 'Terror', 1743: 'Lucha', 1774: 'Disparos',
  4231: 'RPG', 4434: 'RPG', 5379: 'Plataformas', 5395: 'Plataformas',
}

async function getJSON(url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('Steam ' + response.status)
  return response.json()
}

async function findGames(term, signal) {
  const search = new URL('https://store.steampowered.com/api/storesearch/')
  search.search = new URLSearchParams({ term, l: 'spanish', cc: 'ES' })
  const { items } = await getJSON(search, signal)
  const ids = items
    .filter(item => item.type === 'app' && Number.isInteger(item.id))
    .map(item => ({ appid: item.id }))
  if (!ids.length) return []

  // One batch retrieves the actual library artwork, including hashed filenames.
  const details = new URL('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/')
  details.searchParams.set('input_json', JSON.stringify({
    ids,
    context: { language: 'spanish', country_code: 'ES' },
    data_request: { include_assets: true, include_release: true, include_tag_count: 12 },
  }))
  const { response } = await getJSON(details, signal)
  return response.store_items
    .filter(item => item.success === 1 && item.type === 0 && item.name)
    .map(({ appid, name, release, assets, tagids }) => {
      const date = release?.original_release_date || release?.steam_release_date
      const image = assets?.library_capsule_2x || assets?.library_capsule
      return {
        id: String(appid),
        title: name.replace(/[™®]/g, '').trim(),
        year: date ? new Date(date * 1000).getUTCFullYear() : null,
        genre: genres[tagids?.find(tag => genres[tag])] || '',
        cover: image && image !== 'portrait.png'
          ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/${image}`
          : '',
      }
    })
}

export async function gameSearchMiddleware(req, res, next) {
  const path = req.url.split('?')[0]
  if (!['/api/games', '/api/catalog', '/api/platforms'].includes(path)) return next()
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.writeHead(405).end('{}')
  }
  const params = new URL(req.url, 'http://localhost').searchParams
  const term = params.get('q')?.trim()
  if (path === '/api/platforms') {
    return res.end(JSON.stringify(getPlatforms(params.get('id') || '', term || '', Number(params.get('year')))))
  }
  if (term == null || term.length > 120) return res.writeHead(400).end('{}')
  if (path === '/api/catalog') {
    const offset = Math.max(0, Number.parseInt(params.get('offset')) || 0)
    return res.end(JSON.stringify(searchCatalog(term, offset, {
      genre: params.get('genre'), platform: params.get('platform'), year: Number(params.get('year')),
    })))
  }
  if (term.length < 2) return res.writeHead(400).end('{}')

  const controller = new AbortController()
  res.once('close', () => controller.abort())
  try {
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5000)])
    const games = await findGames(term, signal)
    res.setHeader('Cache-Control', 'private, max-age=600')
    res.end(JSON.stringify(games))
  } catch {
    if (!res.destroyed) res.writeHead(502).end('{}')
  }
}
