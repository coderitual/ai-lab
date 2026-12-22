#!/usr/bin/env node
// A small static server for development and for looking at the build. No dependencies.
//
//   node tools/serve.mjs            # this folder, http://localhost:5200
//   node tools/serve.mjs dist 4200  # the build

import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(here, process.argv[2] || '.'),
  port = +(process.argv[3] || 5200);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};

createServer((req, res) => {
  let f = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (f !== root && !f.startsWith(root + sep)) return res.writeHead(403).end();
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) return res.writeHead(404).end('not here');
  res.writeHead(200, {
    'content-type': TYPES[extname(f)] || 'application/octet-stream',
    'cache-control': 'no-store',
  });
  createReadStream(f).pipe(res);
}).listen(port, () => console.log(`${root} at http://localhost:${port}/`));
