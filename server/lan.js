import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { getResponse } from 'msw';
import { nextOrderDeadline } from '../src/domain/orderShares.js';
import { createHandlers } from '../src/server/handlers.js';
import { createStorage } from './storage.js';

const password = process.env.TWINKLE_OWNER_PASSWORD;
if (!password) throw new Error('请设置 TWINKLE_OWNER_PASSWORD 后启动局域网共享版');

const port = Number(process.env.TWINKLE_PORT || 4174);
const dist = fileURLToPath(new URL('../dist', import.meta.url));
const storage = createStorage(resolve(process.env.TWINKLE_DATA_DIR || '.twinkle-data'));
let deadlineTimer;

function scheduleOrderDeadlines() {
  clearTimeout(deadlineTimer);
  try {
    const deadline = nextOrderDeadline(storage.repository.read());
    if (!Number.isFinite(deadline)) return;
    const delay = Math.min(2_147_483_647, Math.max(0, deadline - Date.now()));
    deadlineTimer = setTimeout(scheduleOrderDeadlines, delay);
  } catch (error) {
    console.error('点餐截止任务暂未完成', error.message);
    deadlineTimer = setTimeout(scheduleOrderDeadlines, 5_000);
  }
  deadlineTimer.unref();
}

const handlers = createHandlers({
  ...storage,
  credentials: { username: process.env.TWINKLE_OWNER_USERNAME || 'twinkle', password },
  onShareChanged: scheduleOrderDeadlines,
});
scheduleOrderDeadlines();
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function send(response, status, message) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify({ message }));
}

async function serveApi(incoming, response, url) {
  let size = 0;
  const body = [];
  for await (const chunk of incoming) {
    size += chunk.length;
    if (size > 2_000_000) {
      send(response, 413, '请求内容过大');
      return;
    }
    body.push(chunk);
  }
  const result = await getResponse(
    handlers,
    new Request(url, {
      method: incoming.method,
      headers: incoming.headers,
      body: body.length ? Buffer.concat(body) : undefined,
    }),
  );
  if (!result) return send(response, 404, '接口不存在');
  response.writeHead(result.status, {
    ...Object.fromEntries(result.headers),
    'Cache-Control': 'no-store',
  });
  if (result.body) await pipeline(Readable.fromWeb(result.body), response);
  else response.end();
}

async function serveStatic(incoming, response, pathname) {
  if (!['GET', 'HEAD'].includes(incoming.method)) return send(response, 405, '不支持该请求');
  const file = resolve(dist, `.${decodeURIComponent(pathname === '/' ? '/index.html' : pathname)}`);
  if (!file.startsWith(dist + sep)) return send(response, 404, '页面不存在');
  const info = await stat(file).catch((error) => {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
    return null;
  });
  if (!info?.isFile()) return send(response, 404, '页面不存在');
  response.writeHead(200, {
    'Content-Type': types[extname(file)] || 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': 'no-cache',
  });
  if (incoming.method === 'HEAD') response.end();
  else await pipeline(createReadStream(file), response);
}

createServer(async (incoming, response) => {
  try {
    const url = new URL(incoming.url, `http://localhost:${port}`);
    if (url.pathname.startsWith('/api/')) await serveApi(incoming, response, url);
    else await serveStatic(incoming, response, url.pathname);
  } catch {
    if (response.headersSent) response.destroy();
    else send(response, 500, '请求暂时无法处理');
  }
}).listen(port, '0.0.0.0', () => console.log(`Twinkle 共享服务已在端口 ${port} 启动`));
