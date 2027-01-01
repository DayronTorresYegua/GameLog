// Offline recovery. Never overwrite the source or silently truncate personal fields.
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { limits, MiB, prepareBackup, serializeLibrary } from '../src/library.js'

const [, , source, target, option] = process.argv
if (!source || !target || (option && option !== '--omit-images')) {
  throw new Error('Uso: node server/migrate_backup.js original.json nueva.json [--omit-images]')
}
if (statSync(source).size > 256 * MiB) throw new Error('La herramienta admite hasta 256 MiB.')
const input = JSON.parse(readFileSync(source, 'utf8'))
if (input.version !== 1 || !Array.isArray(input.games)) throw new Error('Se necesita una copia de MyGameJourney v1.')
let omitted = 0
for (const game of input.games) {
  if (option && typeof game?.cover === 'string' && game.cover.startsWith('data:image/')) {
    game.cover = ''
    omitted++
  }
}
const compact = JSON.stringify(input)
if (Buffer.byteLength(compact) > limits.bytes || input.games.length > limits.games) {
  throw new Error('Se superan 32 MiB o 10.000 juegos. Revisa una copia del original antes de continuar.')
}
const { games, changes } = prepareBackup(compact)
writeFileSync(target, serializeLibrary(games), { flag: 'wx' })
console.log(games.length, 'juegos.', omitted, 'portadas incrustadas omitidas.', changes.length, 'ajustes de recuperación.')
for (const change of changes) console.log(change)
