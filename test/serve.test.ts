import assert from 'node:assert/strict';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

const PORT = 4199;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cubes-')), file = path.join(dir, 'saved/cubes.json');
let server: ChildProcessWithoutNullStreams;
before(async () => {
  server = spawn(process.execPath, [path.join(import.meta.dirname, '../scripts/serve.ts'), '127.0.0.1', file], { env: { ...process.env, PORT: String(PORT) } });
  await once(server.stdout, 'data');
});
after(() => { server.kill(); fs.rmSync(dir, { recursive: true }); });

interface Request { method?: string; headers?: Record<string, string>; body?: string }
const ask = (url: string, { method = 'GET', headers = {}, body }: Request = {}) => new Promise<{ status?: number; type?: string; text: string }>((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port: PORT, path: url, method, headers }, async (res) => {
    let text = '';
    for await (const chunk of res) text += chunk;
    resolve({ status: res.statusCode, type: res.headers['content-type'], text });
  });
  req.on('error', reject);
  req.end(body);
});
const put = (rev: string, data: unknown) => ask('/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rev, data }) });

test('serves the page and its files, and nothing else', async () => {
  const types: Record<string, string> = { js: 'text/javascript', css: 'text/css', webp: 'image/webp' };
  const files = fs.readdirSync(path.join(import.meta.dirname, '../dist/assets')).map((name) => [`/assets/${name}`, types[name.split('.').at(-1)!]]);
  for (const [url, type] of [['/', 'text/html'], ...files]) {
    const res = await ask(url);
    assert.equal(res.status, 200, url);
    assert.ok(res.type?.startsWith(type), url);
  }
  for (const url of ['/saved/cubes.json', '/cubes.json', '/package.json', '/scripts/serve.ts', '/assets/../package.json', '/assets/%2e%2e/%2e%2e/package.json', '//', '/assets/none.js']) assert.ok((await ask(url)).status! >= 400, url);
});

test('refuses other sites', async () => {
  assert.equal((await ask('/state', { headers: { Host: 'evil.example' } })).status, 403);
  assert.equal((await ask('/state', { headers: { Origin: 'http://evil.example' } })).status, 403);
});

test('saves a cube once, and turns away a save based on an old copy', async () => {
  const data = { cubes: [{ id: 'one', name: 'One', cards: [] }], removal: {} };
  assert.equal((await put('old', data)).status, 409);
  const saved = await put('none', data);
  assert.equal(saved.status, 200);
  assert.equal((await put('none', data)).status, 409);
  assert.equal((await put(JSON.parse(saved.text).rev, { cubes: [] })).status, 400);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).data.cubes[0].id, 'one');
});
