import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, readFileSync, writeFileSync, rmSync, readdirSync, existsSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { load } from 'cheerio';
import { parse } from 'yaml';
import { XMLParser } from 'fast-xml-parser';
import { root, hugo, requireHugo, publicURL, siteEnvironment } from '../scripts/site.mjs';

const temp = mkdtempSync(path.join(os.tmpdir(), 'qiming-site-test-'));
const content = path.join(temp, 'content');
const builds = [];
function files(dir, ext) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(x => x.isDirectory()
    ? files(path.join(dir, x.name), ext) : x.name.endsWith(ext) ? [path.join(dir, x.name)] : []);
}
function metadata(file) {
  return parse(readFileSync(file, 'utf8').split(/^---\s*$/m)[1]);
}
before(() => {
  requireHugo();
  cpSync(path.join(root, 'content'), content, { recursive: true });
  // An extra published post and a draft ensure the checks follow content, not a
  // historical fixed count, and that private drafts never leak to feeds/search.
  mkdirSync(path.join(content, 'posts/regression'), { recursive: true });
  writeFileSync(path.join(content, 'posts/regression/new-post.md'), '---\ntitle: Regression published\ndate: 2026-12-01T10:00:00+08:00\nlastmod: 2026-12-01T10:00:00+08:00\ndescription: A published regression fixture.\nsummary: A concise summary.\nwalinePath: /archived-blog/posts/legacy/\ndraft: false\n---\n\nPublished fixture.\n');
  writeFileSync(path.join(content, 'posts/regression/draft.md'), '---\ntitle: PRIVATE_DRAFT_CANARY\ndraft: true\n---\nSECRET_DRAFT_BODY\n');
  for (const [name, prefix, newsletter, waline] of [
    ['root', '/', '', ''],
    ['root-comments', '/', '', 'https://comments.example.org'],
    ['subpath', '/qiming-log/', 'fixture-newsletter', 'https://comments.example.org'],
  ]) {
    const dest = path.join(temp, name);
    const base = `https://site.example.org${prefix}`;
    const env = siteEnvironment({ ...process.env,
      BUTTONDOWN_USERNAME: newsletter, HUGO_PARAMS_NEWSLETTER_BUTTONDOWNUSERNAME: '',
      HUGO_PARAMS_WALINE_SERVERURL: waline,
    });
    const result = spawnSync(hugo, ['--panicOnWarning', '--minify', '--baseURL', base, '--contentDir', content, '--destination', dest],
      { cwd: root, env, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr + result.stdout);
    builds.push({ dest, base, prefix, newsletter, waline });
  }
});
after(() => rmSync(temp, { recursive: true, force: true }));

test('site and comment commands run when invoked via a linked directory', () => {
  const linked = path.join(temp, 'linked-scripts');
  symlinkSync(path.join(root, 'scripts'), linked, process.platform === 'win32' ? 'junction' : 'dir');
  for (const name of ['site.mjs', 'comments.mjs']) {
    const result = spawnSync(process.execPath, [path.join(linked, name), 'unknown'], { encoding: 'utf8' });
    assert.equal(result.status, 1, name);
    assert.match(result.stderr, /Usage:/);
  }
});

test('production URLs reject local addresses, insecure URLs and embedded credentials', () => {
  for (const url of ['http://site.example.org', 'https://localhost', 'https://127.0.0.1', 'https://[::1]', 'https://user:password@site.example.org', 'https://site.example.org/?x=1']) {
    assert.throws(() => publicURL(url, 'SITE_URL'));
  }
  assert.equal(publicURL('https://site.example.org/blog/', 'SITE_URL'), 'https://site.example.org/blog/');
});

test('newsletter settings remain independent of Docker and comments', () => {
  const env = siteEnvironment({ BUTTONDOWN_USERNAME: 'my-newsletter', HUGO_PARAMS_WALINE_SERVERURL: '' });
  assert.equal(env.HUGO_PARAMS_NEWSLETTER_BUTTONDOWNUSERNAME, 'my-newsletter');
  assert.throws(() => siteEnvironment({ BUTTONDOWN_USERNAME: '../bad' }));
});

test('RSS and search contain all published posts and exclude drafts and utility pages', () => {
  const expected = files(path.join(content, 'posts'), '.md').filter(f => path.basename(f) !== '_index.md' && !metadata(f).draft).map(f => metadata(f).title).sort();
  for (const { dest } of builds) {
    const feed = new XMLParser().parse(readFileSync(path.join(dest, 'index.xml'), 'utf8'));
    const items = [].concat(feed.rss.channel.item || []);
    assert.deepEqual(items.map(x => x.title).sort(), expected);
    const search = JSON.parse(readFileSync(path.join(dest, 'index.json'), 'utf8'));
    assert.deepEqual(search.map(x => x.title).sort(), expected);
  }
});

test('all rendered links, icons and share images resolve under root and subpath deployments', () => {
  for (const { dest, base, prefix } of builds) {
    for (const file of files(dest, '.html')) {
      const html = readFileSync(file, 'utf8');
      const $ = load(html);
      const pageURL = new URL(path.relative(dest, file).replaceAll(path.sep, '/'), base);
      assert.doesNotMatch(html, /map\[email:|0001-01-01|PRIVATE_DRAFT_CANARY|SECRET_DRAFT_BODY|https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/);
      const canonical = $('link[rel="canonical"]').attr('href');
      if (canonical) assert.ok(canonical.startsWith(base), `${file}: canonical escaped base URL`);
      for (const element of $('a[href], img[src], script[src], link[href], meta[property="og:image"], meta[name="twitter:image"]').toArray()) {
        const ref = $(element).attr('href') || $(element).attr('src') || $(element).attr('content');
        if (!ref || /^(#|mailto:|tel:|data:)/.test(ref)) continue;
        const url = new URL(ref, pageURL);
        if (url.origin !== new URL(base).origin) continue;
        assert.ok(url.pathname.startsWith(prefix), `${file}: ${ref} escaped deployment path`);
        let local = path.join(dest, decodeURIComponent(url.pathname.slice(prefix.length)));
        if (url.pathname.endsWith('/')) local = path.join(local, 'index.html');
        assert.ok(existsSync(local), `${file}: missing local target ${ref}`);
      }
      for (const script of $('script[type="application/ld+json"]').toArray()) {
        const schema = JSON.parse($(script).text());
        if (schema['@type'] === 'BlogPosting') {
          assert.ok(canonical.includes('/posts/'), 'Only articles may use BlogPosting');
          assert.equal(schema.author.name, '骐铭');
          assert.ok(schema.datePublished && schema.dateModified);
        }
      }
    }
  }
});

test('homepage, subscription and comments adapt to configuration', () => {
  const featured = files(path.join(content, 'posts'), '.md').filter(f => metadata(f).featured && !metadata(f).draft);
  for (const { dest, prefix, newsletter, waline } of builds) {
    const home = load(readFileSync(path.join(dest, 'index.html'), 'utf8'));
    assert.equal(home('header .logo > a').text().trim(), '骐铭');
    assert.equal(home('header img').length, 0);
    assert.equal(home('.personal-hero img').length, 1);
    assert.equal(home('main h1').length, 1);
    assert.equal(home('.selected-note').length, Math.min(3, featured.length));
    for (const entry of home('.selected-note').toArray()) {
      assert.equal(home(entry).find('a').length, 1);
      assert.ok(home(entry).find('p').text().trim());
    }
    const latest = home('.recent-notes time').map((_, el) => home(el).attr('datetime')).get();
    assert.equal(latest.length, 3);
    assert.deepEqual(latest, [...latest].sort().reverse());
    const topics = load(readFileSync(path.join(dest, 'topics/index.html'), 'utf8'));
    assert.equal(topics('main #organizations, main #choices').length, 2);
    assert.ok(topics('main ol a').length >= 5);
    assert.equal(topics('#waline').length, 0);
    assert.ok(home(`a[href="${prefix}subscribe/"]`).length > 0);
    assert.match(home('meta[property="og:image"]').attr('content'), /social-card\.png$/);
    const schema = JSON.parse(home('script[type="application/ld+json"]').text());
    assert.equal(schema.name, '骐铭');
    assert.deepEqual(schema.sameAs, ['https://github.com/Ming-1984']);
    const subscribe = load(readFileSync(path.join(dest, 'subscribe/index.html'), 'utf8'));
    assert.equal(subscribe('form').length, newsletter ? 1 : 0);
    if (newsletter) assert.equal(subscribe('form').attr('action'), `https://buttondown.com/api/emails/embed-subscribe/${newsletter}`);
    for (const file of files(path.join(dest, 'posts'), '.html')) {
      const html = readFileSync(file, 'utf8');
      if (!html.includes('class="post-single"') && !html.includes('class=post-single')) continue;
      const post = load(html);
      assert.equal(post('main h1').length, 1, file);
      assert.equal(post('#waline').length, waline ? 1 : 0);
      if (waline) {
        const canonicalPath = new URL(post('link[rel="canonical"]').attr('href')).pathname;
        const expected = canonicalPath.endsWith('/regression/new-post/')
          ? '/archived-blog/posts/legacy/' : '/' + canonicalPath.slice(prefix.length);
        const init = post('script[type="module"]').text();
        const key = /\bpath:\s*["']([^"']+)["']/.exec(init)?.[1];
        assert.equal(key, expected, file);
      }
    }
    const search = load(readFileSync(path.join(dest, 'search/index.html'), 'utf8'));
    assert.match(search('meta[name="robots"]').attr('content'), /noindex/);
    assert.ok(search(`main a[href="${prefix}posts/"]`).length > 0);
    const sitemap = new XMLParser().parse(readFileSync(path.join(dest, 'sitemap.xml'), 'utf8'));
    assert.ok(sitemap.urlset.url.every(item => new URL(item.loc).pathname !== prefix + 'search/'));
  }
});

test('official client bundle excludes vulnerable optional widgets and exports only init', () => {
  const bundle = readFileSync(path.join(root, 'static/vendor/waline/waline.js'), 'utf8');
  assert.doesNotMatch(bundle, /wl-user-list|wl-recent-list/);
  const manifest = JSON.parse(readFileSync(path.join(root, 'static/vendor/waline/build.json'), 'utf8'));
  assert.deepEqual(manifest.exports, ['init']);
});

test('content-rewriting migration and inaccurate benchmark scripts have been retired', () => {
  for (const name of ['import-content.ps1', 'normalize-content.ps1', 'load-test.ps1']) {
    assert.equal(existsSync(path.join(root, 'scripts', name)), false);
  }
});
