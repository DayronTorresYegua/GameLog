import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { createExamples } from './fixtures.js'
import { separateImages } from '../src/cloud.js'

test('Postgres validates snapshots, retains legacy rows and isolates libraries and images', async t => {
  const db = new PGlite()
  t.after(() => db.close())
  const one = crypto.randomUUID(), two = crypto.randomUUID()
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
    insert into auth.users(id) values ('${one}'), ('${two}');
    create function auth.uid() returns uuid language sql as
      $$ select current_setting('test.uid')::uuid $$;
    grant usage on schema auth to authenticated;
  `)
  const migrations = readdirSync('supabase/migrations').sort()
  const migrate = file => db.exec(readFileSync('supabase/migrations/' + file, 'utf8'))
  await migrate(migrations.shift())
  await db.exec(`insert into gamelog_libraries(user_id, games) values ('${one}', '[{}]')`)
  for (const file of migrations) await migrate(file)
  const signup = username => db.query(
    'insert into auth.users values (gen_random_uuid(), $1)', [JSON.stringify({ username })])
  await signup('Player_1')
  await assert.rejects(signup('player_1'), /gamelog_username_unique/)
  for (const name of [undefined, 123, true]) await assert.rejects(signup(name), /Username required/)
  for (const name of ['ab', 'a b', 'a'.repeat(25)]) await assert.rejects(signup(name), /check constraint/)
  await db.exec('set role anon')
  await assert.rejects(db.query('select * from gamelog_accounts.usernames'), /permission denied/)
  const available = async name => (await db.query('select public.username_available($1) as ok', [name])).rows[0].ok
  assert.equal(await available('PLAYER_1'), false)
  assert.equal(await available('player_2'), true)
  await db.exec("reset role; delete from auth.users where raw_user_meta_data is not null")
  assert.equal(await available('Player_1'), true)
  await db.exec(`set role authenticated; set test.uid = '${one}'`)
  const read = async table => (await db.query('select * from ' + table)).rows
  assert.deepEqual((await read('gamelog_libraries'))[0].games, [{}])
  const game = { ...createExamples()[0], status: 'played', startDate: '2024-02-29', endDate: '2024-03-01',
    cover: 'data:image/jpeg;base64,' + readFileSync('public/covers/620.jpg').toString('base64') }
  const { row, added } = await separateImages({ games: [game], profile: {
    name: 'Usuario', avatar: game.cover, avatarCrop: { x: 0, y: 1, zoom: 2 } } })
  const [[content, id]] = added
  const insertImage = uid => db.query('insert into gamelog_images(user_id, id, content) values ($1,$2,$3)', [uid,id,content])
  await assert.rejects(insertImage(two), /row-level security/)
  await insertImage(one)
  await assert.rejects(db.exec(`insert into gamelog_images(user_id,id,content)
    select '${one}',encode(sha256(convert_to(v,'UTF8')),'hex'),v
    from (values ('data:image/png;base64,' || repeat('A',64))) as fake(v)`), /image_format/)
  const update = (games, profile = row.profile) => db.query(
    'update gamelog_libraries set schema_version = 2, games = $1, profile = $2',
    [JSON.stringify(games), JSON.stringify(profile)])
  assert.equal((await update(row.games)).affectedRows, 1)
  for (const patch of [{ status: 'invalid' }, { title: null }, { notes: 42 }, { startDate: '2023-02-29' },
    { score: 11 }, { favorite: 'true' }, { cover: 'https://other.invalid/image.jpg' }]) {
    await assert.rejects(update([{ ...row.games[0], ...patch }]), /library_v2/)
  }
  await assert.rejects(update([], { ...row.profile, avatarCrop: { x: 1, y: 0, zoom: 5 } }), /library_v2/)
  assert.deepEqual((await read('gamelog_libraries'))[0].games, row.games)
  await db.exec(`set test.uid = '${two}'`)
  assert.deepEqual(await read('gamelog_libraries'), [])
  assert.deepEqual(await read('gamelog_images'), [])
  assert.equal((await update([])).affectedRows, 0)
  await db.exec(`insert into gamelog_libraries(user_id) values ('${two}')`)
  await assert.rejects(update(row.games), /library_v2/)
  await db.exec('set role anon')
  for (const table of ['gamelog_images','gamelog_libraries']) await assert.rejects(read(table), /permission denied/)
})
