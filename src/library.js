import { validDimensions } from './images.js'
import { catalog } from './catalog.js'
import { systems } from './systems.js'

export const states = {
  playing: { label: 'Jugando', tab: 'Jugando', color: '#46d79a' },
  played: { label: 'Jugado', tab: 'Jugados', color: '#41d4ee' },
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

export const MiB = 1024 ** 2
export const limits = { bytes: 32 * MiB, games: 10000, notes: 5000, title: 200, cover: 5 * MiB, profile: 10 * MiB }
export class InvalidData extends Error {}
const invalid = (message = 'Archivo no válido. Elige una copia JSON de GameLog.') => { throw new InvalidData(message) }
const sizeError = 'La copia supera 32 MiB. Usa la herramienta de migración de copias descrita en la guía.'
const launchbox = /^https:\/\/images\.launchbox-app\.com\/(?:r2_)?[\da-f-]+\.(jpg|jpeg|png)$/i
export function launchboxCover(file) {
  const url = 'https://images.launchbox-app.com/' + file
  return launchbox.test(url) ? url : ''
}

export function validImage(value, max) {
  if (typeof value !== 'string' || value.length > Math.ceil(max / 3) * 4 + 24) return false
  const prefix = /^data:image\/(?:jpeg|webp|png);base64,/.exec(value)?.[0]
  if (!prefix) return false
  const data = value.slice(prefix.length)
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0
  if (data.length % 4 || data.length / 4 * 3 - padding > max || !/^[a-zA-Z0-9+/]+={0,2}$/.test(data)) return false
  const header = atob(data.slice(0, prefix.includes('jpeg') ? 256 * 1024 : 48))
  const bytes = new Uint8Array(header.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = header.charCodeAt(i)
  return validDimensions(bytes.buffer, prefix.slice(5, -8))
}

export function validCover(cover) {
  return typeof cover === 'string' && (
    cover === '' || validImage(cover, limits.cover) || (cover.length <= 512 && (
      /^\/covers\/[\w-]+\.(jpg|webp)$/.test(cover) || launchbox.test(cover) ||
      /^https:\/\/shared\.fastly\.steamstatic\.com\/store_item_assets\/steam\/apps\/[\w./-]+$/.test(cover)
    ))
  )
}

export function validDates({ startDate = '', endDate = '' }) {
  const valid = date => date === '' || (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    date >= '0001-01-01' && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date)
  return valid(startDate) && valid(endDate) && (!startDate || !endDate || startDate <= endDate)
}

const gameKeys = new Set(['id','title','original','status','platform','genre','updated','notes','year','score',
  'hours','cover','startDate','endDate','example','favorite','platforms'])
const record = value => value && typeof value === 'object' && !Array.isArray(value)
const string = (s, max) => typeof s === 'string' && s.length <= max && !s.includes('\0') && !/[\uD800-\uDFFF]/u.test(s)
const decimal = (n, max) => Number.isFinite(n) && n >= 0 && n <= max && Number.isInteger(n * 10)
const platform = p => p === 'Sin datos' || platformOptions.includes(p) || systems.includes(p)

export function validateProfile(profile) {
  if (!record(profile) || Object.keys(profile).some(k => !['name','avatar','background','avatarCrop','backgroundCrop'].includes(k)) ||
      !string(profile.name ?? '', 32) || profile.name === null) invalid('Perfil incompatible.')
  for (const key of ['avatar', 'background']) {
    const image = profile[key], crop = profile[key + 'Crop']
    if (image !== undefined && image !== '' && !validImage(image, limits.profile)) invalid('Imagen de perfil incompatible.')
    if (crop === undefined) continue
    if (!image || !record(crop) || Object.keys(crop).length !== 3 ||
        ![crop.x, crop.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1) ||
        !Number.isFinite(crop.zoom) || crop.zoom < 1 || crop.zoom > 4) invalid('Encuadre incompatible.')
  }
}

export function validateGame(g) {
  if (!record(g) || Object.keys(g).some(k => !gameKeys.has(k)) ||
    !string(g.id, 128) || !/^[a-zA-Z0-9_-]+$/.test(g.id) ||
    typeof g.status !== 'string' || !Object.hasOwn(states, g.status) ||
    !string(g.title, limits.title) || !g.title.trim() || !string(g.notes, limits.notes) ||
    !platform(g.platform) || !validDates(g) ||
    (g.platforms !== undefined && (!Array.isArray(g.platforms) || g.platforms.length > 256 || !g.platforms.every(platform))) ||
    (g.original !== undefined && !string(g.original, limits.title)) ||
    (g.genre !== '' && !genreOptions.includes(g.genre)) ||
    typeof g.favorite !== 'boolean' || (g.example !== undefined && typeof g.example !== 'boolean') ||
    !(g.year === null || (Number.isInteger(g.year) && g.year >= 1900 && g.year <= 2200)) ||
    !(g.score === null || decimal(g.score, 10)) || (g.hours !== undefined && !decimal(g.hours, 999999)) ||
    !Number.isSafeInteger(g.updated) || !validCover(g.cover)) invalid()
}

export function checkSize(bytes) {
  if (bytes > limits.bytes) invalid(sizeError)
}

export function serializeLibrary(games) {
  if (!Array.isArray(games) || games.length > limits.games) invalid('La biblioteca admite hasta 10.000 juegos.')
  const ids = new Set(), titles = new Set()
  for (const game of games) {
    validateGame(game)
    const name = normalize(game.title)
    if (game.example || ids.has(game.id) || titles.has(name)) invalid('Hay fichas duplicadas. Revisa los títulos.')
    ids.add(game.id)
    titles.add(name)
  }
  const text = JSON.stringify({ version: 1, games })
  checkSize(new TextEncoder().encode(text).length)
  return text
}

// Repair only a private copy. Nothing is written until the user accepts the preview.
export function prepareBackup(text, recover = true) {
  checkSize(new TextEncoder().encode(text).length)
  const { version, games } = JSON.parse(text)
  if (version !== 1 || !Array.isArray(games)) invalid()
  if (games.length > limits.games) invalid('La copia supera 10.000 juegos. Consulta la guía de migración.')
  const titles = new Set(), suffixes = new Map(), changes = []
  for (const g of games) {
    if (recover && typeof g?.cover === 'string' && !launchbox.test(g.cover) &&
        /^https:\/\/images\.launchbox-app\.com\/[\w.-]{1,255}$/i.test(g.cover)) {
      g.cover = ''
      changes.push('Se omitirá la portada incompatible de «' + g.title + '».')
    }
    validateGame(g)
    if (g.example) continue
    const name = normalize(g.title)
    if (recover && titles.has(name)) {
      let i = suffixes.get(name) || 2
      let title
      do {
        const suffix = ' (' + i++ + ')'
        title = g.title.slice(0, limits.title - suffix.length).replace(/[\uD800-\uDBFF]$/, '') + suffix
      } while (titles.has(normalize(title)))
      suffixes.set(name, i)
      changes.push('«' + g.title + '» se guardará como «' + title + '».')
      g.title = title
    }
    titles.add(normalize(g.title))
  }
  const personal = games.filter(game => !game.example)
  if (games.length && !personal.length) invalid('La copia no contiene juegos personales.')
  serializeLibrary(personal)
  return { games: personal, changes }
}

export function parseBackup(text) {
  return prepareBackup(text, false).games
}

export function exportLibrary(games) {
  downloadJSON(serializeLibrary(games), 'GameLog')
}

export function downloadJSON(text, name) {
  const data = new Blob([text], { type: 'application/json' })
  const link = document.createElement('a')
  link.download = name + '-' + new Date().toISOString().slice(0, 10) + '.json'
  link.href = URL.createObjectURL(data)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
