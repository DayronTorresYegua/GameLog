import { useLanguage } from './Language.jsx'
import { useState } from 'react'
import { CalendarDays, ChevronDown, LoaderCircle, Monitor, Plus, Search, Shapes, X } from 'lucide-react'
import { genreOptions, platformOptions } from './library.js'
import { systems } from './systems.js'
import { Choice, StateLabel } from './ui.jsx'
import { libraryLookup, ResultCover, useCatalog } from './useCatalog.jsx'

const filters = { query: '', platform: '', genre: '', year: '' }
const options = (label, values) => Object.fromEntries([['', label], ...values.map(value => [value, value])])
const platforms = options('Todas las plataformas', [...new Set([...platformOptions.filter(p => p !== 'Otra'), ...systems])])
const genres = options('Todos los géneros', genreOptions)
const current = new Date().getFullYear()
const years = Array.from({ length: current - 1949 }, (_, i) => current - i)
const batch = 24

export default function Explore({ games, edit, select }) {
  const { t } = useLanguage()
  const [values, setValues] = useState(filters)
  const [limit, setLimit] = useState(batch)
  const { query, platform, genre, year } = values
  const { results: matches, more, busy, loading, error } = useCatalog(query, { browse: true, genre, platform, year })
  const find = libraryLookup(games)
  const active = query.trim() || platform || genre || year
  // Keep the order stable as games are added during this visit.
  const [alreadyOwned] = useState(() => libraryLookup(games))
  const results = active ? matches : [...matches].sort((a,b) => {
    const priority = game => game.id.startsWith('lb-') ? 2 : alreadyOwned(game) ? 1 : 0
    return priority(a) - priority(b)
  })

  function change(key, value) {
    setValues(prev => ({ ...prev, [key]: value }))
    setLimit(batch)
  }
  function next() {
    if (limit >= results.length) more?.()
    setLimit(n => n + batch)
  }

  return <section className="explore" aria-label={t('Explorar juegos')}>
    <div className="explore-top">
      <h2>{t('Explorar juegos')}</h2>
      {active && <button className="reset-filters" onClick={() => { setValues(filters); setLimit(batch) }}>
        <X size={15}/>{t('Limpiar filtros')}
      </button>}
    </div>
    <div className="browse-tools">
      <label className="search-field">
        <Search size={18}/>
        <input aria-label={t('Buscar en el catálogo')} placeholder={t('Buscar por título...')} maxLength={120}
          value={query} onChange={event => change('query', event.target.value)}
          onKeyDown={event => { if (event.key === 'Escape') change('query', '') }}/>
        {busy && <LoaderCircle className="spin" size={16}/>}
        {query && <button aria-label={t('Borrar búsqueda')} onClick={() => change('query', '')}><X size={17}/></button>}
      </label>
      <Choice label={t('Plataforma')} options={platforms} value={platform} icon={<Monitor size={16}/>}
        className={'platform' + (platform ? ' filtered' : '')} onChange={v => change('platform', v)}/>
      <Choice label={t('Género')} options={genres} value={genre} icon={<Shapes size={16}/>}
        className={'genre' + (genre ? ' filtered' : '')} onChange={v => change('genre', v)}/>
      <label className={'browse-year' + (year ? ' filtered' : '')}>
        <CalendarDays size={16}/>
        <select aria-label={t('Año de salida')} value={year} onChange={event => change('year', event.target.value)}>
          <option value="">{t('Año')}</option>
          {years.map(n => <option key={n}>{n}</option>)}
        </select>
        <ChevronDown size={15}/>
      </label>
    </div>
    <div className="discover-grid">
      {results.slice(0, limit).map(game => {
        const existing = find(game)
        return <button key={game.id} className="discover-card"
          aria-label={(existing ? t('Editar ') : t('Añadir ')) + game.title}
          onClick={() => existing ? edit(existing) : select(platform ? { ...game, platform } : game)}>
          <span className="discover-art">
            <ResultCover game={game}/>
            {existing ? <span className="in-library"><StateLabel status={existing.status}/></span>
              : <span className="add-title"><Plus size={16}/>{t('Añadir')}</span>}
          </span>
          <strong title={game.title}>{game.title}</strong>
          <span className="discover-meta">{[game.year, t(game.genre)].filter(Boolean).join(' · ') || t('Sin clasificar')}</span>
        </button>
      })}
    </div>
    {!results.length && <div className="empty" role="status">
      {busy ? <><LoaderCircle className="spin"/><p>{t('Buscando juegos…')}</p></>
        : <><Search size={30}/><h2>{t('Sin resultados')}</h2><p>{t('Prueba otro título o cambia los filtros.')}</p></>}
    </div>}
    {(more || limit < results.length) && <button className="secondary browse-more" disabled={loading} onClick={next}>
      {loading ? t('Cargando…') : t('Ver más juegos')}
    </button>}
    {error && <p className="browse-error" role="status">{t(error)}</p>}
  </section>
}
