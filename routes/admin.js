import express from 'express';
import pool from '../db/postgres.js';
import { authorizeRole } from '../middleware/auth.js';
import { io } from '../server.js';

const router = express.Router();

// Add book
router.post('/books', authorizeRole(['admin']), async (req, res) => {
  try {
    const { isbn, title, authors, genre, publisher, total_copies, description, tags } = req.body;

    const result = await pool.query(
      'INSERT INTO books (isbn, title, authors, genre, publisher, total_copies, available_copies, description) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
      [isbn, title, authors, genre, publisher, total_copies, total_copies, description]
    );

    // Add tags
    if (tags && tags.length > 0) {
      for (const tag of tags) {
        await pool.query(
          'INSERT INTO book_tags (book_id, tag) VALUES ($1, $2)',
          [result.rows[0].id, tag]
        );
      }
    }

    io.emit('book-added', result.rows[0]);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update book
router.put('/books/:id', authorizeRole(['admin']), async (req, res) => {
  try {
    const { title, authors, genre, available_copies } = req.body;

    const result = await pool.query(
      'UPDATE books SET title = $1, authors = $2, genre = $3, available_copies = $4 WHERE id = $5 RETURNING *',
      [title, authors, genre, available_copies, req.params.id]
    );

    io.emit('book-updated', result.rows[0]);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all users (for admin)
router.get('/users', authorizeRole(['admin']), async (req, res) => {
  try {
    const result = await pool.query('SELECT id, email, name, role, is_active FROM users ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get defaulters (users with pending fines)
router.get('/defaulters', authorizeRole(['admin']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT DISTINCT u.id, u.name, u.email, SUM(f.amount) as total_fine 
       FROM users u 
       JOIN fines f ON u.id = f.user_id 
       WHERE f.status = 'pending'
       GROUP BY u.id, u.name, u.email
       ORDER BY total_fine DESC`
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
