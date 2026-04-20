const express = require("express");
const router  = express.Router();
const db      = require("../../config/db");
const jwt     = require("jsonwebtoken");
const multer  = require("multer");

const JWT_SECRET = process.env.JWT_SECRET || "cloudleave_secret";

// ─── AUTH MIDDLEWARE ──────────────────────────────────────────
function authenticate(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: "No token provided." });

  const token = auth.split(" ")[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token." });
  }
}

// Multer — store in memory for S3 upload (or local disk as fallback)
const storage = multer.memoryStorage();
const upload  = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// ─── POST /api/apply-leave ───────────────────────────────────
router.post("/apply-leave", authenticate, upload.single("document"), (req, res) => {
  const { leave_type, start_date, end_date, reason } = req.body;
  const user_id = req.user.id;

  if (!leave_type || !start_date || !end_date || !reason)
    return res.status(400).json({ error: "All fields are required." });

  // file_url: stores the S3 object URL (or filename as fallback)
  const file_url = req.file ? req.file.originalname : null;

  db.query(
    `INSERT INTO leaves (user_id, leave_type, start_date, end_date, reason, file_url, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [user_id, leave_type, start_date, end_date, reason, file_url],
    (err, result) => {
      if (err) return res.status(500).json({ error: "Database error.", detail: err.message });
      res.status(201).json({ message: "Leave applied successfully.", id: result.insertId });
    }
  );
});

// ─── GET /api/my-leaves ──────────────────────────────────────
router.get("/my-leaves", authenticate, (req, res) => {
  db.query(
    "SELECT * FROM leaves WHERE user_id = ? ORDER BY created_at DESC",
    [req.user.id],
    (err, results) => {
      if (err) return res.status(500).json({ error: "Database error." });
      res.json(results);
    }
  );
});

module.exports = router;
