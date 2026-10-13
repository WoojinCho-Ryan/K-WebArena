const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = Number(process.env.PORT || 80);
const ROOT_DIR = __dirname;
const SESSION_COOKIE = 'nmap_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

const ACCOUNTS = [
  {
    id: 'user1',
    username: 'naver_user',
    name: '네이버 사용자',
    role: '일반 사용자',
    salt: '41d2c39f12fe5d9db3ba71f2f84dd55e',
    passwordHash: '894bdf5fe79d53d70fdd1c68022b165798af9e9c3189add21936dee1b582b73faef576f616c9ffe7fdb11717f2f4cba44526a6a6cc8cafa0209794e9b46a513f',
  },
  {
    id: 'user2',
    username: 'power_user',
    name: '파워 사용자',
    role: '파워 사용자',
    salt: 'a53f934681d1621cffa00cf81dc7bdae',
    passwordHash: 'a7cfb7bac56ac7e720e9282087ddfdda1feade610b034489fd44376545ce5e16840ef93ad9d656ee51e6084448f5275e482c93e9fd5a3bc0040727e16e2303ee',
  },
];

const sessions = new Map();
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function parseCookies(cookieHeader = '') {
  return cookieHeader.split(';').reduce((acc, chunk) => {
    const [rawName, ...rawValue] = chunk.trim().split('=');
    if (!rawName) return acc;
    acc[rawName] = decodeURIComponent(rawValue.join('=') || '');
    return acc;
  }, {});
}

function createSession(user) {
  const sessionId = crypto.randomUUID();
  sessions.set(sessionId, {
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    },
    expiresAt: Date.now() + SESSION_TTL_SECONDS * 1000,
  });
  return sessionId;
}

function getSession(req) {
  const sessionId = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (!sessionId) return null;
  const session = sessions.get(sessionId);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return { id: sessionId, ...session };
}

function clearSession(req) {
  const sessionId = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (sessionId) sessions.delete(sessionId);
}

function verifyPassword(password, account) {
  const passwordHash = crypto.scryptSync(password, account.salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(passwordHash, 'hex'), Buffer.from(account.passwordHash, 'hex'));
}

function sendJson(res, statusCode, payload, headers = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(JSON.stringify(payload));
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] || 'application/octet-stream';

  // Content-Length must be set before streaming. Without it Node falls back to
  // chunked transfer encoding, which a reverse proxy (Hugging Face Spaces puts
  // one in front of every app) may buffer or cut off on a large body --
  // data/pois.json is ~16 MB. Stat first so a missing file 404s before any
  // header goes out; writing a header twice would throw.
  let size;
  try {
    size = fs.statSync(filePath).size;
  } catch (err) {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }

  const stream = fs.createReadStream(filePath);
  let headerSent = false;
  stream.on('error', () => {
    if (headerSent) {
      res.destroy();
    } else {
      sendJson(res, 404, { error: 'Not found' });
    }
  });
  res.writeHead(200, { 'Content-Type': contentType, 'Content-Length': size });
  headerSent = true;
  stream.pipe(res);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function normalizeStaticPath(urlPathname) {
  const decoded = decodeURIComponent(urlPathname);
  const requested = decoded === '/' ? '/index.html' : decoded;
  const resolved = path.normalize(path.join(ROOT_DIR, requested));
  if (!resolved.startsWith(ROOT_DIR)) return null;
  return resolved;
}

function handleSession(req, res) {
  const session = getSession(req);
  sendJson(res, 200, {
    loggedIn: Boolean(session),
    currentUser: session ? session.user : null,
  });
}

async function handleLogin(req, res) {
  try {
    const { username = '', password = '' } = await readJsonBody(req);
    const account = ACCOUNTS.find(item => item.username === String(username).trim());
    if (!account || !verifyPassword(String(password), account)) {
      sendJson(res, 401, {
        ok: false,
        error: '아이디 또는 비밀번호가 올바르지 않습니다.',
      });
      return;
    }

    const sessionId = createSession(account);
    sendJson(
      res,
      200,
      {
        ok: true,
        currentUser: {
          id: account.id,
          username: account.username,
          name: account.name,
          role: account.role,
        },
      },
      {
        'Set-Cookie': `${SESSION_COOKIE}=${encodeURIComponent(sessionId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`,
      }
    );
  } catch {
    sendJson(res, 400, {
      ok: false,
      error: '로그인 요청을 처리하지 못했습니다.',
    });
  }
}

function handleLogout(req, res) {
  clearSession(req);
  sendJson(
    res,
    200,
    { ok: true },
    {
      'Set-Cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    }
  );
}

async function requestHandler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/api/auth/session' && req.method === 'GET') {
    handleSession(req, res);
    return;
  }

  if (url.pathname === '/api/auth/login' && req.method === 'POST') {
    await handleLogin(req, res);
    return;
  }

  if (url.pathname === '/api/auth/logout' && req.method === 'POST') {
    handleLogout(req, res);
    return;
  }

  // Benchmark shortcut: GET /api/benchmark/login?token=...&username=...
  if (url.pathname === '/api/benchmark/login' && req.method === 'GET') {
    const token = url.searchParams.get('token') || '';
    const username = (url.searchParams.get('username') || '').trim();
    const BENCHMARK_TOKEN = process.env.BENCHMARK_RESET_TOKEN || 'benchmark-reset-2024';
    if (token !== BENCHMARK_TOKEN) {
      sendJson(res, 403, { ok: false, error: 'Invalid token' });
      return;
    }
    const account = ACCOUNTS.find(a => a.username === username);
    if (!account) {
      sendJson(res, 404, { ok: false, error: 'User not found' });
      return;
    }
    const sessionId = createSession(account);
    const callbackUrl = url.searchParams.get('callbackUrl') || '/';
    res.writeHead(302, {
      'Set-Cookie': `${SESSION_COOKIE}=${encodeURIComponent(sessionId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`,
      'Location': callbackUrl,
    });
    res.end();
    return;
  }

  const filePath = normalizeStaticPath(url.pathname);
  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }
  sendFile(res, filePath);
}

const server = require('http').createServer((req, res) => {
  requestHandler(req, res).catch(error => {
    console.error(error);
    sendJson(res, 500, { error: 'Internal server error' });
  });
});

server.listen(PORT, () => {
  console.log(`naver-map server listening on ${PORT}`);
});
