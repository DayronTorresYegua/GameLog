import { useLanguage } from './Language.jsx'
import { readCover } from './images.js'
import { LibraryConflict } from './storage.js'
import { catalogRequest } from './catalogClient.js'
import { useState, useEffect, useRef } from 'react'
import { Check, Heart, ImagePlus, LoaderCircle, Plus, Search, SquarePen, Trash2, X } from 'lucide-react'
import { catalog, platformsById } from './catalog.js'
import { normalize, states, validDates, InvalidData } from './library.js'
import { useCatalog, ResultCover, libraryLookup } from './useCatalog.jsx'
import { Cover, Dialog, Popup, StateLabel } from './ui.jsx'
import { ChevronDown } from 'lucide-react'
import { Avatar, CropEditor } from './ProfileImage.jsx'

export function GameSearch({ games, initial, edit, select, close }) {
  const { t } = useLanguage()
  const [query, setQuery] = useState(initial)
  const { results, busy, error, more, loading } = useCatalog(query)
  const input = useRef(null)
  const list = useRef(null)
  const findExisting = libraryLookup(games)
  const visible = query.trim() ? results : results.filter(game => !findExisting(game))
  const manual = () => select({
    id: 'custom-' + crypto.randomUUID(), title: query.trim(), genre: '', cover: '', year: null,
  }, query)
  function change(q) {
    list.current.scrollTop = 0
    setQuery(q)
  }
  return <Dialog title={t('Añadir juego')} close={close} className="search-dialog">
    <label className="search-field">
      <Search size={19}/>
      <input ref={input} value={query} data-initial-focus maxLength={120} aria-label={t('Buscar juego')}
        placeholder={t('Buscar un juego por título...')} onChange={e => change(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && visible.length) list.current.querySelector('button')?.click()
        }}/>
      {busy && <LoaderCircle size={16} className="spin"/>}
      {query && <button aria-label={t('Borrar búsqueda')} onClick={() => { change(''); input.current.focus() }}><X size={16}/></button>}
    </label>
    <div className="results-caption" role="status">{query.trim() ? t('Resultados · ') + results.length + (more ? '+' : '') : t('Catálogo de juegos')}</div>
    <div className="results" ref={list}>
      {visible.map(game => {
        const existing = findExisting(game)
        return <button className="result" key={game.id}
          onClick={() => existing ? edit(existing) : select(game, query)}>
          <ResultCover game={game}/>
          <span className="result-copy">
            <strong>{game.title}</strong>
            <span>{[game.year, (platformsById.get(game.id) || game.platforms)?.join(' / ') || game.platform || 'PC', t(game.genre)].filter(Boolean).join(' · ')}</span>
          </span>
          {existing ? <span className="existing"><Check size={15}/>{t('En tu lista')}</span> : <Plus size={19}/>}
        </button>
      })}
      {more && <button className="secondary manual" disabled={loading} onClick={more}>{loading ? t('Cargando…') : t('Ver más resultados')}</button>}
      {busy && !results.length && <p>{t('Buscando juegos…')}</p>}
      {!busy && !error && !visible.length && <p>{query.trim() ? t('No encontramos ese título. Puedes añadirlo manualmente.') : t('Ya tienes todo el catálogo local. Busca en Steam o añade un juego manualmente.')}</p>}
      {error && <p role="status">{t(error)}</p>}
    </div>
    <div className="dialog-actions">
      <button type="button" className="secondary manual" onClick={manual}><SquarePen size={17}/>{t('Añadir manualmente')}</button>
    </div>
  </Dialog>
}

export function ProfileEditor({ remote, profile, close, save }) {
  const { t } = useLanguage()
  const [draft, setDraft] = useState({ avatar: '', background: '', name: '', ...profile })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [conflict, setConflict] = useState(false)
  const avatar = useRef(null)
  const background = useRef(null)
  function change(key, value) {
    setDraft(old => {
      const next = { ...old, [key]: value }
      if (key === 'avatar' || key === 'background') delete next[key + 'Crop']
      return next
    })
    setError('')
  }
  async function pick(event, key) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      return setError('Elige una imagen JPG, PNG o WebP de hasta 10 MB.')
    }
    setBusy(true)
    try { change(key, await readCover(file, key)) }
    catch (error) { setError(error.message) }
    finally { setBusy(false) }
  }
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    try { await save({ ...draft, name: draft.name.trim() }) }
    catch (reason) {
      if (reason.recent) setConflict(true)
      setError(reason instanceof InvalidData ? reason.message : reason.recent ? 'El perfil cambió en otra pestaña. Revisa la versión actual antes de reemplazarla.'
        : reason instanceof LibraryConflict ? t('Cierra y abre el perfil para acceder a la versión más reciente.')
        : remote ? t('No se pudo guardar el perfil en la nube. Comprueba la conexión.')
          : t('No se pudo guardar el perfil. Comprueba el espacio disponible.'))
      setBusy(false)
    }
  }
  return <Dialog title={t('Editar perfil')} className="edit-dialog profile-editor" close={close}>
    <form onSubmit={submit}>
      {conflict && <section>
        <p>{t('Perfil actual de')} {profile.name || t('Jugador')}</p>
        <div className="profile-picture"><Avatar profile={profile}/></div>
        {profile.background && <img className="recent-background" src={profile.background} alt={t('Fondo actual')}/>}
        <p>{t('Tu borrador se conserva debajo.')}</p>
      </section>}
      {(draft.avatar || draft.background) && <p className="crop-tip">{t('Arrastra la imagen para moverla y ajusta el zoom con la barra.')}</p>}
      <div className="profile-picture">
        {draft.avatar
          ? <CropEditor src={draft.avatar} label={t('foto de perfil')} crop={draft.avatarCrop} onChange={value => change('avatarCrop', value)}/>
          : <Avatar profile={draft}/>}
        <div className="photo-actions">
        <button type="button" className="secondary" disabled={busy} onClick={() => avatar.current.click()}>
          <ImagePlus size={17}/>{t('Cambiar foto')}
        </button>
        <input hidden ref={avatar} type="file" aria-label={t('Foto de perfil')} accept="image/png,image/jpeg,image/webp" onChange={e => pick(e, 'avatar')}/>
        {draft.avatar && <button type="button" className="icon-btn delete" disabled={busy} aria-label={t('Quitar foto')} onClick={() => change('avatar', '')}><Trash2 size={18}/></button>}
        </div>
      </div>
      <label>{t('Nombre de usuario')}
        <input maxLength={32} placeholder={t('Tu nombre')} value={draft.name} onChange={e => change('name', e.target.value)}/>
      </label>
      <div className="background-label">{t('Fondo de la biblioteca')}
        {draft.background && <div>
          <button type="button" disabled={busy} onClick={() => background.current.click()}>{t('Cambiar imagen')}</button>
          <button type="button" disabled={busy} onClick={() => change('background', '')}>{t('Quitar fondo')}</button>
        </div>}
      </div>
      <input hidden ref={background} type="file" aria-label={t('Fondo de la biblioteca')} accept="image/png,image/jpeg,image/webp" onChange={e => pick(e, 'background')}/>
      {draft.background
        ? <CropEditor banner src={draft.background} label={t('fondo')} crop={draft.backgroundCrop} onChange={value => change('backgroundCrop', value)}/>
        : <button className="choose-image" type="button" disabled={busy} onClick={() => background.current.click()}>
            <span><ImagePlus size={17}/>{t('Subir imagen')}</span>
          </button>}
      <small>{t('JPG, PNG o WebP de hasta 10 MB. Para el fondo, usa una imagen panorámica.')}</small>
      {error && <p role="alert" className="form-error">{t(error)}</p>}
      <div className="dialog-actions">
        <button type="button" className="secondary" onClick={close}>{t('Cancelar')}</button>
        <button className="primary" type="submit" disabled={busy}>{conflict ? t('Reemplazar perfil') : t('Guardar cambios')}</button>
      </div>
    </form>
  </Dialog>
}

export function GameEditor({ initial, games, close, save, error, isNew, addFavorite, back, status, remove }) {
  const { t } = useLanguage()
  const manual = initial.id.startsWith('custom-')
  const local = catalog.find(g => g.id === initial.id)
  const [platforms, setPlatforms] = useState(() => platformsById.get(initial.id) ||
    (manual ? [initial.platform || 'Sin datos'] : isNew ? initial.platforms : undefined))
  useEffect(() => {
    if (platforms) return
    const controller = new AbortController()
    const { signal } = controller
    const params = new URLSearchParams({ id: initial.id, q: initial.title, year: initial.year || '' })
    const fallback = [initial.platform || 'PC']
    catalogRequest('platforms', Object.fromEntries(params), signal)
      .then(data => { if (!signal.aborted) setPlatforms(data.length ? data : fallback) })
      .catch(() => { if (!signal.aborted) setPlatforms(fallback) })
    return () => controller.abort()
  }, [initial, platforms])
  const [draft, setDraft] = useState(() => ({
    status, startDate: '', endDate: '', favorite: addFavorite, notes: '',
    ...initial, title: isNew ? local?.title ?? initial.title : initial.title, year: local?.year ?? initial.year,
    score: initial.score ?? '',
  }))
  const platform = platforms?.includes(draft.platform) ? draft.platform : platforms?.[0]
  const [problem, setProblem] = useState('')
  const [reading, setReading] = useState(false)
  const file = useRef(null)
  function set(key, val) {
    setDraft(old => ({ ...old, [key]: val }))
    setProblem('')
  }
  const field = key => ({ value: draft[key], onChange: e => set(key, e.target.value) })

  async function upload(e) {
    const selected = e.target.files[0]
    e.target.value = ''
    if (!selected) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 5 * 1024 * 1024) {
      setProblem('Usa una imagen JPG, PNG o WebP de hasta 5 MB.')
      return
    }
    setReading(true)
    try { set('cover', await readCover(selected)) }
    catch (error) { setProblem(error.message) }
    finally { setReading(false) }
  }
  function submit(e) {
    e.preventDefault()
    if (!platform) return
    if (!validDates(draft)) return setProblem('La fecha de fin no puede ser anterior a la de inicio.')
    const title = draft.title.trim()
    if (!title) return setProblem('Escribe el título del juego.')
    if (games.some(game => game.id !== draft.id && normalize(title) === normalize(game.title))) {
      return setProblem('Ya tienes ese título en tu biblioteca. Puedes editarlo desde su ficha.')
    }
    const { platforms: options, ...entry } = draft
    save({ ...entry, title, platform,
      score: draft.score === '' ? null : Number(draft.score) })
  }
  return <Dialog title={isNew ? t('Añadir juego') : t('Editar juego')} close={close} back={isNew ? back : null} className="edit-dialog">
    <form onSubmit={submit}>
      <div className="edit-fields">
        <div className="art-picker">
          <button type="button" onClick={() => file.current.click()} aria-label={t('Subir portada')}>
            <Cover game={draft} eager/>
            <span className="pick-overlay"><ImagePlus size={16}/>{draft.cover ? t('Cambiar') : t('Subir')}</span>
          </button>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={upload}/>
        </div>
        <div className="basic-fields">
          <label className="span-all">{t('Título')}
            {manual
              ? <input {...field('title')} required maxLength={200} placeholder={t('Título del juego')} data-initial-focus=""/>
              : <output className="game-name">{draft.title}</output>}
          </label>
          <div className="editor-status">{t('Estado')}
            <Popup label={t('Estado · ') + t(states[draft.status].label)} buttonClass="state-control"
              trigger={<><StateLabel status={draft.status}/><ChevronDown size={16}/></>}>
              {Object.keys(states).map(key => <button key={key} type="button" aria-pressed={draft.status === key}
                onClick={() => set('status', key)}>
                <StateLabel status={key}/>{draft.status === key && <Check size={16}/>}
              </button>)}
            </Popup>
          </div>
          <label>{t('Plataforma')}
            {platforms?.length > 1
              ? <select value={platform} onChange={e => set('platform', e.target.value)}>
                  {platforms.map(name => <option key={name} value={name}>{t(name)}</option>)}
                </select>
              : <output className="fixed-info">{t(platform) || t('Cargando…')}</output>}
          </label>
          <label>{t('Género')}
            <output className="auto-genre">{t(draft.genre) || t('Sin clasificar')}</output>
          </label>
          <label>{t('Año')}
            <output className="fixed-info">{draft.year ?? t('Sin datos')}</output>
          </label>
        </div>
      </div>
      <div className="tracking">
        <label>{t('Puntuación')}
          <input {...field('score')} type="number" min="0" max="10" step="0.1" inputMode="decimal" placeholder={t('0 a 10')}/>
        </label>
        <button type="button" aria-label={t('Favorito')} className={'secondary fav-button' + (draft.favorite ? ' loved' : '')}
          aria-pressed={draft.favorite} onClick={() => set('favorite', !draft.favorite)}>
          <Heart size={17} fill={draft.favorite ? 'currentColor' : 'none'}/><span>{t('Favorito')}</span>
        </button>
      </div>
      <div className="play-dates">
        <label>{t('Fecha de inicio')}
          <input type="date" {...field('startDate')} max={draft.endDate || '9999-12-31'}/>
        </label>
        <label>{t('Fecha de fin')}
          <input type="date" {...field('endDate')} min={draft.startDate || undefined} max="9999-12-31"/>
        </label>
        <small>{t('Ambas fechas son opcionales.')}</small>
      </div>
      <label>{t('Notas')}
        <textarea {...field('notes')} maxLength={5000} rows="3" placeholder={t('Tus impresiones, objetivos o progreso...')}/>
      </label>
      {(problem || error) && <p className="form-error" role="alert">{t(problem || error)}</p>}
      <div className="dialog-actions">
        {!isNew && <button className="icon-btn delete" type="button" onClick={() => remove(initial)}
          aria-label={t('Quitar de la biblioteca')} title={t('Quitar de la biblioteca')}><Trash2 size={19}/></button>}
        <button className="secondary" type="button" onClick={close}>{t('Cancelar')}</button>
        <button className="primary" type="submit" disabled={reading || !platform}>
          {isNew ? <><Plus size={17}/>{t('Añadir juego')}</> : t('Guardar cambios')}
        </button>
      </div>
    </form>
  </Dialog>
}

export function Confirm({ title, text, button, close, act, changes, recent, error, danger = true }) {
  const { t } = useLanguage()
  return <Dialog title={title} close={close} className="confirm">
    <p>{text}</p>
    {!!changes?.length && <div className="import-review">
      <strong>{t('Se aplicarán estos ajustes a la copia importada')}</strong>
      {changes.map((change, i) => <p key={i}>{t(change.message, change)}</p>)}
    </div>}
    {recent && <div className="import-review">
      <strong>{t('Biblioteca actual · {count} juegos', { count: recent.length })}</strong>
      {recent.map(g => <p key={g.id}>{g.title} · {t(states[g.status].label)} {g.notes}</p>)}
    </div>}
    {error && <p className="form-error" role="alert">{t(error)}</p>}
    <div className="dialog-actions">
      <button type="button" className="secondary" onClick={close} data-initial-focus>{t('Cancelar')}</button>
      <button type="button" className={danger ? 'primary danger' : 'primary'} onClick={act}>{button}</button>
    </div>
  </Dialog>
}
