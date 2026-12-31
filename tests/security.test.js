import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { createExamples } from './fixtures.js'
import { limits, checkSize, validateGame, serializeLibrary, parseBackup, prepareBackup, validImage,
  validateProfile, launchboxCover } from '../src/library.js'
import { fitsImage } from '../src/images.js'
import { separateImages } from '../src/cloud.js'
import { searchCatalog } from '../server/catalog.js'

const game = { ...createExamples()[0], notes: 'Prueba', startDate: '2024-02-29', endDate: '2025-01-03' }
const backup = games => JSON.stringify({ version: 1, games })

test('every generated catalog entry is portable, including Super Metroid', () => {
  const rows = JSON.parse(gunzipSync(readFileSync('server/catalog.json.gz')))
  for (const [id, title, year, genre, platform, file, , , platforms] of rows) {
    const cover = launchboxCover(file)
    assert.equal(!!cover, !!file, file)
    validateGame({ ...game, id: 'lb-' + id, title, original: title, platform, platforms, genre, year, cover })
  }
  const saved = { ...game, ...searchCatalog('Super Metroid').games[0] }
  assert.equal(saved.title, 'Super Metroid')
  for (const prefix of ['', 'r2_']) {
    saved.cover = launchboxCover(prefix + 'abc-123.jpg')
    assert.deepEqual(parseBackup(serializeLibrary([saved])), [saved])
  }
})

test('repair preview preserves both entries and never accepts a foreign image origin', () => {
  const old = { ...game, id: 'old', notes: 'Otra nota', cover: 'https://images.launchbox-app.com/old.gif' }
  const { games, changes } = prepareBackup(backup([game, old]))
  assert.equal(changes.length, 2)
  assert.deepEqual(games, [game, { ...old, title: game.title + ' (2)', cover: '' }])
  assert.throws(() => prepareBackup(backup([{ ...game, cover: 'https://other.invalid/abc.jpg' }])))
})

test('backup, field, profile and image limits', () => {
  for (const delta of [-1, 0, 1]) {
    const check = delta > 0 ? assert.throws : assert.doesNotThrow
    check(() => checkSize(limits.bytes + delta))
    for (const key of ['notes','title']) check(() => validateGame({ ...game, [key]: 'a'.repeat(limits[key] + delta) }))
    check(() => validateProfile({ name: 'n'.repeat(32 + delta) }))
    check(() => serializeLibrary(Array.from({ length: limits.games + delta }, (_, i) =>
      ({ ...game, title: 'Game ' + i, id: String(i) }))))
    for (const max of [limits.cover, limits.profile]) {
      const file = Buffer.alloc(max + delta)
      readFileSync('public/covers/620.jpg').copy(file)
      assert.equal(validImage('data:image/jpeg;base64,' + file.toString('base64'), max), delta <= 0)
    }
    assert.equal(fitsImage(8192 + delta, 1), delta <= 0)
    assert.equal(fitsImage(6000 + delta, 4000), delta <= 0)
  }
  for (const invalid of [{name: []}, {avatar: 'bad'}, {backgroundCrop: null}]) {
    assert.throws(() => validateProfile(invalid))
  }
})

test('editing a note sends only the reference and preserves a portable export', async () => {
  const cover = 'data:image/jpeg;base64,' + readFileSync('public/covers/620.jpg').toString('base64')
  const first = await separateImages({ games: [{ ...game, cover }] })
  const updated = { ...game, cover, notes: 'Cambios' }
  const next = await separateImages({ games: [updated] }, first.images)
  assert.equal(next.added.size, 0)
  assert.equal(JSON.stringify(next.row).includes('data:image'), false)
  assert.deepEqual(parseBackup(serializeLibrary([updated])), [updated])
  console.log('Bytes con imagen / al editar nota', Buffer.byteLength(cover), Buffer.byteLength(JSON.stringify(next.row)))
})

test('an oversized UTF-8 collection is never exported or uploaded', async () => {
  const games = Array.from({ length: 2250 }, (_, i) =>
    ({ ...game, id: String(i), title: 'T' + i, notes: '界'.repeat(5000) }))
  assert.throws(() => serializeLibrary(games), /32 MiB/)
  await assert.rejects(separateImages({ games }), /32 MiB/)
})
