#!/usr/bin/env node
// Falha se alguma tabela do schema public estiver sem RLS, ou se a chave pública (anon) tiver
// permissão de escrita numa tabela sem política que a controle.
// Uso: SF_DB_URL=postgres://... node scripts/db/check-rls.mjs
import pg from 'pg';

const url = process.env.SF_DB_URL;
if (!url) {
  console.error('SF_DB_URL não definida');
  process.exit(2);
}
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const db = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } });

await db.connect();
try {
  const semRls = await db.query(`
    select c.relname as tabela
      from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity
     order by 1`);

  const anonEscreveSemPolitica = await db.query(`
    select g.table_name as tabela, string_agg(distinct g.privilege_type, ',') as privilegios
      from information_schema.role_table_grants g
      join pg_class c on c.relname = g.table_name and c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     where g.table_schema = 'public' and g.grantee = 'anon'
       and g.privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
       and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = g.table_name)
       and c.relrowsecurity = false
     group by 1 order by 1`);

  const falhas = [
    ...semRls.rows.map((r) => `sem RLS: ${r.tabela}`),
    ...anonEscreveSemPolitica.rows.map((r) => `anon escreve sem controle: ${r.tabela} (${r.privilegios})`),
  ];
  if (falhas.length) {
    console.error('❌ RLS\n  ' + falhas.join('\n  '));
    process.exitCode = 1;
  } else {
    console.log('✅ RLS: todas as tabelas de public com RLS');
  }
} finally {
  await db.end();
}
