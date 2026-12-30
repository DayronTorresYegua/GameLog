import { useState, useEffect, useRef } from 'react'
import { CircleCheck, CircleAlert, X } from 'lucide-react'
import { libraryTransaction, LibraryConflict, profileTransaction } from './storage.js'
import { exportLibrary, filterAndSort, parseBackup } from './library.js'
import { Collection, Empty, Header, Tools } from './Library.jsx'
import { Confirm, GameEditor, GameSearch, ProfileEditor } from './Dialogs.jsx'
import Statistics from './Statistics.jsx'
import Explore from './Explore.jsx'

const defaults = { status: '', query: '', platform: '', genre: '', year: '', sort: 'recent' }

export default function App() {
  const [games, setGames] = useState(null)
  const [profile, setProfile] = useState({})
  const [page, setPage] = useState('library')
  const [view, setView] = useState(() => localStorage.getItem('gamelog:layout') === 'grid' ? 'grid' : 'list')
  const [filters, setFilters] = useState(defaults)
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const importInput = useRef(null)

  useEffect(() => {
    const load = () => {
      libraryTransaction().then(setGames).catch(() => setLoadError(true))
      profileTransaction().then(setProfile).catch(() => setNotice({ error: true, message: 'No se pudo leer el perfil.' }))
    }
    load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [])

  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(null), 4200)
    return () => clearTimeout(id)
  }, [notice])

  useEffect(() => {
    document.title = ({ library: 'Mi biblioteca', explore: 'Explorar juegos', favorites: 'Mis favoritos', stats: 'Estadísticas' })[page] + ' · GameLog'
  }, [page])

  function navigate(next) {
    setPage(next)
    setFilters(defaults)
    window.scrollTo({ top: 0 })
  }

  function setFilter(key, value) {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  function close() { setDialog(null) }
  function editProfile() { setDialog({ kind: 'profile' }) }
  async function saveProfile(data) {
    await profileTransaction(data)
    setProfile(data)
    close()
    setNotice({ message: 'Perfil actualizado' })
  }
  function add() { setDialog({ kind: 'search', query: filters.query.trim().slice(0, 120) }) }
  function edit(game) { setDialog({ kind: 'edit', game }) }
  function remove(game) { setDialog({ kind: 'delete', game, fromEditor: dialog?.kind === 'edit' }) }
  function clear() { setDialog({ kind: 'clear' }) }

  async function commit(change, message, reset = false) {
    try {
      const current = await libraryTransaction(change)
      setGames(current)
      close()
      if (reset) navigate('library')
      setNotice({ message })
    } catch (reason) {
      const error = reason instanceof LibraryConflict
        ? 'Este juego ha cambiado en otra pestaña. Vuelve a abrir la ficha para ver los últimos cambios.'
        : 'No se pudo guardar. Comprueba el espacio disponible en el navegador.'
      if (reason instanceof LibraryConflict) libraryTransaction().then(setGames)
      if (dialog) setDialog({ ...dialog, error })
      else setNotice({ message: error, error: true })
    }
  }

  function update(game, data) {
    const saved = { ...game, ...data, updated: Date.now(), example: false }
    const message = 'favorite' in data
      ? (data.favorite ? 'Añadido a favoritos' : 'Quitado de favoritos')
      : 'Estado actualizado'
    commit({ put: [saved], previous: game }, message)
  }

  function save(game) {
    const isNew = dialog.kind === 'new'
    const saved = { ...game, updated: Date.now(), example: false }
    const change = { put: [saved], previous: isNew ? undefined : dialog.game }
    commit(change, isNew ? 'Juego añadido a tu biblioteca' : 'Cambios guardados', isNew && page !== 'explore')
  }

  async function restore(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const imported = parseBackup(await file.text())
      setDialog({ kind: 'import', imported })
    } catch {
      setNotice({ error: true, message: 'Archivo no válido. Elige una copia JSON de GameLog.' })
    }
  }

  if (loadError && !games) return <div className="empty">
    <CircleAlert/><h2>No se pudo abrir la biblioteca</h2>
    <p>Permite guardar datos en el navegador e inténtalo de nuevo.</p>
    <button className="secondary" onClick={() => window.location.reload()}>Volver a intentar</button>
  </div>
  if (!games) return <div className="loading" role="status">Abriendo biblioteca…</div>

  const favorites = page === 'favorites'
  const source = favorites ? games.filter(g => g.favorite) : games
  const shown = filterAndSort(source, filters)
  const examples = games.filter(g => g.example)
  const confirmations = {
    delete: {
      title: 'Quitar juego', button: 'Quitar juego',
      text: '¿Quieres quitar «' + dialog?.game?.title + '» de tu biblioteca? También se borrarán las fechas, la puntuación y las notas de este juego.',
      act: () => commit({ remove: [dialog.game] }, 'Juego eliminado de tu biblioteca'),
    },
    clear: {
      title: 'Quitar juegos de ejemplo', button: 'Quitar ejemplos',
      text: 'Se eliminarán los juegos de ejemplo que todavía no has modificado (' + examples.length + '). Se conservarán los que hayas añadido o editado.',
      act: () => commit({ remove: examples }, 'Juegos de ejemplo eliminados', true),
    },
    import: {
      title: 'Importar biblioteca', button: 'Reemplazar biblioteca',
      text: 'Esta copia contiene ' + dialog?.imported?.length + ' juegos. Se reemplazará toda la biblioteca actual. Esta acción no se puede deshacer.',
      act: () => commit({ put: dialog.imported, replace: true }, 'Biblioteca importada', true),
    },
  }

  return <>
    <Header profile={profile} editProfile={editProfile} page={page} navigate={navigate} add={add} backup={() => exportLibrary(games)}
      restore={() => importInput.current.click()} clear={examples.length ? clear : null}/>
    <input type="file" accept=".json,application/json" hidden ref={importInput} onChange={restore}/>
    <main className="frame">
      {page === 'explore' ? <Explore games={games} edit={edit}
        select={game => setDialog({ kind: 'new', game, exploring: true })}/>
        : page === 'stats' ? <Statistics games={games} edit={edit} add={add}/> : <div className="library-body">
        <Tools games={source} filters={filters} setFilter={setFilter} reset={() => setFilters(defaults)}/>
        <Collection games={shown} page={page} status={filters.status} view={view} edit={edit} update={update} remove={remove}
          setView={next => { setView(next); localStorage.setItem('gamelog:layout', next) }}>
        {filters.query.trim() && <button className="catalog-link" onClick={add}>
          Buscar «{filters.query.trim()}» en el catálogo de juegos
        </button>}
        {!shown.length && <Empty filtered={!!source.length} favorites={favorites} add={add}
          reset={() => source.length ? setFilters(defaults) : navigate('library')}/>}
        </Collection>
        {examples.length > 0 && !favorites && <footer>
          <span>Esta biblioteca incluye juegos de ejemplo.</span>
          <button onClick={clear}>Quitar ejemplos</button>
        </footer>}
      </div>}
    </main>
    {dialog?.kind === 'profile' && <ProfileEditor profile={profile} close={close} save={saveProfile}/>}
    {dialog?.kind === 'search' &&
      <GameSearch games={games} initial={dialog.query} close={close} edit={edit}
        select={(game, query) => setDialog({ kind: 'new', game, query })}/>}
    {(dialog?.kind === 'new' || dialog?.kind === 'edit' || dialog?.fromEditor) &&
      <GameEditor initial={dialog.game} games={games} close={close} save={save}
        error={dialog.error} isNew={dialog.kind === 'new'} addFavorite={favorites}
        back={dialog.exploring ? close : () => setDialog({ kind: 'search', query: dialog.query })}
        status={filters.status || 'planned'} remove={remove}/>}
    {confirmations[dialog?.kind] && <Confirm close={dialog.fromEditor ? () => edit(dialog.game) : close}
      error={dialog.error} {...confirmations[dialog.kind]}/>}
    {notice && <div role="status" className={'toast' + (notice.error ? ' error' : '')}>
      {notice.error ? <CircleAlert/> : <CircleCheck/>}<span>{notice.message}</span>
      <button onClick={() => setNotice(null)} aria-label="Cerrar aviso"><X size={16}/></button>
    </div>}
  </>
}
