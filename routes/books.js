import express from 'express';
import pool from '../db/postgres.js';

const router = express.Router();

// Get all books with pagination
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 20, genre } = req.query;
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM books WHERE is_available = true';
    const params = [];

    if (genre) {
      query += ' AND genre = $1';
      params.push(genre);
    }

    query += ` ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`;
    const result = await pool.query(query, params);

    const countResult = await pool.query('SELECT COUNT(*) FROM books WHERE is_available = true');
    const total = parseInt(countResult.rows[0].count);

    res.json({
      books: result.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(total / limit),
        total_books: total
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single book
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM books WHERE id = $1', [req.params.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Book not found' });
    }

    // Get tags
    const tagsResult = await pool.query('SELECT tag FROM book_tags WHERE book_id = $1', [req.params.id]);
    const book = result.rows[0];
    book.tags = tagsResult.rows.map(t => t.tag);

    res.json(book);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
