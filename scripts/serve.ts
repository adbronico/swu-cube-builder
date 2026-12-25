// Serves the built cube builder to every device on your home network, and keeps their cubes in sync:
//
//   npm start, or after npm run build:  node scripts/serve.ts [address] [cubes-file]
//
// The address is 0.0.0.0 for the whole network, or 127.0.0.1 for this computer only. Cubes are saved in
// saved/cubes.json unless another file is named. Set PORT to use another port. Press Ctrl+C to stop.
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { CubeData } from '../src/types.ts';

const PROJECT = path.dirname(import.meta.dirname);
const PORT = Number(process.env.PORT ?? 4173);
const host = process.argv[2] ?? '0.0.0.0';
const dataFile = path.resolve(process.argv[3] ?? path.join(PROJECT, 'saved/cubes.json'));
const MAX_BYTES = 5_000_000;
const SITE = path.join(PROJECT, 'dist');
// Only the built page is served, never the saved cubes or anything else in the folder.
const PAGE_FILE = /^\/(index\.html|assets\/[\w-]+\.(css|js|webp))$/;
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp' };

// ---------- saved cubes ----------
let saved: { rev: string; data: CubeData | null } = { rev: 'none', data: null };
if (fs.existsSync(dataFile)) {
  try {
    saved = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    if (typeof saved.rev !== 'string' || !isValid(saved.data)) throw new Error('unexpected contents');
  } catch (e) {
    console.error(`Could not read ${dataFile} (${(e as Error).message}). Fix it, or move it away to start fresh. Nothing was changed.`);
    process.exit(1);
  }
}

function isValid(data: any): data is CubeData {
  return Array.isArray(data?.cubes) && data.cubes.length > 0 && data.cubes.length <= 500 && data.cubes.every((c: any) =>
    typeof c?.id === 'string' && typeof c.name === 'string' && Array.isArray(c.cards) && c.cards.every((id: unknown) => typeof id === 'string'));
}

function store(data: CubeData): void {
  const next = { rev: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, data };
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(`${dataFile}.tmp`, JSON.stringify(next, null, 1));
  fs.renameSync(`${dataFile}.tmp`, dataFile); // so a crash never leaves half a file
  saved = next;
}

// ---------- requests ----------
/** Only answers to this computer's own addresses, so that other websites cannot reach the cubes through a browser. */
function isTrusted(req: http.IncomingMessage): boolean {
  const name = (req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase();
  const own = ['localhost', os.hostname().toLowerCase(), `${os.hostname().toLowerCase()}.local`];
  return (net.isIPv4(name) || own.includes(name)) && (!req.headers.origin || req.headers.origin === `http://${req.headers.host}`);
}

function send(res: http.ServerResponse, status: number, body?: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(body === undefined ? '' : JSON.stringify(body));
}

function handleState(req: http.IncomingMessage, res: http.ServerResponse, url: URL): void {
  if (req.method === 'GET') return url.searchParams.get('rev') === saved.rev ? send(res, 204) : send(res, 200, saved);
  if (req.method !== 'PUT' || !req.headers['content-type']?.startsWith('application/json')) return send(res, 405);

  const chunks: Buffer[] = [];
  let size = 0;
  req.on('data', (chunk: Buffer) => {
    size += chunk.length;
    if (size <= MAX_BYTES) chunks.push(chunk);
  });
  req.on('end', () => {
    if (size > MAX_BYTES) return send(res, 413);
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      return send(res, 400);
    }
    if (!isValid(body?.data)) return send(res, 400);
    if (body.rev !== saved.rev) return send(res, 409); // another device saved first: the page merges and tries again
    try {
      store(body.data);
    } catch (e) {
      console.error(`Could not save ${dataFile}: ${(e as Error).message}`);
      return send(res, 500);
    }
    send(res, 200, { rev: saved.rev });
  });
}

if (!fs.existsSync(path.join(SITE, 'index.html'))) {
  console.error('The page has not been built yet. Run: npm run build');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  if (!isTrusted(req)) return send(res, 403);
  if (!URL.canParse(`http://localhost${req.url}`)) return send(res, 400);
  const url = new URL(`http://localhost${req.url}`);
  if (url.pathname === '/state') return handleState(req, res, url);

  const file = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!PAGE_FILE.test(file) || !['GET', 'HEAD'].includes(req.method ?? '')) return send(res, 404);
  fs.readFile(path.join(SITE, file), (error, data) => {
    if (error) return send(res, 404);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)], 'Cache-Control': 'no-cache' }).end(req.method === 'HEAD' ? '' : data);
  });
});

server.on('error', (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Is this already running in another window?` : e.message);
  process.exitCode = 1;
});
server.listen(PORT, host, () => {
  const virtual = /vEthernet|WSL|Docker|VirtualBox|VMware|Hyper-V|Tailscale|VPN|Loopback/i;
  const addresses = Object.entries(os.networkInterfaces()).flatMap(([name, list = []]) => list
    .filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
    .map((a) => ({ name, address: a.address })));
  const real = addresses.filter((a) => !virtual.test(a.name));
  console.log(`On this computer:  http://localhost:${PORT}`);
  if (host === '0.0.0.0') for (const a of real.length ? real : addresses) console.log(`On your phone:     http://${a.address}:${PORT}   (${a.name})`);
  console.log(`Cubes are saved in ${dataFile}`);
  console.log('Keep this window open while you use it. Press Ctrl+C to stop.');
});
