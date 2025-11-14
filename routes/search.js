import express from 'express';
import pool from '../db/postgres.js';

const router = express.Router();

// NLP-based search
router.get('/', async (req, res) => {
  try {
    const { query } = req.query;

    const result = await pool.query(
      `SELECT * FROM books WHERE 
        LOWER(title) ILIKE $1 OR 
        LOWER(authors) ILIKE $1 OR 
        LOWER(genre) ILIKE $1 OR 
        LOWER(description) ILIKE $1
       ORDER BY title ASC`,
      [`%${query}%`]
    );

    res.json({ results: result.rows, count: result.rows.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
