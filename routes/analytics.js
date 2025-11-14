import express from 'express';
import pool from '../db/postgres.js';

const router = express.Router();

// Get analytics
router.get('/', async (req, res) => {
  try {
    // Top authors
    const topAuthorsResult = await pool.query(
      `SELECT b.authors, COUNT(*) as count FROM rentals r 
       JOIN books b ON r.book_id = b.id 
       GROUP BY b.authors 
       ORDER BY count DESC LIMIT 10`
    );

    // Popular genres
    const genresResult = await pool.query(
      `SELECT b.genre, COUNT(*) as count FROM rentals r 
       JOIN books b ON r.book_id = b.id 
       GROUP BY b.genre 
       ORDER BY count DESC LIMIT 10`
    );

    // User patterns
    const userPatternsResult = await pool.query(
      `SELECT COUNT(*) as total_rentals, 
       AVG(EXTRACT(DAY FROM return_date - rental_date)) as avg_duration
       FROM rentals WHERE return_date IS NOT NULL`
    );

    // Trending books
    const trendingResult = await pool.query(
      `SELECT b.id, b.title, b.authors, COUNT(*) as rental_count 
       FROM rentals r 
       JOIN books b ON r.book_id = b.id 
       WHERE r.rental_date > NOW() - INTERVAL '30 days'
       GROUP BY b.id, b.title, b.authors
       ORDER BY rental_count DESC LIMIT 10`
    );

    res.json({
      top_authors: topAuthorsResult.rows,
      popular_genres: genresResult.rows,
      user_patterns: userPatternsResult.rows[0],
      trending_books: trendingResult.rows
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
