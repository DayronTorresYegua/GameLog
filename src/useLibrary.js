import { useState, useRef, useEffect, useCallback } from 'react'
import { libraryTransaction, LibraryConflict, profileTransaction } from './storage.js'
import { readCloud, writeCloud, applyChange } from './cloud.js'

export function useLibrary(user, paused) {
  const [snapshot, setSnapshot] = useState({ games: null, profile: {}, revision: null })
  const [loadError, setLoadError] = useState(false)
  const [localCopy, setLocalCopy] = useState(null)
  const [saving, setSaving] = useState(false)
  const pending = useRef(false)
  const generation = useRef(0)
  const { revision, games, profile } = snapshot

  const reload = useCallback(async () => {
    if (pending.current) return
    const index = ++generation.current
    try {
      let next
      if (user) next = await readCloud(user, revision)
      else {
        const [games, profile] = await Promise.all([libraryTransaction(), profileTransaction()])
        next = { games, profile, revision: null }
      }
      if (generation.current !== index) return
      if (next) setSnapshot(next)
      setLoadError(false)
    } catch {
      if (generation.current === index) setLoadError(true)
    }
  }, [user, revision])

  useEffect(() => {
    if (user && paused) return
    function refresh() { if (!document.hidden) reload() }
    reload()
    window.addEventListener('focus', refresh)
    const timer = user && setInterval(refresh, 30000)
    return () => {
      generation.current++
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [reload, user, user && paused])

  useEffect(() => {
    if (!user || revision || !games) return
    let cancelled = false
    Promise.all([libraryTransaction(), profileTransaction()]).then(([games, profile]) => {
      if (!cancelled && (games.length || Object.keys(profile).length)) setLocalCopy({ games, profile })
    }).catch(() => {}) // An unavailable local store must not prevent cloud access.
    return () => { cancelled = true }
  }, [user, revision, !!games])

  async function save(patch) {
    if (pending.current) throw new Error('Guardado en curso')
    pending.current = true
    generation.current++
    setSaving(true)
    try {
      const next = await writeCloud(user, revision, patch)
      setSnapshot({ ...snapshot, ...patch, revision: next })
      setLoadError(false)
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  async function changeGames(change) {
    if (user) return save({ games: applyChange(games, change) })
    try {
      const current = await libraryTransaction(change)
      setSnapshot(prev => ({ ...prev, games: current }))
    } catch (reason) {
      if (reason instanceof LibraryConflict) reload()
      throw reason
    }
  }

  async function changeProfile(data) {
    if (user) return save({ profile: data })
    await profileTransaction(data)
    setSnapshot(prev => ({ ...prev, profile: data }))
  }

  return { games, profile, changeGames, changeProfile, loadError, reload, saving,
    copy: revision ? null : localCopy, copyLocal: () => save(localCopy) }
}
