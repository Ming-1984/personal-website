import { spawnSync } from 'node:child_process';
import { mkdirSync, openSync, closeSync, readFileSync, existsSync, statSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { root } from './site.mjs';

export function compose(args, options = {}) {
  const result = spawnSync('docker', ['compose', '--env-file', '.env', ...args], {
    cwd: root, encoding: 'utf8', stdio: 'pipe', ...options,
  });
  if (result.error) throw result.error;
  // Do not forward database errors or container logs that may contain credentials.
  if (result.status !== 0) throw new Error(`Docker Compose operation failed (${result.status}). Check Docker and local configuration.`);
  return result;
}

export function backup(directory = path.join(root, '.local/backups')) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const dest = path.join(directory, `waline-${new Date().toISOString().replaceAll(':', '-')}-${randomUUID().slice(0, 8)}.dump`);
  const fd = openSync(dest, 'wx', 0o600);
  try {
    compose(['exec', '-T', 'waline-db', 'pg_dump', '-U', process.env.WALINE_DB_USER || 'waline', '-d', process.env.WALINE_DB_NAME || 'waline', '--format=custom', '--no-owner', '--no-privileges'],
      { encoding: null, stdio: ['ignore', fd, 'pipe'] });
  } finally { closeSync(fd); }
  if (statSync(dest).size < 5 || !readFileSync(dest).subarray(0, 5).equals(Buffer.from('PGDMP'))) throw new Error('Backup archive is invalid.');
  return dest;
}

export function restore(archive, database) {
  if (!database || !/^[a-z][a-z0-9_]{0,62}$/.test(database) || database === (process.env.WALINE_DB_NAME || 'waline')) {
    throw new Error('Restore requires a new database name; replacing the live database is intentionally unsupported.');
  }
  const file = path.resolve(archive || '');
  if (!existsSync(file) || !readFileSync(file).subarray(0, 5).equals(Buffer.from('PGDMP'))) throw new Error('Provide a PostgreSQL custom-format backup.');
  const user = process.env.WALINE_DB_USER || 'waline';
  compose(['exec', '-T', 'waline-db', 'createdb', '-U', user, database]);
  compose(['exec', '-T', 'waline-db', 'pg_restore', '-U', user, '--dbname', database, '--exit-on-error', '--no-owner', '--no-privileges'],
    { input: readFileSync(file), encoding: null, maxBuffer: 1024 * 1024 });
  return database;
}

async function main() {
  config({ path: path.join(root, '.env'), quiet: true });
  switch (process.argv[2]) {
    case 'backup': console.log(`Backup saved: ${backup()}`); break;
    case 'restore': {
      const index = process.argv.indexOf('--database');
      const database = index === -1 ? '' : process.argv[index + 1];
      console.log(`Restored into new database: ${restore(process.argv[3], database)}`);
      break;
    }
    case 'status': {
      const url = (process.env.WALINE_BROWSER_URL || 'http://127.0.0.1:8360').replace(/\/$/, '');
      const origin = new URL(process.env.WALINE_SITE_URL || 'http://127.0.0.1:1313').origin;
      const r = await fetch(`${url}/api/comment?path=%2F`, { headers: { Origin: origin }, signal: AbortSignal.timeout(5000) });
      if (!r.ok || (await r.json()).errno !== 0) throw new Error('Waline API is unavailable.');
      const count = compose(['exec', '-T', 'waline-db', 'psql', '-U', process.env.WALINE_DB_USER || 'waline', '-d', process.env.WALINE_DB_NAME || 'waline', '-Atc', "SELECT count(*) FROM wl_users WHERE type='administrator'"]).stdout.trim();
      const required = ['AUTHOR_EMAIL', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SENDER_EMAIL'];
      const missing = required.filter(key => !process.env[key]);
      console.log(`Comment API: ready\nAdministrator accounts: ${count}\nSMTP: ${missing.length ? `missing ${missing.join(', ')}` : 'configured (delivery must be verified)'}`);
      break;
    }
    default: throw new Error('Usage: npm run comments:status|comments:backup|comments:restore -- file --database new_database');
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
