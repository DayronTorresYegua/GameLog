import { createClient } from '@supabase/supabase-js'
import { LibraryConflict } from './storage.js'

const url = import.meta.env?.VITE_SUPABASE_URL
const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY
export const redirectTo = typeof window === 'undefined' ? '' : location.origin + location.pathname
export const cloud = url && key ? createClient(url, key, {
  auth: { storageKey: 'gamelog-' + new URL(url).hostname, flowType: 'pkce' }
}) : null

export function applyChange(games, { put = [], remove = [], replace, previous }) {
  if (replace) return put
  const map = new Map(games.map(game => [game.id, game]))
  for (const game of remove) {
    if (map.get(game.id)?.updated !== game.updated) throw new LibraryConflict()
    map.delete(game.id)
  }
  for (const game of put) {
    if (map.get(game.id)?.updated !== previous?.updated) throw new LibraryConflict()
    map.set(game.id, game)
  }
  return Array.from(map.values())
}

export async function readCloud(user, revision) {
  let query = cloud.from('gamelog_libraries').select('revision,games,profile').eq('user_id', user.id)
  if (revision) query = query.neq('revision', revision)
  const { data, error } = await query.maybeSingle()
  if (error) throw error
  return data || (revision ? null : { revision: null, games: [], profile: {} })
}

export async function writeCloud(user, revision, patch) {
  const table = cloud.from('gamelog_libraries')
  const next = crypto.randomUUID()
  const row = { ...patch, revision: next }
  const query = revision
    ? table.update(row).eq('user_id', user.id).eq('revision', revision)
    : table.insert({ ...row, user_id: user.id })
  const { data, error } = await query.select('revision').maybeSingle()
  if (error && error.code !== '23505') throw error
  if (!data) throw new LibraryConflict()
  return next
}
