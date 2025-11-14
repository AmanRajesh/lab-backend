import express from 'express';
import pool from '../db/postgres.js';

const router = express.Router();

// Get personalized recommendations
router.get('/', async (req, res) => {
  try {
    const user_id = req.user.id;

    // Get user's borrowing history genres
    const userHistoryResult = await pool.query(
      `SELECT DISTINCT b.genre FROM rentals r 
       JOIN books b ON r.book_id = b.id 
       WHERE r.user_id = $1 
       LIMIT 5`,
      [user_id]
    );

    const genres = userHistoryResult.rows.map(r => r.genre);

    if (genres.length === 0) {
      // Return trending books if no history
      const trendingResult = await pool.query(
        `SELECT b.* FROM books b 
         ORDER BY created_at DESC LIMIT 10`
      );
      return res.json({ recommendations: trendingResult.rows, reason: 'trending' });
    }

    // Get recommendations based on genre similarity
    const genreQuery = genres.map((_, i) => `$${i + 1}`).join(',');
    const recommendationsResult = await pool.query(
      `SELECT * FROM books WHERE genre IN (${genreQuery}) 
       AND id NOT IN (SELECT book_id FROM rentals WHERE user_id = $${genres.length + 1})
       LIMIT 10`,
      [...genres, user_id]
    );

    res.json({ recommendations: recommendationsResult.rows, reason: 'genre_similarity' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
