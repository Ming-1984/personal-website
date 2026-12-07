import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { config } from 'dotenv';

export const root = fileURLToPath(new URL('../', import.meta.url));

export function isCommandEntry(moduleURL) {
  const entry = process.argv[1];
  return Boolean(entry && existsSync(entry) &&
    realpathSync.native(entry) === realpathSync.native(fileURLToPath(moduleURL)));
}
export const hugoVersion = readFileSync(path.join(root, '.hugo-version'), 'utf8').trim();
export const hugo = process.env.HUGO_BIN ||
  (existsSync(path.join(root, '.local/tools/hugo', process.platform === 'win32' ? 'hugo.exe' : 'hugo'))
    ? path.join(root, '.local/tools/hugo', process.platform === 'win32' ? 'hugo.exe' : 'hugo')
    : 'hugo');

export function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${path.basename(command)} exited with code ${result.status}`);
  return result;
}

export function requireHugo() {
  const version = spawnSync(hugo, ['version'], { encoding: 'utf8' });
  if (version.error || version.status !== 0) throw new Error('Install Hugo (see README.md), or set HUGO_BIN.');
  if (!new RegExp(`\\bv${hugoVersion.replaceAll('.', '\\.')}\\b`).test(version.stdout)) {
    throw new Error(`Hugo ${hugoVersion} is required. Found: ${version.stdout.trim()}`);
  }
}

export function publicURL(value, name) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.username || url.password) {
    throw new Error(`${name} must be a public HTTPS URL without credentials.`);
  }
  if (url.search || url.hash) throw new Error(`${name} cannot contain query parameters or a fragment.`);
  return url.href;
}

export function siteEnvironment(source = process.env) {
  const env = { ...source };
  // One explicit adapter for the two services; no template-side dotenv parsing.
  const username = source.BUTTONDOWN_USERNAME || source.HUGO_PARAMS_NEWSLETTER_BUTTONDOWNUSERNAME || '';
  if (username && !/^[a-zA-Z0-9_-]+$/.test(username)) throw new Error('Invalid Buttondown username.');
  env.HUGO_PARAMS_NEWSLETTER_BUTTONDOWNUSERNAME = username;
  return env;
}

async function main() {
  config({ path: path.join(root, '.env'), quiet: true });
  requireHugo();
  const command = process.argv[2];
  const env = siteEnvironment();
  if (command === 'build') {
    const baseURL = publicURL(process.env.SITE_URL || '', 'SITE_URL');
    const waline = process.env.WALINE_URL || process.env.HUGO_PARAMS_WALINE_SERVERURL || '';
    env.HUGO_PARAMS_WALINE_SERVERURL = waline ? publicURL(waline, 'WALINE_URL') : '';
    run(hugo, ['--minify', '--panicOnWarning', '--cleanDestinationDir', '--baseURL', baseURL], { env });
    return;
  }
  if (command !== 'dev') throw new Error('Usage: node scripts/site.mjs dev|build');
  const port = Number(process.env.PORT || 1313);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535.');
  const baseURL = `http://127.0.0.1:${port}/`;
  const waline = process.env.WALINE_BROWSER_URL || '';
  env.HUGO_PARAMS_WALINE_SERVERURL = '';
  if (waline) {
    try {
      const response = await fetch(`${waline.replace(/\/$/, '')}/api/comment?path=%2F`, {
        headers: { Origin: baseURL.slice(0, -1) }, signal: AbortSignal.timeout(2000),
      });
      if (!response.ok || (await response.json()).errno !== 0) throw new Error('Comment API is unavailable');
      env.HUGO_PARAMS_WALINE_SERVERURL = waline;
    } catch {
      console.warn('Comments unavailable. The site and RSS still work. Start comments with npm run comments:start.');
    }
  }
  const args = ['server', '--bind', '127.0.0.1', '--baseURL', baseURL, '--port', String(port), '--disableFastRender', '--renderToMemory'];
  if (process.argv.includes('--drafts')) args.push('--buildDrafts');
  const child = spawn(hugo, args, { cwd: root, env, stdio: 'inherit' });
  child.on('error', error => { console.error(error.message); process.exitCode = 1; });
  child.on('exit', code => { process.exitCode = code ?? 1; });
  process.on('SIGINT', () => child.kill('SIGINT'));
  process.on('SIGTERM', () => child.kill('SIGTERM'));
}

if (isCommandEntry(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
