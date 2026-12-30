import { AccountButton } from './Account.jsx'
import { useEffect, useRef } from 'react'
import { Compass } from 'lucide-react'
import {
  ArrowDownWideNarrow, ChartNoAxesColumn, Check, ChevronDown, Download, Ellipsis,
  Gamepad2, Heart, LayoutGrid, LibraryBig, List, Monitor, Plus, Search, Shapes, SquarePen,
  UserRoundPen, Trash2, Upload, X,
} from 'lucide-react'
import { states, number, sorts } from './library.js'
import { Choice, Cover, Popup, Rating, StateLabel } from './ui.jsx'
import { ProfileImage } from './ProfileImage.jsx'

const pages = {
  library: { name: 'Biblioteca', title: 'Mi biblioteca', icon: LibraryBig },
  explore: { name: 'Explorar', title: 'Explorar juegos', icon: Compass },
  favorites: { name: 'Favoritos', title: 'Mis favoritos', icon: Heart },
  stats: { name: 'Estadísticas', title: 'Estadísticas', icon: ChartNoAxesColumn },
}

export function Header({ user, login, profile, editProfile, page, navigate, add, backup, restore }) {
  return <header className="site-header">
    <div className="header-art">
      {profile.background && <ProfileImage src={profile.background} crop={profile.backgroundCrop}/>}
    </div>
    <div className="frame header-inner">
      <button className="brand" onClick={() => navigate('library')}>
        <img src="./mark.svg" alt=""/>GameLog
      </button>
      <div className="actions">
        <button className="primary add" onClick={add}><Plus size={19} strokeWidth={2.5}/>Añadir juego</button>
        <div className="separator"/>
        <Popup label="Opciones de biblioteca" className="profile" align="right" buttonClass="avatar"
          trigger={<><span className="avatar-thumbnail"><ProfileImage src={profile.avatar || './avatar.svg'} crop={profile.avatarCrop}/></span><ChevronDown size={16}/></>}>
          <div className="menu-heading"><strong>{profile.name || 'Mi perfil'}</strong><span>{user ? user.email : 'Perfil local de este navegador'}</span></div>
          <AccountButton user={user} login={login}/>
          <button onClick={editProfile}><UserRoundPen/>Editar perfil</button>
          <hr/>
          <button onClick={backup}><Download/>Exportar biblioteca</button>
          <button onClick={restore}><Upload/>Importar copia</button>
        </Popup>
      </div>
    </div>
    <div className="identity frame">
      <div className="portrait"><ProfileImage src={profile.avatar || './avatar.svg'} crop={profile.avatarCrop}/></div>
      <h1>{profile.name || 'Mi perfil'}</h1>
      <button className="edit-profile" onClick={editProfile}><SquarePen size={15}/>Editar perfil</button>
    </div>
    <div className="section-bar">
      <nav aria-label="Secciones">
        {Object.entries(pages).map(([key, { name, icon: Icon }]) =>
          <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => navigate(key)}>
            <Icon size={18}/>{name}
          </button>)}
      </nav>
    </div>
  </header>
}

function Tabs({ games, status, change }) {
  const rail = useRef(null)
  useEffect(() => {
    const active = rail.current.querySelector('[aria-pressed=true]')
    const room = rail.current.clientWidth - active.clientWidth
    rail.current.scrollLeft = active.offsetLeft - room / 2
  }, [status])
  return <div className="tabs" role="group" aria-label="Estado del juego" ref={rail}>
    <button className="tab" aria-pressed={!status} onClick={() => change('')}>Todos<span>{games.length}</span></button>
    {Object.entries(states).map(([key, state]) =>
      <button key={key} className="tab" aria-pressed={status === key} onClick={() => change(key)}>
        <i className="dot" style={{ background: state.color }}/>{state.tab}
        <span>{games.filter(g => g.status === key).length}</span>
      </button>)}
  </div>
}

function choices(games, field, name) {
  const unique = [...new Set(games.map(game => game[field]).filter(Boolean))]
  unique.sort((a,b) => a.localeCompare(b, 'es', { numeric: true }))
  return Object.fromEntries([['', name], ...unique.map(value => [value, value])])
}

export function Tools({ games, filters, setFilter, reset }) {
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
  return <aside className="toolbar" aria-label="Búsqueda y filtros">
    <label className="search-field">
      <Search size={18}/>
      <input ref={input} value={filters.query} onChange={event => setFilter('query', event.target.value)}
        placeholder="Buscar juego..." aria-label="Buscar en mi biblioteca"
        onKeyDown={e => { if (e.key === 'Escape') setFilter('query', '') }}/>
      {filters.query
        ? <button aria-label="Limpiar búsqueda" onClick={() => setFilter('query', '')}><X size={17}/></button>
        : <kbd>/</kbd>}
    </label>
    <h2>Listas</h2>
    <Tabs games={games} status={filters.status} change={s => setFilter('status', s)}/>
    <h2>Filtros</h2>
    <Choice label="Plataforma" value={filters.platform} icon={<Monitor size={16}/>}
      options={choices(games, 'platform', 'Todas las plataformas')} onChange={v => setFilter('platform', v)}
      className={'platform' + (filters.platform ? ' filtered' : '')}/>
    <Choice label="Género" value={filters.genre} icon={<Shapes size={16}/>}
      options={choices(games, 'genre', 'Todos los géneros')} onChange={v => setFilter('genre', v)}
      className={'genre' + (filters.genre ? ' filtered' : '')}/>
    {years.length > 0 && <label className="year-filter">
      <span>Año de salida <strong>{filters.year || 'Todos'}</strong></span>
      <input type="range" min="0" max={years.length} value={years.indexOf(filters.year) + 1}
        aria-label="Año de salida" aria-valuetext={String(filters.year || 'Todos')}
        onChange={event => setFilter('year', years[Number(event.target.value) - 1] || '')}/>
    </label>}
    <h2>Ordenar por</h2>
    <Choice label="Ordenar por" value={filters.sort} icon={<ArrowDownWideNarrow size={17}/>}
      options={sorts} onChange={v => setFilter('sort', v)} className="sort"/>
    {(filters.query || filters.status || filters.platform || filters.genre || filters.year) &&
      <button className="reset-filters" onClick={reset}><X size={14}/>Limpiar filtros</button>}
  </aside>
}

const views = [
  ['list', 'Vista de lista', List],
  ['grid', 'Vista de cuadrícula', LayoutGrid],
]

export function Collection({ games, page, status, view, setView, edit, remove, update, children }) {
  const label = status ? states[status].tab : page === 'library' ? 'Mis juegos' : pages[page].title
  return <div className="collection">
    <div className="view-switch" role="group" aria-label="Vista">
      {views.map(([key, label, Icon]) => <button key={key} aria-label={label} title={label}
        aria-pressed={view === key} onClick={() => setView(key)}><Icon size={18}/></button>)}
    </div>
    {children}
    {games.length > 0 && <section className="shelf" aria-label={label}>
      <h2>{label}<span>{number(games.length)}</span></h2>
      <div className={'games ' + (view === 'grid' ? 'grid' : 'rows')}>
        {view !== 'grid' && <div className="row-head">
          <span>Título</span><span>Puntuación</span><span>Género</span><span>Plataforma</span>
        </div>}
        {games.map((game, i) => <GameCard key={game.id} game={game} edit={() => edit(game)}
          remove={() => remove(game)} update={update} eager={i < 6}/>)}
      </div>
    </section>}
  </div>
}

function GameCard({ game, edit, update, remove, eager }) {
  const favAction = game.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'
  const favorite = () => update(game, { favorite: !game.favorite })
  return <article className="game">
    <div className="poster">
      <button className="art" onClick={edit} aria-label={'Editar ' + game.title}>
        <Cover game={game} eager={eager}/>
      </button>
      <Rating score={game.score}/>
      <button className={'heart' + (game.favorite ? ' loved' : '')} onClick={favorite}
        aria-label={favAction + ' · ' + game.title} title={favAction}>
        <Heart size={16} fill={game.favorite ? 'currentColor' : 'none'}/>
      </button>
    </div>
    <button className="game-title" data-long={game.title.length >= 20 || undefined} title={game.title} onClick={edit}>{game.title}</button>
    <Popup trigger={<Ellipsis size={19}/>} label={'Opciones de ' + game.title} align="right"
      buttonClass="icon-btn" className="game-menu">
      <button onClick={edit}><SquarePen/>Editar juego</button>
      <button onClick={favorite}><Heart/>{favAction}</button>
      <hr/>
      <button className="danger-text" onClick={remove}><Trash2/>Quitar de la biblioteca</button>
    </Popup>
    <div className="game-meta">
      <Popup trigger={<StateLabel status={game.status}/>} label={'Cambiar estado de ' + game.title}
        className="status" buttonClass="status-btn" title={states[game.status].label + ' · Cambiar estado'}>
        {Object.keys(states).map(key =>
          <button key={key} onClick={() => key !== game.status && update(game, { status: key })}>
            <StateLabel status={key}/>{key === game.status && <Check size={16}/>}
          </button>)}
      </Popup>
      <span className="game-platform" title={game.platform}>{game.platform}</span>
    </div>
    <span className="list-only list-score">{game.score === null ? '—' : number(game.score)}</span>
    <span className="list-only list-genre">{game.genre || '—'}</span>
    <button className={'list-only icon-btn' + (game.favorite ? ' loved' : '')} onClick={favorite}
      aria-label={favAction + ' · ' + game.title} title={favAction}>
      <Heart size={18} fill={game.favorite ? 'currentColor' : 'none'}/>
    </button>
  </article>
}

export function Empty({ filtered, favorites, reset, add }) {
  const Icon = filtered ? Search : favorites ? Heart : Gamepad2
  return <div className="empty">
    <Icon size={35}/>
    <h2>{filtered ? 'No hay coincidencias' : favorites ? 'Aún no tienes favoritos' : 'Tu biblioteca está vacía'}</h2>
    <p>{filtered ? 'Prueba con otro título o cambia los filtros.' : favorites ? 'Pulsa el corazón de un juego para verlo aquí.' : 'Añade tu primer juego para empezar a organizar tu lista.'}</p>
    <button className="secondary" onClick={filtered || favorites ? reset : add}>
      {filtered ? 'Limpiar filtros' : favorites ? 'Ver biblioteca' : 'Añadir mi primer juego'}
    </button>
  </div>
}
