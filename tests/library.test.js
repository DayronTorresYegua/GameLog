import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { catalog } from '../src/catalog.js'
import { getPlatforms, searchCatalog } from '../server/catalog.js'
import { validDates } from '../src/library.js'
import { createExamples } from './fixtures.js'
import { filterAndSort, matchesTitle, parseBackup } from '../src/library.js'

const examples = createExamples()
const backup = games => JSON.stringify({ version: 1, games })

test('multiplatform index resolves aliases, paging and automatic metadata', () => {
  const first = searchCatalog('pokemon')
  assert.ok(first.total > 100)
  const second = searchCatalog('Pokémon', first.games.length)
  assert.equal(first.total, second.total)
  assert.ok(second.games.length && !second.games.some(g => first.games.some(f => f.id === g.id)))
  const emerald = searchCatalog('pokemon esmeralda').games[0]
  assert.equal(emerald.id, searchCatalog('pokemon emerald').games[0].id)
  assert.equal(emerald.genre, 'RPG')
  assert.equal(emerald.platform, 'Game Boy Advance')
  assert.deepEqual(emerald.platforms, ['Game Boy Advance'])
  assert.deepEqual(getPlatforms(emerald.id), emerald.platforms)
  const saved = { ...examples[0], ...emerald }
  assert.deepEqual(parseBackup(backup([saved])), [saved])
  assert.ok(searchCatalog('zelda').total > 15)
})

test('optional dates are valid calendar days in chronological order', () => {
  for (const dates of [{}, { startDate: '2024-02-29' }, { endDate: '2025-01-03' },
    { startDate: '2025-05-01', endDate: '2025-05-01' }]) {
    assert.ok(validDates(dates))
    const saved = { ...examples[0], ...dates }
    assert.deepEqual(parseBackup(backup([saved])), [saved])
  }
  assert.equal(validDates({ startDate: '2025-02-29' }), false)
  assert.equal(validDates({ startDate: '2025-05-01', endDate: '2024-05-01' }), false)
})

test('unique local catalog with a cover for every game', () => {
  assert.equal(new Set(catalog.map(g => g.id)).size, catalog.length)
  for (const game of catalog) assert.ok(existsSync('public' + game.cover), game.title)
})

test('filters combine and match punctuation and accents', () => {
  assert.ok(matchesTitle('Pokémon Legends: Arceus', 'pokemon'))
  assert.ok(matchesTitle('NieR: Automata', 'nierautomata'))
  assert.deepEqual(filterAndSort(examples, { query: 'cyber', platform: 'PS5', status: 'playing', genre: 'RPG' })
    .map(g => g.title), ['Cyberpunk 2077'])
  assert.deepEqual(filterAndSort(examples, { query: 'cyber', platform: 'PC' }), [])
})

test('an unrated game is distinct from a zero rating', () => {
  const games = [{ score: null, hours: 10 }, { score: 0, hours: 1 }, { score: 9, hours: 3 }]
  assert.equal(createExamples().some(g => 'hours' in g), false)
  assert.deepEqual(filterAndSort(games, { sort: 'score' }).map(g => g.score), [9, 0, null])
})

test('backup round trip and invalid data checks', () => {
  assert.deepEqual(parseBackup(backup(examples)), examples)
  assert.deepEqual(parseBackup(backup([])), [])
  const game = examples[0]
  assert.deepEqual(parseBackup(backup([{ ...game, example: true }, examples[1]])), [examples[1]])
  for (const change of [{hours: -1}, {hours: 0.04}, {year: 2000.5}, {status: 'invalid'},
    {score: 10.1}, {platform: ''}, {example: 'false'}, {cover: 'https://example.com/image.jpg'}]) {
    assert.throws(() => parseBackup(backup([{ ...game, ...change }])))
  }
  assert.throws(() => parseBackup(backup([game, game])))
  assert.throws(() => parseBackup(backup([game, { ...game, id: 'custom-1' }])))
})
