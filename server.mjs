// Zero-dependency static server for local development.
//   node server.mjs            -> http://localhost:5173
//   PORT=8080 node server.mjs  -> another port
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PORT = Number(process.env.PORT) || 5173;
const HOST = process.env.HOST || '127.0.0.1';
// Names a request may be addressed to. Any other could be a foreign site whose name was pointed at this computer (DNS rebinding).
// With HOST set, to open the page from another device, IP addresses are accepted too: they cannot be pointed elsewhere.
const ALLOWED = process.env.HOST ? /^(localhost|[\d.]+|\[[\da-f:.]+\])$/ : /^(localhost|127\.0\.0\.1|\[::1\])$/;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const { hostname } = new URL(`http://${req.headers.host}`); // not url.hostname: a path like //localhost/x would set that
    if (!ALLOWED.test(hostname) && hostname !== HOST) {
      res.writeHead(403).end('forbidden');
      return;
    }
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = normalize(join(ROOT, rel));
    // never serve outside the project folder, nor hidden files (.git, .claude)
    if ((file !== ROOT && !file.startsWith(ROOT + sep)) || relative(ROOT, file).split(sep).some((part) => part.startsWith('.'))) {
      res.writeHead(403).end('forbidden');
      return;
    }
    const st = await stat(file);
    if (!st.isFile()) throw Object.assign(new Error('not a file'), { code: 'ENOENT' });
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(body);
  } catch (e) {
    const code = e.code === 'ENOENT' ? 404 : 500;
    res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }).end(code === 404 ? 'not found' : 'server error');
  }
}).listen(PORT, HOST, () => {
  console.log(`Rare-earth dashboard: http://localhost:${PORT}/`);
});
