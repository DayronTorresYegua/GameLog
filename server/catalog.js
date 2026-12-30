import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createIndex, getPlatforms as platforms, searchCatalog as search } from '../src/catalogIndex.js'

let cache
function index() {
  return cache ??= createIndex(JSON.parse(gunzipSync(readFileSync('server/catalog.json.gz'))))
}

export function getPlatforms(...args) { return platforms(index(), ...args) }
export function searchCatalog(...args) { return search(index(), ...args) }
