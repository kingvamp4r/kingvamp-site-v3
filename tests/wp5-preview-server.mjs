import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

export function startIsolatedPreviewServer({ distDir = path.resolve(process.cwd(), 'dist'), port = 4400 } = {}) {
  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.json': 'application/json; charset=utf-8',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
  };

  const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];

    // 1. Mock auth-protected internal/admin boundaries (highest location precedence)
    if (/^\/(ics_admin|mailtrack|monitor)(\/|$)/.test(urlPath)) {
      res.writeHead(401, {
        'Content-Type': 'text/plain; charset=utf-8',
        'WWW-Authenticate': 'Basic realm="Mock Protected Boundary"',
        'X-Legacy-Handler': 'mock-auth-boundary',
      });
      res.end('401 Unauthorized (Mock Auth Boundary)');
      return;
    }

    // 2. Mock preserved backend / API / data boundaries
    if (urlPath.startsWith('/api/')) {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Legacy-Handler': 'mock-legacy-api',
      });
      res.end(JSON.stringify({ ok: true, boundary: 'api', path: urlPath }));
      return;
    }

    if (urlPath.startsWith('/content/')) {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Legacy-Handler': 'mock-legacy-content',
      });
      res.end(JSON.stringify({ boundary: 'content', path: urlPath }));
      return;
    }

    // 3. Mock preserved legacy static/frontend apps & L-0007 compatibility route
    if (/^\/(math|mathnotes|tarot|test\/typeofpsnlty)(\/|$)/.test(urlPath)) {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Legacy-Handler': `mock-preserved:${urlPath.split('/')[1]}`,
      });
      res.end(`<!doctype html><html><head><title>Mock Legacy ${urlPath}</title></head><body><h1>Mock Preserved Handler: ${urlPath}</h1></body></html>`);
      return;
    }

    // 4. Isolated Astro clean production static document root (NO catch-all SPA rewrite)
    let decoded = '/';
    try {
      decoded = decodeURIComponent(urlPath);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('400 Bad Request');
      return;
    }

    const safeRel = path.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, '');
    let filePath = path.join(distDir, safeRel);
    if (!filePath.startsWith(path.resolve(distDir))) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('403 Forbidden');
      return;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'X-Handler': 'astro-clean-dist',
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    const notFoundFile = path.join(distDir, '404.html');
    res.writeHead(404, {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Handler': 'astro-404',
    });
    if (fs.existsSync(notFoundFile)) {
      fs.createReadStream(notFoundFile).pipe(res);
    } else {
      res.end('404 Not Found');
    }
  });

  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      resolve({ server, baseUrl: `http://127.0.0.1:${actualPort}` });
    });
  });
}
