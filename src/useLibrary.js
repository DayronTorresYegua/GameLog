import { useState, useRef, useEffect, useCallback } from 'react'
import { libraryTransaction, LibraryConflict, profileTransaction } from './storage.js'
import { InvalidData } from './library.js'
import { readCloud, writeCloud, applyChange, recoveryView } from './cloud.js'

export function useLibrary(user, paused) {
  const [snapshot, setSnapshot] = useState({ games: null, profile: {}, revision: null })
  const [invalidRow, setInvalidRow] = useState(null)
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
        next = { games: games.games, profile: profile.profile, gameRevision: games.revision, profileRevision: profile.revision, revision: null }
      }
      if (generation.current !== index) return
      if (next) setSnapshot(next)
      setInvalidRow(null)
      setLoadError(false)
    } catch (error) {
      if (generation.current === index) {
        setLoadError(true)
        if (error.row) {
          setInvalidRow(error.row)
          setSnapshot(previous => previous.games ? previous : recoveryView(error.row))
        }
      }
    }
  }, [user, revision])

  useEffect(() => {
    if (paused && games) return
    function refresh() { if (!document.hidden) reload() }
    reload()
    window.addEventListener('focus', refresh)
    const timer = user && setInterval(refresh, 30000)
    return () => {
      generation.current++
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [reload, user, paused, !!games])

  useEffect(() => {
    if (!user || revision || !games || invalidRow) return
    let cancelled = false
    Promise.all([libraryTransaction(), profileTransaction()]).then(([{ games }, { profile }]) => {
      if (!cancelled && (games.length || Object.keys(profile).length)) setLocalCopy({ games, profile })
    }).catch(() => {}) // An unavailable local store must not prevent cloud access.
    return () => { cancelled = true }
  }, [user, revision, !!games, !!invalidRow])

  async function save(patch) {
    if (invalidRow) throw new InvalidData('Solo lectura. Descarga los datos originales de la nube para recuperarlos.')
    if (pending.current) throw new Error('Guardado en curso')
    pending.current = true
    generation.current++
    setSaving(true)
    try {
      const next = await writeCloud(user, snapshot, patch)
      setSnapshot({ ...snapshot, ...patch, ...next })
      setLoadError(false)
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  async function changeGames(change) {
    if (user) return save({ games: applyChange(games, change) })
    try {
      generation.current++
      const current = await libraryTransaction(change)
      setSnapshot(prev => ({ ...prev, games: current.games, gameRevision: current.revision }))
    } catch (reason) {
      if (reason.recent) setSnapshot(prev => ({ ...prev, games: reason.recent.games, gameRevision: reason.recent.revision }))
      else if (reason instanceof LibraryConflict) reload()
      throw reason
    }
  }

  async function changeProfile(data) {
    if (user) return save({ profile: data })
    generation.current++
    try {
      const current = await profileTransaction(data, snapshot.profileRevision)
      setSnapshot(prev => ({ ...prev, profile: data, profileRevision: current.revision }))
    } catch (error) {
      if (error.recent) setSnapshot(prev => ({ ...prev, profile: error.recent.profile, profileRevision: error.recent.revision }))
      throw error
    }
  }

  return { games, profile, invalidRow, gameRevision: snapshot.gameRevision, changeGames, changeProfile, loadError, reload, saving,
    copy: revision || invalidRow ? null : localCopy, copyLocal: () => save(localCopy) }
}
