import test from 'node:test'
import assert from 'node:assert/strict'
import { applyChange } from '../src/cloud.js'
import { LibraryConflict } from '../src/storage.js'

const old = { id: 'one', updated: 1, notes: 'Original' }
const fresh = { ...old, updated: 2, notes: 'Actualizado', favorite: true }
const extra = { id: 'two', updated: 3 }

test('cloud changes preserve unrelated games without mutating the snapshot', () => {
  const games = [old, extra]
  assert.deepEqual(applyChange(games, { put: [fresh], previous: old }), [fresh, extra])
  assert.deepEqual(applyChange(games, { remove: [old] }), [extra])
  assert.deepEqual(applyChange(games, { replace: true, put: [fresh] }), [fresh])
  assert.deepEqual(applyChange(games, { replace: true }), [])
  assert.deepEqual(applyChange([], { put: [fresh] }), [fresh])
  assert.deepEqual(games, [old, extra])
})

test('stale or duplicate updates are rejected', () => {
  for (const change of [{ put: [old] }, { put: [old], previous: old }, { remove: [old] }]) {
    assert.throws(() => applyChange([fresh], change), LibraryConflict)
  }
  assert.throws(() => applyChange([], { put: [fresh], previous: old }), LibraryConflict)
})
