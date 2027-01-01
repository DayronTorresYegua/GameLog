import { useLanguage } from './Language.jsx'
import { AccountButton } from './Account.jsx'
import { useEffect, useRef } from 'react'
import { Compass, Languages } from 'lucide-react'
import {
  ArrowDownWideNarrow, ChartNoAxesColumn, Check, ChevronDown, Download, Ellipsis,
  Gamepad2, Heart, LayoutGrid, LibraryBig, List, Monitor, Plus, Search, Shapes, SquarePen,
  UserRoundPen, Trash2, Upload, X,
} from 'lucide-react'
import { states, sorts } from './library.js'
import { Choice, Cover, Popup, Rating, StateLabel } from './ui.jsx'
import { Avatar, ProfileImage } from './ProfileImage.jsx'

const pages = {
  library: { name: 'Biblioteca', title: 'Mi biblioteca', icon: LibraryBig },
  explore: { name: 'Explorar', title: 'Explorar juegos', icon: Compass },
  favorites: { name: 'Favoritos', title: 'Mis favoritos', icon: Heart },
  stats: { name: 'Estadísticas', title: 'Estadísticas', icon: ChartNoAxesColumn },
}

export function Header({ user, login, profile, editProfile, page, navigate, add, backup, restore }) {
  const { t, preference, changeLanguage } = useLanguage()
  return <header className="site-header">
    <div className="header-art">
      {profile.background && <ProfileImage src={profile.background} crop={profile.backgroundCrop}/>}
    </div>
    <div className="frame header-inner">
      <button className="brand" onClick={() => navigate('library')}>
        <img src="./mark.svg" alt=""/>MyGameJourney
      </button>
      <div className="actions">
        <button className="primary add" onClick={add} aria-label={t('Añadir juego')}>
          <Plus size={19} strokeWidth={2.5}/><span>{t('Añadir juego')}</span>
        </button>
        <div className="separator"/>
        <Popup label={t('Opciones de biblioteca')} className="profile" align="right" buttonClass="avatar"
          trigger={<><span className="avatar-thumbnail"><Avatar profile={profile}/></span><ChevronDown size={16}/></>}>
          <div className="menu-heading"><strong>{profile.name || t('Mi perfil')}</strong><span>{user ? user.email : t('Perfil local de este navegador')}</span></div>
          <AccountButton user={user} login={login}/>
          <button onClick={editProfile}><UserRoundPen/>{t('Editar perfil')}</button>
          <label className="language-picker">
            <Languages size={16}/>{t('Idioma')}
            <select value={preference} onChange={event => changeLanguage(event.target.value)}>
              <option value="auto">{t('Automático')}</option>
              <option value="es" lang="es">Español</option>
              <option value="en" lang="en">English</option>
            </select>
          </label>
          <hr/>
          <button onClick={backup}><Download/>{t('Exportar biblioteca')}</button>
          <button onClick={restore}><Upload/>{t('Importar copia')}</button>
        </Popup>
      </div>
    </div>
    <div className="identity frame">
      <div className="portrait"><Avatar profile={profile}/></div>
      <h1>{profile.name || t('Mi perfil')}</h1>
      <button className="edit-profile" onClick={editProfile}><SquarePen size={15}/>{t('Editar perfil')}</button>
    </div>
    <div className="section-bar">
      <nav aria-label={t('Secciones')}>
        {Object.entries(pages).map(([key, { name, icon: Icon }]) =>
          <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => navigate(key)}>
            <Icon size={18}/>{t(name)}
          </button>)}
      </nav>
    </div>
  </header>
}

function Tabs({ games, status, change }) {
  const { t, language } = useLanguage()
  const rail = useRef(null)
  useEffect(() => {
    const active = rail.current.querySelector('[aria-pressed=true]')
    const room = rail.current.clientWidth - active.clientWidth
    rail.current.scrollLeft = active.offsetLeft - room / 2
  }, [status, language])
  return <div className="tabs" role="group" aria-label={t('Estado del juego')} ref={rail}>
    <button className="tab" aria-pressed={!status} onClick={() => change('')}>{t('Todos')}<span>{games.length}</span></button>
    {Object.entries(states).map(([key, state]) =>
      <button key={key} className="tab" aria-pressed={status === key} onClick={() => change(key)}>
        <i className="dot" style={{ background: state.color }}/>{t(state.tab)}
        <span>{games.filter(g => g.status === key).length}</span>
      </button>)}
  </div>
}

function choices(games, field, name) {
  const unique = [...new Set(games.map(game => game[field]).filter(Boolean))]
  return Object.fromEntries([['', name], ...unique.map(value => [value, value])])
}

export function Tools({ games, filters, setFilter, reset }) {
  const { t } = useLanguage()
  const input = useRef(null)
  useEffect(() => {
    function focusSearch(e) {
      if (e.key === '/' && !document.querySelector('dialog[open]') && e.target.tagName !== 'INPUT') {
        e.preventDefault()
        input.current.focus()
      }
    }
    document.addEventListener('keydown', focusSearch)
    return () => document.removeEventListener('keydown', focusSearch)
  }, [])
  const years = [...new Set(games.map(game => game.year).filter(Boolean))].sort((a,b) => a - b)
  return <aside className="toolbar" aria-label={t('Búsqueda y filtros')}>
    <label className="search-field">
      <Search size={18}/>
      <input ref={input} value={filters.query} onChange={event => setFilter('query', event.target.value)}
        placeholder={t('Buscar juego...')} aria-label={t('Buscar en mi biblioteca')}
        onKeyDown={e => { if (e.key === 'Escape') setFilter('query', '') }}/>
      {filters.query
        ? <button aria-label={t('Limpiar búsqueda')} onClick={() => setFilter('query', '')}><X size={17}/></button>
        : <kbd>/</kbd>}
    </label>
    <h2>{t('Listas')}</h2>
    <Tabs games={games} status={filters.status} change={s => setFilter('status', s)}/>
    <h2>{t('Filtros')}</h2>
    <Choice label={t('Plataforma')} value={filters.platform} icon={<Monitor size={16}/>}
      options={choices(games, 'platform', t('Todas las plataformas'))} onChange={v => setFilter('platform', v)}
      className={'platform' + (filters.platform ? ' filtered' : '')}/>
    <Choice label={t('Género')} value={filters.genre} icon={<Shapes size={16}/>}
      options={choices(games, 'genre', t('Todos los géneros'))} onChange={v => setFilter('genre', v)}
      className={'genre' + (filters.genre ? ' filtered' : '')}/>
    {years.length > 0 && <label className="year-filter">
      <span>{t('Año de salida')} <strong>{filters.year || t('Todos')}</strong></span>
      <input type="range" min="0" max={years.length} value={years.indexOf(filters.year) + 1}
        aria-label={t('Año de salida')} aria-valuetext={String(filters.year || t('Todos'))}
        onChange={event => setFilter('year', years[Number(event.target.value) - 1] || '')}/>
    </label>}
    <h2>{t('Ordenar por')}</h2>
    <Choice label={t('Ordenar por')} value={filters.sort} icon={<ArrowDownWideNarrow size={17}/>}
      options={sorts} onChange={v => setFilter('sort', v)} className="sort"/>
    {(filters.query || filters.status || filters.platform || filters.genre || filters.year) &&
      <button className="reset-filters" onClick={reset}><X size={14}/>{t('Limpiar filtros')}</button>}
  </aside>
}

const views = [
  ['list', 'Vista de lista', List],
  ['grid', 'Vista de cuadrícula', LayoutGrid],
]

export function Collection({ games, page, status, view, setView, edit, remove, update, children }) {
  const { t, number } = useLanguage()
  const label = status ? t(states[status].tab) : page === 'library' ? t('Mis juegos') : t(pages[page].title)
  return <div className="collection">
    <div className="view-switch" role="group" aria-label={t('Vista')}>
      {views.map(([key, label, Icon]) => <button key={key} aria-label={t(label)} title={t(label)}
        aria-pressed={view === key} onClick={() => setView(key)}><Icon size={18}/></button>)}
    </div>
    {children}
    {games.length > 0 && <section className="shelf" aria-label={label}>
      <h2>{label}<span>{number(games.length)}</span></h2>
      <div className={'games ' + (view === 'grid' ? 'grid' : 'rows')}>
        {view !== 'grid' && <div className="row-head">
          <span>{t('Título')}</span><span>{t('Puntuación')}</span><span>{t('Género')}</span><span>{t('Plataforma')}</span>
        </div>}
        {games.map((game, i) => <GameCard key={game.id} game={game} edit={() => edit(game)}
          remove={() => remove(game)} update={update} eager={i < 6}/>)}
      </div>
    </section>}
  </div>
}

function GameCard({ game, edit, update, remove, eager }) {
  const { t, number } = useLanguage()
  const favAction = game.favorite ? t('Quitar de favoritos') : t('Añadir a favoritos')
  const favorite = () => update(game, { favorite: !game.favorite })
  return <article className="game">
    <div className="poster">
      <button className="art" onClick={edit} aria-label={t('Editar ') + game.title}>
        <Cover game={game} eager={eager}/>
      </button>
      <Rating score={game.score}/>
      <button className={'heart' + (game.favorite ? ' loved' : '')} onClick={favorite}
        aria-label={favAction + ' · ' + game.title} title={favAction}>
        <Heart size={16} fill={game.favorite ? 'currentColor' : 'none'}/>
      </button>
    </div>
    <button className="game-title" data-long={game.title.length >= 20 || undefined} title={game.title} onClick={edit}>{game.title}</button>
    <Popup trigger={<Ellipsis size={19}/>} label={t('Opciones de ') + game.title} align="right"
      buttonClass="icon-btn" className="game-menu">
      <button onClick={edit}><SquarePen/>{t('Editar juego')}</button>
      <button onClick={favorite}><Heart/>{favAction}</button>
      <hr/>
      <button className="danger-text" onClick={remove}><Trash2/>{t('Quitar de la biblioteca')}</button>
    </Popup>
    <div className="game-meta">
      <Popup trigger={<StateLabel status={game.status}/>} label={t('Cambiar estado de ') + game.title}
        className="status" buttonClass="status-btn" title={t(states[game.status].label) + ' · ' + t('Cambiar estado')}>
        {Object.keys(states).map(key =>
          <button key={key} onClick={() => key !== game.status && update(game, { status: key })}>
            <StateLabel status={key}/>{key === game.status && <Check size={16}/>}
          </button>)}
      </Popup>
      <span className="game-platform" title={t(game.platform)}>{t(game.platform)}</span>
    </div>
    <span className="list-only list-score">{game.score === null ? '—' : number(game.score)}</span>
    <span className="list-only list-genre">{t(game.genre) || '—'}</span>
    <button className={'list-only icon-btn' + (game.favorite ? ' loved' : '')} onClick={favorite}
      aria-label={favAction + ' · ' + game.title} title={favAction}>
      <Heart size={18} fill={game.favorite ? 'currentColor' : 'none'}/>
    </button>
  </article>
}

export function Empty({ filtered, favorites, reset, add }) {
  const { t } = useLanguage()
  const Icon = filtered ? Search : favorites ? Heart : Gamepad2
  return <div className="empty">
    <Icon size={35}/>
    <h2>{filtered ? t('No hay coincidencias') : favorites ? t('Aún no tienes favoritos') : t('Tu biblioteca está vacía')}</h2>
    <p>{filtered ? t('Prueba con otro título o cambia los filtros.') : favorites ? t('Pulsa el corazón de un juego para verlo aquí.') : t('Añade tu primer juego para empezar a organizar tu lista.')}</p>
    <button className="secondary" onClick={filtered || favorites ? reset : add}>
      {filtered ? t('Limpiar filtros') : favorites ? t('Ver biblioteca') : t('Añadir mi primer juego')}
    </button>
  </div>
}
