const express = require('express');
const { pool } = require('../db');
const router = express.Router();

// Simple token: "ALLTIME_TOKEN_" + mb_id (sufficient for benchmark)
function makeToken(mb_id) {
  return `ALLTIME_TOKEN_${mb_id}`;
}

function tokenToMbId(token) {
  if (!token || !token.startsWith('ALLTIME_TOKEN_')) return null;
  return token.slice('ALLTIME_TOKEN_'.length);
}

// Middleware: attach user to req if authenticated
async function authMiddleware(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const mb_id = token ? tokenToMbId(token) : null;

  if (mb_id) {
    const [rows] = await pool.query('SELECT mb_id, nickname FROM alltime_users WHERE mb_id=?', [mb_id]);
    req.user = rows[0] || null;
  } else {
    req.user = null;
  }
  next();
}

router.post('/login', async (req, res) => {
  const { mb_id, password } = req.body;
  if (!mb_id || !password) return res.status(400).json({ error: '아이디와 비밀번호를 입력하세요.' });

  const [rows] = await pool.query('SELECT mb_id, nickname FROM alltime_users WHERE mb_id=? AND password=?', [mb_id, password]);
  if (!rows.length) return res.status(401).json({ error: '아이디 또는 비밀번호가 틀렸습니다.' });

  const user = rows[0];
  res.json({ token: makeToken(user.mb_id), user });
});

router.get('/me', authMiddleware, (req, res) => {
  if (!req.user) return res.status(401).json({ error: '로그인이 필요합니다.' });
  res.json({ user: req.user });
});

module.exports = { router, authMiddleware };
