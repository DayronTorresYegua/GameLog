import { normalize } from './library.js'

const spanish = {
  Emerald: 'Esmeralda', FireRed: 'Rojo Fuego', LeafGreen: 'Verde Hoja', Yellow: 'Amarillo',
  Red: 'Rojo', Blue: 'Azul', Ruby: 'Rubí', Sapphire: 'Zafiro', Crystal: 'Cristal', Gold: 'Oro',
  Silver: 'Plata', Platinum: 'Platino', Diamond: 'Diamante', Pearl: 'Perla', Black: 'Negro',
  White: 'Blanco', 'Black 2': 'Negro 2', 'White 2': 'Blanco 2', Scarlet: 'Escarlata', Violet: 'Púrpura',
  Sword: 'Espada', Shield: 'Escudo', Sun: 'Sol', Moon: 'Luna', 'Ultra Sun': 'Ultrasol',
  'Ultra Moon': 'Ultraluna', 'Omega Ruby': 'Rubí Omega', 'Alpha Sapphire': 'Zafiro Alfa',
  'Brilliant Diamond': 'Diamante Brillante', 'Shining Pearl': 'Perla Reluciente',
  'Legends: Arceus': 'Leyendas Arceus', 'Legends: Z-A': 'Leyendas Z-A',
  HeartGold: 'Oro HeartGold', SoulSilver: 'Plata SoulSilver',
}

function indexRow([id, original, year, genre, platform, image, aliases, popularity, platforms]) {
  const edition = original.startsWith('Pokémon ') && spanish[original.slice(8).replace(' Version', '')]
  const title = edition ? 'Pokémon ' + edition : original
  const name = normalize(title)
  const terms = [name, ...aliases.map(normalize)]
  if (edition) terms.push(normalize(original))
  const search = terms.join('|')
  return {
    id, title, original, year, genre, platform, platforms, image, name, search,
    compact: search.replaceAll(' ', ''), unofficial: popularity < 0,
  }
}

export function createIndex(rows) { return rows.map(indexRow) }

export function getPlatforms(index, id, title, year) {
  if (id.startsWith('lb-')) {
    const key = id.slice(3)
    return index.find(row => row.id === key)?.platforms || []
  }
  const name = normalize(title)
  const match = index.find(row => row.name === name && !row.unofficial &&
    (!year || !row.year || Math.abs(year - row.year) <= 6))
  return [...new Set(['PC', ...match?.platforms || []])]
}

export function searchCatalog(index, query, offset = 0, { platform, genre, year } = {}) {
  const term = normalize(query)
  const compact = term.replaceAll(' ', '')
  if (!compact && query.trim()) return { games: [], total: 0 }
  const matches = Array.from({ length: 8 }, () => [])
  for (const row of index) {
    if (platform && !row.platforms.includes(platform)) continue
    if (genre && row.genre !== genre) continue
    if (year && row.year !== year) continue
    if (compact && !row.compact.includes(compact)) continue
    const rank = row.name === term ? 0 : row.name.startsWith(term) ? 1 :
      row.name.includes(term) ? 2 : 3
    matches[(row.image ? rank : 3) + (row.unofficial ? 4 : 0)].push(row)
  }
  const rows = matches.flat()
  const games = rows.slice(offset, offset + 48).map(({ id, title, original, year, genre, platform, platforms, image }) => ({
    id: 'lb-' + id, title, original, year, genre, platform, platforms,
    cover: image ? 'https://images.launchbox-app.com/' + image : '',
  }))
  return { games, total: rows.length }
}
