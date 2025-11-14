import express from 'express';
import pool from '../db/postgres.js';
import { io } from '../server.js';

const router = express.Router();

// Create reservation
router.post('/', async (req, res) => {
  try {
    const { book_id } = req.body;
    const user_id = req.user.id;

    const pickupDeadline = new Date();
    pickupDeadline.setDate(pickupDeadline.getDate() + 3);

    const result = await pool.query(
      'INSERT INTO reservations (user_id, book_id, pickup_deadline, status) VALUES ($1, $2, $3, $4) RETURNING *',
      [user_id, book_id, pickupDeadline, 'active']
    );

    io.to(`user-${user_id}`).emit('reservation-created', result.rows[0]);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Cancel reservation
router.post('/:reservation_id/cancel', async (req, res) => {
  try {
    const { reservation_id } = req.params;
    const user_id = req.user.id;

    const result = await pool.query(
      'UPDATE reservations SET status = $1 WHERE id = $2 AND user_id = $3 RETURNING *',
      ['cancelled', reservation_id, user_id]
    );

    io.to(`user-${user_id}`).emit('reservation-cancelled', result.rows[0]);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user reservations
router.get('/user/active', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT r.*, b.title, b.authors FROM reservations r JOIN books b ON r.book_id = b.id WHERE r.user_id = $1 AND r.status = $2 ORDER BY r.reservation_date DESC',
      [req.user.id, 'active']
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
