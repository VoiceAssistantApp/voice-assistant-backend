const express = require('express');
const router  = express.Router();
const db      = require('../db');
const jwt     = require('jsonwebtoken');
const multer  = require('multer');
const path    = require('path');
require('dotenv').config();

// ── Middleware — Token Verify ──
const verifyToken = (req, res, next) => {
  const token = req.headers['authorization'];
  if (!token) return res.status(401).json({ message: 'No token provided' });

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ message: 'Invalid token' });
    req.userId = decoded.id;
    next();
  });
};

// ── Multer — Profile Image Upload ──
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, `user_${req.userId}_${Date.now()}${path.extname(file.originalname)}`);
  },
});
const upload = multer({ storage });

// ── GET Profile ──
router.get('/profile', verifyToken, (req, res) => {
  db.query(
    'SELECT id, name, email, phone, profile_image, created_at FROM users WHERE id = ?',
    [req.userId],
    (err, results) => {
      if (err) return res.status(500).json({ message: 'Database error' });
      if (results.length === 0) return res.status(404).json({ message: 'User not found' });

      res.status(200).json({ user: results[0] });
    }
  );
});

// ── UPDATE Profile ──
router.put('/profile', verifyToken, (req, res) => {
  const { name, phone } = req.body;

  db.query(
    'UPDATE users SET name = ?, phone = ? WHERE id = ?',
    [name, phone, req.userId],
    (err) => {
      if (err) return res.status(500).json({ message: 'Could not update profile' });
      res.status(200).json({ message: 'Profile updated successfully' });
    }
  );
});

// ── UPLOAD Profile Image ──
router.post('/profile/image', verifyToken, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No image uploaded' });

  const imageUrl = `http://localhost:3000/uploads/${req.file.filename}`;

  db.query(
    'UPDATE users SET profile_image = ? WHERE id = ?',
    [imageUrl, req.userId],
    (err) => {
      if (err) return res.status(500).json({ message: 'Could not save image' });
      res.status(200).json({
        message: 'Profile image updated successfully',
        image_url: imageUrl,
      });
    }
  );
});

// ── SAVE Command ──
router.post('/command', verifyToken, (req, res) => {
  const { command_text, command_time } = req.body;

  db.query(
    'INSERT INTO user_commands (user_id, command_text, command_time) VALUES (?, ?, ?)',
    [req.userId, command_text, command_time],
    (err) => {
      if (err) return res.status(500).json({ message: 'Could not save command' });
      res.status(201).json({ message: 'Command saved successfully' });
    }
  );
});

// ── GET Commands History ──
router.get('/commands', verifyToken, (req, res) => {
  db.query(
    'SELECT * FROM user_commands WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
    [req.userId],
    (err, results) => {
      if (err) return res.status(500).json({ message: 'Database error' });
      res.status(200).json({ commands: results });
    }
  );
});

// ── DELETE Account ──
router.delete('/account', verifyToken, (req, res) => {
  db.query('DELETE FROM user_commands WHERE user_id = ?', [req.userId], (err) => {
    if (err) return res.status(500).json({ message: 'Database error' });

    db.query('DELETE FROM users WHERE id = ?', [req.userId], (err) => {
      if (err) return res.status(500).json({ message: 'Could not delete account' });
      res.status(200).json({ message: 'Account deleted successfully' });
    });
  });
});

module.exports = router;