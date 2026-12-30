import { catalog } from '../src/catalog.js'

export function createExamples() {
  const games = [
    ['1245620', 'playing', 'PC', 9.5, true],
    ['367520', 'completed', 'Switch', 9.0],
    ['1091500', 'playing', 'PS5', 8.5],
    ['1174180', 'completed', 'PC', 10, true],
    ['413150', 'paused', 'Switch', 9],
    ['1145360', 'planned', 'PC'],
    ['1903340', 'playing', 'PS5', 8],
    ['1593500', 'completed', 'PS5', 9.5],
    ['504230', 'completed', 'PC', 8],
    ['1086940', 'playing', 'PC', 9.5, true],
    ['2215430', 'planned', 'PS5'],
    ['1030300', 'planned', 'PC'],
    ['292030', 'completed', 'PC', 9.5, true],
    ['814380', 'paused', 'PS4', 8],
    ['588650', 'playing', 'Switch', 8],
    ['753640', 'completed', 'PC', 10, true],
    ['1551360', 'dropped', 'Xbox Series X|S', 6],
    ['1687950', 'planned', 'PS5'],
    ['632470', 'paused', 'PC'],
    ['2050650', 'completed', 'PS5', 8.5],
    ['1868140', 'planned', 'Switch'],
    ['524220', 'completed', 'PS4', 9],
    ['620', 'completed', 'PC', 9],
    ['1817070', 'planned', 'PC'],
  ]
  return games.map(([id, status, platform, score = null, favorite = false], i) => ({
    ...catalog.find(g => g.id === id), status, platform, score, favorite,
    notes: '', updated: Date.now() - (i + 1) * 86400000,
  }))
}
