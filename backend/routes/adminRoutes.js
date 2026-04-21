const express = require("express");
const router  = express.Router();
const db      = require("../../config/db");
const jwt     = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "cloudleave_secret";

// ─── AUTH + ADMIN MIDDLEWARE ──────────────────────────────────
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

function adminOrManager(req, res, next) {
  if (req.user.role !== "admin" && req.user.role !== "manager")
    return res.status(403).json({ error: "Access denied. Admin or Manager required." });
  next();
}

// ─── GET /api/admin/leaves ───────────────────────────────────
// Get all leave requests with employee info
router.get("/admin/leaves", authenticate, adminOrManager, (req, res) => {
  const sql = `
    SELECT l.*, u.name AS employee_name, u.email AS employee_email
    FROM leaves l
    JOIN users u ON l.user_id = u.id
    ORDER BY l.created_at DESC
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: "Database error." });
    res.json(results);
  });
});

// ─── PATCH /api/admin/leaves/:id ────────────────────────────
// Approve or reject a leave request
router.patch("/admin/leaves/:id", authenticate, adminOrManager, (req, res) => {
  const { status } = req.body;
  const { id } = req.params;

  if (!["approved", "rejected"].includes(status))
    return res.status(400).json({ error: "Status must be 'approved' or 'rejected'." });

  db.query(
    "UPDATE leaves SET status = ? WHERE id = ?",
    [status, id],
    (err, result) => {
      if (err) return res.status(500).json({ error: "Database error." });
      if (result.affectedRows === 0)
        return res.status(404).json({ error: "Leave not found." });
      res.json({ message: `Leave ${status} successfully.` });
    }
  );
});

// ─── GET /api/admin/users ────────────────────────────────────
router.get("/admin/users", authenticate, adminOrManager, (req, res) => {
  db.query(
    "SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC",
    (err, results) => {
      if (err) return res.status(500).json({ error: "Database error." });
      res.json(results);
    }
  );
});

module.exports = router;
