import { serializeLibrary, validateProfile, validateGame, InvalidData, limits, validImage, checkSize } from './library.js'
import { createClient } from '@supabase/supabase-js'
import { LibraryConflict } from './storage.js'

const url = import.meta.env?.VITE_SUPABASE_URL
const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY
export const redirectTo = typeof window === 'undefined' ? '' : location.origin + location.pathname
export const cloud = url && key ? createClient(url, key, {
  auth: { storageKey: 'gamelog-' + new URL(url).hostname, flowType: 'pkce' }
}) : null

export { applyChange } from './storage.js'

const reference = /^image:[a-f0-9]{64}$/

function mapImages(row, map) {
  const result = {}
  if (row.games) result.games = row.games.map(g => ({ ...g, cover: map(g.cover, limits.cover) }))
  if (row.profile) {
    result.profile = { ...row.profile }
    for (const key of ['avatar', 'background']) {
      if (key in row.profile) result.profile[key] = map(row.profile[key], limits.profile)
    }
  }
  return result
}

async function hydrate(user, row) {
  if (![1, 2].includes(row.schema_version) || !Array.isArray(row.games) || row.games.length > limits.games ||
      !row.profile || typeof row.profile !== 'object' || Array.isArray(row.profile)) throw new InvalidData()
  const ids = new Set()
  mapImages(row, value => {
    if (typeof value !== 'string') throw new InvalidData()
    if (reference.test(value)) {
      if (row.schema_version !== 2) throw new InvalidData()
      ids.add(value.slice(6))
    } else if (row.schema_version === 2 && value.startsWith('data:')) throw new InvalidData()
  })
  const images = new Map()
  let loaded = 0
  const keys = [...ids]
  for (let i = 0; i < keys.length; i += 8) {
    const { data, error } = await cloud.from('gamelog_images').select('id,content')
      .eq('user_id', user.id).in('id', keys.slice(i, i + 8))
    if (error) throw error
    for (const image of data) {
      loaded += image.content.length
      if (loaded > limits.bytes + 2 * (Math.ceil(limits.profile / 3) * 4 + 24)) throw new InvalidData()
      images.set('image:' + image.id, image.content)
    }
  }
  let bytes = 0
  const snapshot = mapImages(row, (value, max) => {
    if (typeof value !== 'string' || !reference.test(value)) return value
    const content = images.get(value)
    if (max === limits.cover) checkSize(bytes += content?.length || 0)
    if (!validImage(content, max)) throw new InvalidData()
    return content
  })
  serializeLibrary(snapshot.games)
  validateProfile(snapshot.profile)
  return { ...snapshot, revision: row.revision, images, legacy: row.schema_version === 1 }
}

// On first load keep individually readable records available for export, never for writes.
export function recoveryView(row) {
  const games = []
  const ids = new Set()
  let profile = {}
  try {
    validateProfile(row.profile)
    profile = row.profile
  } catch { /* The untouched profile remains in the recovery download. */ }
  if (Array.isArray(row.games)) {
    for (const game of row.games.slice(0, limits.games)) {
      try {
        validateGame(game)
        if (!ids.has(game.id) && !game.example) games.push(game)
        ids.add(game.id)
      } catch { /* Keep incompatible entries only in the original row. */ }
    }
  }
  return { games, profile, revision: null }
}

export async function readCloud(user, revision) {
  let query = cloud.from('gamelog_libraries').select('revision,games,profile,schema_version').eq('user_id', user.id)
  if (revision) query = query.neq('revision', revision)
  const { data, error } = await query.maybeSingle()
  if (error) throw error
  if (!data) return revision ? null : { revision: null, games: [], profile: {} }
  try {
    return await hydrate(user, data)
  } catch (reason) {
    if (reason instanceof InvalidData || reason instanceof TypeError) reason.row = data
    throw reason
  }
}

// References are scoped to this user's snapshot, never shared across sessions.
export async function separateImages(patch, existing = new Map()) {
  if (patch.games) serializeLibrary(patch.games)
  if (patch.profile) validateProfile(patch.profile)
  const known = new Map(Array.from(existing, ([id, content]) => [content, id]))
  const added = new Map()
  mapImages(patch, value => {
    if (value.startsWith('data:') && !known.has(value)) added.set(value, null)
  })
  for (const content of added.keys()) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content))
    const id = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
    added.set(content, id)
    known.set(content, 'image:' + id)
  }
  const row = mapImages(patch, value => known.get(value) || value)
  const images = new Map()
  for (const [content, id] of known) images.set(id, content)
  return { row, images, added }
}

export async function writeCloud(user, snapshot, patch) {
  const { revision } = snapshot
  // Upgrade embedded legacy images only on an explicit successful save.
  if (snapshot.legacy) patch = { games: snapshot.games, profile: snapshot.profile, ...patch }
  const { row, images, added } = await separateImages(patch, snapshot.images)
  for (const [content, id] of added) {
    const { error } = await cloud.from('gamelog_images').insert({ user_id: user.id, id, content })
    if (error && error.code !== '23505') throw error
  }
  const table = cloud.from('gamelog_libraries')
  row.revision = crypto.randomUUID()
  row.schema_version = 2
  const query = revision
    ? table.update(row).eq('user_id', user.id).eq('revision', revision)
    : table.insert({ ...row, user_id: user.id })
  const { data, error } = await query.select('revision').maybeSingle()
  if (error && error.code !== '23505') throw error
  if (!data) throw new LibraryConflict()
  const retained = new Set()
  mapImages({ ...snapshot, ...patch }, value => {
    if (value.startsWith('data:')) retained.add(value)
  })
  for (const [id, content] of images) if (!retained.has(content)) images.delete(id)
  return { revision: row.revision, images, legacy: false }
}
