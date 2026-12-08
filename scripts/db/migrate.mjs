#!/usr/bin/env node
// Runner de migrations (ADR-006). O Supabase CLI não roda nesta máquina, então aplicamos os
// arquivos de supabase/migrations/ por aqui, com registro em ops.schema_migrations.
//
// Uso:
//   SF_DB_URL=postgres://... node scripts/db/migrate.mjs status
//   SF_DB_URL=postgres://... node scripts/db/migrate.mjs apply [--dry-run] [--ate <arquivo.sql>]
//   SF_DB_URL=postgres://... node scripts/db/migrate.mjs baseline <ultimo_arquivo_ja_aplicado>
//
// Cada migration roda na própria transação, sob advisory lock (dois deploys ao mesmo tempo não
// disputam o schema) e com lock_timeout curto: se uma tabela estiver ocupada, falha em vez de
// travar a produção esperando.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../supabase/migrations');
const LOCK_KEY = 815_203_311; // número fixo e arbitrário do advisory lock deste projeto
const LOCK_TIMEOUT = process.env.SF_MIG_LOCK_TIMEOUT ?? '5s';
const STATEMENT_TIMEOUT = process.env.SF_MIG_STATEMENT_TIMEOUT ?? '120s';

const sha256 = (texto) => crypto.createHash('sha256').update(texto).digest('hex');

function listarArquivos() {
  return fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((nome) => {
      const sql = fs.readFileSync(path.join(DIR, nome), 'utf8');
      // O hash ignora o fim de linha: o git desta máquina (autocrlf) regrava o arquivo em CRLF ao trocar
      // de branch, e isso não é mudança de migration.
      const lf = sql.replace(/\r\n/g, '\n');
      const hash = sha256(lf);
      // Formas antigas do hash (antes da normalização), aceitas só pelo comando `rehash`.
      const legados = [sha256(lf.replace(/\n/g, '\r\n')), sha256(sql)];
      return { nome, sql, hash, legados };
    });
}

function conectar() {
  const url = process.env.SF_DB_URL;
  if (!url) {
    console.error('SF_DB_URL não definida (postgres://usuario:senha@host:5432/postgres).');
    process.exit(2);
  }
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  return new pg.Client({
    connectionString: url,
    ssl: local ? false : { rejectUnauthorized: false },
    connectionTimeoutMillis: 15_000,
  });
}

async function garantirRegistro(db) {
  await db.query(`
    create schema if not exists ops;
    revoke all on schema ops from public;
    create table if not exists ops.schema_migrations (
      nome        text primary key,
      sha256      text not null,
      aplicada_em timestamptz not null default now(),
      origem      text not null default 'runner' check (origem in ('runner', 'baseline'))
    );
  `);
}

async function aplicadas(db) {
  const { rows } = await db.query('select nome, sha256, origem from ops.schema_migrations');
  return new Map(rows.map((r) => [r.nome, r]));
}

/** Confere que nenhuma migration já registrada foi editada depois. */
function conferirIntegridade(arquivos, registradas) {
  const problemas = [];
  for (const a of arquivos) {
    const r = registradas.get(a.nome);
    if (r && r.sha256 !== a.hash) problemas.push(`${a.nome}: arquivo mudou depois de aplicado`);
  }
  for (const nome of registradas.keys()) {
    if (!arquivos.some((a) => a.nome === nome)) problemas.push(`${nome}: registrada no banco mas o arquivo sumiu`);
  }
  return problemas;
}

async function main() {
  const [cmd, arg] = process.argv.slice(2);
  const dryRun = process.argv.includes('--dry-run');
  if (!['status', 'apply', 'baseline', 'rehash'].includes(cmd ?? '')) {
    console.error('comando: status | apply [--dry-run] [--ate <arquivo>] | baseline <arquivo> | rehash');
    process.exit(2);
  }

  const arquivos = listarArquivos();
  const db = conectar();
  await db.connect();
  try {
    await db.query('select pg_advisory_lock($1)', [LOCK_KEY]);
    await garantirRegistro(db);
    const registradas = await aplicadas(db);

    if (cmd === 'rehash') {
      // Uso único: troca o hash antigo pelo normalizado, mas só quando o antigo bate com o
      // MESMO arquivo em CRLF ou LF — conteúdo diferente continua sendo erro.
      for (const a of arquivos) {
        const r = registradas.get(a.nome);
        if (!r || r.sha256 === a.hash) continue;
        if (!a.legados.includes(r.sha256)) {
          console.error(`${a.nome}: hash não bate nem em CRLF nem em LF — conteúdo mudou, não mexo`);
          process.exitCode = 1;
          continue;
        }
        if (!dryRun) await db.query('update ops.schema_migrations set sha256 = $1 where nome = $2', [a.hash, a.nome]);
        console.log(`${dryRun ? '[dry-run] ' : ''}rehash ${a.nome}`);
      }
      return;
    }

    const problemas = conferirIntegridade(arquivos, registradas);
    if (problemas.length) {
      console.error('Integridade das migrations falhou:\n  ' + problemas.join('\n  '));
      process.exitCode = 1;
      return;
    }

    // `apply --ate <arquivo>`: para no arquivo informado (ex.: aplicar uma correção sem levar junto a
    // migration de uma fase que ainda não vai para produção).
    const iAte = process.argv.indexOf('--ate');
    const ate = iAte > 0 ? process.argv[iAte + 1] : undefined;
    if (ate && !arquivos.some((a) => a.nome === ate)) {
      console.error(`--ate: arquivo não encontrado: ${ate}`);
      process.exitCode = 2;
      return;
    }
    const pendentes = arquivos.filter((a) => !registradas.has(a.nome) && (!ate || a.nome <= ate));

    if (cmd === 'status') {
      for (const a of arquivos) {
        const r = registradas.get(a.nome);
        console.log(`${r ? (r.origem === 'baseline' ? 'B' : '✓') : '·'} ${a.nome}`);
      }
      console.log(`${registradas.size} aplicadas · ${pendentes.length} pendentes`);
      return;
    }

    if (cmd === 'baseline') {
      if (!arg || !arquivos.some((a) => a.nome === arg)) {
        console.error('informe o último arquivo já aplicado em produção, ex.: 018_gateway_configs.sql');
        process.exitCode = 2;
        return;
      }
      const ate = arquivos.filter((a) => a.nome <= arg && !registradas.has(a.nome));
      for (const a of ate) {
        if (!dryRun) {
          await db.query(
            "insert into ops.schema_migrations (nome, sha256, origem) values ($1, $2, 'baseline')",
            [a.nome, a.hash],
          );
        }
        console.log(`${dryRun ? '[dry-run] ' : ''}baseline ${a.nome}`);
      }
      return;
    }

    if (!pendentes.length) {
      console.log('nada pendente');
      return;
    }
    for (const a of pendentes) {
      if (dryRun) {
        console.log(`[dry-run] aplicaria ${a.nome}`);
        continue;
      }
      const inicio = Date.now();
      await db.query('begin');
      try {
        await db.query(`set local lock_timeout = '${LOCK_TIMEOUT}'`);
        await db.query(`set local statement_timeout = '${STATEMENT_TIMEOUT}'`);
        await db.query(a.sql);
        await db.query('insert into ops.schema_migrations (nome, sha256) values ($1, $2)', [a.nome, a.hash]);
        await db.query('commit');
        console.log(`✓ ${a.nome} (${Date.now() - inicio} ms)`);
      } catch (err) {
        await db.query('rollback');
        console.error(`✗ ${a.nome}: ${err.message}`);
        process.exitCode = 1;
        return;
      }
    }
  } finally {
    await db.query('select pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {});
    await db.end();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
