import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import sharp from 'sharp';
import { build } from 'esbuild';
import { root } from './site.mjs';

const require = createRequire(import.meta.url);
const target = path.join(root, 'static');
const icon = await readFile(path.join(root, 'assets/brand/icon.svg'));
await mkdir(path.join(target, 'icons'), { recursive: true });
await mkdir(path.join(target, 'images'), { recursive: true });
await mkdir(path.join(target, 'vendor/waline'), { recursive: true });
for (const [size, name] of [[16, 'favicon-16'], [32, 'favicon-32'], [180, 'apple-touch-icon']]) {
  await sharp(icon).resize(size, size).png().toFile(path.join(target, `icons/${name}.png`));
}
await writeFile(path.join(target, 'icons/icon.svg'), icon);
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="#f5f5f3"/>
  <path d="M80 500H1120" stroke="#d7d7d2" stroke-width="2"/>
  <text x="80" y="180" font-family="sans-serif" font-size="28" letter-spacing="6" fill="#727272">NOTES ON CREATING</text>
  <text x="76" y="345" font-family="sans-serif" font-weight="600" font-size="112" fill="#151515">QIMING</text>
  <text x="80" y="425" font-family="sans-serif" font-size="30" fill="#555550">CREATE. THINK. KEEP GOING.</text>
  <circle cx="1030" cy="280" r="48" fill="none" stroke="#151515" stroke-width="12"/>
  <path d="m1062 315 40 40" stroke="#151515" stroke-width="12" stroke-linecap="round"/>
</svg>`;
await sharp(Buffer.from(card)).png().toFile(path.join(target, 'images/social-card.png'));
const pkg = JSON.parse(await readFile(require.resolve('@waline/client/package.json'), 'utf8'));
const clientRoot = path.dirname(require.resolve('@waline/client/package.json'));
// The documented advisory affects optional widgets. Only the official init API
// is bundled; esbuild drops UserList / RecentComments and their unsafe DOM sinks.
const result = await build({
  stdin: { contents: 'export { init } from "@waline/client";', resolveDir: root, sourcefile: 'waline-entry.js' },
  bundle: true, format: 'esm', platform: 'browser', minify: true,
  treeShaking: true, sourcemap: false, metafile: true,
  outfile: path.join(target, 'vendor/waline/waline.js'),
});
const bundle = await readFile(path.join(target, 'vendor/waline/waline.js'), 'utf8');
if (/wl-user-list|wl-recent-list/.test(bundle)) throw new Error('Unused Waline widgets must not ship.');
await copyFile(path.join(clientRoot, 'dist/waline.css'), path.join(target, 'vendor/waline/waline.css'));
await copyFile(path.join(clientRoot, 'dist/waline.css.map'), path.join(target, 'vendor/waline/waline.css.map'));
await copyFile(path.join(clientRoot, 'LICENSE'), path.join(target, 'vendor/waline/LICENSE'));
await writeFile(path.join(target, 'vendor/waline/build.json'), JSON.stringify({
  package: `@waline/client@${pkg.version}`, exports: Object.values(result.metafile.outputs).flatMap(x => x.exports),
  excludedWidgets: ['UserList', 'RecentComments'],
}, null, 2) + '\n');
console.log('Generated icons, social card and the official Waline comment-only bundle.');
