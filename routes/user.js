const express = require('express');
const router  = express.Router();
const db      = require('../db');
const jwt     = require('jsonwebtoken');
const multer  = require('multer');
const path    = require('path');
require('dotenv').config();

// ── Token Verify ──
const verifyToken = (req, res, next) => {
  const token = req.headers['authorization'];
  if (!token) return res.status(401).json({ message: 'No token provided' });
  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ message: 'Invalid token' });
    req.userId = decoded.id;
    next();
  });
};

// ── Multer ──
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename:    (req, file, cb) =>
    cb(null, `user_${req.userId}_${Date.now()}${path.extname(file.originalname)}`),
});
const upload = multer({ storage });

// ── GET Profile ──
router.get('/profile', verifyToken, async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id, name, email, phone, profile_image, created_at FROM users WHERE id = $1',
      [req.userId]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ message: 'User not found' });
    res.status(200).json({ user: result.rows[0] });
  } catch (error) {
    res.status(500).json({ message: 'Database error' });
  }
});

// ── UPDATE Profile ──
router.put('/profile', verifyToken, async (req, res) => {
  try {
    const { name, phone } = req.body;
    await db.query(
      'UPDATE users SET name = $1, phone = $2 WHERE id = $3',
      [name, phone, req.userId]
    );
    res.status(200).json({ message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Could not update profile' });
  }
});

// ── UPLOAD Profile Image ──
router.post('/profile/image', verifyToken, upload.single('image'), async (req, res) => {
  try {
    if (!req.file)
      return res.status(400).json({ message: 'No image uploaded' });
    const imageUrl = `http://localhost:3000/uploads/${req.file.filename}`;
    await db.query(
      'UPDATE users SET profile_image = $1 WHERE id = $2',
      [imageUrl, req.userId]
    );
    res.status(200).json({
      message:   'Profile image updated successfully',
      image_url: imageUrl,
    });
  } catch (error) {
    res.status(500).json({ message: 'Could not save image' });
  }
});

// ── SAVE Command ──
router.post('/command', verifyToken, async (req, res) => {
  try {
    const { command_text, command_time } = req.body;
    await db.query(
      'INSERT INTO user_commands (user_id, command_text, command_time) VALUES ($1, $2, $3)',
      [req.userId, command_text, command_time]
    );
    res.status(201).json({ message: 'Command saved successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Could not save command' });
  }
});

// ── GET Commands ──
router.get('/commands', verifyToken, async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM user_commands WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50',
      [req.userId]
    );
    res.status(200).json({ commands: result.rows });
  } catch (error) {
    res.status(500).json({ message: 'Database error' });
  }
});

// ── DELETE Account ──
router.delete('/account', verifyToken, async (req, res) => {
  try {
    await db.query('DELETE FROM user_commands WHERE user_id = $1', [req.userId]);
    await db.query('DELETE FROM users WHERE id = $1', [req.userId]);
    res.status(200).json({ message: 'Account deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Could not delete account' });
  }
});

module.exports = router;