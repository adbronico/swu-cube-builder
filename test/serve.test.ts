// The home server, and which addresses count as home.
import assert from 'node:assert/strict';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { isHomeAddress } from '../src/state/sync.ts';

const PORT = 4199;
const PROJECT = path.join(import.meta.dirname, '..');
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'cubes-'));
const cubesFile = path.join(folder, 'saved/cubes.json');
let server: ChildProcessWithoutNullStreams;

before(async () => {
  server = spawn(
    process.execPath,
    [path.join(PROJECT, 'scripts/serve.ts'), '127.0.0.1', cubesFile],
    { env: { ...process.env, PORT: String(PORT) } },
  );
  await once(server.stdout, 'data');
});
after(() => {
  server.kill();
  fs.rmSync(folder, { recursive: true });
});

interface Options {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}
interface Answer {
  status: number;
  type: string;
  text: string;
}

/** Asks the server. Unlike fetch, this can send any Host, and does not tidy up the address first. */
function ask(url: string, { method = 'GET', headers = {}, body }: Options = {}): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const options = { host: '127.0.0.1', port: PORT, path: url, method, headers };
    const request = http.request(options, async (response) => {
      let text = '';
      for await (const chunk of response) {
        text += chunk;
      }
      const type = response.headers['content-type'] ?? '';
      resolve({ status: response.statusCode!, type, text });
    });
    request.on('error', reject);
    request.end(body);
  });
}
const save = (rev: string, data: unknown) =>
  ask('/state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rev, data }),
  });

test('serves the page and its files, and nothing else', async () => {
  const types: Record<string, string> = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.webp': 'image/webp',
  };
  const page = await ask('/');
  assert.equal(page.status, 200);
  assert.ok(page.type.startsWith('text/html'));
  for (const name of fs.readdirSync(path.join(PROJECT, 'dist/assets'))) {
    const file = await ask(`/assets/${name}`);
    assert.equal(file.status, 200, name);
    assert.ok(file.type.startsWith(types[path.extname(name)]), name);
  }

  const refused = [
    '/saved/cubes.json',
    '/cubes.json',
    '/package.json',
    '/scripts/serve.ts',
    '/assets/../package.json',
    '/assets/%2e%2e/%2e%2e/package.json',
    '//',
    '/assets/none.js',
  ];
  for (const url of refused) {
    assert.ok((await ask(url)).status >= 400, url);
  }
});

test('refuses other sites', async () => {
  assert.equal((await ask('/state', { headers: { Host: 'evil.example' } })).status, 403);
  assert.equal((await ask('/state', { headers: { Origin: 'http://evil.example' } })).status, 403);
});

test('saves a cube once, and turns away a save based on an old copy', async () => {
  const data = { cubes: [{ id: 'one', name: 'One', cards: [] }], removal: {} };
  assert.equal((await save('old', data)).status, 409);
  const saved = await save('none', data);
  assert.equal(saved.status, 200);
  assert.equal((await save('none', data)).status, 409);
  assert.equal((await save(JSON.parse(saved.text).rev, { cubes: [] })).status, 400);
  assert.equal(JSON.parse(fs.readFileSync(cubesFile, 'utf8')).data.cubes[0].id, 'one');
});

test('only home addresses try to sync', () => {
  for (const host of ['localhost', '127.0.0.1', '192.168.1.20', 'my-pc', 'my-pc.local']) {
    assert.ok(isHomeAddress(host), host);
  }
  for (const host of ['someone.github.io', 'example.com', '192.168.1.20.example.com', '']) {
    assert.ok(!isHomeAddress(host), host);
  }
});
