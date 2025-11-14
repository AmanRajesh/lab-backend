import express from 'express';
import pool from '../db/postgres.js';

const router = express.Router();

// Get user fines
router.get('/user', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM fines WHERE user_id = $1 ORDER BY fine_date DESC',
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Pay fine
router.post('/:fine_id/pay', async (req, res) => {
  try {
    const { fine_id } = req.params;
    const user_id = req.user.id;

    const result = await pool.query(
      'UPDATE fines SET status = $1, payment_date = NOW() WHERE id = $2 AND user_id = $3 RETURNING *',
      ['paid', fine_id, user_id]
    );

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
