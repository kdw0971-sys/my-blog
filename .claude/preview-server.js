'use strict';

// 미리보기 전용 서버. 시작할 때 한 번 빌드하고 dist/를 보여준다.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { build } = require('../build.js');

const ROOT = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 4173;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

function resolveFile(url) {
  try {
    const pathname = decodeURIComponent(url.split('?')[0]);
    const file = path.join(ROOT, pathname.endsWith('/') ? `${pathname}index.html` : pathname);
    return file.startsWith(ROOT + path.sep) ? file : null;
  } catch {
    return null;
  }
}

build();
http.createServer((request, response) => {
  const file = resolveFile(request.url);
  if (!file) {
    response.writeHead(400).end();
    return;
  }
  fs.readFile(file, (error, content) => {
    if (error) {
      response.writeHead(404).end('Not found');
      return;
    }
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(content);
  });
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
