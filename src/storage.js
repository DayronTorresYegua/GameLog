let database

// Keep personalization independent of library imports and existing database versions.
export function profileTransaction(data) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('gamelog-profile', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('settings')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('settings', data ? 'readwrite' : 'readonly')
      const store = tx.objectStore('settings')
      const result = data ? store.put(data, 'profile') : store.get('profile')
      tx.oncomplete = () => resolve(data || result.result || {})
      tx.onabort = () => reject(tx.error)
      db.close()
    }
  })
}
function openLibrary() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open('gamelog', 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('games', { keyPath: 'id' })
      }
      request.onsuccess = () => {
        const db = request.result
        // Older versions cleared this flag whenever a user edited a starter game.
        const tx = db.transaction('games', 'readwrite')
        const cursor = tx.objectStore('games').openCursor()
        cursor.onsuccess = () => {
          const row = cursor.result
          if (!row) return
          if (row.value.example === true) row.delete()
          row.continue()
        }
        tx.oncomplete = () => resolve(db)
        tx.onabort = () => reject(tx.error)
      }
      request.onerror = () => reject(request.error)
    })
  }
  return database
}

// Apply the whole edit or import in a single transaction, then return the current snapshot.
export class LibraryConflict extends Error {}

export async function libraryTransaction({ put = [], remove = [], replace = false, previous } = {}) {
  const db = await openLibrary()
  return new Promise((resolve, reject) => {
    const editing = replace || put.length || remove.length
    const tx = db.transaction('games', editing ? 'readwrite' : 'readonly')
    const store = tx.objectStore('games')
    // Queue version checks before writes so another tab can't silently overwrite an edit.
    let conflict = false
    function check(id, version) {
      const read = store.get(id)
      read.onsuccess = () => {
        if (read.result?.updated !== version) {
          conflict = true
          tx.abort()
        }
      }
    }
    if (replace) store.clear()
    else {
      remove.forEach(game => check(game.id, game.updated))
      put.forEach(game => check(game.id, previous?.updated))
    }
    remove.forEach(game => store.delete(game.id))
    put.forEach(game => store.put(game))
    const result = store.getAll()
    tx.oncomplete = () => resolve(result.result)
    tx.onabort = () => reject(conflict ? new LibraryConflict() : tx.error)
  })
}
