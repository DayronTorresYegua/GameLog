import { catalogRequest } from './catalogClient.js'
import { useState, useRef, useEffect } from 'react'
import { catalog, platformsById } from './catalog.js'
import { matchesTitle, normalize, validCover } from './library.js'
import { searchOnline } from './onlineSearch.js'
import { Cover } from './ui.jsx'

export function libraryLookup(games) {
  const owned = new Map(games.map(game => [game.id, game]))
  const titles = new Map(games.map(game => [normalize(game.title), game]))
  return game => owned.get(game.id) || titles.get(normalize(game.title))
}

export function useCatalog(query, { browse = false, platform = '', genre = '', year = '' } = {}) {
  const [index, setIndex] = useState({ games: [], total: 0 })
  const [loading, setLoading] = useState(false)
  const request = useRef(null)
  const [steam, setSteam] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const term = query.trim()
  async function load(offset = 0) {
    const { signal } = request.current
    setLoading(true)
    try {
      const page = await catalogRequest('catalog', { q: term, offset, platform, genre, year }, signal)
      if (!Array.isArray(page.games)) throw new Error()
      if (!signal.aborted) setIndex(prev => ({
        total: page.total, games: offset ? [...prev.games, ...page.games] : page.games,
      }))
    } catch {
      if (!signal.aborted) setError('No se pudo consultar el catálogo. Vuelve a cargar la página.')
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }
  useEffect(() => {
    request.current = new AbortController()
    setIndex({ games: [], total: 0 })
    setLoading(!!term || browse)
    if (!term && !browse) return
    const timer = setTimeout(() => load(), 120)
    return () => { clearTimeout(timer); request.current.abort() }
  }, [term, browse, platform, genre, year])
  useEffect(() => {
    setSteam([])
    setError('')
    if (import.meta.env.MODE === 'vercel') return
    setBusy(term.length >= 2)
    if (term.length < 2) return
    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(async () => {
      try {
        const games = await searchOnline(term, signal)
        if (!signal.aborted) setSteam(games.map(game => validCover(game.cover) ? game : { ...game, cover: '' }))
      } catch (e) {
        if (!signal.aborted) setError(e.message)
      } finally {
        if (!signal.aborted) setBusy(false)
      }
    }, 400)
    return () => { clearTimeout(timer); controller.abort() }
  }, [term])
  const local = catalog.filter(g => matchesTitle(g.title, term))
  if (browse && !term) {
    const picks = ['switch-zelda-botw', '2358720', 'switch-mario-odyssey', '1888930', '2379780',
      '1057090', 'switch-pokemon-arceus', '2651280', '990080', '268910', 'switch-metroid-dread', '271590']
    const rank = game => picks.indexOf(game.id) < 0 ? picks.length : picks.indexOf(game.id)
    local.sort((a,b) => rank(a) - rank(b))
  }
  const seen = new Set()
  const combined = browse ? [...local, ...steam, ...index.games] : [...local, ...index.games, ...steam]
  const results = combined.map(game =>
    catalog.find(g => g.id === game.id || g.title === game.original) || game
  ).filter(game => {
    if (platform && !(platformsById.get(game.id) || game.platforms || [game.platform || 'PC']).includes(platform)) return false
    if (genre && game.genre !== genre) return false
    if (year && game.year !== Number(year)) return false
    const title = normalize(game.title)
    if (seen.has(title)) return false
    seen.add(title)
    return true
  })
  const more = index.games.length < index.total ? () => load(index.games.length) : null
  return { results, busy: busy || loading, error, more, loading }
}

// Only fetch the large box scans when the user scrolls near them.
export function ResultCover({ game }) {
  const [visible, setVisible] = useState(false)
  const placeholder = useRef(null)
  useEffect(() => {
    if (!placeholder.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.disconnect()
      }
    }, { root: placeholder.current.closest('.results'), rootMargin: '100px' })
    observer.observe(placeholder.current)
    return () => observer.disconnect()
  }, [])
  if (!visible && game.id.startsWith('lb-')) return <span className="cover" ref={placeholder}/>
  return <Cover game={game}/>
}
