import { useState, useEffect, useRef } from 'react'
import { CircleCheck, CircleAlert, X } from 'lucide-react'
import { LibraryConflict } from './storage.js'
import { Session, AccountDialog, AccountButton } from './Account.jsx'
import { useLibrary } from './useLibrary.js'
import { checkSize, downloadJSON, exportLibrary, filterAndSort, prepareBackup, InvalidData } from './library.js'
import { Collection, Empty, Header, Tools } from './Library.jsx'
import { Confirm, GameEditor, GameSearch, ProfileEditor } from './Dialogs.jsx'
import Statistics from './Statistics.jsx'
import Explore from './Explore.jsx'

const defaults = { status: '', query: '', platform: '', genre: '', year: '', sort: 'recent' }

export default function App() {
  return <Session>{user => <Library key={user?.id || 'guest'} user={user}/>}</Session>
}

function Library({ user }) {
  const [page, setPage] = useState('library')
  const [view, setView] = useState(() => {
    try { return localStorage.getItem('gamelog:layout') === 'grid' ? 'grid' : 'list' }
    catch { return 'list' }
  })
  const [filters, setFilters] = useState(defaults)
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState(null)
  const importInput = useRef(null)
  const { games, profile, gameRevision, invalidRow, changeGames, changeProfile, loadError, reload, saving, copy, copyLocal } =
    useLibrary(user, !!dialog)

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
    await changeProfile(data)
    close()
    setNotice({ message: 'Perfil actualizado' })
  }
  function add() { setDialog({ kind: 'search', query: filters.query.trim().slice(0, 120) }) }
  function edit(game) { setDialog({ kind: 'edit', game }) }
  function remove(game) { setDialog({ kind: 'delete', game, fromEditor: dialog?.kind === 'edit' }) }

  async function commit(change, message, reset = false) {
    try {
      if (change === 'copy') await copyLocal()
      else await changeGames(change)
      close()
      if (reset) navigate('library')
      setNotice({ message })
    } catch (reason) {
      if (change.replace && reason.recent) {
        const { games, revision } = reason.recent
        setDialog({ ...dialog, expected: revision, recent: games,
          error: 'La biblioteca cambió en otra pestaña. Revisa la versión actual antes de volver a confirmar.' })
        return
      }
      const error = reason instanceof InvalidData ? reason.message : reason instanceof LibraryConflict
        ? user ? 'Tu biblioteca cambió en otro dispositivo. Cierra esta ventana para actualizarla.'
          : reason.message || 'Este juego ha cambiado en otra pestaña. Vuelve a abrir la ficha para ver los últimos cambios.'
        : user ? 'No se pudo guardar en la nube. Comprueba tu conexión e inténtalo otra vez.'
          : 'No se pudo guardar. Comprueba el espacio disponible en el navegador.'
      if (user && !dialog && reason instanceof LibraryConflict) reload()
      if (dialog) setDialog({ ...dialog, error })
      else setNotice({ message: error, error: true })
    }
  }

  function update(game, data) {
    const saved = { ...game, ...data, updated: Math.max(Date.now(), game.updated + 1) }
    const message = 'favorite' in data
      ? (data.favorite ? 'Añadido a favoritos' : 'Quitado de favoritos')
      : 'Estado actualizado'
    commit({ put: [saved], previous: game }, message)
  }

  function save(game) {
    const isNew = dialog.kind === 'new'
    const saved = { ...game, updated: isNew ? Date.now() : Math.max(Date.now(), dialog.game.updated + 1) }
    const change = { put: [saved], previous: isNew ? undefined : dialog.game }
    commit(change, isNew ? 'Juego añadido a tu biblioteca' : 'Cambios guardados', isNew && page !== 'explore')
  }

  async function restore(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      checkSize(file.size)
      const { games: imported, changes } = prepareBackup(await file.text())
      setDialog({ kind: 'import', imported, changes, expected: gameRevision })
    } catch (error) {
      setNotice({ error: true, message: error instanceof InvalidData ? error.message : 'Archivo no válido. Elige una copia JSON de GameLog.' })
    }
  }

  function backup() {
    try { exportLibrary(games) }
    catch (error) {
      setDialog({ kind: 'recover', error: error.message })
    }
  }
  const recovery = invalidRow && <div className="sync-banner" role="alert">
    La versión de la nube es incompatible. Se muestran solo datos verificados en modo de lectura.
    <button onClick={() => downloadJSON(JSON.stringify(invalidRow), 'GameLog-recuperacion')}>Descargar datos originales</button>
    <button onClick={reload}>Reintentar</button>
  </div>
  if (loadError && !games) return <div className="empty">
    <CircleAlert/><h2>No se pudo abrir la biblioteca</h2>
    <p>{user ? 'Comprueba la conexión y la configuración de Supabase.' : 'Cierra otras pestañas de GameLog y permite guardar datos en el navegador.'}</p>
    {user && <AccountButton user={user}/>}
    <button className="secondary" onClick={() => window.location.reload()}>Volver a intentar</button>
  </div>
  if (!games) return <div className="loading" role="status">Abriendo biblioteca…</div>

  const favorites = page === 'favorites'
  const source = favorites ? games.filter(g => g.favorite) : games
  const shown = filterAndSort(source, filters)
  const confirmations = {
    recover: {
      title: 'Recuperar datos originales', button: 'Descargar originales', danger: false,
      text: 'Puedes guardar los datos originales para revisarlos con la guía de migración. La biblioteca se conservará.',
      act: () => { downloadJSON(JSON.stringify({ version: 1, games }), 'GameLog-recuperacion'); close() },
    },
    copy: {
      title: 'Copiar a mi cuenta',
      text: 'Se copiarán tu perfil local y ' + (copy?.games.length || 0) + ' juegos a ' + user?.email +
        '. Los datos originales se conservarán en este navegador.',
      button: 'Copiar a mi cuenta', danger: false,
      act: () => commit('copy', 'Biblioteca y perfil copiados', true),
    },
    delete: {
      title: 'Quitar juego', button: 'Quitar juego',
      text: '¿Quieres quitar «' + dialog?.game?.title + '» de tu biblioteca? También se borrarán las fechas, la puntuación y las notas de este juego.',
      act: () => commit({ remove: [dialog.game] }, 'Juego eliminado de tu biblioteca'),
    },
    import: {
      title: 'Importar biblioteca', button: 'Reemplazar biblioteca',
      text: 'Esta copia contiene ' + dialog?.imported?.length + ' juegos. Se reemplazará toda la biblioteca actual. Esta acción no se puede deshacer.',
      act: () => commit({ put: dialog.imported, replace: true, expected: dialog.expected }, 'Biblioteca importada', true),
    },
  }

  return <>
    <Header user={user} login={() => setDialog({ kind: 'login' })} profile={profile} editProfile={editProfile} page={page} navigate={navigate} add={add} backup={backup}
      restore={() => importInput.current.click()}/>
    <input type="file" accept=".json,application/json" hidden ref={importInput} onChange={restore}/>
    <main className="frame">
      {recovery || loadError && <div className="sync-banner" role="alert">
        No se pudieron actualizar los datos. <button onClick={reload}>Reintentar</button>
      </div>}
      {copy && <div className="sync-banner">
        Hay datos de GameLog guardados en este navegador.
        <button onClick={() => setDialog({ kind: 'copy' })}>Copiar a mi cuenta</button>
      </div>}
      {saving && <div className="loading-save" role="status">Guardando…</div>}
      {page === 'explore' ? <Explore games={games} edit={edit}
        select={game => setDialog({ kind: 'new', game, exploring: true })}/>
        : page === 'stats' ? <Statistics games={games} edit={edit} add={add}/> : <div className="library-body">
        <Tools games={source} filters={filters} setFilter={setFilter} reset={() => setFilters(defaults)}/>
        <Collection games={shown} page={page} status={filters.status} view={view} edit={edit} update={update} remove={remove}
          setView={next => {
            setView(next)
            try { localStorage.setItem('gamelog:layout', next) } catch { /* Keep the in-memory layout. */ }
          }}>
        {filters.query.trim() && <button className="catalog-link" onClick={add}>
          Buscar «{filters.query.trim()}» en el catálogo de juegos
        </button>}
        {!shown.length && <Empty filtered={!!source.length} favorites={favorites} add={add}
          reset={() => source.length ? setFilters(defaults) : navigate('library')}/>}
        </Collection>
      </div>}
    </main>
    {dialog?.kind === 'login' && <AccountDialog close={close}/>}
    {dialog?.kind === 'profile' && <ProfileEditor remote={!!user} profile={profile} close={close} save={saveProfile}/>}
    {dialog?.kind === 'search' &&
      <GameSearch games={games} initial={dialog.query} close={close} edit={edit}
        select={(game, query) => setDialog({ kind: 'new', game, query })}/>}
    {(dialog?.kind === 'new' || dialog?.kind === 'edit' || dialog?.fromEditor) &&
      <GameEditor initial={dialog.game} games={games} close={close} save={save}
        error={dialog.error} isNew={dialog.kind === 'new'} addFavorite={favorites}
        back={dialog.exploring ? close : () => setDialog({ kind: 'search', query: dialog.query })}
        status={filters.status || 'planned'} remove={remove}/>}
    {confirmations[dialog?.kind] && <Confirm close={dialog.fromEditor ? () => edit(dialog.game) : close}
      changes={dialog.changes} recent={dialog.recent} error={dialog.error} {...confirmations[dialog.kind]}/>}
    {notice && <div role="status" className={'toast' + (notice.error ? ' error' : '')}>
      {notice.error ? <CircleAlert/> : <CircleCheck/>}<span>{notice.message}</span>
      <button onClick={() => setNotice(null)} aria-label="Cerrar aviso"><X size={16}/></button>
    </div>}
  </>
}
