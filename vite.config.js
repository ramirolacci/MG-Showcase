import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

function analystPersistencePlugin() {
  const publicDir = path.resolve(process.cwd(), 'public');
  const shotsDir = path.join(publicDir, 'shots', 'analyst');
  const dataFile = path.join(publicDir, 'analyst-slides.json');

  const readJsonBody = (req) =>
    new Promise((resolve, reject) => {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        try { resolve(JSON.parse(body || '{}')); }
        catch (err) { reject(err); }
      });
      req.on('error', reject);
    });

  return {
    name: 'analyst-persistence',
    configureServer(server) {
      server.middlewares.use('/api/analyst/upload', async (req, res, next) => {
        if (req.method !== 'POST') return next();
        try {
          const { filename = 'image.png', dataUrl = '' } = await readJsonBody(req);
          const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
          if (!match) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid image dataUrl' }));
            return;
          }
          const ext = match[1].replace('jpeg', 'jpg').replace(/[^a-z0-9]/gi, '') || 'png';
          const base = path.basename(filename, path.extname(filename)).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40) || 'img';
          const outName = `${Date.now()}-${base}.${ext}`;
          fs.mkdirSync(shotsDir, { recursive: true });
          fs.writeFileSync(path.join(shotsDir, outName), Buffer.from(match[2], 'base64'));
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ url: `/shots/analyst/${outName}` }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(err) }));
        }
      });

      server.middlewares.use('/api/analyst/slides', async (req, res, next) => {
        if (req.method !== 'POST') return next();
        try {
          const slides = await readJsonBody(req);
          if (!Array.isArray(slides)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Expected array' }));
            return;
          }
          fs.writeFileSync(dataFile, JSON.stringify(slides, null, 2), 'utf8');
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(err) }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), analystPersistencePlugin()],
});
