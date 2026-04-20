require("dotenv").config(); // ✅ Load env variables

const express = require("express");
const cors    = require("cors");
const path    = require("path");

// DB connection
const db = require("../config/db");

const app = express();

// ─── MIDDLEWARE ───────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── DEBUG: Check if env is loading ──────────────────────────
console.log("DB HOST:", process.env.DB_HOST);

// ─── ROUTES ───────────────────────────────────────────────────
const leaveRoutes = require("./routes/leaveRoutes");
const authRoutes  = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");

app.use("/api", leaveRoutes);
app.use("/api", authRoutes);
app.use("/api", adminRoutes);

// ─── SERVE STATIC FRONTEND ────────────────────────────────────
// Serves index.html from /public for the vanilla JS SPA
const publicPath = path.join(__dirname, "..", "public");
app.use(express.static(publicPath));

// Fallback: serve index.html for any non-API route
app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(publicPath, "index.html"));
});

// ─── TEST DB ROUTE ────────────────────────────────────────────
app.get("/test-db", (req, res) => {
  db.query("SELECT * FROM users", (err, result) => {
    if (err) {
      console.error("DB ERROR:", err);
      return res.status(500).send("Database connection failed ❌");
    }
    res.json(result);
  });
});

// ─── SERVER START ─────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} 🚀`);
  console.log(`Frontend → http://localhost:${PORT}/`);
  console.log(`API Base → http://localhost:${PORT}/api`);
});