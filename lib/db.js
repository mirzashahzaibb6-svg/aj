import pg from 'pg';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let ready;
export async function q(sql, args) {
  ready ??= pool.query(`create table if not exists docs(
    id serial primary key, owner text not null, title text not null,
    content jsonb not null, shared text[] not null default '{}',
    updated timestamptz not null default now())`).catch((e) => { ready = null; throw e; });
  await ready;
  return (await pool.query(sql, args)).rows;
}
