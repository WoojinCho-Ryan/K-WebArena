const express = require('express');
const { pool } = require('../db');
const { authMiddleware } = require('./auth');
const router = express.Router();

const VALID_BOARDS = ['free', 'computer', 'information', 'promo'];

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: '로그인이 필요합니다.' });
  next();
}

// GET /api/boards/:board/posts?q=keyword&page=1&limit=20
router.get('/:board/posts', authMiddleware, async (req, res) => {
  const { board } = req.params;
  if (!VALID_BOARDS.includes(board)) return res.status(404).json({ error: '존재하지 않는 게시판입니다.' });

  const q = (req.query.q || '').trim();
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
  const offset = (page - 1) * limit;

  const whereClause = q
    ? 'WHERE p.board = ? AND (p.title LIKE ? OR p.content LIKE ?)'
    : 'WHERE p.board = ?';
  const likeParam = `%${q}%`;
  const params = q ? [board, likeParam, likeParam] : [board];

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM alltime_posts p ${whereClause}`,
    params
  );

  const [posts] = await pool.query(`
    SELECT p.id, p.board, p.title, p.content, p.author, p.mb_id, p.recommend_count, p.created_at,
           COUNT(c.id) AS comment_count
    FROM alltime_posts p
    LEFT JOIN alltime_comments c ON c.post_id = p.id
    ${whereClause}
    GROUP BY p.id
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?
  `, [...params, limit, offset]);

  res.json({ posts, total, page, limit, totalPages: Math.ceil(total / limit) });
});

// POST /api/boards/:board/posts
router.post('/:board/posts', authMiddleware, requireAuth, async (req, res) => {
  const { board } = req.params;
  if (!VALID_BOARDS.includes(board)) return res.status(404).json({ error: '존재하지 않는 게시판입니다.' });

  const { title, content, images } = req.body;
  if (!title || !title.trim()) return res.status(400).json({ error: '제목을 입력하세요.' });

  const imagesJson = Array.isArray(images) && images.length > 0 ? JSON.stringify(images) : null;

  const [result] = await pool.query(
    'INSERT INTO alltime_posts (board, title, content, author, mb_id, images) VALUES (?,?,?,?,?,?)',
    [board, title.trim(), (content || '').trim(), req.user.nickname, req.user.mb_id, imagesJson]
  );

  res.status(201).json({ id: result.insertId, message: '글이 등록되었습니다.' });
});

// GET /api/boards/:board/posts/:id
router.get('/:board/posts/:id', authMiddleware, async (req, res) => {
  const { board, id } = req.params;
  if (!VALID_BOARDS.includes(board)) return res.status(404).json({ error: '존재하지 않는 게시판입니다.' });

  const [posts] = await pool.query('SELECT * FROM alltime_posts WHERE id=? AND board=?', [id, board]);
  if (!posts.length) return res.status(404).json({ error: '글을 찾을 수 없습니다.' });

  const post = posts[0];
  // Parse images JSON string back to array
  post.images = post.images ? JSON.parse(post.images) : [];

  const [comments] = await pool.query(
    'SELECT * FROM alltime_comments WHERE post_id=? ORDER BY created_at ASC',
    [id]
  );

  let scrapped = false;
  if (req.user) {
    const [scraps] = await pool.query('SELECT id FROM alltime_scraps WHERE post_id=? AND mb_id=?', [id, req.user.mb_id]);
    scrapped = scraps.length > 0;
  }

  res.json({ ...post, comments, scrapped });
});

// POST /api/boards/:board/posts/:id/comments
router.post('/:board/posts/:id/comments', authMiddleware, requireAuth, async (req, res) => {
  const { board, id } = req.params;
  if (!VALID_BOARDS.includes(board)) return res.status(404).json({ error: '존재하지 않는 게시판입니다.' });

  const { content, parent_id } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: '댓글 내용을 입력하세요.' });

  const [posts] = await pool.query('SELECT id FROM alltime_posts WHERE id=? AND board=?', [id, board]);
  if (!posts.length) return res.status(404).json({ error: '글을 찾을 수 없습니다.' });

  const isReply = parent_id ? 1 : 0;
  await pool.query(
    'INSERT INTO alltime_comments (post_id, board, content, author, mb_id, is_reply, parent_id) VALUES (?,?,?,?,?,?,?)',
    [id, board, content.trim(), req.user.nickname, req.user.mb_id, isReply, parent_id || null]
  );

  res.status(201).json({ message: '댓글이 등록되었습니다.' });
});

// POST /api/boards/:board/posts/:id/recommend
router.post('/:board/posts/:id/recommend', authMiddleware, requireAuth, async (req, res) => {
  const { board, id } = req.params;
  if (!VALID_BOARDS.includes(board)) return res.status(404).json({ error: '존재하지 않는 게시판입니다.' });

  const [posts] = await pool.query('SELECT id, recommend_count FROM alltime_posts WHERE id=? AND board=?', [id, board]);
  if (!posts.length) return res.status(404).json({ error: '글을 찾을 수 없습니다.' });

  await pool.query('UPDATE alltime_posts SET recommend_count = recommend_count + 1 WHERE id=?', [id]);

  res.json({ message: '추천했습니다.', recommend_count: posts[0].recommend_count + 1 });
});

// POST /api/boards/:board/posts/:id/scrap
router.post('/:board/posts/:id/scrap', authMiddleware, requireAuth, async (req, res) => {
  const { board, id } = req.params;
  if (!VALID_BOARDS.includes(board)) return res.status(404).json({ error: '존재하지 않는 게시판입니다.' });

  const [posts] = await pool.query('SELECT id FROM alltime_posts WHERE id=? AND board=?', [id, board]);
  if (!posts.length) return res.status(404).json({ error: '글을 찾을 수 없습니다.' });

  try {
    await pool.query('INSERT INTO alltime_scraps (post_id, mb_id) VALUES (?,?)', [id, req.user.mb_id]);
    res.json({ message: '스크랩했습니다.' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.json({ message: '이미 스크랩한 글입니다.' });
    throw e;
  }
});

module.exports = router;
