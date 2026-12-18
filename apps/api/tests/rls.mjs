import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { ca } from '../src/cert.ts'

test('database isolates learners even with missing owner predicates', async () => {
  const db = new pg.Client(
    process.env.SAYBACK_TEST_SOCKET
      ? {
          host: process.env.SAYBACK_TEST_SOCKET,
          port: 5432,
          database: 'postgres',
          user: 'sayback_api',
          ssl: false,
        }
      : {
          connectionString: process.env.DATABASE_URL.split('?')[0],
          ssl: { ca },
        },
  )
  await db.connect()
  const a = randomUUID(),
    b = randomUUID(),
    id = randomUUID()
  const bucket = '2000-01-01:turn'
  const scope = (owner, bucket = '') =>
    db.query("select set_config('sayback.owner',$1,true),set_config('sayback.bucket',$2,true)", [
      owner,
      bucket,
    ])
  async function blocked(query, params) {
    await db.query('savepoint attempt')
    await assert.rejects(db.query(query, params), { code: '42501' })
    await db.query('rollback to attempt')
  }
  try {
    await db.query('begin')
    const status = await db.query(
      `select current_user as role,row_security_active('public."Practice"') as practice,row_security_active('public."CityStamp"') as city,row_security_active('public."CityStreak"') as streak,row_security_active('public."Allowance"') as quota`,
    )
    assert.deepEqual(status.rows[0], {
      role: 'sayback_api',
      practice: true,
      city: true,
      streak: true,
      quota: true,
    })
    const insert =
      "insert into \"Practice\" (id,owner,topic,transcript) values ($1,$2,'Isolation test','[]')"
    const read = 'select id from "Practice"'
    const del = 'delete from "Practice" where id=$1'
    assert.equal((await db.query(read)).rowCount, 0)
    await blocked(insert, [id, a])
    await scope(a)
    await db.query(insert, [id, a])
    assert.deepEqual((await db.query(read)).rows, [{ id }])
    await blocked('update "Practice" set owner=$1 where id=$2', [b, id])
    await scope(b)
    assert.equal((await db.query(read)).rowCount, 0)
    assert.equal((await db.query(del, [id])).rowCount, 0)
    await blocked(insert, [randomUUID(), a])
    await scope(a)
    const award = 'INSERT INTO "CityStreak" (owner,"lastDay",days) VALUES ($1,current_date,1)'
    await db.query(award, [a])
    await scope(b)
    assert.equal((await db.query('SELECT * FROM "CityStreak"')).rowCount, 0)
    assert.equal((await db.query('UPDATE "CityStreak" SET days=12')).rowCount, 0)
    await blocked(award, [a])
    await scope(a)
    const visit = 'INSERT INTO "CityStamp" (owner,code) VALUES ($1,$2)'
    const visits = 'SELECT code FROM "CityStamp"'
    await db.query(visit, [a, 'coffee'])
    await blocked(visit, [b, 'coffee'])
    await scope(b)
    assert.equal((await db.query(visits)).rowCount, 0)
    assert.equal((await db.query('DELETE FROM "CityStamp" WHERE owner=$1', [a])).rowCount, 0)
    await scope(a)
    assert.deepEqual((await db.query(visits)).rows, [{ code: 'coffee' }])
    assert.equal((await db.query('DELETE FROM "CityStamp" WHERE code=$1', ['coffee'])).rowCount, 1)
    const counter = 'insert into "Allowance" (id) values ($1)'
    const key = a + ':' + bucket
    await blocked(counter, [key])
    await scope(a, bucket)
    await db.query(counter, [key])
    await db.query(counter, ['global:' + bucket])
    await blocked(counter, [b + ':' + bucket])
    await blocked('delete from "Allowance" where id=$1', [key])
    await scope(b, bucket)
    assert.deepEqual((await db.query('select id from "Allowance"')).rows, [
      { id: 'global:' + bucket },
    ])
    assert.equal(
      (await db.query('update "Allowance" set count=count+1 where id=$1', [key])).rowCount,
      0,
    )
    await scope(a)
    assert.equal((await db.query(del, [id])).rowCount, 1)
    await db.query('rollback')
    const fresh = await db.query("select nullif(current_setting('sayback.owner',true),'') as owner")
    assert.equal(fresh.rows[0].owner, null)
  } finally {
    await db.query('rollback')
    await db.end()
  }
})
