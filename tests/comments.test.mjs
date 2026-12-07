import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, openSync, closeSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { load } from 'cheerio';
import { root } from '../scripts/site.mjs';

test('isolated Waline: submit, moderate, notify, back up and restore', { timeout: 240000 }, async () => {
  const project = `qiming-acceptance-${randomUUID().slice(0, 8)}`;
  const env = { ...process.env, WALINE_DB_NAME: 'waline', WALINE_DB_USER: 'waline',
    WALINE_DB_PASSWORD: randomBytes(24).toString('hex'), WALINE_JWT_TOKEN: randomBytes(32).toString('hex') };
  const args = ['compose', '--project-name', project, '--env-file', '.env.example', '-f', 'docker-compose.yml', '-f', 'tests/compose.acceptance.yaml'];
  const temp = mkdtempSync(path.join(os.tmpdir(), 'qiming-waline-test-'));
  const compose = (extra, options = {}) => {
    const result = spawnSync('docker', [...args, ...extra], { cwd: root, env, encoding: 'utf8', timeout: 180000, ...options });
    assert.equal(result.status, 0, `Compose operation failed: ${extra[0]}\n${result.stderr || ''}`);
    return result;
  };
  const headers = { Origin: 'http://127.0.0.1:1313', 'Content-Type': 'application/json' };
  async function api(route, method = 'GET', body, token) {
    const response = await fetch(`http://127.0.0.1:18360/api/${route}`, {
      method, headers: { ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(10000),
    });
    const data = await response.json();
    assert.equal(data.errno, 0, `Waline ${method} ${route} failed: ${data.errmsg}`);
    return data.data;
  }
  try {
    compose(['up', '-d', '--wait', '--wait-timeout', '120']);
    const password = randomBytes(24).toString('hex');
    await api('user', 'POST', { display_name: 'Acceptance owner', email: 'owner@example.test', password });
    const login = await api('token', 'POST', { email: 'owner@example.test', password });
    assert.ok(login.token, 'Administrator can sign in');
    const url = '/posts/acceptance-fixture/';
    const comment = await api('comment', 'POST', { url, nick: 'Acceptance reader', mail: 'reader@example.test', comment: 'Isolated acceptance comment.' });
    assert.ok(comment.objectId, 'Comment receives an ID');
    const waiting = await api(`comment?path=${encodeURIComponent(url)}`);
    assert.equal(waiting.count, 0, 'Unaudited comments remain private');
    await api(`comment/${comment.objectId}`, 'PUT', { status: 'approved' }, login.token);
    const published = await api(`comment?path=${encodeURIComponent(url)}`);
    assert.equal(published.count, 1, 'Approved comments become public');
    async function checkNotification(recipient, commentId) {
      const mailbox = 'http://127.0.0.1:18025/api/v1';
      for (let attempt = 0; attempt < 20; attempt++) {
        const { messages } = await (await fetch(`${mailbox}/messages`)).json();
        const message = messages.find(m => m.To.some(to => to.Address === recipient));
        if (message) {
          const { HTML } = await (await fetch(`${mailbox}/message/${message.ID}`)).json();
          const $ = load(HTML);
          const links = $('a[href]').map((_, a) => $(a).attr('href')).get();
          assert.ok(links.includes(`http://127.0.0.1:1313/personal-website${url}#${commentId}`),
            'Notification links to the comment under the deployed site path');
          return;
        }
        await delay(500);
      }
      assert.fail(`Expected notification for ${recipient}`);
    }
    await checkNotification('owner@example.test', comment.objectId);
    const reply = await api('comment', 'POST', { url, pid: comment.objectId, rid: comment.objectId,
      comment: 'Administrator reply in the isolated acceptance test.' }, login.token);
    await checkNotification('reader@example.test', reply.objectId);
    const dump = path.join(temp, 'waline.dump');
    const fd = openSync(dump, 'wx', 0o600);
    try { compose(['exec', '-T', 'waline-db', 'pg_dump', '-U', 'waline', '-d', 'waline', '-Fc'], { encoding: null, stdio: ['ignore', fd, 'pipe'] }); }
    finally { closeSync(fd); }
    assert.equal(readFileSync(dump).subarray(0, 5).toString(), 'PGDMP');
    compose(['exec', '-T', 'waline-db', 'createdb', '-U', 'waline', 'waline_restored']);
    compose(['exec', '-T', 'waline-db', 'pg_restore', '-U', 'waline', '-d', 'waline_restored', '--exit-on-error', '--no-owner'], { input: readFileSync(dump), encoding: null });
    const restored = compose(['exec', '-T', 'waline-db', 'psql', '-U', 'waline', '-d', 'waline_restored', '-Atc', 'SELECT count(*) FROM wl_comment']).stdout.trim();
    assert.equal(restored, '2', 'The approved comment and reply survive restore');
    console.log('Verified comment submission, moderation, author notification and PostgreSQL restore in disposable containers.');
  } finally {
    // Only the uniquely named acceptance project is removed, never the live stack.
    compose(['down', '--volumes', '--remove-orphans']);
    rmSync(temp, { recursive: true, force: true });
  }
});
