const express = require("express");
const router  = express.Router();
const db      = require("../../config/db");
const bcrypt  = require("bcryptjs");
const jwt     = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "cloudleave_secret";

// ─── POST /api/login ──────────────────────────────────────────
router.post("/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password)
    return res.status(400).json({ error: "Email and password are required." });

  db.query("SELECT * FROM users WHERE email = ?", [email], async (err, results) => {
    if (err) return res.status(500).json({ error: "Database error." });
    if (results.length === 0)
      return res.status(401).json({ error: "Invalid email or password." });

    const user = results[0];
    const match = await bcrypt.compare(password, user.password);

    if (!match)
      return res.status(401).json({ error: "Invalid email or password." });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  });
});

// ─── POST /api/register ───────────────────────────────────────
router.post("/register", async (req, res) => {
  const { name, email, password, role = "employee" } = req.body;

  if (!name || !email || !password)
    return res.status(400).json({ error: "All fields are required." });

  const hashed = await bcrypt.hash(password, 10);

  db.query(
    "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
    [name, email, hashed, role],
    (err, result) => {
      if (err) {
        if (err.code === "ER_DUP_ENTRY")
          return res.status(409).json({ error: "Email already registered." });
        return res.status(500).json({ error: "Database error." });
      }
      res.status(201).json({ message: "User registered successfully.", id: result.insertId });
    }
  );
});

module.exports = router;
