// Local-only harness: serves the Hono app over node:http for headless UI runs.
import { createServer } from 'node:http';
import { createApp } from './src/index';
import { createDeps } from './src/deps';

const app = createApp(createDeps({ APP_ENV: 'development' }));
createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const hasBody = chunks.length > 0 && req.method !== 'GET' && req.method !== 'HEAD';
  const request = new Request(`http://127.0.0.1:8787${req.url}`, {
    method: req.method,
    headers: req.headers as Record<string, string>,
    body: hasBody ? Buffer.concat(chunks) : undefined,
  });
  try {
    const response = await app.fetch(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (e) {
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: String(e) }));
  }
}).listen(8787, '127.0.0.1', () => console.log('api ready on 8787'));
