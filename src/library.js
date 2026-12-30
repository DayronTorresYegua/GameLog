import { catalog } from './catalog.js'
import { systems } from './systems.js'

export const states = {
  playing: { label: 'Jugando', tab: 'Jugando', color: '#46d79a' },
  completed: { label: 'Completado', tab: 'Completados', color: '#66a7ff' },
  planned: { label: 'Por jugar', tab: 'Por jugar', color: '#b194ff' },
  paused: { label: 'En pausa', tab: 'En pausa', color: '#f4bd53' },
  dropped: { label: 'Abandonado', tab: 'Abandonados', color: '#fb727b' },
}

export const platformOptions = [
  'PC', 'PS5', 'PS4', 'PS3', 'PS2', 'PlayStation', 'PSP', 'PS Vita',
  'Switch', 'Switch 2', 'Wii U', 'Wii', '3DS', 'DS', 'GameCube', 'Nintendo 64',
  'Game Boy', 'Game Boy Advance', 'SNES', 'NES', 'Xbox Series X|S',
  'Xbox One', 'Xbox 360', 'Xbox', 'Steam Deck', 'Android', 'iOS', 'Game Boy Color', 'Otra',
]

export const genreOptions = [...new Set([
  ...catalog.map(game => game.genre), 'Arcade', 'Deportes', 'Música',
  'Novela visual', 'Sandbox', 'Supervivencia', 'Otro', 'Sigilo', 'Pinball', 'Mesa', 'Fiesta',
  'Preguntas', 'MMO', 'Educativo', 'Casino', 'Recopilación',
])].sort((a,b) => a.localeCompare(b, 'es'))

export const sorts = {
  recent: 'Última actividad',
  title: 'Título (A-Z)',
  score: 'Puntuación',
  year: 'Año de salida',
}

export function createExamples() {
  const games = [
    ['1245620', 'playing', 'PC', 9.5, true],
    ['367520', 'completed', 'Switch', 9.0],
    ['1091500', 'playing', 'PS5', 8.5],
    ['1174180', 'completed', 'PC', 10, true],
    ['413150', 'paused', 'Switch', 9],
    ['1145360', 'planned', 'PC'],
    ['1903340', 'playing', 'PS5', 8],
    ['1593500', 'completed', 'PS5', 9.5],
    ['504230', 'completed', 'PC', 8],
    ['1086940', 'playing', 'PC', 9.5, true],
    ['2215430', 'planned', 'PS5'],
    ['1030300', 'planned', 'PC'],
    ['292030', 'completed', 'PC', 9.5, true],
    ['814380', 'paused', 'PS4', 8],
    ['588650', 'playing', 'Switch', 8],
    ['753640', 'completed', 'PC', 10, true],
    ['1551360', 'dropped', 'Xbox Series X|S', 6],
    ['1687950', 'planned', 'PS5'],
    ['632470', 'paused', 'PC'],
    ['2050650', 'completed', 'PS5', 8.5],
    ['1868140', 'planned', 'Switch'],
    ['524220', 'completed', 'PS4', 9],
    ['620', 'completed', 'PC', 9],
    ['1817070', 'planned', 'PC'],
  ]
  return games.map(([id, status, platform, score = null, favorite = false], i) => ({
    ...catalog.find(g => g.id === id), status, platform, score, favorite,
    notes: '', updated: Date.now() - (i + 1) * 86400000, example: true,
  }))
}

const format = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1, useGrouping: 'always' })
export const number = value => format.format(value)
export const normalize = value => value.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function matchesTitle(title, search) {
  const words = normalize(search)
  const name = normalize(title)
  return name.includes(words) || name.replaceAll(' ', '').includes(words.replaceAll(' ', ''))
}

export function filterAndSort(games, { query, platform, genre, status, sort, year }) {
  const result = games.filter(game =>
    (!year || game.year === year) &&
    (!status || game.status === status) &&
    (!genre || game.genre === genre) &&
    (!platform || game.platform === platform) &&
    (!query || matchesTitle(game.title, query) || (game.original && matchesTitle(game.original, query)))
  )
  const recent = (a,b) => b.updated - a.updated
  if (sort === 'title') return result.sort((a,b) => a.title.localeCompare(b.title, 'es', { numeric: true }))
  if (['score', 'year'].includes(sort)) {
    return result.sort((a,b) => (b[sort] ?? -1) - (a[sort] ?? -1) || recent(a,b))
  }
  return result.sort(recent)
}

function validCover(cover) {
  return typeof cover === 'string' && (
    cover === '' || /^\/covers\/[\w-]+\.(jpg|webp)$/.test(cover) ||
    /^https:\/\/images\.launchbox-app\.com\/[\da-f-]+\.(jpg|jpeg|png)$/i.test(cover) ||
    /^https:\/\/shared\.fastly\.steamstatic\.com\/store_item_assets\/steam\/apps\/[\w.\/-]+$/.test(cover) ||
    /^data:image\/(jpeg|webp|png);base64,[a-zA-Z0-9+/=]+$/.test(cover)
  )
}

export function validDates({ startDate = '', endDate = '' }) {
  const valid = date => date === '' || (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    date >= '0001-01-01' && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date)
  return valid(startDate) && valid(endDate) && (!startDate || !endDate || startDate <= endDate)
}

export function parseBackup(text) {
  const { version, games } = JSON.parse(text)
  const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max && Number.isInteger(value * 10)
  if (version !== 1 || !Array.isArray(games) || !games.every(g =>
    typeof g?.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(g.id) &&
    typeof g.status === 'string' && Object.hasOwn(states, g.status) &&
    [g.title, g.genre, g.platform, g.notes].every(s => typeof s === 'string') &&
    g.title.trim() && (g.platform === 'Sin datos' || platformOptions.includes(g.platform) || systems.includes(g.platform)) &&
    validDates(g) &&
    (g.original === undefined || typeof g.original === 'string') && (!g.genre || genreOptions.includes(g.genre)) &&
    typeof g.favorite === 'boolean' && (g.example === undefined || typeof g.example === 'boolean') &&
    (g.year === null || (Number.isInteger(g.year) && inRange(g.year, 1900, 2200))) &&
    (g.score === null || inRange(g.score, 0, 10)) &&
    (g.hours === undefined || inRange(g.hours, 0, 999999)) &&
    Number.isFinite(g.updated) && validCover(g.cover)
  ) || new Set(games.map(g => g.id)).size !== games.length ||
    new Set(games.map(g => normalize(g.title))).size !== games.length) throw new Error('Copia no válida')
  return games
}

export function exportLibrary(games) {
  const data = new Blob([JSON.stringify({ version: 1, games }, null, 2)], { type: 'application/json' })
  const link = document.createElement('a')
  link.download = 'GameLog-' + new Date().toISOString().slice(0, 10) + '.json'
  link.href = URL.createObjectURL(data)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
