const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

const poolConfig = {
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'gnuboard',
  waitForConnections: true,
  connectionLimit: 10,
};
if (process.env.DB_SOCKET_PATH) {
  poolConfig.socketPath = process.env.DB_SOCKET_PATH;
} else {
  poolConfig.host = process.env.DB_HOST || 'mariadb';
  poolConfig.port = 3306;
}
const pool = mysql.createPool(poolConfig);

const BOARD_MAP = {
  free: '자유게시판',
  computer: '컴공게시판',
  information: '정보게시판',
  promo: '홍보게시판',
};

// Everytime default anonymous profile picture URL — not a real post image
const PROFILE_PIC_URL = 'cf-fpi.everytime.kr/0.png';

function filterImages(images) {
  if (!Array.isArray(images)) return [];
  return images.filter(img => typeof img === 'string' && !img.includes(PROFILE_PIC_URL) && img.trim() !== '');
}

async function init() {
  const conn = await pool.getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS alltime_posts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        board VARCHAR(50) NOT NULL,
        title VARCHAR(255) NOT NULL,
        content TEXT,
        author VARCHAR(100) DEFAULT '익명',
        mb_id VARCHAR(100) DEFAULT '',
        recommend_count INT DEFAULT 0,
        images LONGTEXT DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_board (board),
        INDEX idx_mb_id (mb_id)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    // Add images column to existing tables that may not have it
    await conn.query(`
      ALTER TABLE alltime_posts ADD COLUMN IF NOT EXISTS images LONGTEXT DEFAULT NULL
    `).catch(() => {});

    await conn.query(`
      CREATE TABLE IF NOT EXISTS alltime_comments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        post_id INT NOT NULL,
        board VARCHAR(50) NOT NULL,
        content TEXT NOT NULL,
        author VARCHAR(100) DEFAULT '익명',
        mb_id VARCHAR(100) DEFAULT '',
        is_reply TINYINT(1) DEFAULT 0,
        parent_id INT DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_post (post_id),
        INDEX idx_board (board),
        INDEX idx_mb_id (mb_id)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    await conn.query(`
      ALTER TABLE alltime_comments ADD COLUMN IF NOT EXISTS is_reply TINYINT(1) DEFAULT 0
    `).catch(() => {});

    await conn.query(`
      ALTER TABLE alltime_comments ADD COLUMN IF NOT EXISTS parent_id INT DEFAULT NULL
    `).catch(() => {});

    await conn.query(`
      CREATE TABLE IF NOT EXISTS alltime_scraps (
        id INT AUTO_INCREMENT PRIMARY KEY,
        post_id INT NOT NULL,
        mb_id VARCHAR(100) NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_scrap (post_id, mb_id)
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS alltime_users (
        mb_id VARCHAR(100) PRIMARY KEY,
        nickname VARCHAR(100) NOT NULL,
        password VARCHAR(100) NOT NULL
      ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);

    await conn.query(`
      INSERT IGNORE INTO alltime_users (mb_id, nickname, password) VALUES
      ('test_agent', '테스트에이전트', 'test1234'),
      ('admin', '관리자', 'admin1234')
    `);

    // Seed posts from static JSON files if board is empty
    const dataDir = path.join(__dirname, 'data');
    if (fs.existsSync(dataDir)) {
      for (const [boardId] of Object.entries(BOARD_MAP)) {
        const [rows] = await conn.query('SELECT count(*) as cnt FROM alltime_posts WHERE board=?', [boardId]);
        if (rows[0].cnt > 0) continue;

        const fileBase = boardId === 'free' ? 'free' : boardId === 'computer' ? 'computer' : boardId === 'information' ? 'information' : 'promo';
        const file = path.join(dataDir, `${fileBase}_data.json`);
        if (!fs.existsSync(file)) continue;

        let data = JSON.parse(fs.readFileSync(file, 'utf8'));
        let items = Array.isArray(data) ? data : (data.items || []);
        items = items.slice(0, 400);

        await conn.beginTransaction();
        try {
          const postRows = items.map(item => {
            const rawDate = item.wr_datetime || null;
            const created_at = rawDate && /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate : null;
            const images = filterImages(item.images);
            return [
              boardId,
              item.title || item.wr_subject || item.name || '무제',
              item.text || item.content || item.wr_content || '',
              item.author || '익명',
              item.mb_id || '',
              item.votes || item.like || 0,
              images.length > 0 ? JSON.stringify(images) : null,
              created_at,
            ];
          });

          // Batch inserts to avoid max_allowed_packet limits
          const BATCH = 30;
          let firstId = null;
          const insertedIds = [];
          for (let i = 0; i < postRows.length; i += BATCH) {
            const batch = postRows.slice(i, i + BATCH);
            const [batchResult] = await conn.query(
              'INSERT INTO alltime_posts (board, title, content, author, mb_id, recommend_count, images, created_at) VALUES ?',
              [batch]
            );
            if (firstId === null) firstId = batchResult.insertId;
            for (let j = 0; j < batch.length; j++) insertedIds.push(batchResult.insertId + j);
          }

          const commentRows = [];
          items.forEach((item, idx) => {
            if (item.comments && Array.isArray(item.comments)) {
              for (const cmt of item.comments) {
                commentRows.push([
                  insertedIds[idx],
                  boardId,
                  cmt.text || cmt.content || '',
                  cmt.author || '익명',
                  cmt.mb_id || '',
                  cmt.is_reply ? 1 : 0,
                ]);
              }
            }
          });

          for (let i = 0; i < commentRows.length; i += BATCH) {
            const batch = commentRows.slice(i, i + BATCH);
            await conn.query(
              'INSERT INTO alltime_comments (post_id, board, content, author, mb_id, is_reply) VALUES ?',
              [batch]
            );
          }

          await conn.commit();
        } catch (e) {
          await conn.rollback();
          throw e;
        }
        console.log(`Seeded ${boardId} board`);
      }
    }

    console.log('DB initialized');
  } finally {
    conn.release();
  }
}

module.exports = { pool, init };
