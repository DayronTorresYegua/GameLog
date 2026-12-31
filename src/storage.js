import { normalize, serializeLibrary, validateProfile } from './library.js'

export class LibraryConflict extends Error {
  constructor(message, recent) {
    super(message)
    this.recent = recent
  }
}

function open(name, version, upgrade) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version)
    request.onupgradeneeded = () => upgrade(request.result)
    request.onerror = () => reject(request.error)
    let blocked = false
    request.onblocked = () => {
      blocked = true
      reject(new Error('Cierra las pestañas de la versión anterior.'))
    }
    request.onsuccess = () => blocked ? request.result.close() : resolve(request.result)
  })
}

// Read the revision and the records under the same lock as the write.
async function transaction(db, stores, editing, read, apply) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, editing ? 'readwrite' : 'readonly')
    const store = tx.objectStore(stores[0])
    const meta = tx.objectStore(stores.at(-1))
    const current = meta.get('revision')
    const result = read(store)
    let next, failure
    result.onsuccess = () => {
      try {
        const revision = current.result ?? 0
        next = apply(store, result.result, revision)
        next.revision = editing ? revision + 1 : revision
        if (editing) meta.put(next.revision, 'revision')
      } catch (error) {
        failure = error
        tx.abort()
      }
    }
    tx.oncomplete = () => resolve(next)
    tx.onabort = () => reject(failure || tx.error)
    db.close()
  })
}

export async function profileTransaction(data, expected) {
  const db = await open('gamelog-profile', 1, db => db.createObjectStore('settings'))
  return transaction(db, ['settings'], !!data, store => store.get('profile'), (store, profile = {}, revision) => {
    if (!data) return { profile }
    if (expected !== revision) throw new LibraryConflict('El perfil cambió en otra pestaña.', { profile, revision })
    validateProfile(data)
    store.put(data, 'profile')
    return { profile: data }
  })
}

export function applyChange(games, { put = [], remove = [], replace, previous }) {
  if (replace) return put
  const map = new Map(games.map(game => [game.id, game]))
  for (const game of remove) {
    if (map.get(game.id)?.updated !== game.updated) throw new LibraryConflict()
    map.delete(game.id)
  }
  for (const game of put) {
    if (map.get(game.id)?.updated !== previous?.updated) throw new LibraryConflict()
    if (game.title && games.some(g => g.id !== game.id && normalize(g.title) === normalize(game.title))) {
      throw new LibraryConflict('Ya existe una ficha con ese título. Revisa la biblioteca.')
    }
    map.set(game.id, game)
  }
  return Array.from(map.values())
}

export async function libraryTransaction(change = {}) {
  const db = await open('gamelog', 2, db => {
    if (!db.objectStoreNames.contains('games')) db.createObjectStore('games', { keyPath: 'id' })
    db.createObjectStore('metadata')
  })
  const { put = [], remove = [], replace, expected } = change
  const editing = replace || put.length || remove.length
  return transaction(db, ['games', 'metadata'], editing, store => store.getAll(), (store, rows, revision) => {
    const games = rows.filter(game => game.example !== true)
    if (!editing) return { games }
    if (replace && expected !== revision) {
      throw new LibraryConflict('La biblioteca cambió en otra pestaña.', { games, revision })
    }
    const next = applyChange(games, change)
    serializeLibrary(next)
    if (replace) store.clear()
    remove.forEach(game => store.delete(game.id))
    put.forEach(game => store.put(game))
    return { games: next }
  })
}
