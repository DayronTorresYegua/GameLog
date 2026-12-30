import { Shapes, Layers, Trophy, Monitor } from 'lucide-react'
import { states, filterAndSort } from './library.js'
import { Cover, Rating } from './ui.jsx'
import { Empty } from './Library.jsx'

function Ranking({ games, title, icon, field, edit }) {
  const top = filterAndSort(games, { sort: field })
    .filter(g => g.score !== null).slice(0, 5)
  return <section className="stat-panel">
    <h2>{icon}{title}</h2>
    {!top.length && <p>Verás tus juegos aquí cuando registres una puntuación.</p>}
    {top.map(game => <button key={game.id} className="rank" onClick={() => edit(game)}>
      <Cover game={game}/><span>{game.title}</span>
      <Rating score={game.score}/>
    </button>)}
  </section>
}

function Bars({ title, icon, items, total }) {
  return <section className="stat-panel">
    <h2>{icon}{title}</h2>
    {items.map(({ label, color, count }) => <div key={label} className="bar">
      <span>{label}</span><strong>{count}</strong>
      <div><div style={{ width: count * 100 / total + '%', background: color }}/></div>
    </div>)}
  </section>
}

export default function Statistics({ games, edit, add }) {
  if (!games.length) return <Empty add={add}/>
  const statusCounts = Object.entries(states).map(([key, { tab, color }]) => ({
    label: tab, color, count: games.filter(game => game.status === key).length,
  }))
  function counts(field) {
    const groups = new Map()
    for (const game of games) {
      const label = game[field] || 'Sin clasificar'
      groups.set(label, (groups.get(label) || 0) + 1)
    }
    return [...groups].map(([label, count]) => ({label, count, color: 'var(--accent)'}))
      .sort((a,b) => b.count - a.count)
  }
  return <div className="stats">
    <Bars title="Juegos por estado" icon={<Layers/>} items={statusCounts} total={games.length}/>
    <Bars title="Juegos por plataforma" icon={<Monitor/>} items={counts('platform')} total={games.length}/>
    <Bars title="Juegos por género" icon={<Shapes/>} items={counts('genre')} total={games.length}/>
    <Ranking games={games} icon={<Trophy/>} title="Mejor valorados" field="score" edit={edit}/>
  </div>
}
