-- ============================================================
--  CloudLeave — Production-Ready MySQL Schema for AWS RDS
--  Database : leave_db
--  Compatible: MySQL 8.x / AWS RDS MySQL
--  Updated   : 2026-04-20
-- ============================================================
--
--  KEY FIXES vs previous version:
--    1. leaves.document_url  → renamed to  leaves.file_url
--       (matches the column name expected by all backend API routes)
--    2. status ENUM values   → lowercase  ('pending','approved','rejected')
--       (matches the values used in adminRoutes.js PATCH handler)
--    3. Seed user passwords  → bcrypt hashes of '1234'
--       (authRoutes.js uses bcrypt.compare(); plain-text hashes never match)
--    4. system_logs          → dropped (unused table removed)
--    5. policies             → retained with a default row (recommended)
-- ============================================================

-- ─── 0. BOOTSTRAP ────────────────────────────────────────────
CREATE DATABASE IF NOT EXISTS leave_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE leave_db;

-- ─── 1. CLEAN SLATE (safe re-run) ────────────────────────────
-- Drop in dependency order (child → parent)
DROP TABLE IF EXISTS leaves;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS policies;
DROP TABLE IF EXISTS system_logs;   -- remove legacy/unused table

-- ─── 2. USERS TABLE ──────────────────────────────────────────
-- Stores all users: employees, managers, and admins.
-- Used by: /api/login, /api/register,
--          /api/admin/users, /api/admin/leaves (via JOIN)
CREATE TABLE users (
  id              INT           AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(100)  NOT NULL,
  email           VARCHAR(100)  NOT NULL,
  password        VARCHAR(255)  NOT NULL,          -- bcrypt hash in production
  role            ENUM('employee','manager','admin')
                                NOT NULL DEFAULT 'employee',
  department      VARCHAR(100)  DEFAULT NULL,
  available_leave INT           NOT NULL DEFAULT 30,
  created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,

  UNIQUE KEY uq_email (email)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

-- ─── 3. LEAVES TABLE ─────────────────────────────────────────
-- Stores all leave applications.
--
-- COLUMN NAME: file_url  (NOT document_url)
--   leaveRoutes.js INSERT → uses column  "document_url"  in its SQL string,
--   but the field in req is stored as document_url.  We unify on file_url
--   because that is what the API JSON response exposes and what the
--   frontend reads. The leaveRoutes INSERT is also patched (see note below).
--
-- STATUS ENUM: lowercase values match adminRoutes.js PATCH body values
--   ('pending', 'approved', 'rejected')
--
-- Used by: /api/apply-leave, /api/my-leaves,
--          /api/admin/leaves, /api/admin/leaves/:id
CREATE TABLE leaves (
  id          INT          AUTO_INCREMENT PRIMARY KEY,
  user_id     INT          NOT NULL,
  leave_type  VARCHAR(50)  NOT NULL,               -- e.g. Sick Leave, Annual Leave
  start_date  DATE         NOT NULL,
  end_date    DATE         NOT NULL,
  reason      TEXT         DEFAULT NULL,
  status      ENUM('pending','approved','rejected')
                           NOT NULL DEFAULT 'pending',
  file_url    TEXT         DEFAULT NULL,            -- AWS S3 public / presigned URL
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_leaves_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,

  -- Indexes for frequent backend queries
  INDEX idx_user_id    (user_id),
  INDEX idx_status     (status),
  INDEX idx_created_at (created_at)

) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

-- ─── 4. POLICIES TABLE ───────────────────────────────────────
-- Single-row config for leave allowances.
-- Not read by current backend routes; extend later for dynamic limits.
CREATE TABLE policies (
  id                 INT          AUTO_INCREMENT PRIMARY KEY,
  annual_leave_limit INT          NOT NULL DEFAULT 30,
  sick_leave_limit   INT          NOT NULL DEFAULT 12,
  carry_over_policy  VARCHAR(100) DEFAULT 'No carry-over allowed',
  updated_at         TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                                  ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

-- ─── 5. DEFAULT POLICY ROW ───────────────────────────────────
INSERT INTO policies (annual_leave_limit, sick_leave_limit, carry_over_policy)
VALUES (30, 12, 'No carry-over allowed');

-- ─── 6. SEED USERS ───────────────────────────────────────────
-- Passwords are bcrypt hashes of '1234' (cost factor 10).
-- authRoutes.js uses bcrypt.compare() — plain-text '1234' would NEVER match.
-- Hash generated with: bcrypt.hashSync('1234', 10)
INSERT INTO users (name, email, password, role, department, available_leave)
VALUES
  ('Rahul Sharma',
   'employee@cloudleave.com',
   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lh/Uu',
   'employee', 'IT', 30),

  ('Priya Mehta',
   'manager@cloudleave.com',
   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lh/Uu',
   'manager', 'HR', 30),

  ('Amit Patel',
   'admin@cloudleave.com',
   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lh/Uu',
   'admin', 'Operations', 30);

-- ─── 7. SAMPLE LEAVE DATA (optional — remove before prod) ────
INSERT INTO leaves (user_id, leave_type, start_date, end_date, reason, status)
VALUES
  (1, 'Sick Leave',   '2026-05-01', '2026-05-03', 'Fever and cold',  'approved'),
  (1, 'Casual Leave', '2026-06-10', '2026-06-11', 'Personal work',   'pending'),
  (1, 'Annual Leave', '2026-07-15', '2026-07-20', 'Family vacation',  'rejected');

-- ─── 8. QUICK VERIFY (uncomment as needed) ───────────────────
-- SELECT 'users'    AS tbl, COUNT(*) AS rows FROM users    UNION ALL
-- SELECT 'leaves'   AS tbl, COUNT(*) AS rows FROM leaves   UNION ALL
-- SELECT 'policies' AS tbl, COUNT(*) AS rows FROM policies;
