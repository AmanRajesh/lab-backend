import express from 'express';
import pool from '../db/postgres.js';
import { io } from '../server.js';

const router = express.Router();

// Issue a book
router.post('/issue', async (req, res) => {
  try {
    const { book_id } = req.body;
    const user_id = req.user.id;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const bookResult = await client.query('SELECT available_copies FROM books WHERE id = $1', [book_id]);
      
      if (bookResult.rows[0].available_copies <= 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Book not available' });
      }

      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 14);

      const rentalResult = await client.query(
        'INSERT INTO rentals (user_id, book_id, due_date, status) VALUES ($1, $2, $3, $4) RETURNING *',
        [user_id, book_id, dueDate, 'issued']
      );

      await client.query(
        'UPDATE books SET available_copies = available_copies - 1 WHERE id = $1',
        [book_id]
      );

      await client.query('COMMIT');

      io.to(`user-${user_id}`).emit('rental-issued', rentalResult.rows[0]);
      res.json(rentalResult.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Return a book
router.post('/return/:rental_id', async (req, res) => {
  try {
    const { rental_id } = req.params;
    const user_id = req.user.id;

    const rentalResult = await pool.query(
      'SELECT * FROM rentals WHERE id = $1 AND user_id = $2',
      [rental_id, user_id]
    );

    if (rentalResult.rows.length === 0) {
      return res.status(404).json({ error: 'Rental not found' });
    }

    const rental = rentalResult.rows[0];
    const now = new Date();
    let status = 'returned';
    
    if (new Date(rental.due_date) < now) {
      status = 'overdue';
      const daysOverdue = Math.floor((now - new Date(rental.due_date)) / (1000 * 60 * 60 * 24));
      const fineAmount = daysOverdue * 10; // $10 per day

      await pool.query(
        'INSERT INTO fines (user_id, rental_id, amount, status) VALUES ($1, $2, $3, $4)',
        [user_id, rental_id, fineAmount, 'pending']
      );
    }

    const updateResult = await pool.query(
      'UPDATE rentals SET return_date = NOW(), status = $1 WHERE id = $2 RETURNING *',
      [status, rental_id]
    );

    await pool.query(
      'UPDATE books SET available_copies = available_copies + 1 WHERE id = $1',
      [rental.book_id]
    );

    io.to(`user-${user_id}`).emit('rental-returned', updateResult.rows[0]);
    res.json(updateResult.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user rentals
router.get('/user/history', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT r.*, b.title, b.authors FROM rentals r JOIN books b ON r.book_id = b.id WHERE r.user_id = $1 ORDER BY r.rental_date DESC',
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
