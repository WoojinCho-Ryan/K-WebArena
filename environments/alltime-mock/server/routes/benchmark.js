const express = require('express');
const { pool, init } = require('../db');

const router = express.Router();
const RESET_TOKEN = process.env.BENCHMARK_RESET_TOKEN || 'benchmark-reset-2024';

/**
 * POST /api/benchmark/reset
 * Header: x-benchmark-token: <token>  또는  ?token=<token>
 *
 * alltime_* 테이블을 전부 비우고 초기 시드 데이터를 재삽입합니다.
 */
router.post('/reset', async (req, res) => {
  const token = req.headers['x-benchmark-token'] || req.query.token;
  if (token !== RESET_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const conn = await pool.getConnection();
  try {
    // FK 체크 잠시 끄기 → 순서 무관하게 전체 삭제
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.query('TRUNCATE TABLE alltime_scraps');
    await conn.query('TRUNCATE TABLE alltime_comments');
    await conn.query('TRUNCATE TABLE alltime_posts');
    await conn.query('TRUNCATE TABLE alltime_users');
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    conn.release();

    // 테이블 재생성 + 시드 재삽입 (init()은 빈 테이블에만 시드함)
    await init();

    return res.json({ ok: true, message: '데이터베이스가 초기 상태로 리셋됐습니다.' });
  } catch (err) {
    conn.release();
    console.error('[benchmark/reset] 오류:', err);
    return res.status(500).json({ error: String(err) });
  }
});

module.exports = router;
